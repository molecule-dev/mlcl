package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/embeddings"
)

const (
	probeEmbeddingDimension = 128
	probeEmbeddingPrefix    = "/go-embeddings-edge"
	probeEmbeddingFirst     = "go-embeddings-first"
	probeEmbeddingSecond    = "go-embeddings-second"
	probeEmbeddingRedirect  = "go-embeddings-redirect"
	probeEmbeddingCross     = "go-embeddings-cross-origin"
	probeEmbeddingPrivate   = "go-embeddings-private-fixture-message"
	probeEmbeddingServed    = "go-embeddings-served-model"
)

type embeddingsProbeSettings struct{ endpoint, key, model, basePath, operation string }

type embeddingsProbeTransport func(*http.Request) (*http.Response, error)

func (transport embeddingsProbeTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

func TestGeneratedEmbeddingsProvider(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("go-embeddings-fixture", 2))
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	if databaseTestEnv == "" {
		t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-embeddings.sqlite"))
	}
	mode := os.Getenv("GO_MLCL_EMBEDDINGS_MODE")
	if mode == "" {
		t.Skip("embeddings verifier mode was not set")
	}
	for _, key := range []string{
		"OPENAI_API_KEY", "GOOGLE_AI_API_KEY", "GEMINI_API_KEY", "MOLECULE_API_KEY",
		"OPENAI_EMBEDDINGS_BASE_URL", "GEMINI_EMBEDDINGS_BASE_URL", "MOLECULE_EMBEDDINGS_BASE_URL",
	} {
		t.Setenv(key, "")
	}
	for _, key := range []string{"OPENAI_BASE_URL", "GOOGLE_AI_BASE_URL", "MOLECULE_SERVICES_URL"} {
		t.Setenv(key, "http://127.0.0.1:1/go-embeddings-ambient-default")
	}
	if mode == "core" {
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("core-only embeddings app did not start")
		}
		t.Cleanup(func() { _ = application.Close() })
		if _, err := embeddings.RequireProvider(application.Registry()); !errors.Is(err, embeddings.ErrUnbonded) {
			t.Fatal("core-only app installed an implicit embeddings provider")
		}
		return
	}
	settings, found := map[string]embeddingsProbeSettings{
		"openai":   {"OPENAI_EMBEDDINGS_BASE_URL", "OPENAI_API_KEY", "text-embedding-3-small", "", "/v1/embeddings"},
		"gemini":   {"GEMINI_EMBEDDINGS_BASE_URL", "GOOGLE_AI_API_KEY", "gemini-embedding-2", "/v1beta", "/models/gemini-embedding-2:batchEmbedContents"},
		"molecule": {"MOLECULE_EMBEDDINGS_BASE_URL", "MOLECULE_API_KEY", "text-embedding-3-small", "/api/v1/services", "/embeddings/embed"},
	}[mode]
	if !found {
		t.Fatal("unknown embeddings verifier mode")
	}
	verifyEmbeddingsProbe(t, mode, settings)
	if mode == "gemini" {
		t.Run("Gemini key fallback", func(t *testing.T) {
			settings.key = "GEMINI_API_KEY"
			verifyEmbeddingsProbe(t, mode, settings)
		})
	}
}

func verifyEmbeddingsProbe(t *testing.T, mode string, settings embeddingsProbeSettings) {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 12*time.Second)
	defer cancel()
	// Reset both aliases before each Gemini case to prove that the selected key was used.
	t.Setenv(settings.key, "")
	if mode == "gemini" {
		t.Setenv("GOOGLE_AI_API_KEY", "")
		t.Setenv("GEMINI_API_KEY", "")
	}
	token := "go-embeddings-synthetic-" + strings.ToLower(settings.key)
	var requests, redirectAttempts, foreignCalls atomic.Int32
	foreign := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		foreignCalls.Add(1)
		w.WriteHeader(http.StatusForbidden)
	}))
	t.Cleanup(foreign.Close)
	path := probeEmbeddingPrefix + settings.basePath + settings.operation
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		if r.Method != http.MethodPost || r.URL.Path != path || r.URL.RawQuery != "" || r.Header.Get("Content-Type") != "application/json" {
			t.Error("embeddings request did not use the scoped JSON operation")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		inputs, ok := readEmbeddingsProbeRequest(r, settings, mode, token)
		if !ok {
			t.Error("embeddings request did not match its signed text and authorization protocol")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if slices.Equal(inputs, []string{probeEmbeddingFirst, probeEmbeddingSecond}) {
			writeEmbeddingsProbeResponse(w, mode)
			return
		}
		if slices.Equal(inputs, []string{probeEmbeddingRedirect}) || slices.Equal(inputs, []string{probeEmbeddingCross}) {
			location := probeEmbeddingPrefix + "/go-embeddings-forbidden"
			if inputs[0] == probeEmbeddingCross {
				location = foreign.URL + location
			}
			w.Header().Set("Location", location)
			w.WriteHeader(http.StatusTemporaryRedirect)
			_, _ = io.WriteString(w, probeEmbeddingPrivate)
			return
		}
		t.Error("embeddings fixture received an unknown input")
		w.WriteHeader(http.StatusBadRequest)
	}))
	t.Cleanup(stub.Close)
	original := http.DefaultTransport
	http.DefaultTransport = embeddingsProbeTransport(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme+"://"+request.URL.Host != stub.URL || request.URL.Path != path {
			redirectAttempts.Add(1)
			return nil, errors.New("unexpected embeddings fixture destination")
		}
		return stub.Client().Transport.RoundTrip(request)
	})
	t.Cleanup(func() { http.DefaultTransport = original })

	endpoint := stub.URL + probeEmbeddingPrefix + settings.basePath
	t.Setenv(settings.endpoint, endpoint)
	missing := settings.key
	if mode == "gemini" {
		missing = "GOOGLE_AI_API_KEY"
	}
	expectEmbeddingsProbeStartupFailure(t, missing, "")
	t.Setenv(settings.key, token)
	for _, invalid := range []string{
		"http://go-embeddings-unsafe.invalid", "http://localhost:1/go-embeddings-unsafe",
		strings.Replace(endpoint, "://", "://go-embeddings-user:go-embeddings-private@", 1),
		endpoint + "?private=go-embeddings-fixture", endpoint + "#go-embeddings-fragment",
	} {
		t.Setenv(settings.endpoint, invalid)
		expectEmbeddingsProbeStartupFailure(t, settings.endpoint, invalid)
	}
	t.Setenv(settings.endpoint, endpoint)
	if requests.Load() != 0 || redirectAttempts.Load() != 0 {
		t.Fatal("invalid embeddings configuration reached the network")
	}
	application, err := newApplication(ctx)
	if err != nil {
		t.Fatal("configured embeddings app did not start")
	}
	defer func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated embeddings app")
		}
	}()
	provider, err := embeddings.RequireProvider(application.Registry())
	if err != nil || provider.Name() != mode {
		t.Fatal("generated app did not bind the selected embeddings provider")
	}
	options := embeddings.Options{Dimensions: probeEmbeddingDimension, Task: embeddings.Search, InputType: embeddings.QueryInput}
	result, err := provider.Embed(ctx, []string{probeEmbeddingFirst, probeEmbeddingSecond}, options)
	model, total := probeEmbeddingServed, 8
	if mode == "gemini" {
		model, total = settings.model, 5
	}
	if err != nil || result.Model != model || result.Usage.PromptTokens != 5 || result.Usage.TotalTokens != total ||
		len(result.Vectors) != 2 || !slices.Equal(result.Vectors[0], embeddingProbeVector(0)) || !slices.Equal(result.Vectors[1], embeddingProbeVector(1)) {
		t.Fatal("embeddings did not normalize the fixture vectors, order, or usage")
	}
	for _, input := range []string{probeEmbeddingRedirect, probeEmbeddingCross} {
		if _, err := provider.Embed(ctx, []string{input}, options); err == nil ||
			strings.Contains(err.Error(), token) || strings.Contains(err.Error(), probeEmbeddingPrivate) {
			t.Fatal("embeddings did not reject an upstream redirect safely")
		}
	}
	if requests.Load() != 3 || redirectAttempts.Load() != 0 || foreignCalls.Load() != 0 {
		t.Fatal("embeddings made an unexpected outbound request")
	}
}

func expectEmbeddingsProbeStartupFailure(t *testing.T, setting, value string) {
	t.Helper()
	application, err := newApplication(t.Context())
	if err == nil {
		_ = application.Close()
		t.Fatal("embeddings startup accepted invalid configuration")
	}
	if !strings.Contains(err.Error(), setting) || strings.Contains(err.Error(), "go-embeddings-synthetic-") ||
		(value != "" && strings.Contains(err.Error(), value)) {
		t.Fatal("embeddings startup did not identify its configuration setting safely")
	}
}

func readEmbeddingsProbeRequest(r *http.Request, settings embeddingsProbeSettings, mode, token string) ([]string, bool) {
	decoder := json.NewDecoder(io.LimitReader(r.Body, 16<<10))
	decoder.DisallowUnknownFields()
	if mode == "gemini" {
		var body struct {
			Requests []struct {
				Model      string `json:"model"`
				Dimensions int    `json:"output_dimensionality"`
				Content    struct {
					Parts []struct{ Text string } `json:"parts"`
				} `json:"content"`
			} `json:"requests"`
		}
		if r.Header.Get("Authorization") != "" || r.Header.Get("X-Goog-Api-Key") != token || decoder.Decode(&body) != nil {
			return nil, false
		}
		inputs := make([]string, 0, len(body.Requests))
		for _, item := range body.Requests {
			if item.Model != "models/"+settings.model || item.Dimensions != probeEmbeddingDimension || len(item.Content.Parts) != 1 {
				return nil, false
			}
			text, ok := strings.CutPrefix(item.Content.Parts[0].Text, "task: search result | query: ")
			if !ok {
				return nil, false
			}
			inputs = append(inputs, text)
		}
		return inputs, true
	}
	var body struct {
		Input      []string `json:"input"`
		Model      string   `json:"model"`
		Dimensions int      `json:"dimensions"`
		Encoding   string   `json:"encoding_format"`
	}
	encoding := ""
	if mode == "openai" {
		encoding = "float"
	}
	if r.Header.Get("Authorization") != "Bearer "+token || r.Header.Get("X-Goog-Api-Key") != "" || decoder.Decode(&body) != nil ||
		body.Model != settings.model || body.Dimensions != probeEmbeddingDimension || body.Encoding != encoding {
		return nil, false
	}
	return body.Input, true
}

func embeddingProbeVector(position int) []float64 {
	vector := make([]float64, probeEmbeddingDimension)
	vector[position] = 1
	return vector
}

func writeEmbeddingsProbeResponse(w http.ResponseWriter, mode string) {
	w.Header().Set("Content-Type", "application/json")
	first, second := embeddingProbeVector(0), embeddingProbeVector(1)
	var body any
	switch mode {
	case "openai":
		body = map[string]any{"model": probeEmbeddingServed, "usage": map[string]int{"prompt_tokens": 5, "total_tokens": 8},
			"data": []map[string]any{{"index": 1, "embedding": second}, {"index": 0, "embedding": first}}}
	case "gemini":
		body = map[string]any{"usageMetadata": map[string]int{"promptTokenCount": 5},
			"embeddings": []map[string]any{{"values": first}, {"values": second}}}
	case "molecule":
		body = embeddings.Result{Model: probeEmbeddingServed, Vectors: [][]float64{first, second},
			Usage: embeddings.Usage{PromptTokens: 5, TotalTokens: 8}}
	}
	_ = json.NewEncoder(w).Encode(body)
}
