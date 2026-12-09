package main

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/translation"
)

func TestGeneratedGoTranslation(t *testing.T) {
	mode := os.Getenv("GO_MLCL_TRANSLATION_MODE")
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-translation.sqlite"))
	if mode == "molecule" {
		t.Setenv("MOLECULE_API_KEY", "")
		if app, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "MOLECULE_API_KEY") {
			if err == nil {
				_ = app.Close()
			}
			t.Fatal("hosted translation startup accepted an absent project key")
		}
		t.Setenv("MOLECULE_API_KEY", "mk_go-translation-fixture")
	}
	if mode == "amazon" {
		t.Setenv("AWS_TRANSLATE_REGION", "go-fixture.invalid/path")
		if app, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "AWS_TRANSLATE_REGION") {
			if err == nil {
				_ = app.Close()
			}
			t.Fatal("Amazon Translate accepted an invalid region")
		}
		t.Setenv("AWS_TRANSLATE_REGION", "us-west-2")
	}
	if key, ok := map[string]string{"google": "GOOGLE_TRANSLATE_API_KEY", "deepl": "DEEPL_API_KEY"}[mode]; ok {
		t.Setenv(key, "")
		if app, err := newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), key) {
			if err == nil {
				_ = app.Close()
			}
			t.Fatal("cloud translation startup accepted an absent API key")
		}
		t.Setenv(key, "go-translation-fixture:fx")
	}
	app, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated translation fixture")
	}
	t.Cleanup(func() {
		if err := app.Close(); err != nil {
			t.Error("could not close the generated translation fixture")
		}
	})
	provider, found := translation.GetProvider(app.Registry())
	if mode == "core" {
		if found {
			t.Fatal("the translation core selected an unrequested provider")
		}
		return
	}
	if !found || provider.Name() != mode {
		t.Fatal("the generated application did not bind the selected translation provider")
	}
	if mode != "deepl" {
		if usage, err := provider.Usage(t.Context()); err != nil || usage.Count != 0 {
			t.Fatal("new translation provider reported unexpected usage")
		}
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := provider.Translate(ctx, translation.Request{}); !errors.Is(err, context.Canceled) {
		t.Fatal("translation did not honor a canceled request")
	}
}
