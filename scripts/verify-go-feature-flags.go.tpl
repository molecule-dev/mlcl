package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/featureflags"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

func TestScaffoldFeatureFlagsProvider(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	connection := filepath.Join(t.TempDir(), "go-feature-flags.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" ||
			!strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the feature flags test database")
		}
	})
	provider, err := bond.Require[featureflags.Provider](application.Registry(), featureflags.Category)
	if err != nil {
		t.Fatal("the generated app did not register the feature flags provider")
	}
	const key = "go-provider-resource-separation"
	if _, err = provider.SetFlag(t.Context(), featureflags.Definition{Name: key, Enabled: true}); err != nil {
		t.Fatal("the registered provider could not store a definition")
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := provider.DeleteFlag(ctx, key); err != nil {
			t.Error("could not remove the provider fixture")
		}
	})

	request := func(status int, method, path, body, token string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if body != "" {
			req.Header.Set("Content-Type", "application/json")
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		application.ServeHTTP(response, req)
		if response.Code != status {
			t.Fatalf("feature flags fixture returned status %d, want %d", response.Code, status)
		}
		return response
	}
	credentials, err := json.Marshal(map[string]string{
		"username": "go-flags-" + strings.ToLower(rand.Text()[:10]),
		"password": rand.Text(),
	})
	if err != nil {
		t.Fatal("could not create fixture credentials")
	}
	reply := request(http.StatusCreated, http.MethodPost, "/api/users", string(credentials), "")
	var session struct{ AccessToken string }
	if json.Unmarshal(reply.Body.Bytes(), &session) != nil || session.AccessToken == "" {
		t.Fatal("the feature flags fixture did not authenticate")
	}
	reply = request(http.StatusCreated, http.MethodPost, "/api/flags",
		`{"key":"`+key+`","name":"Go scaffold fixture"}`, session.AccessToken)
	var resource struct{ ID string }
	if json.Unmarshal(reply.Body.Bytes(), &resource) != nil || resource.ID == "" {
		t.Fatal("the feature flags resource did not store the same key")
	}
	request(http.StatusNoContent, http.MethodDelete, "/api/flags/"+resource.ID, "", session.AccessToken)
	if enabled, err := provider.IsEnabled(t.Context(), key, nil); err != nil || !enabled {
		t.Fatal("deleting an HTTP flag changed the provider's separate definition")
	}
}
