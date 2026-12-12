package main

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/core/websearch"
)

type webSearchFixtureTransport func(*http.Request) (*http.Response, error)

func (transport webSearchFixtureTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

func TestWebSearchProvider(t *testing.T) {
	mode := os.Getenv("GO_MLCL_WEB_SEARCH_MODE")
	if mode == "" {
		t.Skip("web search verifier mode was not set")
	}
	for _, key := range []string{"BRAVE_SEARCH_API_KEY", "MOLECULE_API_KEY"} {
		t.Setenv(key, "")
	}
	if mode == "core" {
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("core-only app did not start")
		}
		t.Cleanup(func() { _ = application.Close() })
		if _, err := websearch.RequireProvider(application.Registry()); !errors.Is(err, websearch.ErrUnbonded) {
			t.Fatal("core-only app installed a web search provider")
		}
		return
	}

	keyName, host, path := "BRAVE_SEARCH_API_KEY", "api.search.brave.com", "/res/v1/web/search"
	if mode == "molecule" {
		keyName, host, path = "MOLECULE_API_KEY", "api.molecule.dev", "/api/v1/services/web-search/search"
	}
	t.Setenv("BRAVE_SEARCH_BASE_URL", "http://127.0.0.1:1")
	t.Setenv("MOLECULE_SERVICES_URL", "http://127.0.0.1:1")
	for _, invalid := range []string{"", "go-invalid fixture"} {
		t.Setenv(keyName, invalid)
		if application, err := newApplication(t.Context()); err == nil {
			_ = application.Close()
			t.Fatal("web search startup accepted a missing or malformed key")
		} else if !strings.Contains(err.Error(), keyName) || invalid != "" && strings.Contains(err.Error(), invalid) {
			t.Fatal("web search startup error did not identify the key safely")
		}
	}
	token := "go-search-fixture-" + mode
	t.Setenv(keyName, token)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("web search app did not start")
	}
	t.Cleanup(func() { _ = application.Close() })
	provider, err := websearch.RequireProvider(application.Registry())
	if err != nil || provider.Name() != mode {
		t.Fatal("web search provider was not registered in the application")
	}
	definitions := application.Secrets().Definitions([]string{keyName})
	if len(definitions) != 1 || definitions[0].Required == nil || !*definitions[0].Required {
		t.Fatal("registration did not declare the selected server-side credential")
	}

	var requests, unexpectedOrigins atomic.Int32
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		query := r.URL.Query().Get("q")
		valid := r.Method == http.MethodGet && r.Header.Get("X-Subscription-Token") == token &&
			r.Header.Get("Authorization") == "" && r.URL.Query().Get("count") == "3" &&
			r.URL.Query().Get("country") == "US" && r.URL.Query().Get("search_lang") == "en"
		if mode == "molecule" {
			var body struct {
				Query      string `json:"query"`
				Count      int    `json:"count"`
				Country    string `json:"country"`
				SearchLang string `json:"searchLang"`
			}
			valid = json.NewDecoder(r.Body).Decode(&body) == nil && r.Method == http.MethodPost &&
				r.Header.Get("Authorization") == "Bearer "+token && r.Header.Get("X-Subscription-Token") == "" &&
				r.Header.Get("Content-Type") == "application/json" && body.Count == 3 && body.Country == "US" && body.SearchLang == "en"
			query = body.Query
		}
		if !valid || r.URL.Path != path || !strings.HasPrefix(query, "go-web-search-") {
			t.Error("web search request did not match the expected provider protocol")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		switch query {
		case "go-web-search-redirect":
			http.Redirect(w, r, "http://127.0.0.1:1/go-web-search-forbidden", http.StatusTemporaryRedirect)
		case "go-web-search-throttle":
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = io.WriteString(w, "go-private-upstream-body")
		default:
			w.Header().Set("Content-Type", "application/json")
			if mode == "molecule" {
				_, _ = io.WriteString(w, `{"query":"go-web-search-result","results":[{"title":"Result","url":"https://example.test/go-web-search"}]}`)
			} else {
				_, _ = io.WriteString(w, `{"query":{"original":"go-web-search-result"},"web":{"results":[{"title":"Result","url":"https://example.test/go-web-search"}]}}`)
			}
		}
	}))
	t.Cleanup(stub.Close)
	target, err := url.Parse(stub.URL)
	if err != nil {
		t.Fatal("invalid loopback fixture")
	}
	original := http.DefaultTransport
	http.DefaultTransport = webSearchFixtureTransport(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || request.URL.Host != host || request.URL.Path != path {
			unexpectedOrigins.Add(1)
			return nil, errors.New("unexpected web search origin")
		}
		local := request.Clone(request.Context())
		local.URL.Scheme, local.URL.Host, local.Host = target.Scheme, target.Host, target.Host
		return stub.Client().Transport.RoundTrip(local)
	})
	t.Cleanup(func() { http.DefaultTransport = original })

	opts := websearch.Options{Count: 3, Country: "US", SearchLang: "en"}
	result, err := provider.Search(t.Context(), "go-web-search-result", opts)
	if err != nil || result.Query != "go-web-search-result" || len(result.Results) != 1 ||
		result.Results[0].URL != "https://example.test/go-web-search" {
		t.Fatal("web search did not normalize the vendor response")
	}
	if _, err := provider.Search(t.Context(), "go-web-search-redirect", opts); !errors.Is(err, websearch.ErrUpstream) {
		t.Fatal("web search did not refuse the upstream redirect")
	}
	if _, err := provider.Search(t.Context(), "go-web-search-throttle", opts); !errors.Is(err, websearch.ErrRateLimit) ||
		strings.Contains(err.Error(), token) || strings.Contains(err.Error(), "go-private-upstream-body") {
		t.Fatal("web search did not redact the upstream rate-limited response")
	}
	if requests.Load() != 3 || unexpectedOrigins.Load() != 0 {
		t.Fatal("web search attempted an unexpected outbound request")
	}
}
