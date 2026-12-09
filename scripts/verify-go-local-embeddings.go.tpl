package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"math"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/embeddings"
)

const (
	localProbeNodeDir  = "MOLECULE_EMBEDDINGS_NODE_DIR"
	localProbeBGE      = "Xenova/bge-small-en-v1.5"
	localProbeGemma    = "onnx-community/embeddinggemma-2-ONNX"
	localProbeDocument = "go-local-embeddings-document"
	localProbeQuery    = "go-local-embeddings-query"
	localProbeHalt     = "go-local-embeddings-halt"
)

type localEmbeddingProbe struct {
	mode, model, modelSetting string
	worker, modelRoot         string
	journal, blocked          string
	artifacts                 map[string]embeddingModelArtifact
}

func TestGeneratedLocalEmbeddings(t *testing.T) {
	mode := os.Getenv("GO_MLCL_LOCAL_EMBEDDINGS_MODE")
	if mode == "" {
		t.Skip("local embeddings verifier mode was not set")
	}
	probe := setupLocalEmbeddingProbe(t, mode)
	t.Run("startup requires offline model root", func(t *testing.T) {
		checkLocalEmbeddingStartup(t, probe)
	})
	t.Run("artifact trust boundary", func(t *testing.T) {
		checkLocalEmbeddingArtifacts(t, probe)
	})
	t.Run("native child lifecycle", func(t *testing.T) {
		checkLocalEmbeddingWorker(t, probe)
	})
}

func setupLocalEmbeddingProbe(t *testing.T, mode string) localEmbeddingProbe {
	t.Helper()
	probe := localEmbeddingProbe{mode: mode, worker: t.TempDir(), modelRoot: t.TempDir(), artifacts: make(map[string]embeddingModelArtifact)}
	files := map[string]string{"config.json": `{}`, "tokenizer.json": `{}`}
	switch mode {
	case "local":
		probe.model, probe.modelSetting = localProbeBGE, "MOL_EMBEDDINGS_LOCAL_MODEL_PATH"
		files["onnx/model.onnx"] = "go-fake-fp32-bge"
	case "embeddinggemma":
		probe.model, probe.modelSetting = localProbeGemma, "MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH"
		files["onnx/model_quantized.onnx"] = "go-fake-q8-gemma"
		files["onnx/model_quantized.onnx_data"] = "go-fake-q8-gemma-external-data"
	default:
		t.Fatal("unknown local embeddings verifier mode")
	}
	for name, content := range files {
		digest := sha256.Sum256([]byte(content))
		probe.artifacts[name] = embeddingModelArtifact{SHA256: hex.EncodeToString(digest[:]), Size: int64(len(content))}
		writeLocalEmbeddingProbeFile(t, filepath.Join(probe.modelRoot, filepath.FromSlash(probe.model), filepath.FromSlash(name)), []byte(content))
	}
	for _, name := range []string{"package.json", "package-lock.json", "models.lock.json"} {
		contents, err := os.ReadFile(filepath.Join("embeddings-worker", name))
		if err != nil {
			t.Fatal("generated app is missing a locked embeddings worker asset")
		}
		writeLocalEmbeddingProbeFile(t, filepath.Join(probe.worker, name), contents)
	}
	module := filepath.Join(probe.worker, "node_modules", "@huggingface", "transformers")
	probe.journal, probe.blocked = filepath.Join(module, "go-local-loads.jsonl"), filepath.Join(module, "go-local-inference-started")
	writeLocalEmbeddingProbeFile(t, filepath.Join(module, "package.json"),
		[]byte(`{"name":"@huggingface/transformers","version":"4.3.1","type":"module","exports":"./index.mjs"}`))
	modelRoot, err := json.Marshal(probe.modelRoot)
	if err != nil {
		t.Fatal("could not encode the offline model fixture root")
	}
	javascript := strings.ReplaceAll(localEmbeddingsProbeModule, "__MODEL_ROOT__", string(modelRoot))
	writeLocalEmbeddingProbeFile(t, filepath.Join(module, "index.mjs"), []byte(javascript))
	return probe
}

func (probe localEmbeddingProbe) setting(key string) string {
	switch key {
	case localProbeNodeDir:
		return probe.worker
	case probe.modelSetting:
		return probe.modelRoot
	default:
		return ""
	}
}

func checkLocalEmbeddingStartup(t *testing.T, probe localEmbeddingProbe) {
	t.Helper()
	t.Setenv(localProbeNodeDir, probe.worker)
	t.Setenv(probe.modelSetting, "")
	t.Setenv("JWT_SECRET", strings.Repeat("go-local-embeddings-fixture", 2))
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	var database string
	if databaseTestEnv == "" {
		database = filepath.Join(t.TempDir(), "go-local-embeddings-unopened.sqlite")
		t.Setenv(databaseEnv, database)
	}
	application, err := newApplication(t.Context())
	if err == nil {
		_ = application.Close()
		t.Fatal("generated app started without an offline embeddings model root")
	}
	if !strings.Contains(err.Error(), probe.modelSetting) {
		t.Fatal("generated app did not identify the missing offline model setting")
	}
	if database != "" {
		if _, err := os.Stat(database); !errors.Is(err, fs.ErrNotExist) {
			t.Fatal("invalid embeddings settings reached SQLite startup")
		}
	}
}

func checkLocalEmbeddingArtifacts(t *testing.T, probe localEmbeddingProbe) {
	t.Helper()
	repository := filepath.Join(probe.modelRoot, filepath.FromSlash(probe.model))
	config := filepath.Join(repository, "config.json")
	t.Run("worker lock integrity", func(t *testing.T) {
		lock := filepath.Join(probe.worker, "models.lock.json")
		original, err := os.ReadFile(lock)
		if err != nil || len(original) == 0 {
			t.Fatal("could not read the generated model lock fixture")
		}
		modified := slices.Clone(original)
		modified[0] ^= 1
		writeLocalEmbeddingProbeFile(t, lock, modified)
		t.Cleanup(func() { writeLocalEmbeddingProbeFile(t, lock, original) })
		expectLocalEmbeddingConfigRejection(t, probe)
	})
	t.Run("incorrect installed worker version", func(t *testing.T) {
		manifest := filepath.Join(probe.worker, "node_modules", "@huggingface", "transformers", "package.json")
		original, err := os.ReadFile(manifest)
		if err != nil {
			t.Fatal("could not read the generated worker package fixture")
		}
		modified := strings.Replace(string(original), `"4.3.1"`, `"4.3.2"`, 1)
		if modified == string(original) {
			t.Fatal("could not replace the pinned fixture package version")
		}
		writeLocalEmbeddingProbeFile(t, manifest, []byte(modified))
		t.Cleanup(func() { writeLocalEmbeddingProbeFile(t, manifest, original) })
		expectLocalEmbeddingConfigRejection(t, probe)
	})
	t.Run("incorrect digest", func(t *testing.T) {
		writeLocalEmbeddingProbeFile(t, config, []byte("[]"))
		t.Cleanup(func() { writeLocalEmbeddingProbeFile(t, config, []byte("{}")) })
		expectLocalEmbeddingConfigRejection(t, probe)
	})
	t.Run("unexpected model file", func(t *testing.T) {
		extra := filepath.Join(repository, "go-unpinned-model-file.json")
		writeLocalEmbeddingProbeFile(t, extra, []byte("{}"))
		t.Cleanup(func() { removeLocalEmbeddingProbeFile(t, extra) })
		expectLocalEmbeddingConfigRejection(t, probe)
	})
	t.Run("symbolic link", func(t *testing.T) {
		target := filepath.Join(t.TempDir(), "go-matching-model-fixture.json")
		writeLocalEmbeddingProbeFile(t, target, []byte("{}"))
		removeLocalEmbeddingProbeFile(t, config)
		t.Cleanup(func() {
			if err := os.Remove(config); err != nil && !errors.Is(err, fs.ErrNotExist) {
				t.Error("could not remove the model fixture symlink")
			}
			writeLocalEmbeddingProbeFile(t, config, []byte("{}"))
		})
		if err := os.Symlink(target, config); err != nil {
			t.Fatal("could not create the model fixture symlink")
		}
		expectLocalEmbeddingConfigRejection(t, probe)
	})
	if _, err := os.Stat(probe.journal); !errors.Is(err, fs.ErrNotExist) {
		t.Fatal("embeddings artifact validation started its model worker")
	}
}

func expectLocalEmbeddingConfigRejection(t *testing.T, probe localEmbeddingProbe) {
	t.Helper()
	_, closeProvider, err := newManagedEmbeddings(probe.setting, probe.artifacts)
	if closeProvider != nil {
		_ = closeProvider()
	}
	if err == nil {
		t.Fatal("the managed embeddings provider accepted an untrusted model layout")
	}
}

func checkLocalEmbeddingWorker(t *testing.T, probe localEmbeddingProbe) {
	t.Helper()
	provider, closeProvider, err := newManagedEmbeddings(probe.setting, probe.artifacts)
	if err != nil || provider == nil || provider.Name() != probe.mode || closeProvider == nil {
		t.Fatal("the generated embeddings helper did not configure its provider")
	}
	closed := false
	t.Cleanup(func() {
		if !closed && closeProvider() != nil {
			t.Error("could not close the managed embeddings worker")
		}
	})
	if _, err := os.Stat(probe.journal); !errors.Is(err, fs.ErrNotExist) {
		t.Fatal("the managed embeddings provider launched its worker eagerly")
	}
	ctx, cancel := context.WithTimeout(t.Context(), 15*time.Second)
	defer cancel()
	first, err := provider.Embed(ctx, []string{localProbeDocument}, embeddings.Options{})
	if err != nil || first.Model != probe.model || first.Usage != (embeddings.Usage{}) || len(first.Vectors) != 1 {
		t.Fatal("the managed provider did not return a local embedding")
	}
	queryOptions := embeddings.Options{}
	if probe.mode == "embeddinggemma" {
		queryOptions.Dimensions = 128
		if !slices.Equal(embeddings.Modalities(provider), []embeddings.Modality{embeddings.Text}) || len(first.Vectors[0]) != 768 || first.Vectors[0][700] != 12 {
			t.Fatal("EmbeddingGemma did not use its text-only 768-dimensional default")
		}
	} else if !slices.Equal(first.Vectors[0], []float64{1, 0}) {
		t.Fatal("BGE did not use the fake local feature extractor")
	}
	second, err := embeddings.EmbedQuery(ctx, provider, localProbeQuery, queryOptions)
	if err != nil {
		t.Fatal("the managed provider did not embed the fixture query")
	}
	if probe.mode == "embeddinggemma" {
		if len(second) != 128 || math.Abs(second[0]-0.6) > 1e-12 || math.Abs(second[1]-0.8) > 1e-12 {
			t.Fatal("EmbeddingGemma did not normalize its truncated query vector")
		}
	} else if !slices.Equal(second, []float64{2, 1}) {
		t.Fatal("BGE did not reuse the same worker for a second request")
	}
	caches := readLocalEmbeddingProbeLoads(t, probe.journal)
	if len(caches) != 1 || !filepath.IsAbs(caches[0]) {
		t.Fatal("the managed provider did not reuse one worker with an owned temporary cache")
	}
	cache := caches[0]
	if info, err := os.Stat(cache); err != nil || !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		t.Fatal("the inference cache was not a private temporary directory")
	}
	checkLocalEmbeddingCancellation(t, ctx, provider, probe.blocked)
	if _, err := provider.Embed(ctx, []string{localProbeDocument}, embeddings.Options{}); err != nil {
		t.Fatal("the managed provider did not restart a canceled worker")
	}
	if got := readLocalEmbeddingProbeLoads(t, probe.journal); !slices.Equal(got, []string{cache, cache}) {
		t.Fatal("the managed provider did not replace the worker in its owned cache")
	}
	closed = true
	if err := closeProvider(); err != nil {
		t.Fatal("could not close the managed embeddings worker")
	}
	if _, err := provider.Embed(ctx, []string{localProbeDocument}, embeddings.Options{}); !errors.Is(err, context.Canceled) {
		t.Fatal("the closed embeddings provider accepted another inference request")
	}
	if _, err := os.Stat(cache); !errors.Is(err, fs.ErrNotExist) {
		t.Fatal("the managed provider did not remove its temporary inference cache")
	}
}

func checkLocalEmbeddingCancellation(t *testing.T, ctx context.Context, provider embeddings.Provider, marker string) {
	t.Helper()
	active, stop := context.WithCancel(ctx)
	defer stop()
	result := make(chan error, 1)
	go func() {
		_, err := provider.Embed(active, []string{localProbeHalt}, embeddings.Options{})
		result <- err
	}()
	ticker := time.NewTicker(10 * time.Millisecond)
	defer ticker.Stop()
	for {
		if _, err := os.Stat(marker); err == nil {
			break
		} else if !errors.Is(err, fs.ErrNotExist) {
			t.Fatal("could not read the blocked inference fixture marker")
		}
		select {
		case <-result:
			t.Fatal("the fake worker did not block on the requested inference")
		case <-ctx.Done():
			t.Fatal("the fake worker did not signal that inference had started")
		case <-ticker.C:
		}
	}
	stop()
	select {
	case err := <-result:
		if !errors.Is(err, context.Canceled) {
			t.Fatal("canceling inference did not terminate the blocked worker")
		}
	case <-ctx.Done():
		t.Fatal("the blocked inference did not return after cancellation")
	}
}

func readLocalEmbeddingProbeLoads(t *testing.T, journal string) []string {
	t.Helper()
	contents, err := os.ReadFile(journal)
	if err != nil {
		t.Fatal("could not read the model load fixture journal")
	}
	var paths []string
	for _, line := range strings.Split(strings.TrimSpace(string(contents)), "\n") {
		var path string
		if err := json.Unmarshal([]byte(line), &path); err != nil {
			t.Fatal("the model load fixture recorded an invalid cache path")
		}
		paths = append(paths, path)
	}
	return paths
}

func writeLocalEmbeddingProbeFile(t *testing.T, path string, contents []byte) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		t.Fatal("could not create local embeddings fixture directories")
	}
	if err := os.WriteFile(path, contents, 0600); err != nil {
		t.Fatal("could not write a local embeddings fixture file")
	}
}

func removeLocalEmbeddingProbeFile(t *testing.T, path string) {
	t.Helper()
	if err := os.Remove(path); err != nil {
		t.Fatal("could not remove a local embeddings fixture file")
	}
}

const localEmbeddingsProbeModule = `import { appendFileSync, writeFileSync, statSync } from 'node:fs'

export const env = {}
const modelRoot = __MODEL_ROOT__
const document = 'go-local-embeddings-document'
const query = 'go-local-embeddings-query'
const halt = 'go-local-embeddings-halt'
const journal = new URL('./go-local-loads.jsonl', import.meta.url)
const blocked = new URL('./go-local-inference-started', import.meta.url)

function checkOffline() {
  if (env.localModelPath !== modelRoot || env.allowRemoteModels !== false ||
      env.allowLocalModels !== true || !env.cacheDir || !statSync(env.cacheDir).isDirectory()) {
    throw new Error('unexpected offline fixture configuration')
  }
}

function noteLoad() {
  checkOffline()
  appendFileSync(journal, JSON.stringify(env.cacheDir) + '\n', { mode: 0o600 })
}

async function hold() {
  writeFileSync(blocked, '', { mode: 0o600 })
  await new Promise(resolve => setTimeout(resolve, 30000))
}

export async function pipeline(task, model, { session_options }) {
  if (task !== 'feature-extraction' || model !== 'Xenova/bge-small-en-v1.5' ||
      session_options.intraOpNumThreads !== 1 || session_options.interOpNumThreads !== 1) {
    throw new Error('unexpected local pipeline settings')
  }
  noteLoad()
  let count = 0
  return async (texts, { pooling, normalize }) => {
    if (pooling !== 'cls' || normalize !== true || texts.some(text => ![document, query, halt].includes(text))) {
      throw new Error('unexpected local input or normalization')
    }
    if (texts.includes(halt)) await hold()
    return { tolist: () => texts.map(text => [++count, text === query ? 1 : 0]) }
  }
}

export const AutoConfig = {
  async from_pretrained(model) {
    checkOffline()
    if (model !== 'onnx-community/embeddinggemma-2-ONNX') throw new Error('unexpected Gemma model')
    return { vision_config: {}, audio_config: {} }
  },
}

export const AutoProcessor = {
  async from_pretrained() { throw new Error('unexpected media processor for text-only embeddings') },
}

export const AutoTokenizer = {
  async from_pretrained(model) {
    if (model !== 'onnx-community/embeddinggemma-2-ONNX') throw new Error('unexpected Gemma tokenizer model')
    return (texts, options) => {
      const expected = ['title: none | text: ' + document, 'task: search result | query: ' + query, 'title: none | text: ' + halt]
      if (!options.padding || !options.truncation || texts.some(text => !expected.includes(text))) {
        throw new Error('unexpected Gemma text prefixes')
      }
      return texts
    }
  },
}

export const AutoModel = {
  async from_pretrained(model, { config, dtype, device, session_options }) {
    if (model !== 'onnx-community/embeddinggemma-2-ONNX' || dtype !== 'q8' || device !== 'cpu' ||
        config.vision_config !== null || config.audio_config !== null ||
        session_options.intraOpNumThreads !== 1 || session_options.interOpNumThreads !== 1) {
      throw new Error('unexpected Gemma text encoder settings')
    }
    noteLoad()
    return async (texts) => {
      if (texts.some(text => text.endsWith(halt))) await hold()
      return { sentence_embedding: { tolist: () => texts.map(() => {
        const vector = Array(768).fill(0)
        vector[0] = 3
        vector[1] = 4
        vector[700] = 12
        return vector
      }) } }
    }
  },
}
`
