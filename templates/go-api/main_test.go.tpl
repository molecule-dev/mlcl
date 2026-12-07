package main

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestHealthEndpoints(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv("CORS_ORIGINS", "")
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	connection := filepath.Join(t.TempDir(), "go-health.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" ||
			!strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatalf("set %s to the URL of a dedicated go- test database", databaseTestEnv)
		}
	}
	t.Setenv(databaseEnv, connection)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the application database")
		}
	})
	for _, path := range []string{"/health/live", "/health/ready"} {
		response := httptest.NewRecorder()
		application.ServeHTTP(response, httptest.NewRequest(http.MethodGet, path, nil))
		if response.Code != http.StatusOK {
			t.Errorf("%s returned %d, want %d", path, response.Code, http.StatusOK)
		}
	}
}
