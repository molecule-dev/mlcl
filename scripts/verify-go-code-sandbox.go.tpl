package main

import (
	"os"
	"testing"

	"github.com/molecule-dev/molecule/go/core/codesandbox"
)

func TestGeneratedCodeSandbox(t *testing.T) {
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated application")
	}
	t.Cleanup(func() { _ = application.Close() })
	name := os.Getenv("GO_MLCL_SANDBOX_PROVIDER")
	provider, err := codesandbox.RequireProvider(application.Registry(), "")
	if err != nil || provider.Name() != name {
		t.Fatal("the selected code sandbox provider was not installed as the default")
	}
	named, err := codesandbox.RequireProvider(application.Registry(), name)
	if err != nil || named != provider {
		t.Fatal("the selected code sandbox provider was not installed as a named bond")
	}
	if os.Getenv("GO_MLCL_SANDBOX_LIVE") == "1" {
		if rows, err := provider.List(t.Context(), codesandbox.Query{}); err != nil || len(rows) != 0 {
			t.Fatal("the live provider did not list exactly the empty isolated scope")
		}
	}
}
