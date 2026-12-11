package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/externalauth"
)

func TestScaffoldExternalAuthentication(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-external-auth.sqlite"))
	for _, key := range []string{"SUPABASE_URL", "SUPABASE_ANON_KEY", "VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY", "VITE_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY"} {
		t.Setenv(key, "")
	}
	if _, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "configure SUPABASE_URL and SUPABASE_ANON_KEY") {
		t.Fatal("the selected verifier did not require its project URL and public key")
	}
	project := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/auth/v1/user" || r.Header.Get("Apikey") != "go-scaffold-public" {
			t.Error("the scaffold did not call the project's public authentication endpoint")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if r.Header.Get("Authorization") != "Bearer go-scaffold-user-token" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		_, _ = io.WriteString(w, `{"id":"go-scaffold-user","email":"go-scaffold@example.invalid"}`)
	}))
	defer project.Close()
	t.Setenv("SUPABASE_URL", project.URL)
	t.Setenv("SUPABASE_ANON_KEY", "go-scaffold-public")
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer application.Close()
	user, err := externalauth.VerifyUserToken(t.Context(), application.Registry(), "go-scaffold-user-token")
	if err != nil || user == nil || user.UserID != "go-scaffold-user" {
		t.Fatal("the scaffold registry could not verify the fixture account")
	}
	user, err = externalauth.VerifyUserToken(t.Context(), application.Registry(), "go-scaffold-invalid-token")
	if err != nil || user != nil {
		t.Fatal("the scaffold registry did not reject the invalid fixture token")
	}
}
