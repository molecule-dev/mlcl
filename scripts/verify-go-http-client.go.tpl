package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/app"
	httpaxios "github.com/molecule-dev/molecule/go/bonds/http/axios"
	httpfetch "github.com/molecule-dev/molecule/go/bonds/http/fetch"
	"github.com/molecule-dev/molecule/go/core/httpclient"
)

func TestGeneratedHTTPClient(t *testing.T) {
	mode := os.Getenv("GO_MLCL_HTTP_MODE")
	var redirected, contactedOther atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/go-http/v1/wire":
			var body struct{ Message string }
			if json.NewDecoder(r.Body).Decode(&body) != nil || body.Message != "go-http-fixture" || r.Method != http.MethodPost ||
				!slices.Equal(r.URL.Query()["q"], []string{"first", "second"}) || r.Header.Get("Content-Type") != "application/json" {
				t.Error("the selected client did not preserve the request body, content type and query")
			}
			w.Header().Set("X-Go-Request-Interceptor", r.Header.Get("X-Go-Request-Interceptor"))
			_, _ = w.Write([]byte(`{"ok":true}`))
		case "/go-http/v1/redirect":
			http.Redirect(w, r, "/go-http/v1/redirected", http.StatusTemporaryRedirect)
		case "/go-http/v1/redirected":
			redirected.Add(1)
		case "/go-http/v1/large":
			_, _ = w.Write([]byte(strings.Repeat("a", 4<<20+1)))
		default:
			t.Error("the selected client did not preserve the base path")
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(server.Close)
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		contactedOther.Add(1)
		w.WriteHeader(http.StatusOK)
	}))
	t.Cleanup(other.Close)

	primary := openHTTPFixture(t, server.URL+"/go-http/v1")
	secondary := openHTTPFixture(t, server.URL+"/go-http/v1")
	first := httpclient.GetClient(primary.Registry())
	second := httpclient.GetClient(secondary.Registry())
	if first == second || !httpclient.HasClient(primary.Registry()) || !httpclient.HasClient(secondary.Registry()) {
		t.Fatal("the scaffold did not bind separate clients in each application registry")
	}
	switch mode {
	case "fetch":
		if _, ok := first.(*httpfetch.Client); !ok {
			t.Fatal("selecting Fetch did not register the native Fetch client")
		}
	case "axios":
		client, ok := first.(*httpaxios.Client)
		if !ok {
			t.Fatal("selecting Axios did not register the native Axios-compatible client")
		}
		client.AddRequestInterceptor(func(_ context.Context, request httpclient.Request) (httpclient.Request, error) {
			request.Header.Set("X-Go-Request-Interceptor", "go-http-fixture")
			return request, nil
		})
		client.AddResponseInterceptor(func(_ context.Context, response httpclient.Response) (httpclient.Response, error) {
			response.Header.Set("X-Go-Response-Interceptor", "go-http-fixture")
			return response, nil
		})
	default:
		t.Fatal("the HTTP fixture requires a known provider mode")
	}

	ctx := t.Context()
	wire := httpclient.Request{
		URL:   "/wire?q=first",
		Query: url.Values{"q": {"second"}},
		Body:  map[string]string{"message": "go-http-fixture"},
	}
	response, err := httpclient.Post(ctx, primary.Registry(), wire)
	if err != nil || response.Status != http.StatusOK || string(response.Body) != `{"ok":true}` {
		t.Fatal("the application HTTP client did not return the expected fixture response")
	}
	if mode == "axios" && (response.Header.Get("X-Go-Request-Interceptor") != "go-http-fixture" ||
		response.Header.Get("X-Go-Response-Interceptor") != "go-http-fixture") {
		t.Fatal("Axios request or response interception was not applied to its application client")
	}
	next, err := httpclient.Post(ctx, secondary.Registry(), wire)
	if err != nil || next.Header.Get("X-Go-Request-Interceptor") != "" || next.Header.Get("X-Go-Response-Interceptor") != "" {
		t.Fatal("an interceptor escaped its application registry")
	}
	for _, request := range []httpclient.Request{{URL: other.URL + "/go-outside"}, {URL: "/wire", BaseURL: other.URL}} {
		_, err := httpclient.Get(ctx, primary.Registry(), request)
		assertHTTPFixtureError(t, err, "OUTSIDE_ORIGIN")
	}
	if contactedOther.Load() != 0 {
		t.Fatal("the configured origin scope contacted another server")
	}
	response, err = httpclient.Get(ctx, primary.Registry(), httpclient.Request{URL: "/redirect"})
	assertHTTPFixtureError(t, err, "UPSTREAM_STATUS")
	if response.Status != http.StatusTemporaryRedirect || redirected.Load() != 0 {
		t.Fatal("the scaffold followed a redirect rather than returning its status")
	}
	response, err = httpclient.Get(ctx, primary.Registry(), httpclient.Request{URL: "/large"})
	assertHTTPFixtureError(t, err, "RESPONSE_TOO_LARGE")
	if len(response.Body) != 0 {
		t.Fatal("the generated HTTP client retained an oversized response")
	}
}

func TestGeneratedHTTPBaseURLValidation(t *testing.T) {
	t.Setenv("HTTP_CLIENT_BASE_URL", "http://127.0.0.1/?go-fixture-url-details")
	database := filepath.Join(t.TempDir(), "go-invalid-http.sqlite")
	t.Setenv(databaseEnv, database)
	application, err := newApplication(t.Context())
	if application != nil {
		_ = application.Close()
		t.Fatal("a malformed HTTP base URL unexpectedly opened an application")
	}
	if err == nil || !strings.Contains(err.Error(), "HTTP_CLIENT_BASE_URL") || strings.Contains(err.Error(), "go-fixture-url-details") {
		t.Fatal("invalid HTTP settings did not return a safe configuration error")
	}
	if _, err := os.Stat(database); !os.IsNotExist(err) {
		t.Fatal("invalid HTTP settings did not fail before opening SQLite")
	}
}

func openHTTPFixture(t *testing.T, base string) *app.Application {
	t.Helper()
	t.Setenv("HTTP_CLIENT_BASE_URL", base)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-http-client.sqlite"))
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated SQLite HTTP app")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated HTTP app")
		}
	})
	return application
}

func assertHTTPFixtureError(t *testing.T, err error, code string) {
	t.Helper()
	var classified *httpclient.Error
	if !errors.As(err, &classified) || classified.Code != code {
		t.Errorf("expected the HTTP client error code %s", code)
	}
}
