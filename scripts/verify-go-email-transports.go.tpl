package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"html"
	"io"
	"io/fs"
	"mime"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/mail"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/emails"
)

const (
	emailProbeFrom     = "go-email-sender@example.invalid"
	emailProbeTo       = "go-email-recipient@example.invalid"
	emailProbeUnknown  = "go-email-unknown@example.invalid"
	emailProbeOrigin   = "http://127.0.0.1:43179"
	emailProbePassword = "go-email-fixture-password-2026"
)

var emailProbeCredential = regexp.MustCompile(`\b[0-9a-f]{64}\b`)
var emailProbeLink = regexp.MustCompile(`https?://[^\s<>"']+`)

type sendmailProbe struct {
	program, args, body, calls string
}

func TestGeneratedEmailTransport(t *testing.T) {
	mode := os.Getenv("GO_MLCL_EMAIL_TRANSPORT_MODE")
	if mode == "" {
		t.Skip("email transport verifier mode was not set")
	}
	for _, key := range []string{"MOLECULE_ACTIVITY_URL", "MOLECULE_VAULT_TOKEN", "MOLECULE_APP_ID", "MOLECULE_ACTIVITY_MODE"} {
		t.Setenv(key, "")
	}
	t.Setenv("JWT_SECRET", strings.Repeat("go-email-fixture", 3))
	t.Setenv("CORS_ORIGINS", "")
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	t.Setenv("EMAIL_FROM", "Go Email Fixture <"+emailProbeFrom+">")
	t.Setenv("APP_ORIGIN", emailProbeOrigin)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-email-transports.sqlite"))
	fixture := prepareSendmailProbe(t)
	ctx, cancel := context.WithTimeout(t.Context(), 15*time.Second)
	defer cancel()
	switch mode {
	case "capture":
		verifyGeneratedEmailCapture(t, ctx, fixture)
	case "sendmail":
		verifyGeneratedSendmail(t, ctx, fixture)
	default:
		t.Fatal("unknown generated email transport verifier mode")
	}
}

func prepareSendmailProbe(t *testing.T) sendmailProbe {
	t.Helper()
	root := t.TempDir()
	fixture := sendmailProbe{filepath.Join(root, "go-fake-sendmail"), filepath.Join(root, "go-argv"),
		filepath.Join(root, "go-mime"), filepath.Join(root, "go-invocations")}
	const command = `#!/bin/sh
set -eu
umask 077
printf '%s\n' called >> "$GO_EMAIL_PROBE_CALLS"
printf '%s\n' "$@" > "$GO_EMAIL_PROBE_ARGS"
cat > "$GO_EMAIL_PROBE_BODY"
`
	if err := os.WriteFile(fixture.program, []byte(command), 0700); err != nil {
		t.Fatal("could not prepare the isolated fake sendmail executable")
	}
	t.Setenv("SENDMAIL_PATH", fixture.program)
	t.Setenv("GO_EMAIL_PROBE_ARGS", fixture.args)
	t.Setenv("GO_EMAIL_PROBE_BODY", fixture.body)
	t.Setenv("GO_EMAIL_PROBE_CALLS", fixture.calls)
	return fixture
}

func verifyGeneratedEmailCapture(t *testing.T, ctx context.Context, fixture sendmailProbe) {
	t.Helper()
	t.Setenv("EMAIL_FROM", "") // The capture-only default must be usable without a sender setting.
	t.Setenv("LOG_LEVEL", "info")
	logPath := filepath.Join(t.TempDir(), "go-capture-activity.log")
	privateLog, err := os.OpenFile(logPath, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		t.Fatal("could not prepare a private capture log")
	}
	stderr := os.Stderr
	os.Stderr = privateLog
	defer func() {
		os.Stderr = stderr
		_ = privateLog.Close()
	}()
	application, err := newApplication(ctx)
	if err != nil {
		t.Fatal("the capture-only email app did not start")
	}
	defer func() { _ = application.Close() }()
	if _, err := emails.GetTransport(application.Registry()); err != nil {
		t.Fatal("the generated app did not register its capture transport")
	}
	beginEmailProbeRecovery(t, ctx, application)
	if log := readEmailProbeFile(t, logPath); strings.Contains(string(log), "[activity] email") {
		t.Fatal("signup or unknown recovery unexpectedly recorded an email")
	}
	finishEmailProbeRecovery(t, ctx, application)
	log := string(readEmailProbeFile(t, logPath))
	if strings.Count(log, "[activity] email captured") != 1 || !strings.Contains(log, "captured-") ||
		strings.Contains(log, "[activity] email sent") || strings.Contains(log, "[activity] email failed") ||
		strings.Contains(log, emailProbeTo) || strings.Contains(log, emailProbeUnknown) || strings.Contains(log, emailProbeOrigin) ||
		strings.Contains(log, "reset-password") || strings.Contains(log, "Reset your") || emailProbeCredential.MatchString(log) {
		t.Fatal("capture did not report one metadata-only email event")
	}
	assertSendmailProbeUntouched(t, fixture)
}

func verifyGeneratedSendmail(t *testing.T, ctx context.Context, fixture sendmailProbe) {
	t.Helper()
	for _, tc := range []struct{ name, key, value string }{
		{"unavailable executable", "SENDMAIL_PATH", filepath.Join(t.TempDir(), "go-unavailable-sendmail")},
		{"relative executable", "SENDMAIL_PATH", "go-relative-sendmail"},
		{"invalid sender", "EMAIL_FROM", "go-invalid-sender"},
		{"remote plaintext origin", "APP_ORIGIN", "http://go-fixture.example.invalid"},
		{"origin with fragment", "APP_ORIGIN", "https://go-fixture.example.invalid/#"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv(tc.key, tc.value)
			application, err := newApplication(ctx)
			if err == nil {
				_ = application.Close()
				t.Fatal("the sendmail app accepted an invalid setting")
			}
			if !strings.Contains(err.Error(), tc.key) || strings.Contains(err.Error(), tc.value) {
				t.Fatal("sendmail startup did not report its setting safely")
			}
			assertSendmailProbeUntouched(t, fixture)
		})
	}
	application, err := newApplication(ctx)
	if err != nil {
		t.Fatal("the generated sendmail app did not start with the fake executable")
	}
	defer func() { _ = application.Close() }()
	transport, err := emails.GetTransport(application.Registry())
	if err != nil {
		t.Fatal("the generated app did not register its sendmail transport")
	}
	assertSendmailProbeUntouched(t, fixture)
	beginEmailProbeRecovery(t, ctx, application)
	assertSendmailProbeUntouched(t, fixture)
	finishEmailProbeRecovery(t, ctx, application)
	assertSendmailProbeEnvelope(t, fixture, emailProbeTo)
	verifySendmailProbeRecoveryMIME(t, readEmailProbeFile(t, fixture.body))
	if strings.Count(string(readEmailProbeFile(t, fixture.calls)), "called\n") != 1 {
		t.Fatal("password recovery did not invoke exactly one sendmail process")
	}

	const copyAddress, blindAddress = "go-email-copy@example.invalid", "go-email-blind@example.invalid"
	message := emails.Message{From: mail.Address{Address: emailProbeFrom}, To: []mail.Address{{Address: emailProbeTo}},
		CC: []mail.Address{{Address: copyAddress}}, BCC: []mail.Address{{Address: blindAddress}},
		Subject: "go-email-envelope-fixture", Text: "go-email-body-fixture"}
	result, err := transport.SendMail(ctx, message)
	if err != nil || result.MessageID == "" || result.Response != "Messages queued for delivery" ||
		!slices.Equal(result.Accepted, []string{emailProbeTo, copyAddress, blindAddress}) || len(result.Rejected) != 0 {
		t.Fatal("sendmail registry transport did not preserve its full accepted envelope")
	}
	assertSendmailProbeEnvelope(t, fixture, emailProbeTo, copyAddress, blindAddress)
	raw := readEmailProbeFile(t, fixture.body)
	mimeMessage := readEmailProbeMIME(t, raw)
	if mimeMessage.Header.Get("Cc") == "" || mimeMessage.Header.Get("Bcc") != "" || bytes.Contains(raw, []byte(blindAddress)) ||
		strings.Count(string(readEmailProbeFile(t, fixture.calls)), "called\n") != 2 {
		t.Fatal("sendmail did not keep the blind-copy address private")
	}
}

func beginEmailProbeRecovery(t *testing.T, ctx context.Context, app http.Handler) {
	t.Helper()
	postEmailProbe(t, ctx, app, "/api/users", map[string]string{
		"username": "go-email-transport-fixture", "email": emailProbeTo, "password": emailProbePassword,
	}, http.StatusCreated)
	verifyEmailProbeRecoveryResponse(t, postEmailProbe(t, ctx, app, "/api/users/forgot-password", map[string]string{
		"email": emailProbeUnknown,
	}, http.StatusOK))
}

func finishEmailProbeRecovery(t *testing.T, ctx context.Context, app http.Handler) {
	t.Helper()
	verifyEmailProbeRecoveryResponse(t, postEmailProbe(t, ctx, app, "/api/users/forgot-password", map[string]string{
		"email": emailProbeTo,
	}, http.StatusOK))
}

func postEmailProbe(t *testing.T, ctx context.Context, app http.Handler, path string, body map[string]string, status int) []byte {
	t.Helper()
	data, err := json.Marshal(body)
	if err != nil {
		t.Fatal("could not encode the email fixture request")
	}
	req := httptest.NewRequestWithContext(ctx, http.MethodPost, path, bytes.NewReader(data))
	req.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	app.ServeHTTP(response, req)
	if response.Code != status {
		t.Fatalf("email fixture route returned %d, expected %d", response.Code, status)
	}
	return response.Body.Bytes()
}

func verifyEmailProbeRecoveryResponse(t *testing.T, body []byte) {
	t.Helper()
	var fields map[string]bool
	if json.Unmarshal(body, &fields) != nil || len(fields) != 1 || !fields["success"] {
		t.Fatal("password recovery did not return its non-enumerating response")
	}
}

func verifySendmailProbeRecoveryMIME(t *testing.T, raw []byte) {
	t.Helper()
	message := readEmailProbeMIME(t, raw)
	from, fromErr := mail.ParseAddress(message.Header.Get("From"))
	to, toErr := mail.ParseAddressList(message.Header.Get("To"))
	subject, subjectErr := new(mime.WordDecoder).DecodeHeader(message.Header.Get("Subject"))
	if fromErr != nil || from.Address != emailProbeFrom || from.Name != "Go Email Fixture" || toErr != nil || len(to) != 1 ||
		to[0].Address != emailProbeTo || subjectErr != nil || !strings.Contains(strings.ToLower(subject), "password") ||
		message.Header.Get("Message-ID") == "" || message.Header.Get("Bcc") != "" {
		t.Fatal("sendmail recovery MIME did not preserve its expected headers")
	}
	kind, parameters, err := mime.ParseMediaType(message.Header.Get("Content-Type"))
	if err != nil || kind != "multipart/alternative" || parameters["boundary"] == "" {
		t.Fatal("sendmail recovery MIME omitted its alternative body parts")
	}
	reader := multipart.NewReader(message.Body, parameters["boundary"])
	var tokens []string
	for _, expected := range []string{"text/plain", "text/html"} {
		part, err := reader.NextPart()
		if err != nil {
			t.Fatal("sendmail recovery MIME omitted a body part")
		}
		media, _, mediaErr := mime.ParseMediaType(part.Header.Get("Content-Type"))
		text, readErr := io.ReadAll(io.LimitReader(part, 64<<10))
		_ = part.Close()
		if mediaErr != nil || media != expected || readErr != nil {
			t.Fatal("sendmail recovery MIME contained the wrong body part")
		}
		link := emailProbeLink.FindString(html.UnescapeString(string(text)))
		target, err := url.Parse(link)
		if err != nil || target.Scheme+"://"+target.Host != emailProbeOrigin || target.Path != "/reset-password" ||
			target.Query().Get("email") != emailProbeTo || !emailProbeCredential.MatchString(target.Query().Get("token")) || len(target.Query().Get("token")) != 64 {
			t.Fatal("sendmail recovery MIME contained an invalid scoped reset link")
		}
		tokens = append(tokens, target.Query().Get("token"))
	}
	if _, err := reader.NextPart(); err != io.EOF || tokens[0] != tokens[1] {
		t.Fatal("sendmail recovery MIME alternatives did not carry the same reset credential")
	}
}

func assertSendmailProbeUntouched(t *testing.T, fixture sendmailProbe) {
	t.Helper()
	for _, path := range []string{fixture.args, fixture.body, fixture.calls} {
		if _, err := os.Stat(path); !errors.Is(err, fs.ErrNotExist) {
			t.Fatal("the fake sendmail executable ran unexpectedly")
		}
	}
}

func assertSendmailProbeEnvelope(t *testing.T, fixture sendmailProbe, recipients ...string) {
	t.Helper()
	got := strings.Split(strings.TrimSuffix(string(readEmailProbeFile(t, fixture.args)), "\n"), "\n")
	want := append([]string{"-i", "-f", emailProbeFrom, "--"}, recipients...)
	if !slices.Equal(got, want) {
		t.Fatal("sendmail did not preserve the scoped envelope arguments")
	}
}

func readEmailProbeMIME(t *testing.T, raw []byte) *mail.Message {
	t.Helper()
	message, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil || bytes.Contains(raw, []byte("\r")) {
		t.Fatal("the fake sendmail executable did not receive Unix-line-ending MIME")
	}
	return message
}

func readEmailProbeFile(t *testing.T, path string) []byte {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal("could not read an isolated email fixture result")
	}
	return data
}
