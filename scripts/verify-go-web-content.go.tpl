package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/core/webcontent"
)

func TestWebContentProvider(t *testing.T) {
	mode := os.Getenv("GO_MLCL_WEB_CONTENT_MODE")
	if mode == "" {
		t.Skip("web content fixture mode is absent")
	}
	const publicURL = "https://example.test/go-article"
	const key = "go-synthetic-content-key"
	var requests atomic.Int32
	broker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		var body struct {
			webcontent.Source
			Options *webcontent.Options `json:"options,omitempty"`
		}
		if r.Method != http.MethodPost || r.Header.Get("Authorization") != "Bearer "+key || json.NewDecoder(r.Body).Decode(&body) != nil {
			t.Error("the hosted Go fixture did not use its isolated broker protocol")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		switch r.URL.Path {
		case "/api/v1/services/web-content/fetch":
			if body.URL != publicURL || body.Options == nil || body.Options.Mode != webcontent.Browser {
				t.Error("the hosted provider did not forward the selected browser mode")
			}
		case "/api/v1/services/web-content/extract":
			if !strings.Contains(body.HTML, "go fixture passage") || body.URL != "" {
				t.Error("the hosted provider did not forward the supplied HTML")
			}
		default:
			t.Error("the hosted provider used an unexpected endpoint")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(webcontent.Result{Content: "go broker result", Format: webcontent.Text, Bytes: 16})
	}))
	t.Cleanup(broker.Close)
	t.Setenv("MOLECULE_SERVICES_URL", broker.URL+"/api/v1/services")
	t.Setenv("MOLECULE_API_KEY", "")
	if mode == "molecule" {
		if application, err := newApplication(t.Context()); err == nil {
			_ = application.Close()
			t.Fatal("the hosted web content bond started without its required key")
		} else if !strings.Contains(err.Error(), "MOLECULE_API_KEY") {
			t.Fatal("startup did not name the missing credential")
		}
		t.Setenv("MOLECULE_API_KEY", key)
	}
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("the generated Go web content app could not start")
	}
	t.Cleanup(func() { _ = application.Close() })
	provider, err := webcontent.GetProvider(application.Registry())
	if err != nil {
		t.Fatal("the Go app did not register the selected web content provider")
	}
	input := webcontent.Source{BaseURL: publicURL, HTML: `<article><p>go fixture passage</p></article>`}
	output, err := provider.Extract(t.Context(), input, webcontent.Options{Format: webcontent.Text})
	if err != nil {
		t.Fatal("the selected provider could not extract the fixture")
	}
	if mode == "readability" {
		if !strings.Contains(output.Content, "go fixture passage") || requests.Load() != 0 {
			t.Fatal("Readability did not extract locally")
		}
		if _, err := provider.Fetch(t.Context(), webcontent.Source{URL: broker.URL}, webcontent.Options{}); err == nil || requests.Load() != 0 {
			t.Fatal("the default local provider accepted a private address")
		}
		if _, err := provider.Fetch(t.Context(), webcontent.Source{URL: publicURL}, webcontent.Options{Mode: webcontent.Browser}); !errors.Is(err, webcontent.ErrMode) {
			t.Fatal("Readability accepted browser-only options")
		}
		return
	}
	definitions := application.Secrets().Definitions([]string{"MOLECULE_API_KEY"})
	if output.Content != "go broker result" || len(definitions) != 1 || definitions[0].Required == nil || !*definitions[0].Required {
		t.Fatal("the hosted provider did not declare its key and preserve the result")
	}
	output, err = provider.Fetch(t.Context(), webcontent.Source{URL: publicURL}, webcontent.Options{Mode: webcontent.Browser, Format: webcontent.Text})
	if err != nil || output.Content != "go broker result" || requests.Load() != 2 {
		t.Fatal("the generated broker client did not complete both isolated requests")
	}
}
