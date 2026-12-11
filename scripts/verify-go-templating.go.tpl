package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/templating"
)

func TestGeneratedTemplateProvider(t *testing.T) {
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-templating.sqlite"))
	mjml := os.Getenv("GO_MLCL_TEMPLATING_KIND") == "mjml"
	if mjml {
		t.Run("missing-compiler", func(t *testing.T) {
			missing := filepath.Join(t.TempDir(), "go-unavailable-dependencies")
			t.Setenv("MOLECULE_MJML_NODE_DIR", missing)
			if app, err := newApplication(t.Context()); err == nil || strings.Contains(err.Error(), missing) {
				if app != nil {
					_ = app.Close()
				}
				t.Fatal("an unavailable MJML installation was accepted or its path exposed")
			}
		})
	}
	app, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := app.Close(); err != nil {
			t.Error("could not close the generated template application")
		}
	})
	registry := app.Registry()
	if err := templating.RegisterPartial(registry, "go-body", "Go {{user}}"); err != nil {
		t.Fatal(err)
	}
	source := `<p>{{> go-body}}</p>`
	if mjml {
		source = `<mjml><mj-body><mj-section><mj-column><mj-text>{{> go-body}}</mj-text></mj-column></mj-section></mj-body></mjml>`
	}
	data := map[string]any{"user": "<go-reader>"}
	rendered, err := templating.Render(t.Context(), registry, source, data, templating.RenderOptions{})
	if err != nil || !strings.Contains(rendered, "Go &lt;go-reader&gt;") || strings.Contains(rendered, "<go-reader>") {
		t.Fatal("the generated provider did not render and escape its partial")
	}
	if mjml && !strings.Contains(rendered, "<table") {
		t.Fatal("the generated MJML provider did not produce responsive HTML")
	}
	compiled, err := templating.Compile(t.Context(), registry, source)
	if err != nil {
		t.Fatal(err)
	}
	if repeat, err := templating.RenderCompiled(t.Context(), registry, compiled, data); err != nil || repeat != rendered {
		t.Fatal("the generated provider changed the compiled template result")
	}
}
