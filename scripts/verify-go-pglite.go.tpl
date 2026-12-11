package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/database"
)

func TestPGliteAuthPersistsAfterRestart(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv("PGLITE_DATA_DIR", filepath.Join(t.TempDir(), "go-pglite-profile"))
	t.Setenv("PGLITE_INT8_AS_STRING", "true")
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	const credentials = `{"username":"go-pglite-scaffold-user","password":"go-fixture-passphrase"}`
	first, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = first.Close() })
	pool, err := database.GetPool(first.Registry())
	if err != nil {
		t.Fatal("the generated app did not register its PGlite pool")
	}
	rows, err := pool.Query(t.Context(), "SELECT 9007199254740993::bigint")
	if err != nil || len(rows.Values) != 1 || len(rows.Values[0]) != 1 || rows.Values[0][0] != "9007199254740993" {
		t.Fatal("the generated app did not preserve the exact decimal bigint")
	}
	registered := requestSession(t, first, "/api/users", credentials, http.StatusCreated)
	if err := first.Close(); err != nil {
		t.Fatal("the managed Go PGlite application did not shut down cleanly")
	}
	second, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not reopen the Go PGlite deployment")
	}
	defer second.Close()
	if signed := requestSession(t, second, "/api/users/log-in", credentials, http.StatusOK); signed != registered {
		t.Fatal("the authenticated account changed after the Go PGlite application restarted")
	}
}

func requestSession(t *testing.T, api http.Handler, path, body string, status int) string {
	t.Helper()
	request := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	api.ServeHTTP(response, request)
	var result struct {
		AccessToken string
		Props       struct{ ID string }
	}
	if response.Code != status || json.Unmarshal(response.Body.Bytes(), &result) != nil || result.AccessToken == "" || result.Props.ID == "" {
		t.Fatalf("Go PGlite auth request %s returned HTTP %d, expected %d", path, response.Code, status)
	}
	return result.Props.ID
}
