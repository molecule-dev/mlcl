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
	t.Setenv("PGLITE_PGVECTOR", "true")
	t.Setenv("PGLITE_EXTENSIONS", "pg_uuidv7, pgtap")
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
	if _, err := pool.Exec(t.Context(), `CREATE EXTENSION vector;
CREATE EXTENSION pg_uuidv7;
CREATE EXTENSION pgtap;
CREATE TABLE go_scaffold_vectors (id UUID DEFAULT uuid_generate_v7() PRIMARY KEY, label TEXT NOT NULL, embedding VECTOR(3) NOT NULL);
INSERT INTO go_scaffold_vectors (label, embedding) VALUES ('go-x', '[1,0,0]'), ('go-y', '[0,1,0]');
CREATE INDEX go_scaffold_vectors_index ON go_scaffold_vectors USING hnsw (embedding vector_cosine_ops);`); err != nil {
		t.Fatal("the generated app could not create and index its pgvector data")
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
	pool, err = database.GetPool(second.Registry())
	if err != nil {
		t.Fatal("the restarted app did not register its PGlite pool")
	}
	rows, err = pool.Query(t.Context(), `SELECT label, substring(id::text, 15, 1) FROM go_scaffold_vectors ORDER BY embedding <=> $1::vector LIMIT 1`, "[0,1,0]")
	if err != nil || len(rows.Values) != 1 || len(rows.Values[0]) != 2 || rows.Values[0][0] != "go-y" || rows.Values[0][1] != "7" {
		t.Fatal("the generated app did not preserve its indexed pgvector data")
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
