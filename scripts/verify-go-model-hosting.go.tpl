package main

import (
	"os"
	"testing"

	"github.com/molecule-dev/molecule/go/core/modelhosting"
)

func TestGeneratedModelHostingProvider(t *testing.T) {
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer application.Close()
	name := os.Getenv("GO_MLCL_MODEL_PROVIDER")
	provider, err := modelhosting.RequireProvider(application.Registry(), "")
	if err != nil || provider.Name() != name {
		t.Fatal("the selected model hosting provider was not installed as the default")
	}
	named, err := modelhosting.RequireProvider(application.Registry(), name)
	if err != nil || named != provider {
		t.Fatal("the selected model hosting provider was not installed as a named bond")
	}
	if name == "docker" && os.Getenv("GO_MLCL_VERIFY_LIVE_MODEL_DOCKER") == "1" {
		if endpoints, err := provider.List(t.Context()); err != nil || len(endpoints) != 0 {
			t.Fatal("the generated bond did not list its isolated scope on the live Docker Engine")
		}
	}
}
