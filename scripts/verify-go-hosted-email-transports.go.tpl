package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime/quotedprintable"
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

	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/molecule-dev/molecule/go/bonds/emails/mailgun"
	"github.com/molecule-dev/molecule/go/bonds/emails/resend"
	"github.com/molecule-dev/molecule/go/bonds/emails/sendgrid"
	"github.com/molecule-dev/molecule/go/bonds/emails/ses"
	"github.com/molecule-dev/molecule/go/core/emails"
)

const (
	hostedFixtureKey = "go-hosted-email-fixture"
	hostedSender     = "go-sender@example.invalid"
	hostedRecipient  = "go-recipient@example.invalid"
	hostedSubject    = "go-mail-subject"
	hostedBody       = "go-mail-body"
	mailgunDomain    = "go-mail.example.invalid"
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
	case "mailgun":
		return hostedMailFixture{"mailgun", "MAILGUN_API_KEY", "/v3/" + mailgunDomain + "/messages", "go-mailgun-message", http.StatusOK}
	case "ses":
		return hostedMailFixture{"ses", "AWS_SES_REGION", "/v2/email/outbound-emails", "<go-ses-message@us-east-1.amazonses.com>", http.StatusOK}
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
	type configCase struct{ label, name, value, fragment string }
	cases := []configCase{
		{"invalid sender", "EMAIL_FROM", "go-not-an-email", "valid email sender"},
		{"unsafe reset origin", "APP_ORIGIN", "http://go-reset.example.invalid", "HTTPS or loopback HTTP origin"},
	}
	if fixture.kind == "ses" {
		t.Setenv("AWS_SES_REGION", "us-east-1")
		cases = append(cases,
			configCase{"invalid region", "AWS_SES_REGION", "go/invalid-region", "AWS credential chain"},
			configCase{"custom endpoint", "AWS_SES_ENDPOINT", "https://go-host.example.invalid", "regional Amazon SES endpoint"},
		)
	} else {
		t.Setenv(fixture.setting, hostedFixtureKey)
		cases = append(cases,
			configCase{"missing key", fixture.setting, "", "server-side email API key"},
			configCase{"invalid key", fixture.setting, "go-malformed email key", "single API credential"},
		)
	}
	if fixture.kind == "mailgun" {
		t.Setenv("MAILGUN_DOMAIN", mailgunDomain)
		t.Setenv("MAILGUN_API_HOST", "https://api.eu.mailgun.net")
		cases = append(cases,
			configCase{"missing domain", "MAILGUN_DOMAIN", "", "verified sending domain"},
			configCase{"invalid domain", "MAILGUN_DOMAIN", "go-invalid/domain", "valid sending domain"},
			configCase{"redirect host", "MAILGUN_API_HOST", "https://go-host.example.invalid", "official Mailgun hostname"},
			configCase{"invalid sandbox selection", "MAILGUN_TEST_MODE", "go-invalid-mode", "must be a boolean"},
		)
	}
	for _, tc := range cases {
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
	case *mailgun.Provider:
		if fixture.kind == "mailgun" {
			return
		}
	case *ses.Provider:
		if fixture.kind == "ses" {
			return
		}
	}
	t.Fatal("the generated server registered the wrong email transport")
}

func (fixture hostedMailFixture) loopbackTransport(ctx context.Context, base, key string) (emails.Transport, error) {
	if key == "" {
		return nil, errors.New("the email fixture requires a synthetic key")
	}
	target, err := url.Parse(base)
	if err != nil || target.Scheme != "http" || target.User != nil || target.Path != "" ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" || !net.ParseIP(target.Hostname()).IsLoopback() {
		return nil, errors.New("the email fixture requires a literal HTTP loopback origin")
	}
	if fixture.kind == "resend" {
		return resend.New(resend.Config{APIKey: key, BaseURL: base})
	}
	if fixture.kind == "mailgun" {
		return mailgun.New(mailgun.Config{APIKey: key, BaseURL: base, Domain: mailgunDomain, Sandbox: true})
	}
	if fixture.kind == "ses" {
		return ses.Open(ctx, ses.Config{Endpoint: base, Region: "us-east-1",
			Credentials: credentials.NewStaticCredentialsProvider(key, "go-ses-wire-fixture", "")})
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

func (fixture hostedMailFixture) matchesRequest(r *http.Request) bool {
	if r.Method != http.MethodPost || r.URL.Path != fixture.path {
		return false
	}
	if fixture.kind == "ses" {
		return matchesSESRequest(r)
	}
	if fixture.kind == "mailgun" {
		user, password, ok := r.BasicAuth()
		if !ok || user != "api" || password != hostedFixtureKey || r.ParseMultipartForm(1<<20) != nil {
			return false
		}
		defer r.MultipartForm.RemoveAll()
		from, fromErr := mail.ParseAddress(r.FormValue("from"))
		to, toErr := mail.ParseAddress(r.FormValue("to"))
		return fromErr == nil && from.Address == hostedSender && toErr == nil && to.Address == hostedRecipient &&
			r.FormValue("subject") == hostedSubject && r.FormValue("text") == hostedBody && r.FormValue("o:testmode") == "yes"
	}
	var fields map[string]json.RawMessage
	return r.Header.Get("Authorization") == "Bearer "+hostedFixtureKey &&
		json.NewDecoder(r.Body).Decode(&fields) == nil && fixture.matchesWireMessage(fields)
}

func matchesSESRequest(r *http.Request) bool {
	if auth := r.Header.Get("Authorization"); !strings.HasPrefix(auth, "AWS4-HMAC-SHA256 Credential="+hostedFixtureKey+"/") ||
		!strings.Contains(auth, "/us-east-1/ses/aws4_request") {
		return false
	}
	var input struct {
		Destination struct{ ToAddresses []string }
		Content     struct{ Raw struct{ Data []byte } }
	}
	if json.NewDecoder(r.Body).Decode(&input) != nil || len(input.Destination.ToAddresses) != 1 ||
		input.Destination.ToAddresses[0] != hostedRecipient {
		return false
	}
	message, err := mail.ReadMessage(bytes.NewReader(input.Content.Raw.Data))
	if err != nil || message.Header.Get("Subject") != hostedSubject {
		return false
	}
	from, err := mail.ParseAddress(message.Header.Get("From"))
	if err != nil || from.Address != hostedSender {
		return false
	}
	var body io.Reader = message.Body
	if message.Header.Get("Content-Transfer-Encoding") == "quoted-printable" {
		body = quotedprintable.NewReader(body)
	}
	data, err := io.ReadAll(body)
	return err == nil && strings.TrimSpace(string(data)) == hostedBody
}

func TestGeneratedHostedEmailLoopback(t *testing.T) {
	fixture := selectedHostedMail(t)
	var requests, redirected atomic.Int32
	redirectTarget := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { redirected.Add(1) }))
	t.Cleanup(redirectTarget.Close)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		request := requests.Add(1)
		if !fixture.matchesRequest(r) {
			t.Error("loopback request did not match the explicit credential, endpoint, or synthetic message")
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
		if fixture.kind == "mailgun" {
			_, _ = w.Write([]byte(`{"id":"go-mailgun-message","message":"Queued"}`))
		}
		if fixture.kind == "ses" {
			_, _ = w.Write([]byte(`{"MessageId":"go-ses-message"}`))
		}
	}))
	t.Cleanup(server.Close)
	if fixture.kind != "ses" {
		t.Setenv(fixture.setting, "go-unused-ambient-fixture")
	}
	t.Setenv("RESEND_BASE_URL", redirectTarget.URL)
	t.Setenv("SENDGRID_BASE_URL", redirectTarget.URL)
	if _, err := fixture.loopbackTransport(t.Context(), server.URL, ""); err == nil || requests.Load() != 0 {
		t.Fatal("a loopback transport accepted a missing caller key")
	}
	if _, err := fixture.loopbackTransport(t.Context(), "https://go-mail.example.invalid", hostedFixtureKey); err == nil {
		t.Fatal("the fixture accepted a non-loopback endpoint")
	}
	transport, err := fixture.loopbackTransport(t.Context(), server.URL, hostedFixtureKey)
	if err != nil {
		t.Fatal("could not register the isolated loopback transport")
	}
	message := emails.Message{
		From:    mail.Address{Address: hostedSender},
		To:      []mail.Address{{Address: hostedRecipient}},
		Subject: hostedSubject, Text: hostedBody,
	}
	result, err := transport.SendMail(t.Context(), message)
	response := strconv.Itoa(fixture.status)
	if fixture.kind == "mailgun" {
		response = "Queued"
	} else if fixture.kind == "ses" {
		response = "go-ses-message"
	}
	if err != nil || result.MessageID != fixture.id || result.Response != response ||
		len(result.Accepted) != 1 || result.Accepted[0] != hostedRecipient {
		t.Fatal("the loopback transport did not report message acceptance")
	}
	if _, err := transport.SendMail(t.Context(), message); err == nil || requests.Load() != 2 || redirected.Load() != 0 {
		t.Fatal("the loopback transport accepted or followed a redirect")
	}
}
