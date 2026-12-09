package main

import (
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"net/mail"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/bonds/emails/resend"
	"github.com/molecule-dev/molecule/go/bonds/emails/sendgrid"
	"github.com/molecule-dev/molecule/go/core/emails"
)

const (
	hostedFixtureKey = "go-hosted-email-fixture"
	hostedSender     = "go-sender@example.invalid"
	hostedRecipient  = "go-recipient@example.invalid"
	hostedSubject    = "go-mail-subject"
	hostedBody       = "go-mail-body"
)

type hostedMailFixture struct {
	kind, setting, path, id string
	status                  int
}

func selectedHostedMail(t *testing.T) hostedMailFixture {
	t.Helper()
	switch os.Getenv("GO_MLCL_HOSTED_EMAIL_PROVIDER") {
	case "resend":
		return hostedMailFixture{"resend", "RESEND_API_KEY", "/emails", "go-resend-message", http.StatusOK}
	case "sendgrid":
		return hostedMailFixture{"sendgrid", "SENDGRID_API_KEY", "/v3/mail/send", "go-sendgrid-message", http.StatusAccepted}
	default:
		t.Fatal("select a hosted email transport fixture")
		return hostedMailFixture{}
	}
}

func TestGeneratedHostedEmailConfig(t *testing.T) {
	fixture := selectedHostedMail(t)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-hosted-email.sqlite"))
	t.Setenv("EMAIL_FROM", hostedSender)
	t.Setenv("APP_ORIGIN", "http://127.0.0.1:1")
	t.Setenv(fixture.setting, hostedFixtureKey)
	for _, tc := range []struct{ label, name, value, fragment string }{
		{"missing key", fixture.setting, "", "server-side email API key"},
		{"invalid key", fixture.setting, "go-malformed email key", "single API credential"},
		{"invalid sender", "EMAIL_FROM", "go-not-an-email", "valid email sender"},
		{"unsafe reset origin", "APP_ORIGIN", "http://go-reset.example.invalid", "HTTPS or loopback HTTP origin"},
	} {
		t.Run(tc.label, func(t *testing.T) {
			t.Setenv(tc.name, tc.value)
			app, err := newApplication(t.Context())
			if err == nil {
				_ = app.Close()
				t.Fatal("the generated server accepted unsafe hosted email configuration")
			}
			message := err.Error()
			if !strings.Contains(message, tc.name) || !strings.Contains(message, tc.fragment) ||
				(tc.value != "" && strings.Contains(message, tc.value)) {
				t.Fatal("the startup error did not identify the setting safely")
			}
		})
	}
	app, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated email fixture")
	}
	t.Cleanup(func() { _ = app.Close() })
	transport, err := emails.GetTransport(app.Registry())
	if err != nil {
		t.Fatal("the generated server did not register an email transport")
	}
	switch transport.(type) {
	case *resend.Provider:
		if fixture.kind == "resend" {
			return
		}
	case *sendgrid.Provider:
		if fixture.kind == "sendgrid" {
			return
		}
	}
	t.Fatal("the generated server registered the wrong email transport")
}

func (fixture hostedMailFixture) loopbackTransport(base, explicitKey string) (emails.Transport, error) {
	key, err := scaffoldHostedEmailKey(func(string) string { return explicitKey }, fixture.setting)
	if err != nil {
		return nil, err
	}
	target, err := url.Parse(base)
	if err != nil || target.Scheme != "http" || target.User != nil || target.Path != "" ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" || !net.ParseIP(target.Hostname()).IsLoopback() {
		return nil, errors.New("the email fixture requires a literal HTTP loopback origin")
	}
	if fixture.kind == "resend" {
		return resend.New(resend.Config{APIKey: key, BaseURL: base})
	}
	return sendgrid.New(sendgrid.Config{APIKey: key, BaseURL: base, Sandbox: true})
}

func (fixture hostedMailFixture) matchesWireMessage(fields map[string]json.RawMessage) bool {
	var subject string
	if json.Unmarshal(fields["subject"], &subject) != nil || subject != hostedSubject {
		return false
	}
	if fixture.kind == "resend" {
		var from, text string
		var to []string
		return json.Unmarshal(fields["from"], &from) == nil && from == hostedSender &&
			json.Unmarshal(fields["text"], &text) == nil && text == hostedBody &&
			json.Unmarshal(fields["to"], &to) == nil && len(to) == 1 && to[0] == hostedRecipient
	}
	var from struct{ Email string }
	var recipients []struct{ To []struct{ Email string } }
	var content []struct{ Type, Value string }
	var delivery struct {
		Sandbox struct{ Enable bool } `json:"sandbox_mode"`
	}
	return json.Unmarshal(fields["from"], &from) == nil && from.Email == hostedSender &&
		json.Unmarshal(fields["personalizations"], &recipients) == nil && len(recipients) == 1 &&
		len(recipients[0].To) == 1 && recipients[0].To[0].Email == hostedRecipient &&
		json.Unmarshal(fields["content"], &content) == nil && len(content) == 1 &&
		content[0].Type == "text/plain" && content[0].Value == hostedBody &&
		json.Unmarshal(fields["mail_settings"], &delivery) == nil && delivery.Sandbox.Enable
}

func TestGeneratedHostedEmailLoopback(t *testing.T) {
	fixture := selectedHostedMail(t)
	var requests, redirected atomic.Int32
	redirectTarget := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { redirected.Add(1) }))
	t.Cleanup(redirectTarget.Close)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		request := requests.Add(1)
		if r.Method != http.MethodPost || r.URL.Path != fixture.path || r.Header.Get("Authorization") != "Bearer "+hostedFixtureKey {
			t.Error("loopback request did not match the explicit credential, method or path")
		}
		var fields map[string]json.RawMessage
		if json.NewDecoder(r.Body).Decode(&fields) != nil || !fixture.matchesWireMessage(fields) {
			t.Error("loopback request did not contain the synthetic message")
		}
		if request == 2 {
			http.Redirect(w, r, redirectTarget.URL, http.StatusTemporaryRedirect)
			return
		}
		w.Header().Set("X-Message-Id", fixture.id)
		w.WriteHeader(fixture.status)
		if fixture.kind == "resend" {
			_, _ = w.Write([]byte(`{"id":"go-resend-message"}`))
		}
	}))
	t.Cleanup(server.Close)
	t.Setenv(fixture.setting, "go-unused-ambient-fixture")
	t.Setenv("RESEND_BASE_URL", redirectTarget.URL)
	t.Setenv("SENDGRID_BASE_URL", redirectTarget.URL)
	if _, err := fixture.loopbackTransport(server.URL, ""); err == nil || requests.Load() != 0 {
		t.Fatal("a loopback transport accepted a missing caller key")
	}
	if _, err := fixture.loopbackTransport("https://go-mail.example.invalid", hostedFixtureKey); err == nil {
		t.Fatal("the fixture accepted a non-loopback endpoint")
	}
	transport, err := fixture.loopbackTransport(server.URL, hostedFixtureKey)
	if err != nil {
		t.Fatal("could not register the isolated loopback transport")
	}
	message := emails.Message{
		From:    mail.Address{Address: hostedSender},
		To:      []mail.Address{{Address: hostedRecipient}},
		Subject: hostedSubject, Text: hostedBody,
	}
	result, err := transport.SendMail(t.Context(), message)
	if err != nil || result.MessageID != fixture.id || result.Response != strconv.Itoa(fixture.status) ||
		len(result.Accepted) != 1 || result.Accepted[0] != hostedRecipient {
		t.Fatal("the loopback transport did not report message acceptance")
	}
	if _, err := transport.SendMail(t.Context(), message); err == nil || requests.Load() != 2 || redirected.Load() != 0 {
		t.Fatal("the loopback transport accepted or followed a redirect")
	}
}
