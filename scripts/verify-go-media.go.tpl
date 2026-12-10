package main

import (
	"archive/zip"
	"bytes"
	"image/png"
	"io"
	"testing"

	"github.com/molecule-dev/molecule/go/utilities/canvasrender"
	"github.com/molecule-dev/molecule/go/utilities/exportpptx"
	"github.com/molecule-dev/molecule/go/utilities/qrcode"
	"github.com/molecule-dev/molecule/go/utilities/slug"
)

func TestSelectedMediaLibraries(t *testing.T) {
	canvas := canvasrender.New(canvasrender.Config{})
	artwork, err := canvas.Render(t.Context(), canvasrender.Document{
		Width: 24, Height: 16, Background: "#112233", Layers: []canvasrender.Layer{},
	}, canvasrender.Options{Format: canvasrender.SVG})
	if err != nil || artwork.ContentType != "image/svg+xml" || !bytes.Contains(artwork.Buffer, []byte("#112233")) {
		t.Fatalf("selected canvas export failed: %v", err)
	}
	deck, err := exportpptx.Export(t.Context(), exportpptx.Deck{
		Title: "Go scaffold",
		Slides: []exportpptx.Slide{{Elements: []exportpptx.Element{{
			Kind: "text", Body: "Go scaffold", Box: exportpptx.Box{X: 1, Y: 1, W: 4, H: 1},
		}}}},
	}, exportpptx.Options{Filename: "go-scaffold.pptx"})
	if err != nil || deck.Filename != "go-scaffold.pptx" || deck.ContentType != exportpptx.ContentType {
		t.Fatalf("selected PowerPoint export failed: %v", err)
	}
	archive, err := zip.NewReader(bytes.NewReader(deck.Buffer), int64(len(deck.Buffer)))
	if err != nil {
		t.Fatalf("open the generated PowerPoint archive: %v", err)
	}
	slide, err := archive.Open("ppt/slides/slide1.xml")
	if err != nil {
		t.Fatalf("find the editable slide in the generated PowerPoint archive: %v", err)
	}
	defer slide.Close()
	contents, err := io.ReadAll(slide)
	if err != nil || !bytes.Contains(contents, []byte("Go scaffold")) {
		t.Fatalf("read the generated editable slide: %v", err)
	}
}

func TestSelectedUtilityLibraries(t *testing.T) {
	name := slug.Slugify("Go café", slug.Options{})
	if name != "go-cafe" {
		t.Fatal("selected slug library did not normalize the fixture title")
	}
	image, err := qrcode.Generate("https://go.example.test/"+name, qrcode.Options{Format: qrcode.PNG, Size: 96})
	if err != nil || image.ContentType != qrcode.PNGContentType {
		t.Fatalf("selected QR library failed: %v", err)
	}
	dimensions, err := png.DecodeConfig(bytes.NewReader(image.Data))
	if err != nil || dimensions.Width != 96 || dimensions.Height != 96 {
		t.Fatal("selected QR library did not produce the expected PNG")
	}
}
