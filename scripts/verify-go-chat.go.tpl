package main

import (
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/ai"
)

func TestScaffoldNamedChatProviders(t *testing.T) {
	secondary := os.Getenv("GO_SCAFFOLD_CHAT_SECONDARY")
	if secondary != "moonshot" && secondary != "google" {
		t.Fatalf("unknown fixture provider %q", secondary)
	}
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-scaffold-chat.sqlite"))
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if r.Method != http.MethodPost {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		switch r.URL.Path {
		case "/openai/v1/chat/completions", "/moonshot/v1/chat/completions":
			name := strings.Split(r.URL.Path, "/")[1]
			if r.Header.Get("Authorization") != "Bearer go-"+name {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			_, _ = io.WriteString(w, `{"id":"go-reply","choices":[{"index":0,"message":{"role":"assistant","content":"`+name+`"},"finish_reason":"stop"}]}`)
		case "/google/models/go-fixture:generateContent":
			if r.Header.Get("X-Goog-Api-Key") != "go-google" {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			_, _ = io.WriteString(w, `{"candidates":[{"index":0,"content":{"role":"model","parts":[{"text":"google"}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":1,"candidatesTokenCount":1}}`)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer server.Close()
	t.Setenv("OPENAI_API_KEY", "go-openai")
	t.Setenv("OPENAI_BASE_URL", server.URL+"/openai")
	t.Setenv("MOONSHOT_API_KEY", "go-moonshot")
	t.Setenv("MOONSHOT_BASE_URL", server.URL+"/moonshot")
	t.Setenv("MOONSHOT_COMPLETIONS_PATH", "/v1/chat/completions")
	t.Setenv("GOOGLE_AI_API_KEY", "go-google")
	t.Setenv("GOOGLE_AI_BASE_URL", server.URL+"/google")
	t.Setenv("GOOGLE_AI_MODEL", "go-fixture")
	t.Setenv("AI_CHAT_DEFAULT_PROVIDER", "go-unknown")
	if _, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "must name a selected Go chat provider") {
		t.Fatal("an unknown default was accepted")
	}
	t.Setenv("AI_CHAT_DEFAULT_PROVIDER", "")
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if _, err = ai.RequireProvider(application.Registry()); !errors.Is(err, ai.ErrAmbiguousProvider) {
		application.Close()
		t.Fatal("multiple named providers selected an implicit default")
	}
	application.Close()
	t.Setenv("AI_CHAT_DEFAULT_PROVIDER", secondary)
	application, err = newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer application.Close()
	providers, err := ai.GetAllProviders(application.Registry())
	if err != nil || len(providers) != 2 || providers["openai"] == nil || providers[secondary] == nil {
		t.Fatal("scaffold registry lost a selected chat provider")
	}
	defaultProvider, err := ai.RequireProvider(application.Registry())
	if err != nil || defaultProvider != providers[secondary] {
		t.Fatal("scaffold registry did not select the configured default")
	}
	for _, name := range []string{"openai", secondary} {
		var content string
		var done bool
		input := ai.Chat{Messages: []ai.Message{{Role: ai.User, Blocks: []ai.Block{{Type: "text", Text: "reply"}}}}, NonStreaming: true}
		err = providers[name].Chat(t.Context(), input, func(event ai.Event) error {
			content += event.Content
			done = done || event.Type == "done"
			return nil
		})
		if err != nil || content != name || !done {
			t.Fatalf("%s did not complete its fixture request: %v", name, err)
		}
	}
}
