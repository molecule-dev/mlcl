package main

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	hostedsummary "github.com/molecule-dev/molecule/go/bonds/aisummary/molecule"
	"github.com/molecule-dev/molecule/go/core/aisummary"
)

const summaryFixturePath = "/api/v1/services/summarization/summarize"
const summaryFixtureKey = "mk_go-summary-fixture"

type summaryRoundTripper func(*http.Request) (*http.Response, error)

func (roundTrip summaryRoundTripper) RoundTrip(r *http.Request) (*http.Response, error) {
	return roundTrip(r)
}

func TestGeneratedGoSummarization(t *testing.T) {
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "go-summary.sqlite"))
	mode := os.Getenv("GO_MLCL_SUMMARIZATION_MODE")
	if mode == "core" {
		t.Setenv("MOLECULE_API_KEY", "")
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("a core-only summarization scaffold could not start")
		}
		t.Cleanup(func() {
			if application.Close() != nil {
				t.Error("could not close the core application")
			}
		})
		if _, err := aisummary.RequireProvider(application.Registry()); !errors.Is(err, aisummary.ErrNoProvider) {
			t.Fatal("core-only selection unexpectedly registered a summarization provider")
		}
		return
	}
	if mode != "hosted" {
		t.Fatal("the summarization fixture requires an explicit selection")
	}

	var wireCalls atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		wireCalls.Add(1)
		var input aisummary.Input
		if r.Method != http.MethodPost || r.URL.Path != summaryFixturePath || r.URL.RawQuery != "" ||
			r.Header.Get("Authorization") != "Bearer "+summaryFixtureKey ||
			!strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") ||
			json.NewDecoder(r.Body).Decode(&input) != nil || input.Model != "" || input.Provider != "" {
			t.Error("the generated app changed the summary request contract")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		switch input.Text {
		case "go-summary-input":
			if input.Format != aisummary.Bullets || input.MaxWords != 7 || input.Focus != "go-summary-focus" {
				t.Error("the generated app changed the summary options")
			}
			_, _ = io.WriteString(w, `{"summary":"go-summary-output","withinCap":true,"attempts":1,"usage":{"inputTokens":10,"outputTokens":6}}`)
		case "go-summary-refused":
			w.Header().Set("Retry-After", "7")
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = io.WriteString(w, `{"errorKey":"broker.error.rateLimited","error":"`+summaryFixtureKey+`"}`)
		case "go-summary-redirect":
			http.Redirect(w, r, "/go-unexpected-summary-redirect", http.StatusTemporaryRedirect)
		default:
			t.Error("unexpected request to the summary fixture")
			w.WriteHeader(http.StatusBadRequest)
		}
	}))
	t.Cleanup(srv.Close)
	loopback, err := url.Parse(srv.URL)
	if err != nil {
		t.Fatal("could not parse the fixture endpoint")
	}
	previousTransport := http.DefaultTransport
	transport := new(http.Transport)
	t.Cleanup(transport.CloseIdleConnections)
	t.Cleanup(func() { http.DefaultTransport = previousTransport })
	http.DefaultTransport = summaryRoundTripper(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || request.URL.Host != "api.molecule.dev" ||
			request.URL.EscapedPath() != summaryFixturePath || request.URL.User != nil || request.URL.RawQuery != "" {
			t.Error("blocked an unexpected request outside the summary fixture")
			return nil, errors.New("the summary fixture blocked an outbound request")
		}
		rewritten := request.Clone(request.Context())
		rewritten.URL.Scheme, rewritten.URL.Host = loopback.Scheme, loopback.Host
		return transport.RoundTrip(rewritten)
	})
	// Generated apps must keep the hosted key scoped to the signed provider's canonical endpoint.
	t.Setenv("MOLECULE_SERVICES_URL", srv.URL+"/go-summary-untrusted")
	for _, value := range []string{"", "go invalid key"} {
		t.Setenv("MOLECULE_API_KEY", value)
		application, err := newApplication(t.Context())
		if application != nil {
			_ = application.Close()
		}
		if err == nil || !strings.Contains(err.Error(), "configure MOLECULE_API_KEY") {
			t.Fatal("the hosted summarization scaffold accepted a missing or malformed key")
		}
	}
	t.Setenv("MOLECULE_API_KEY", summaryFixtureKey)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("the hosted summarization scaffold could not start")
	}
	t.Cleanup(func() {
		if application.Close() != nil {
			t.Error("could not close the hosted application")
		}
	})
	provider, err := aisummary.RequireProvider(application.Registry())
	if err != nil || provider.Name() != "molecule" || wireCalls.Load() != 0 {
		t.Fatal("the hosted provider was unbound or called the service at startup")
	}
	if _, err := provider.Summarize(t.Context(), aisummary.Input{}); !errors.Is(err, aisummary.ErrInput) || wireCalls.Load() != 0 {
		t.Fatal("empty summary input reached the wire")
	}
	result, err := provider.Summarize(t.Context(), aisummary.Input{
		Text: "go-summary-input", Format: aisummary.Bullets, MaxWords: 7, Focus: "go-summary-focus",
		Provider: "go-ignored-provider", Model: "go-ignored-model",
	})
	if err != nil || result.Summary != "go-summary-output" || result.Attempts != 1 ||
		result.WithinCap == nil || !*result.WithinCap || result.Usage == nil ||
		result.Usage.InputTokens != 10 || result.Usage.OutputTokens != 6 {
		t.Fatal("the generated app lost the summary result or its usage fields")
	}
	_, err = provider.Summarize(t.Context(), aisummary.Input{Text: "go-summary-refused"})
	var refusal *hostedsummary.ServiceError
	if !errors.As(err, &refusal) || refusal.Status != http.StatusTooManyRequests ||
		refusal.Key != "broker.error.rateLimited" || refusal.RetryAfter == nil || *refusal.RetryAfter != 7*time.Second ||
		strings.Contains(err.Error(), summaryFixtureKey) {
		t.Fatal("the summary service error lost its stable fields or redaction")
	}
	_, err = provider.Summarize(t.Context(), aisummary.Input{Text: "go-summary-redirect"})
	var redirect *hostedsummary.ServiceError
	if !errors.As(err, &redirect) || redirect.Status != http.StatusTemporaryRedirect || wireCalls.Load() != 3 {
		t.Fatal("the generated summary app did not refuse the redirect")
	}
}
