package main

import (
	"context"
	"crypto/rand"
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

	consoletracking "github.com/molecule-dev/molecule/go/bonds/errortracking/console"
	sentrytracking "github.com/molecule-dev/molecule/go/bonds/errortracking/sentry"
	"github.com/molecule-dev/molecule/go/core/errortracking"
)

func TestGeneratedGoErrorTrackingBinding(t *testing.T) {
	mode := os.Getenv("GO_MLCL_ERROR_TRACKING_PROVIDER")
	if mode != "core" && mode != "console" && mode != "sentry" {
		t.Fatal("unknown error-tracking fixture mode")
	}
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-error-tracking-fixture.sqlite"))
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	t.Setenv("SENTRY_DSN", "https://go-synthetic-key@o123.ingest.us.sentry.io/17")
	t.Setenv("SENTRY_ENVIRONMENT", "go-sentry-fixture")
	t.Setenv("SENTRY_TRACES_SAMPLE_RATE", "0.25")
	if mode == "sentry" {
		tests := []struct {
			name, key, value string
		}{
			{"missing DSN", "SENTRY_DSN", ""},
			{"local endpoint", "SENTRY_DSN", "http://go-synthetic-key@127.0.0.1:1/17"},
			{"foreign endpoint", "SENTRY_DSN", "https://go-synthetic-key@o123.ingest.sentry.io.example.invalid/17"},
			{"embedded password", "SENTRY_DSN", "https://go-synthetic-key:go-synthetic-password@o123.ingest.sentry.io/17"},
			{"missing project ID", "SENTRY_DSN", "https://go-synthetic-key@o123.ingest.sentry.io/"},
			{"invalid sample rate", "SENTRY_TRACES_SAMPLE_RATE", "NaN"},
			{"invalid environment", "SENTRY_ENVIRONMENT", "go/invalid"},
		}
		for _, test := range tests {
			t.Run(test.name, func(t *testing.T) {
				t.Setenv(test.key, test.value)
				application, err := newApplication(t.Context())
				if err == nil {
					_ = application.Close()
					t.Fatal("Sentry startup accepted invalid deployment settings")
				}
				message := err.Error()
				if !strings.Contains(message, test.key) || strings.Contains(message, "go-synthetic-") {
					t.Fatal("Sentry startup did not return a safe configuration error")
				}
			})
		}
	}

	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated error-tracking fixture")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated error-tracking fixture")
		}
	})
	provider, found := errortracking.GetProvider(application.Registry())
	if mode == "core" {
		if found {
			t.Fatal("the error-tracking core selected an unrequested provider")
		}
		return
	}
	if !found {
		t.Fatal("the generated application did not bind the selected error tracker")
	}
	switch provider.(type) {
	case *consoletracking.Provider:
		if mode != "console" {
			t.Fatal("the generated application bound the wrong error tracker")
		}
		if id := provider.CaptureMessage(t.Context(), "go-console-fixture", errortracking.Info, errortracking.Context{}); id == "" {
			t.Fatal("the console tracker did not capture the synthetic message")
		}
	case *sentrytracking.Provider:
		if mode != "sentry" {
			t.Fatal("the generated application bound the wrong error tracker")
		}
	default:
		t.Fatal("the generated application bound an unexpected error tracker type")
	}
	// Never send an event from the generated cloud DSN. Its wire contract is tested separately on loopback.
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if id := provider.CaptureMessage(ctx, "go-canceled-fixture", errortracking.Info, errortracking.Context{}); id != "" {
		t.Fatal("the selected error tracker ignored cancellation")
	}
}

func TestGeneratedGoErrorTrackingSentryLoopback(t *testing.T) {
	if os.Getenv("GO_MLCL_ERROR_TRACKING_PROVIDER") != "sentry" {
		t.Skip("the Sentry transport is only checked in its own fixture")
	}
	const key = "go-sentry-loopback-key"
	var delivered, followed atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		followed.Add(1)
		w.WriteHeader(http.StatusAccepted)
	}))
	t.Cleanup(target.Close)
	ingest := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		payload, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		body := string(payload)
		if err != nil || r.Method != http.MethodPost || r.URL.Path != "/api/17/envelope/" ||
			!strings.Contains(r.Header.Get("X-Sentry-Auth"), "sentry_key="+key) ||
			!strings.Contains(body, `"environment":"go-sentry-loopback"`) ||
			strings.Contains(body, "go-must-not-leave-process") {
			t.Error("unexpected Sentry loopback envelope, auth or redaction")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		delivered.Add(1)
		if strings.Contains(body, `"message":"go-sentry-redirect"`) {
			http.Redirect(w, r, target.URL, http.StatusTemporaryRedirect)
			return
		}
		if !strings.Contains(body, `"message":"go-sentry-accepted"`) {
			t.Error("the Sentry envelope lost its synthetic message")
		}
		w.WriteHeader(http.StatusAccepted)
	}))
	t.Cleanup(ingest.Close)

	address, err := url.Parse(ingest.URL)
	if err != nil || !net.ParseIP(address.Hostname()).IsLoopback() {
		t.Fatal("could not initialize the loopback-only Sentry fixture")
	}
	address.User, address.Path = url.User(key), "/17"
	provider, err := sentrytracking.New(sentrytracking.Config{
		DSN: address.String(), Environment: "go-sentry-loopback", HTTPClient: ingest.Client(),
	})
	if err != nil {
		t.Fatal("could not start Sentry with the explicit synthetic fixture DSN")
	}
	for _, message := range []string{"go-sentry-accepted", "go-sentry-redirect"} {
		ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
		id := provider.CaptureMessage(ctx, message, errortracking.Info, errortracking.Context{
			Extra: map[string]any{"authorization": "go-must-not-leave-process"},
		})
		flushed := provider.Flush(ctx)
		cancel()
		if id == "" || !flushed {
			t.Fatal("Sentry did not capture and drain the synthetic event")
		}
	}
	if delivered.Load() != 2 || followed.Load() != 0 {
		t.Fatal("Sentry lost loopback events or followed a redirect")
	}
}
