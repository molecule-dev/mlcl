package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	bondimage "github.com/molecule-dev/molecule/go/core/image"
)

func raster(t *testing.T, width, height int) []byte {
	t.Helper()
	var output bytes.Buffer
	if err := png.Encode(&output, image.NewNRGBA(image.Rect(0, 0, width, height))); err != nil {
		t.Fatal(err)
	}
	return output.Bytes()
}

func TestGeneratedImageProvider(t *testing.T) {
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-image.sqlite"))
	input := raster(t, 4, 2)
	mode := os.Getenv("GO_MLCL_IMAGE_PROVIDER")
	avifEncoder := os.Getenv("GO_MLCL_TEST_AVIF_ENCODER_PATH")
	if mode == "sharp" {
		t.Setenv("MOLECULE_IMAGE_AVIF_ENCODER_PATH", filepath.Join(t.TempDir(), "go-missing-avifenc"))
		if app, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "initialize the Sharp image provider") {
			if app != nil {
				_ = app.Close()
			}
			t.Fatal("the Sharp scaffold started with an invalid AVIF encoder path")
		}
		t.Setenv("MOLECULE_IMAGE_AVIF_ENCODER_PATH", avifEncoder)
	}
	if mode == "molecule" {
		output := raster(t, 2, 1)
		t.Setenv("MOLECULE_API_KEY", "")
		if app, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "MOLECULE_API_KEY") {
			if app != nil {
				_ = app.Close()
			}
			t.Fatal("hosted image provider started without a project key")
		}
		broker := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodPost || r.URL.Path != "/api/v1/services/image/transform" || r.Header.Get("Authorization") != "Bearer go-synthetic-image-key" {
				t.Error("generated app used an unexpected hosted image endpoint or key")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			var request struct {
				Image string
				Ops   []struct {
					Op    string
					Width int
				}
			}
			if json.NewDecoder(r.Body).Decode(&request) != nil || request.Image != base64.StdEncoding.EncodeToString(input) ||
				len(request.Ops) != 1 || request.Ops[0].Op != "resize" || request.Ops[0].Width != 2 {
				t.Error("generated app did not forward the image and resize operation")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]any{"data": base64.StdEncoding.EncodeToString(output),
				"mimeType": "image/png", "format": "png", "width": 2, "height": 1, "bytes": len(output)})
		}))
		defer broker.Close()
		t.Setenv("MOLECULE_API_KEY", "go-synthetic-image-key")
		t.Setenv("MOLECULE_SERVICES_URL", broker.URL+"/api/v1/services")
	}
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close generated image app")
		}
	})
	registry := application.Registry()
	if !bondimage.HasProvider(registry) {
		t.Fatal("generated app did not bind the image provider")
	}
	if mode == "molecule" && len(application.Secrets().Definitions([]string{"MOLECULE_API_KEY"})) != 1 {
		t.Fatal("generated app did not declare its hosted image secret")
	}
	output, err := bondimage.Resize(t.Context(), registry, input, bondimage.ResizeOptions{Width: 2})
	if err != nil {
		t.Fatal(err)
	}
	decoded, err := png.Decode(bytes.NewReader(output))
	if err != nil || decoded.Bounds().Size() != image.Pt(2, 1) {
		t.Fatal("generated image provider did not return the expected resized PNG")
	}
	if mode == "sharp" && avifEncoder != "" {
		strip := false
		result, err := bondimage.Optimize(t.Context(), registry, input, bondimage.OptimizeOptions{
			Format: bondimage.AVIF, StripMetadata: &strip,
		})
		if err != nil || len(result) == 0 {
			t.Fatal("the generated image provider could not use the configured AVIF encoder")
		}
	}
}
