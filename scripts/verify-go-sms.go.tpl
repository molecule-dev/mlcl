package main

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/bonds/sms/twilio"
	"github.com/molecule-dev/molecule/go/bonds/sms/vonage"
	"github.com/molecule-dev/molecule/go/core/sms"
)

const (
	smsFixtureAccountSID = "go-twilio-loopback-account"
	smsFixtureTwilioAuth = "go-sms-twilio-fixture-auth"
	smsFixtureVonageKey  = "go-sms-vonage-fixture-key"
	smsFixtureVonageAuth = "go-sms-vonage-fixture-auth"
	smsFixtureTwilioFrom = "+12025550101"
	smsFixtureVonageFrom = "GoSMS"
	smsFixtureRecipient  = "+12025550102"
	smsFixtureMessage    = "go-sms-fixture-message"
	smsFixtureReceipt    = "go-sms-fixture-receipt"
)

func selectedSMSFixture(t *testing.T) string {
	t.Helper()
	kind := os.Getenv("GO_MLCL_SMS_PROVIDER")
	switch kind {
	case "core", "twilio", "vonage":
		return kind
	default:
		t.Fatal("select an SMS fixture provider")
		return ""
	}
}

// fixtureSID supplies the generated application's format check. The settings
// fixture only constructs the application, and delivery is tested on loopback.
func fixtureSID(prefix string) string {
	var value [16]byte
	rand.Read(value[:])
	return prefix + hex.EncodeToString(value[:])
}

func TestGeneratedSMSConfig(t *testing.T) {
	kind := selectedSMSFixture(t)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-sms.sqlite"))
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	t.Setenv("TWILIO_ACCOUNT_SID", fixtureSID("AC"))
	t.Setenv("TWILIO_AUTH_TOKEN", smsFixtureTwilioAuth)
	t.Setenv("TWILIO_FROM_NUMBER", smsFixtureTwilioFrom)
	t.Setenv("TWILIO_MESSAGING_SERVICE_SID", "")
	t.Setenv("VONAGE_API_KEY", smsFixtureVonageKey)
	t.Setenv("VONAGE_API_SECRET", smsFixtureVonageAuth)
	t.Setenv("VONAGE_FROM_NUMBER", smsFixtureVonageFrom)

	type invalidSetting struct{ name, value string }
	var invalid []invalidSetting
	switch kind {
	case "twilio":
		invalid = []invalidSetting{
			{"TWILIO_ACCOUNT_SID", ""},
			{"TWILIO_ACCOUNT_SID", "go-invalid-account"},
			{"TWILIO_AUTH_TOKEN", ""},
			{"TWILIO_AUTH_TOKEN", "go-invalid\tcredential"},
			{"TWILIO_FROM_NUMBER", ""},
			{"TWILIO_FROM_NUMBER", "go/invalid-sender"},
			{"TWILIO_MESSAGING_SERVICE_SID", "go-invalid-service"},
		}
	case "vonage":
		invalid = []invalidSetting{
			{"VONAGE_API_KEY", ""},
			{"VONAGE_API_KEY", "go-invalid key"},
			{"VONAGE_API_SECRET", ""},
			{"VONAGE_API_SECRET", "go-invalid\nsecret"},
			{"VONAGE_FROM_NUMBER", ""},
			{"VONAGE_FROM_NUMBER", "go/invalid-sender"},
		}
	}
	for _, setting := range invalid {
		t.Run(setting.name, func(t *testing.T) {
			t.Setenv(setting.name, setting.value)
			application, err := newApplication(t.Context())
			if err == nil {
				_ = application.Close()
				t.Fatal("the generated server accepted an invalid SMS setting")
			}
			if !strings.Contains(err.Error(), setting.name) ||
				(setting.value != "" && strings.Contains(err.Error(), setting.value)) {
				t.Fatal("SMS startup error did not identify the setting safely")
			}
		})
	}

	assertBinding := func(t *testing.T) {
		t.Helper()
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("could not start the generated SMS fixture")
		}
		defer func() { _ = application.Close() }()
		provider, err := sms.GetProvider(application.Registry())
		if kind == "core" {
			if !errors.Is(err, sms.ErrUnbonded) {
				t.Fatal("selecting only SMS core bonded a delivery provider")
			}
			return
		}
		if err != nil {
			t.Fatal("the generated server did not bond the selected SMS provider")
		}
		_, isTwilio := provider.(*twilio.Provider)
		_, isVonage := provider.(*vonage.Provider)
		if (kind == "twilio" && !isTwilio) || (kind == "vonage" && !isVonage) {
			t.Fatal("the generated server bonded the wrong SMS provider")
		}
	}
	assertBinding(t)
	if kind == "twilio" {
		t.Run("messaging service only", func(t *testing.T) {
			t.Setenv("TWILIO_FROM_NUMBER", "")
			t.Setenv("TWILIO_MESSAGING_SERVICE_SID", fixtureSID("MG"))
			assertBinding(t)
		})
	}
}

func loopbackSMSProvider(kind, endpoint, key, secret string) (sms.Provider, error) {
	if strings.TrimSpace(key) == "" || strings.TrimSpace(secret) == "" {
		return nil, errors.New("SMS fixture requires explicit credentials")
	}
	target, err := url.Parse(endpoint)
	if err != nil || target.Scheme != "http" || target.User != nil || target.Path != "" ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" ||
		target.Port() == "" || !net.ParseIP(target.Hostname()).IsLoopback() {
		return nil, errors.New("SMS fixture requires a literal HTTP loopback origin")
	}
	switch kind {
	case "twilio":
		return twilio.New(twilio.Config{AccountSID: key, AuthToken: secret, DefaultFrom: smsFixtureTwilioFrom, BaseURL: endpoint})
	case "vonage":
		return vonage.New(vonage.Config{APIKey: key, APISecret: secret, DefaultFrom: smsFixtureVonageFrom, BaseURL: endpoint})
	default:
		return nil, errors.New("SMS fixture requires a delivery provider")
	}
}

func TestGeneratedSMSLoopback(t *testing.T) {
	kind := selectedSMSFixture(t)
	if kind == "core" {
		t.Skip("the SMS core fixture has no delivery provider")
	}
	key, secret, path := smsFixtureVonageKey, smsFixtureVonageAuth, "/sms/json"
	fromField, toField, textField, from := "from", "to", "text", smsFixtureVonageFrom
	t.Setenv("VONAGE_API_KEY", "go-sms-unused-vonage-key")
	t.Setenv("VONAGE_API_SECRET", "go-sms-unused-vonage-secret")
	t.Setenv("VONAGE_FROM_NUMBER", "GoUnused")
	if kind == "twilio" {
		key, secret, path = smsFixtureAccountSID, smsFixtureTwilioAuth, "/2010-04-01/Accounts/"+smsFixtureAccountSID+"/Messages.json"
		fromField, toField, textField, from = "From", "To", "Body", smsFixtureTwilioFrom
		t.Setenv("TWILIO_ACCOUNT_SID", "go-unused-twilio-account")
		t.Setenv("TWILIO_AUTH_TOKEN", "go-sms-unused-twilio-token")
		t.Setenv("TWILIO_FROM_NUMBER", "+12025550103")
		t.Setenv("TWILIO_MESSAGING_SERVICE_SID", "")
	}

	var posted, polled, followed atomic.Int32
	redirectTarget := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		followed.Add(1)
		w.WriteHeader(http.StatusAccepted)
	}))
	t.Cleanup(redirectTarget.Close)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.RawQuery != "" {
			t.Error("SMS loopback request used unexpected query parameters")
		}
		if kind == "twilio" {
			id, password, ok := r.BasicAuth()
			if !ok || id != key || password != secret {
				t.Error("Twilio loopback request did not use the explicit credentials")
			}
			if r.Method == http.MethodGet && r.URL.Path == strings.TrimSuffix(path, ".json")+"/"+smsFixtureReceipt+".json" {
				polled.Add(1)
				_, _ = io.WriteString(w, `{"sid":"go-sms-fixture-receipt","status":"delivered","date_updated":"Mon, 07 Dec 2026 10:00:00 GMT"}`)
				return
			}
		}
		if r.Method != http.MethodPost || r.URL.Path != path ||
			r.Header.Get("Content-Type") != "application/x-www-form-urlencoded" || r.ParseForm() != nil {
			t.Error("SMS loopback request did not match the documented POST form")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if (kind == "vonage" && (r.PostForm.Get("api_key") != key || r.PostForm.Get("api_secret") != secret)) ||
			r.PostForm.Get(fromField) != from || r.PostForm.Get(toField) != smsFixtureRecipient || r.PostForm.Get(textField) != smsFixtureMessage {
			t.Error("SMS loopback request did not match the explicit credential or synthetic message")
		}
		if posted.Add(1) == 2 {
			http.Redirect(w, r, redirectTarget.URL, http.StatusTemporaryRedirect)
			return
		}
		if kind == "twilio" {
			w.WriteHeader(http.StatusCreated)
			_, _ = io.WriteString(w, `{"sid":"go-sms-fixture-receipt","status":"queued"}`)
			return
		}
		_, _ = io.WriteString(w, `{"messages":[{"message-id":"go-sms-fixture-receipt","status":"0"}]}`)
	}))
	t.Cleanup(server.Close)
	if _, err := loopbackSMSProvider(kind, server.URL, "", secret); err == nil {
		t.Fatal("SMS loopback adapter accepted a missing explicit key")
	}
	if _, err := loopbackSMSProvider(kind, server.URL, key, ""); err == nil {
		t.Fatal("SMS loopback adapter accepted a missing explicit secret")
	}
	if _, err := loopbackSMSProvider(kind, "http://go-sms.example.invalid:1234", key, secret); err == nil {
		t.Fatal("SMS loopback adapter accepted a non-loopback endpoint")
	}
	provider, err := loopbackSMSProvider(kind, server.URL, key, secret)
	if err != nil {
		t.Fatal("could not construct the isolated SMS transport")
	}
	result, err := provider.Send(t.Context(), smsFixtureRecipient, smsFixtureMessage, sms.Options{})
	if err != nil || result.ID != smsFixtureReceipt || result.To != smsFixtureRecipient || result.Status != sms.Queued || posted.Load() != 1 {
		t.Fatal("the SMS loopback transport did not report message acceptance")
	}
	status, err := provider.GetStatus(t.Context(), smsFixtureReceipt)
	if kind == "twilio" {
		deliveredAt := time.Date(2026, time.December, 7, 10, 0, 0, 0, time.UTC)
		if err != nil || status.ID != smsFixtureReceipt || status.Status != sms.Delivered || !status.DeliveredAt.Equal(deliveredAt) || polled.Load() != 1 {
			t.Fatal("Twilio status did not report the expected delivery")
		}
	} else if !errors.Is(err, sms.ErrStatusPolling) || polled.Load() != 0 || posted.Load() != 1 {
		t.Fatal("Vonage status did not refuse unsupported polling locally")
	}
	if _, err := provider.Send(t.Context(), smsFixtureRecipient, smsFixtureMessage, sms.Options{}); err == nil ||
		strings.Contains(err.Error(), secret) || posted.Load() != 2 || followed.Load() != 0 {
		t.Fatal("the SMS loopback transport followed a redirect, retried, or exposed a credential")
	}
}
