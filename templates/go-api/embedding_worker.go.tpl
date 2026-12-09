type embeddingModelArtifact struct {
	Size   int64
	SHA256 string
}

func newManagedEmbeddings(setting func(string) string, artifacts map[string]embeddingModelArtifact) (embeddings.Provider, func() error, error) {
	const modelEnv = {{EMBEDDINGS_MODEL_PATH_ENV}}
	const model = {{EMBEDDINGS_MODEL_ID}}
	modelPath := strings.TrimSpace(setting(modelEnv))
	if modelPath == "" {
		return nil, nil, errors.New(modelEnv + " is required for the offline embeddings model; see embeddings-worker/models.lock.json")
	}
	workerPath, err := validatedEmbeddingWorker(setting("MOLECULE_EMBEDDINGS_NODE_DIR"))
	if err != nil {
		return nil, nil, err
	}
	modelPath, err = validatedEmbeddingModel(modelPath, model, artifacts)
	if err != nil {
		return nil, nil, errors.New(modelEnv + " must contain exactly the pinned model files in embeddings-worker/models.lock.json")
	}
	cache, err := os.MkdirTemp("", "go-embeddings-")
	if err != nil {
		return nil, nil, errors.New("could not create a private offline embeddings cache")
	}
	allowRemote := false
	provider, err := embeddingbackend.New(embeddingbackend.Config{
		Model: model, NodeDir: workerPath, LocalModelPath: modelPath,
		CacheDir: cache, AllowRemoteModels: &allowRemote, RequestTimeout: 5 * time.Minute,
{{EMBEDDINGS_NATIVE_CONFIG}}
	})
	if err != nil {
		return nil, nil, errors.Join(errors.New("could not configure the pinned offline embeddings provider"), os.RemoveAll(cache))
	}
	return provider, func() error {
		return errors.Join(provider.Close(), os.RemoveAll(cache))
	}, nil
}

func validatedEmbeddingWorker(path string) (string, error) {
	directory := strings.TrimSpace(path)
	if directory == "" {
		directory = {{EMBEDDINGS_WORKER_DIR}}
	}
	invalid := errors.New("install Node 22+ and run npm ci --ignore-scripts in the pinned embeddings-worker directory; check MOLECULE_EMBEDDINGS_NODE_DIR")
	node, err := exec.LookPath("node")
	if err != nil {
		return "", invalid
	}
	absolute, err := filepath.Abs(directory)
	if err != nil {
		return "", invalid
	}
	root, err := os.OpenRoot(absolute)
	if err != nil {
		return "", invalid
	}
	defer root.Close()
	if !validateEmbeddingArtifact(root, "package-lock.json", embeddingModelArtifact{Size: {{EMBEDDINGS_WORKER_LOCK_SIZE}}, SHA256: {{EMBEDDINGS_WORKER_LOCK_HASH}}}) ||
		!validateEmbeddingArtifact(root, "models.lock.json", embeddingModelArtifact{Size: {{EMBEDDINGS_MODEL_LOCK_SIZE}}, SHA256: {{EMBEDDINGS_MODEL_LOCK_HASH}}}) {
		return "", invalid
	}
	for _, name := range []string{"node_modules", "node_modules/@huggingface", "node_modules/@huggingface/transformers"} {
		info, err := root.Lstat(name)
		if err != nil || !info.IsDir() {
			return "", invalid
		}
	}
	const manifest = "node_modules/@huggingface/transformers/package.json"
	info, err := root.Lstat(manifest)
	if err != nil || !info.Mode().IsRegular() || info.Size() > 128<<10 {
		return "", invalid
	}
	file, err := root.Open(manifest)
	if err != nil {
		return "", invalid
	}
	defer file.Close()
	var installed struct {
		Name    string `json:"name"`
		Version string `json:"version"`
	}
	if err := json.NewDecoder(io.LimitReader(file, 128<<10)).Decode(&installed); err != nil ||
		installed.Name != "@huggingface/transformers" || installed.Version != {{EMBEDDINGS_TRANSFORMERS_VERSION}} {
		return "", invalid
	}
	// Resolve the worker's entry point without importing model code or running inference.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	const inspectWorker = `
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const entry = fileURLToPath(import.meta.resolve('@huggingface/transformers'))
if (Number(process.versions.node.split('.')[0]) < 22 || !statSync(entry).isFile()) process.exit(1)
`
	probe := exec.CommandContext(ctx, node, "--input-type=module", "-e", inspectWorker)
	probe.Dir = absolute
	probe.Env = []string{"PATH=" + os.Getenv("PATH"), "LANG=C", "NODE_NO_WARNINGS=1"}
	if err := probe.Run(); err != nil {
		return "", invalid
	}
	return absolute, nil
}

func validatedEmbeddingModel(directory, model string, artifacts map[string]embeddingModelArtifact) (string, error) {
	absolute, err := filepath.Abs(directory)
	if err != nil {
		return "", err
	}
	root, err := os.OpenRoot(absolute)
	if err != nil {
		return "", err
	}
	defer root.Close()
	invalid := errors.New("invalid model bundle")
	owner, _, _ := strings.Cut(model, "/")
	for _, path := range []string{owner, model} {
		info, err := root.Lstat(path)
		if err != nil || !info.IsDir() {
			return "", invalid
		}
	}
	verified := 0
	err = fs.WalkDir(root.FS(), model, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.IsDir() {
			return nil
		}
		artifact, locked := artifacts[strings.TrimPrefix(path, model+"/")]
		if !locked || !entry.Type().IsRegular() || !validateEmbeddingArtifact(root, path, artifact) {
			return invalid
		}
		verified++
		return nil
	})
	if err != nil || verified != len(artifacts) || verified == 0 {
		return "", invalid
	}
	return absolute, nil
}

func validateEmbeddingArtifact(root *os.Root, name string, artifact embeddingModelArtifact) bool {
	info, err := root.Lstat(name)
	if err != nil || !info.Mode().IsRegular() || info.Size() != artifact.Size {
		return false
	}
	file, err := root.Open(name)
	if err != nil {
		return false
	}
	defer file.Close()
	hash := sha256.New()
	size, err := io.Copy(hash, io.LimitReader(file, artifact.Size+1))
	return err == nil && size == artifact.Size && hex.EncodeToString(hash.Sum(nil)) == artifact.SHA256
}
