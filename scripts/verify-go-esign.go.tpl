package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/esign"
)

func TestScaffoldESignUsesSafeDefaults(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-esign-scaffold.sqlite"))
	t.Setenv("HELLOSIGN_API_KEY", "")
	t.Setenv("HELLOSIGN_LIVE_REQUESTS", "")
	if _, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "configure HELLOSIGN_API_KEY") {
		t.Fatal("the selected e-signature provider did not require a key")
	}
	t.Setenv("HELLOSIGN_API_KEY", "go-scaffold-esign")
	t.Setenv("HELLOSIGN_LIVE_REQUESTS", "go-malformed")
	if _, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "must be a boolean") {
		t.Fatal("an ambiguous live invitation setting was accepted")
	}
	t.Setenv("HELLOSIGN_LIVE_REQUESTS", "")
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, password, ok := r.BasicAuth()
		var request struct {
			Test bool `json:"test_mode"`
		}
		if r.Method != http.MethodPost || r.URL.Path != "/v3/signature_request/send" || !ok || user != "go-scaffold-esign" || password != "" ||
			json.NewDecoder(r.Body).Decode(&request) != nil || !request.Test {
			t.Error("scaffold did not send a sandbox signature request with the configured account")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		_, _ = io.WriteString(w, `{"signature_request":{"signature_request_id":"go-scaffold-envelope"}}`)
	}))
	defer server.Close()
	t.Setenv("HELLOSIGN_BASE_URL", server.URL+"/v3")
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer application.Close()
	provider, err := esign.GetProvider(application.Registry())
	if err != nil {
		t.Fatal(err)
	}
	result, err := provider.CreateSignatureRequest(t.Context(), esign.CreateInput{Title: "go-scaffold-signature",
		Signers:  []esign.Signer{{Name: "Go Signer", Email: "go-signer@example.invalid"}},
		Document: esign.Hosted{URL: "https://example.invalid/go-scaffold.pdf"}})
	if err != nil || result.ID != "go-scaffold-envelope" || result.Status != esign.AwaitingSignatures {
		t.Fatal("scaffold did not return the test signature request")
	}
}
