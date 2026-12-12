package main

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/core/ocr"
)

func TestGeneratedOCR(t *testing.T) {
	kind := os.Getenv("GO_MLCL_OCR_PROVIDER")
	var calls atomic.Int32
	cloudVision := kind == "llm" || kind == "teleocr"
	if cloudVision {
		workflow := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			var request struct {
				Model    string          `json:"model"`
				Messages json.RawMessage `json:"messages"`
			}
			if r.Method != http.MethodPost || r.URL.Path != "/v1/chat/completions" ||
				json.NewDecoder(r.Body).Decode(&request) != nil || request.Model != "go-vision-fixture" ||
				!bytes.Contains(request.Messages, []byte("data:image/png;base64,")) {
				t.Error("the selected chat provider did not receive the OCR model and inline image")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			calls.Add(1)
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"id":"go-ocr-fixture","choices":[{"message":{"role":"assistant","content":"GO TEST"},"finish_reason":"stop"}],"usage":{"prompt_tokens":5,"completion_tokens":2,"total_tokens":7}}`))
		}))
		t.Cleanup(workflow.Close)
		t.Setenv("LOCAL_AI_BASE_URL", workflow.URL+"/v1")
	}
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not open the generated OCR application")
	}
	t.Cleanup(func() { _ = application.Close() })
	provider, err := ocr.RequireProvider(application.Registry())
	if err != nil || provider.Name() != kind {
		t.Fatal("the OCR provider is absent from the generated application registry")
	}
	if cloudVision || kind == "tesseract" {
		result, err := provider.Recognize(t.Context(), pngOCRFixture(t), ocr.Options{})
		if err != nil || strings.Join(strings.Fields(result.Text), " ") != "GO TEST" || len(result.Pages) != 1 {
			t.Fatal("the selected OCR provider did not transcribe the fixture")
		}
		if cloudVision && calls.Load() != 1 {
			t.Fatal("the live app did not use the configured loopback vision provider")
		}
	}
}

func pngOCRFixture(t *testing.T) ocr.Input {
	t.Helper()
	const text = "GO TEST"
	const unit, border = 8, 24
	glyphs := map[rune][7]byte{
		'G': {14, 17, 16, 23, 17, 17, 15},
		'O': {14, 17, 17, 17, 17, 17, 14},
		'T': {31, 4, 4, 4, 4, 4, 4},
		'E': {31, 16, 16, 30, 16, 16, 31},
		'S': {15, 16, 16, 14, 1, 1, 30},
	}
	picture := image.NewGray(image.Rect(0, 0, len(text)*6*unit+2*border, 7*unit+2*border))
	draw.Draw(picture, picture.Bounds(), image.NewUniform(color.White), image.Point{}, draw.Src)
	for index, symbol := range text {
		for y, row := range glyphs[symbol] {
			for x := range 5 {
				if row&(1<<uint(4-x)) != 0 {
					left, top := border+(index*6+x)*unit, border+y*unit
					draw.Draw(picture, image.Rect(left, top, left+unit, top+unit), image.NewUniform(color.Black), image.Point{}, draw.Src)
				}
			}
		}
	}
	var body bytes.Buffer
	if png.Encode(&body, picture) != nil {
		t.Fatal("could not render an OCR test image")
	}
	return ocr.Input{Data: body.Bytes(), MIMEType: "image/png"}
}
