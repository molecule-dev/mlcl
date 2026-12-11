package main

import (
	"bytes"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"testing"

	"github.com/molecule-dev/molecule/go/core/staging"
)

const (
	stageOfflineLocalKey = "MOL_EMBEDDINGS_LOCAL_MODEL_PATH"
	stageOfflineGemmaKey = "MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH"
)

type offlineStageProbe struct {
	input                request
	project, api, models string
	repository, key      string
	files                map[string][]byte
}

func TestOfflineStageCopiesOnlyExactWorkerInputs(t *testing.T) {
	for _, provider := range []string{"local", "embeddinggemma"} {
		for _, apiContext := range []string{".", "api"} {
			t.Run(provider+"/"+apiContext, func(t *testing.T) {
				fixture := newOfflineStageProbe(t, provider, apiContext)
				expectedModelRoot := fixture.models
				if err := fixture.input.validate(); err != nil {
					t.Fatal("the offline staging request did not accept a literal-dollar model root")
				}
				source, state := openOfflineStageProbeSource(t, fixture.input)
				if fixture.input.Config.EnvOverrides[fixture.key] != expectedModelRoot ||
					!bytes.Equal(state, fixture.files[filepath.Join(apiContext, "molecule.go.json")]) {
					t.Fatal("offline staging changed the model root or the selected state bytes")
				}
				destination := offlineStageProbeDestination(t, apiContext)
				if err := copyOfflineWorkerForCheck(source, destination, apiContext, state); err != nil {
					t.Fatal("offline staging did not copy its isolated worker inputs")
				}
				var expectedNames []string
				for name, want := range fixture.files {
					path := filepath.Join(destination, name)
					got, err := os.ReadFile(path)
					info, statErr := os.Lstat(path)
					if err != nil || statErr != nil || !bytes.Equal(got, want) || !info.Mode().IsRegular() ||
						(runtime.GOOS != "windows" && info.Mode().Perm()&0077 != 0) {
						t.Fatal("isolated staging did not preserve exact, private, regular worker files")
					}
					expectedNames = append(expectedNames, filepath.ToSlash(name))
				}
				slices.Sort(expectedNames)
				if got := offlineStageProbeFiles(t, destination); !slices.Equal(got, expectedNames) {
					t.Fatal("offline staging copied unselected files, credentials, dependencies, or weights")
				}
			})
		}
	}
}

func TestOfflineStageRejectsUntrustedWorkerFiles(t *testing.T) {
	for _, example := range []struct{ name, relative string }{
		{"worker directory symlink", "embeddings-worker"},
		{"lock file symlink", "embeddings-worker/models.lock.json"},
		{"state file symlink", "molecule.go.json"},
	} {
		t.Run(example.name, func(t *testing.T) {
			if runtime.GOOS == "windows" {
				t.Skip("creating symbolic links may require extra Windows privileges")
			}
			fixture := newOfflineStageProbe(t, "local", "api")
			path := filepath.Join(fixture.api, filepath.FromSlash(example.relative))
			alias := filepath.Join(fixture.api, "go-worker-link-target")
			if err := os.Rename(path, alias); err != nil || os.Symlink(alias, path) != nil {
				t.Fatal("could not create the synthetic worker symlink")
			}
			if example.relative == "molecule.go.json" {
				requireOfflineStageProbeRejection(t, fixture.input)
				return
			}
			requireOfflineStageProbeCopyRejection(t, fixture.input)
		})
	}
	t.Run("API directory symlink", func(t *testing.T) {
		if runtime.GOOS == "windows" {
			t.Skip("creating symbolic links may require extra Windows privileges")
		}
		fixture := newOfflineStageProbe(t, "local", "api")
		alias := filepath.Join(fixture.project, "go-real-api")
		if err := os.Rename(fixture.api, alias); err != nil || os.Symlink(alias, fixture.api) != nil {
			t.Fatal("could not create the synthetic API directory symlink")
		}
		requireOfflineStageProbeRejection(t, fixture.input)
	})
	t.Run("oversized worker manifest", func(t *testing.T) {
		fixture := newOfflineStageProbe(t, "embeddinggemma", ".")
		path := filepath.Join(fixture.api, "embeddings-worker", "package-lock.json")
		if err := os.Truncate(path, (1<<20)+1); err != nil {
			t.Fatal("could not size the synthetic oversized worker manifest")
		}
		requireOfflineStageProbeCopyRejection(t, fixture.input)
	})
	t.Run("destination state already exists", func(t *testing.T) {
		fixture := newOfflineStageProbe(t, "local", ".")
		source, state := openOfflineStageProbeSource(t, fixture.input)
		destination := offlineStageProbeDestination(t, fixture.input.APIContext)
		path := filepath.Join(destination, "molecule.go.json")
		previous := []byte("go-existing-check-state")
		writeOfflineStageProbeFile(t, path, previous)
		if err := copyOfflineWorkerForCheck(source, destination, fixture.input.APIContext, state); err == nil {
			t.Fatal("offline staging accepted an occupied destination state file")
		}
		if got, err := os.ReadFile(path); err != nil || !bytes.Equal(got, previous) {
			t.Fatal("offline staging overwrote a destination state file")
		}
	})
}

func TestOfflineStageRejectsModelDirectoryOverlap(t *testing.T) {
	t.Run("model inside the real project", func(t *testing.T) {
		fixture := newOfflineStageProbe(t, "local", "api")
		inside := filepath.Join(fixture.project, "go-contained-models")
		if err := os.MkdirAll(filepath.Join(inside, filepath.FromSlash(fixture.repository)), 0700); err != nil {
			t.Fatal("could not create a synthetic model inside the project")
		}
		fixture.input.Config.EnvOverrides[fixture.key] = inside
		requireOfflineStageProbeRejection(t, fixture.input)
	})
	t.Run("real project inside the model subtree", func(t *testing.T) {
		fixture := newOfflineStageProbe(t, "embeddinggemma", ".")
		inside := filepath.Join(fixture.models, filepath.FromSlash(fixture.repository), "go-contained-project")
		if err := os.Rename(fixture.project, inside); err != nil {
			t.Fatal("could not move the synthetic project into the model subtree")
		}
		fixture.input.Config.ProjectPath = inside
		requireOfflineStageProbeRejection(t, fixture.input)
	})
	t.Run("repository symlink escapes its model root", func(t *testing.T) {
		if runtime.GOOS == "windows" {
			t.Skip("creating symbolic links may require extra Windows privileges")
		}
		fixture := newOfflineStageProbe(t, "local", ".")
		model := filepath.Join(fixture.models, filepath.FromSlash(fixture.repository))
		if err := os.Remove(model); err != nil || os.Symlink(t.TempDir(), model) != nil {
			t.Fatal("could not create the synthetic escaping model symlink")
		}
		requireOfflineStageProbeRejection(t, fixture.input)
	})
	t.Run("canonical source alias cannot hide overlap", func(t *testing.T) {
		if runtime.GOOS == "windows" {
			t.Skip("creating symbolic links may require extra Windows privileges")
		}
		fixture := newOfflineStageProbe(t, "embeddinggemma", "api")
		alias := filepath.Join(t.TempDir(), "go-project-alias")
		inside := filepath.Join(fixture.project, "go-contained-models")
		if err := os.Symlink(fixture.project, alias); err != nil ||
			os.MkdirAll(filepath.Join(inside, filepath.FromSlash(fixture.repository)), 0700) != nil {
			t.Fatal("could not create the synthetic source alias and model")
		}
		fixture.input.Config.ProjectPath = alias
		fixture.input.Config.EnvOverrides[fixture.key] = inside
		requireOfflineStageProbeRejection(t, fixture.input)
	})
}

func TestOfflineStageRequiresSelectedState(t *testing.T) {
	for _, example := range []struct{ name, state string }{
		{"requested only", `{"requested":["@molecule/api-ai-embeddings-local"],"injected":["@molecule/api-ai-embeddings"]}`},
		{"wrong selected provider", `{"injected":["@molecule/api-ai-embeddings-embeddinggemma"]}`},
		{"multiple selected providers", `{"injected":["@molecule/api-ai-embeddings-local","@molecule/api-ai-embeddings-embeddinggemma"]}`},
		{"duplicate selected provider", `{"injected":["@molecule/api-ai-embeddings-local","@molecule/api-ai-embeddings-local"]}`},
	} {
		t.Run(example.name, func(t *testing.T) {
			fixture := newOfflineStageProbe(t, "local", "api")
			writeOfflineStageProbeFile(t, filepath.Join(fixture.api, "molecule.go.json"), []byte(example.state))
			requireOfflineStageProbeRejection(t, fixture.input)
		})
	}
}

func TestOfflineStageValidationScopesModelOverridesToDeploys(t *testing.T) {
	root := t.TempDir()
	model := filepath.Join(root, "go-model-$FIXTURE-${GO_FIXTURE}")
	for _, action := range []string{"up", "check", "prerequisites", "list", "health", "logs", "down"} {
		t.Run(action, func(t *testing.T) {
			input := request{
				Action: action, APIContext: "api", Frontend: true,
				Environment: staging.Environment{Slug: "go-offline-stage-fixture"},
				Config:      staging.Config{ProjectPath: root, EnvOverrides: map[string]string{"DATABASE_PATH": "/srv/data/go-app.sqlite"}},
			}
			if err := input.validate(); err != nil {
				t.Fatal("staging lifecycle validation required an unavailable offline model")
			}
			if source, state, err := input.offlineSource(); err != nil || source != nil || state != nil {
				if source != nil {
					_ = source.Close()
				}
				t.Fatal("staging inspected worker state without a deployment model override")
			}
			input.Config.EnvOverrides[stageOfflineLocalKey] = model
			deploy := action == "up" || action == "check"
			if err := input.validate(); (err == nil) != deploy {
				t.Fatal("staging model override validation was not scoped to deploy and check")
			}
			if !deploy {
				return
			}
			for _, invalid := range []string{"go-relative-model", model + "\nnext", model + "\x00"} {
				input.Config.EnvOverrides[stageOfflineLocalKey] = invalid
				if err := input.validate(); err == nil {
					t.Fatal("staging accepted an invalid model path override")
				}
			}
			input.Config.EnvOverrides[stageOfflineLocalKey] = model
			input.Config.EnvOverrides[stageOfflineGemmaKey] = model
			if err := input.validate(); err == nil {
				t.Fatal("staging accepted both offline model settings in one deployment")
			}
		})
	}
}

func newOfflineStageProbe(t *testing.T, provider, apiContext string) offlineStageProbe {
	t.Helper()
	workspace := t.TempDir()
	project := filepath.Join(workspace, "go-stage-project")
	models := filepath.Join(workspace, "go-external-$FIXTURE-${GO_FIXTURE}")
	key, dependency, repository := stageOfflineLocalKey, "@molecule/api-ai-embeddings-local", "Xenova/bge-small-en-v1.5"
	if provider == "embeddinggemma" {
		key, dependency, repository = stageOfflineGemmaKey, "@molecule/api-ai-embeddings-embeddinggemma", "onnx-community/embeddinggemma-2-ONNX"
	}
	if err := os.MkdirAll(filepath.Join(models, filepath.FromSlash(repository)), 0700); err != nil {
		t.Fatal("could not create a synthetic external model layout")
	}
	files := map[string][]byte{
		filepath.Join(apiContext, "molecule.go.json"):                       []byte(fmt.Sprintf("{\n  \"injected\": [%q],\n  \"requested\": [%q]\n}\n", dependency, dependency)),
		filepath.Join(apiContext, "embeddings-worker", "package.json"):      []byte("{\n  \"name\": \"go-worker-fixture\"\n}\n"),
		filepath.Join(apiContext, "embeddings-worker", "package-lock.json"): []byte(`{"lockfileVersion":3,"name":"go-worker-fixture"}`),
		filepath.Join(apiContext, "embeddings-worker", "models.lock.json"):  []byte("{ \"schemaVersion\": 1, \"models\": {} }\n"),
	}
	for name, data := range files {
		writeOfflineStageProbeFile(t, filepath.Join(project, name), data)
	}
	for _, other := range []string{".env", "embeddings-worker/go-extra.txt", "embeddings-worker/node_modules/go-fixture/index.js", "embeddings-worker/onnx/go-fixture.onnx"} {
		writeOfflineStageProbeFile(t, filepath.Join(project, apiContext, filepath.FromSlash(other)), []byte("go-do-not-copy"))
	}
	return offlineStageProbe{
		input: request{
			Action: "check", APIContext: apiContext, Frontend: apiContext == "api",
			Environment: staging.Environment{Slug: "go-offline-stage-fixture"},
			Config:      staging.Config{ProjectPath: project, EnvOverrides: map[string]string{key: models}},
		},
		project: project, api: filepath.Join(project, apiContext), models: models, repository: repository,
		key: key, files: files,
	}
}

func offlineStageProbeDestination(t *testing.T, apiContext string) string {
	t.Helper()
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, apiContext), 0700); err != nil {
		t.Fatal("could not create the isolated staging fixture destination")
	}
	return root
}

func writeOfflineStageProbeFile(t *testing.T, path string, data []byte) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil || os.WriteFile(path, data, 0600) != nil {
		t.Fatal("could not prepare a synthetic offline staging fixture file")
	}
}

func openOfflineStageProbeSource(t *testing.T, input request) (*os.Root, []byte) {
	t.Helper()
	source, state, err := input.offlineSource()
	if err != nil || source == nil || len(state) == 0 {
		t.Fatal("could not read the synthetic offline staging source")
	}
	t.Cleanup(func() { _ = source.Close() })
	return source, state
}

func requireOfflineStageProbeRejection(t *testing.T, input request) {
	t.Helper()
	source, state, err := input.offlineSource()
	if source != nil {
		_ = source.Close()
	}
	if err == nil || source != nil || state != nil {
		t.Fatal("offline staging accepted an untrusted model or project layout")
	}
}

func requireOfflineStageProbeCopyRejection(t *testing.T, input request) {
	t.Helper()
	source, state := openOfflineStageProbeSource(t, input)
	destination := offlineStageProbeDestination(t, input.APIContext)
	if err := copyOfflineWorkerForCheck(source, destination, input.APIContext, state); err == nil {
		t.Fatal("offline staging copied an untrusted worker input")
	}
	if len(offlineStageProbeFiles(t, destination)) != 0 {
		t.Fatal("offline staging wrote partial input files after rejecting the worker source")
	}
}

func offlineStageProbeFiles(t *testing.T, directory string) []string {
	t.Helper()
	var files []string
	if err := fs.WalkDir(os.DirFS(directory), ".", func(name string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		if !entry.Type().IsRegular() {
			return errors.New("unexpected file type in the isolated layout")
		}
		files = append(files, name)
		return nil
	}); err != nil {
		t.Fatal("could not inspect the isolated staging fixture files")
	}
	slices.Sort(files)
	return files
}
