package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/moderation"
)

func TestScaffoldModerationClassifier(t *testing.T) {
	provider := os.Getenv("GO_SCAFFOLD_CLASSIFIER")
	var key, base, route, response string
	switch provider {
	case "openai":
		key, base, route = "OPENAI_API_KEY", "OPENAI_MODERATION_BASE_URL", "/v1/moderations"
		response = `{"results":[{"flagged":true,"categories":{"spam":true},"category_scores":{"spam":0.92}}]}`
	case "molecule":
		key, base, route = "MOLECULE_API_KEY", "MOLECULE_SERVICES_URL", "/moderation/check"
		response = `{"flagged":true,"categories":[{"category":"spam","flagged":true,"score":0.92}]}`
	default:
		t.Fatal("configure the selected fixture classifier")
	}
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-classifier-scaffold.sqlite"))
	t.Setenv(key, "")
	if _, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "configure "+key) {
		t.Fatal("the selected content classifier did not require its credential")
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != route || r.Header.Get("Authorization") != "Bearer go-"+provider {
			t.Error("the scaffold called the wrong moderation endpoint or credentials")
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, response)
	}))
	defer server.Close()
	t.Setenv(key, "go-"+provider)
	t.Setenv(base, server.URL)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer application.Close()
	classifier, err := moderation.RequireClassifier(application.Registry())
	if err != nil || classifier.Name() != provider || moderation.HasProvider(application.Registry()) {
		t.Fatal("the scaffold did not bind the expected classifier independently of report management")
	}
	result, err := classifier.Check(t.Context(), "go-fixture content", moderation.Options{})
	if err != nil || !result.Flagged || len(result.Categories) != 1 || result.Categories[0].Category != "spam" || result.Categories[0].Score != 0.92 {
		t.Fatal("the scaffold did not normalize the expected classification")
	}
}
