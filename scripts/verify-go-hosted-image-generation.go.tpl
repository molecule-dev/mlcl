package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"image"
	"image/png"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/core/aiimage"
)

const (
	hostedImageKey          = "mk_go-image-fixture"
	hostedImagePath         = "/api/v1/services/image-generation/generate"
	hostedImageRedirectPath = "/api/v1/services/go-image-redirect-target"
)

func hostedImageSettings(t *testing.T) {
	t.Helper()
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-image-generation.sqlite"))
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	t.Setenv("MOLECULE_API_KEY", hostedImageKey)
	t.Setenv("MOLECULE_SERVICES_URL", "http://127.0.0.1:1")
}

func TestGeneratedGoHostedImageBinding(t *testing.T) {
	hostedImageSettings(t)
	mode := os.Getenv("GO_MLCL_IMAGE_GENERATION_MODE")
	key := map[string]string{
		"molecule":  "MOLECULE_API_KEY",
		"minimax":   "MINIMAX_API_KEY",
		"openai":    "OPENAI_API_KEY",
		"stability": "STABILITY_API_KEY",
	}[mode]
	if mode != "core" && key == "" {
		t.Fatal("select an image-generation fixture")
	}
	if key != "" {
		validKey, invalidKeys := "go-image-fixture", []string{"", "go-invalid key"}
		if mode == "molecule" {
			validKey = hostedImageKey
			invalidKeys = append(invalidKeys, "mk_", "go-wrong-key-format")
		}
		t.Setenv(key, validKey)
		for _, value := range invalidKeys {
			t.Run("reject invalid image service key", func(t *testing.T) {
				t.Setenv(key, value)
				application, err := newApplication(t.Context())
				if err == nil {
					_ = application.Close()
					t.Fatal("image-generation startup accepted an invalid key")
				}
				if !strings.Contains(err.Error(), key) || value != "" && strings.Contains(err.Error(), value) {
					t.Fatal("image-generation startup did not report the setting safely")
				}
			})
		}
	}
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated image-generation app")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated image-generation app")
		}
	})
	provider, err := aiimage.RequireProvider(application.Registry())
	if mode == "core" {
		if !errors.Is(err, aiimage.ErrNoProvider) {
			t.Fatal("the image generation core enabled an unrequested provider")
		}
		return
	}
	if err != nil || provider.Name() != mode {
		t.Fatal("the generated app did not register the selected image provider")
	}
	_, edits := provider.(aiimage.Editor)
	_, detailed := provider.(aiimage.DetailedProvider)
	_, transforms := provider.(aiimage.Transformer)
	_, upscales := provider.(aiimage.Upscaler)
	if edits != (mode == "minimax" || mode == "openai") ||
		detailed != (mode == "stability") || transforms != (mode == "stability") || upscales != (mode == "stability") {
		t.Fatal("the selected image provider advertised unexpected capabilities")
	}
}

type hostedImageRoundTripper func(*http.Request) (*http.Response, error)

func (transport hostedImageRoundTripper) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

func TestGeneratedGoHostedImageLoopback(t *testing.T) {
	if os.Getenv("GO_MLCL_IMAGE_GENERATION_MODE") != "molecule" {
		t.Skip("hosted image wire checks require the selected provider")
	}
	hostedImageSettings(t)
	var picture bytes.Buffer
	if err := png.Encode(&picture, image.NewRGBA(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal("could not prepare the synthetic image")
	}
	encoded := base64.StdEncoding.EncodeToString(picture.Bytes())
	var requests, redirected atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, request *http.Request) {
		if request.URL.Path == hostedImageRedirectPath {
			redirected.Add(1)
			w.WriteHeader(http.StatusNoContent)
			return
		}
		requests.Add(1)
		var body map[string]any
		if request.Method != http.MethodPost || request.URL.Path != hostedImagePath ||
			request.Header.Get("Authorization") != "Bearer "+hostedImageKey ||
			json.NewDecoder(request.Body).Decode(&body) != nil {
			t.Error("unexpected generated image request method, path, credentials or JSON")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		switch body["prompt"] {
		case "go-synthetic-image":
			if len(body) != 5 || body["model"] != "gpt-image-1-mini" || body["n"] != float64(1) ||
				body["size"] != "1024x1536" || body["quality"] != "low" {
				t.Error("generated image request lost the supported options or forwarded unsupported ones")
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"model": "gpt-image-1-mini", "images": []map[string]any{{
				"base64": encoded, "revisedPrompt": "go-synthetic-revised", "seed": 0,
				"url": "https://go-unused.example.invalid/go-synthetic-result",
			}}})
		case "go-synthetic-rate-limit":
			w.Header().Set("Retry-After", "4")
			w.WriteHeader(http.StatusTooManyRequests)
			_, _ = w.Write([]byte("{\"errorKey\":\"broker.error.rateLimited\",\"error\":\"" + hostedImageKey + "\"}"))
		case "go-synthetic-redirect":
			http.Redirect(w, request, "https://api.molecule.dev"+hostedImageRedirectPath, http.StatusTemporaryRedirect)
		default:
			t.Error("unexpected synthetic image prompt")
			w.WriteHeader(http.StatusBadRequest)
		}
	}))
	t.Cleanup(server.Close)
	loopback, err := url.Parse(server.URL)
	if err != nil || loopback.Scheme != "http" || !net.ParseIP(loopback.Hostname()).IsLoopback() {
		t.Fatal("could not establish the literal-loopback image fixture")
	}
	transport := &http.Transport{}
	t.Cleanup(transport.CloseIdleConnections)
	original := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = original })
	// Preserve the configured URL at the provider boundary and route only its synthetic
	// requests to the local stub. Unknown destinations have no fallback transport.
	http.DefaultTransport = hostedImageRoundTripper(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || request.URL.Host != "api.molecule.dev" ||
			request.URL.User != nil || request.URL.RawQuery != "" {
			return nil, errors.New("image fixture refused a noncanonical origin")
		}
		rewritten := request.Clone(request.Context())
		rewritten.URL.Scheme, rewritten.URL.Host = loopback.Scheme, loopback.Host
		rewritten.Host = ""
		return transport.RoundTrip(rewritten)
	})
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated image-generation app")
	}
	t.Cleanup(func() { _ = application.Close() })
	provider, err := aiimage.RequireProvider(application.Registry())
	if err != nil {
		t.Fatal("could not retrieve the generated image provider")
	}
	if _, err := provider.Generate(t.Context(), aiimage.Generate{Prompt: "go-invalid-count", N: 5}); !errors.Is(err, aiimage.ErrInput) || requests.Load() != 0 {
		t.Fatal("invalid image options reached the loopback service")
	}
	result, err := provider.Generate(t.Context(), aiimage.Generate{
		Prompt: "go-synthetic-image", Model: "gpt-image-1-mini", N: 1, Size: "1024x1536", Quality: "low",
		Style: "go-unused-style", ResponseFormat: aiimage.URL,
	})
	if err != nil || result.Model != "gpt-image-1-mini" || len(result.Images) != 1 {
		t.Fatal("the generated provider did not return the synthetic image")
	}
	output := result.Images[0]
	if output.Base64 != encoded || output.URL != "" || output.RevisedPrompt != "go-synthetic-revised" ||
		output.Seed == nil || *output.Seed != 0 {
		t.Fatal("the generated provider did not normalize the image result")
	}
	if _, err := provider.Generate(t.Context(), aiimage.Generate{Prompt: "go-synthetic-rate-limit"}); !errors.Is(err, aiimage.ErrUpstream) ||
		!strings.Contains(err.Error(), "broker.error.rateLimited") || strings.Contains(err.Error(), hostedImageKey) {
		t.Fatal("the generated provider did not preserve the safe rate-limit error")
	}
	if _, err := provider.Generate(t.Context(), aiimage.Generate{Prompt: "go-synthetic-redirect"}); err == nil ||
		redirected.Load() != 0 || requests.Load() != 3 {
		t.Fatal("the generated provider accepted or followed a redirect")
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := provider.Generate(ctx, aiimage.Generate{Prompt: "go-synthetic-canceled"}); !errors.Is(err, context.Canceled) {
		t.Fatal("the generated provider ignored cancellation")
	}
}
