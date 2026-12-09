package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"syscall"

	"{{MODULE}}/core/staging"
	"{{MODULE}}/infrastructure/bond"
	"{{MODULE}}/utilities/stagingstate"
	"{{MODULE}}/{{DRIVER_PATH}}"
)

const maxRequestBytes = 1 << 20

var offlineProfiles = map[string]struct{ provider, repository string }{
	"MOL_EMBEDDINGS_LOCAL_MODEL_PATH":          {"@molecule/api-ai-embeddings-local", "Xenova/bge-small-en-v1.5"},
	"MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH": {"@molecule/api-ai-embeddings-embeddinggemma", "onnx-community/embeddinggemma-2-ONNX"},
}

var (
	stageSlug         = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)
	errComposeCheck   = errors.New("Docker Compose did not validate the isolated Go staging project")
	errComposeMissing = errors.New("Docker was not available for the isolated Go staging check")
)

type request struct {
	Action      string              `json:"action"`
	Config      staging.Config      `json:"config"`
	Environment staging.Environment `json:"environment"`
	Options     staging.LogOptions  `json:"options"`
	APIContext  string              `json:"apiContext"`
	Frontend    bool                `json:"frontend"`
}

type checkResult struct {
	Services []string `json:"services"`
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	stopReading := context.AfterFunc(ctx, func() { _ = os.Stdin.Close() })
	defer stopReading()
	if err := bridge(ctx, os.Stdin, os.Stdout); err != nil {
		if ctx.Err() != nil {
			err = errors.New("Go staging operation canceled")
		}
		_, _ = fmt.Fprintln(os.Stderr, "mlcl Go staging:", err.Error())
		os.Exit(1)
	}
}

func bridge(ctx context.Context, stdin io.Reader, stdout io.Writer) error {
	input, err := readRequest(stdin)
	if err != nil {
		return err
	}
	if err := input.validate(); err != nil {
		return err
	}
	output, err := run(ctx, input)
	if err != nil {
		return err
	}
	if err := json.NewEncoder(stdout).Encode(output); err != nil {
		return errors.New("could not write the Go staging result")
	}
	return nil
}

func readRequest(stdin io.Reader) (request, error) {
	data, err := io.ReadAll(io.LimitReader(stdin, maxRequestBytes+1))
	if err != nil || len(data) > maxRequestBytes {
		return request{}, errors.New("could not read the bounded Go staging request")
	}
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	var input *request
	if err := decoder.Decode(&input); err != nil || input == nil {
		return request{}, errors.New("expected one Go staging request object")
	}
	if err := decoder.Decode(new(json.RawMessage)); err != io.EOF {
		return request{}, errors.New("expected one Go staging request object")
	}
	return *input, nil
}

func (input request) validate() error {
	needsSlug, needsProject := false, false
	switch input.Action {
	case "prerequisites", "check":
	case "list":
		needsProject = true
	case "up", "down", "health", "logs":
		needsProject, needsSlug = true, true
	default:
		return errors.New("unsupported Go staging action")
	}
	if needsProject && strings.TrimSpace(input.Config.ProjectPath) == "" {
		return errors.New("Go staging requires a project directory")
	}
	slug := input.Environment.Slug
	if (needsSlug || slug != "") && (len(slug) > 63 || !stageSlug.MatchString(slug)) {
		return errors.New("invalid Go staging environment slug")
	}
	switch input.APIContext {
	case "api":
	case ".":
		if input.Frontend {
			return errors.New("Go staging with a frontend requires an api directory")
		}
	case "":
		if input.Frontend || input.Action == "up" || input.Action == "check" {
			return errors.New("Go staging requires a supported project layout")
		}
	default:
		return errors.New("Go staging requires a supported project layout")
	}
	offline := false
	for key, value := range input.Config.EnvOverrides {
		if key == "DATABASE_PATH" && value == "/srv/data/go-app.sqlite" {
			continue
		}
		if _, found := offlineProfiles[key]; !found || offline || (input.Action != "up" && input.Action != "check") ||
			!filepath.IsAbs(value) || strings.ContainsAny(value, "\x00\r\n") {
			return errors.New("unsupported Go staging environment override")
		}
		offline = true
	}
	if limits := input.Config.PortRange; limits != nil && (limits.Start < 1 || limits.End > 65535 || limits.End < limits.Start) {
		return errors.New("invalid Go staging port range")
	}
	if input.Action == "logs" {
		if input.Options.Follow || input.Options.Tail < 0 {
			return errors.New("Go staging logs require a nonnegative tail count and no streaming")
		}
		switch input.Options.Service {
		case "", staging.API, staging.App, staging.All:
		default:
			return errors.New("unsupported Go staging log service")
		}
	}
	return nil
}

func stageDriver(runner dockercompose.Runner) (staging.Driver, error) {
	registry := &bond.Registry{}
	if err := staging.SetProvider(registry, dockercompose.New(runner, nil)); err != nil {
		return nil, errors.New("could not register the Go staging driver")
	}
	driver, found := staging.GetProvider(registry)
	if !found {
		return nil, errors.New("could not resolve the Go staging driver")
	}
	return driver, nil
}

func run(ctx context.Context, input request) (any, error) {
	if input.Action == "check" {
		return check(ctx, input)
	}
	if input.Action == "up" {
		source, _, err := input.offlineSource()
		if err != nil {
			return nil, err
		}
		if source != nil {
			_ = source.Close()
		}
	}
	driver, err := stageDriver(nil)
	if err != nil {
		return nil, err
	}
	config, environment := input.Config, input.Environment
	var result any
	switch input.Action {
	case "prerequisites":
		result, err = driver.CheckPrerequisites(ctx)
	case "up":
		result, err = driver.Up(ctx, environment, config)
	case "down":
		err = driver.Down(ctx, environment, config)
	case "health":
		result, err = driver.Health(ctx, environment, config)
	case "logs":
		result, err = driver.Logs(ctx, environment, config, input.Options)
	case "list":
		result, err = driver.List(ctx, config)
	}
	if err != nil {
		if errors.Is(err, stagingstate.ErrEnvironmentConflict) {
			return nil, errors.New("the Go staging slug belongs to a different branch or driver")
		}
		if errors.Is(err, stagingstate.ErrPort) {
			return nil, errors.New("the Go staging ports conflict with another environment")
		}
		return nil, errors.New("Go staging " + input.Action + " failed")
	}
	return result, nil
}

func check(ctx context.Context, input request) (result checkResult, err error) {
	source, state, err := input.offlineSource()
	if err != nil {
		return checkResult{}, err
	}
	if source != nil {
		defer source.Close()
	}
	project, err := os.MkdirTemp("", "go-mlcl-staging-check-")
	if err != nil {
		return checkResult{}, errors.New("could not create an isolated Go staging check")
	}
	defer func() {
		if cleanupErr := os.RemoveAll(project); cleanupErr != nil && err == nil {
			err = errors.New("could not remove the isolated Go staging check")
		}
	}()
	projectPath, err := filepath.Abs(project)
	if err != nil || writeCheckManifests(projectPath, input.APIContext, input.Frontend) != nil {
		return checkResult{}, errors.New("could not prepare the isolated Go staging layout")
	}
	if source != nil && copyOfflineWorkerForCheck(source, projectPath, input.APIContext, state) != nil {
		return checkResult{}, errors.New("could not copy the regular offline embeddings worker manifests for the Go staging check")
	}
	config, environment := input.Config, input.Environment
	config.ProjectPath = projectPath
	config.PortRange = nil
	environment.DriverMeta = map[string]json.RawMessage{
		"apiPort": json.RawMessage("41001"), "appPort": json.RawMessage("41002"), "dbPort": json.RawMessage("41003"),
	}
	if environment.Slug == "" {
		environment.Slug = "go-mlcl-staging-check"
	}
	if environment.Branch == "" {
		environment.Branch = environment.Slug
	}
	driver, err := stageDriver(validationRunner(projectPath, environment.Slug))
	if err != nil {
		return checkResult{}, err
	}
	urls, err := driver.Up(ctx, environment, config)
	if err != nil {
		if errors.Is(err, errComposeMissing) {
			return checkResult{}, errComposeMissing
		}
		if errors.Is(err, errComposeCheck) {
			return checkResult{}, errComposeCheck
		}
		return checkResult{}, errors.New("could not validate the generated Go staging Compose project")
	}
	store, err := stagingstate.Open(projectPath)
	if err != nil {
		return checkResult{}, errors.New("could not open the isolated Go staging state")
	}
	record, found, err := store.Get(ctx, environment.Slug)
	ports := record.Ports
	if err != nil || !found || record.Status != stagingstate.Running || ports.API == 0 || ports.App == 0 || ports.DB == 0 ||
		ports.API == ports.App || ports.API == ports.DB || ports.App == ports.DB || urls.API == "" || (urls.App != "") != input.Frontend {
		return checkResult{}, errors.New("the Go staging check did not reserve distinct ports for its layout")
	}
	services := []string{"api", "db"}
	if urls.App != "" {
		services = append(services, "app")
	}
	return checkResult{Services: services}, nil
}

func (input request) offlineSource() (root *os.Root, state []byte, err error) {
	var key string
	for setting := range offlineProfiles {
		if _, found := input.Config.EnvOverrides[setting]; found {
			key = setting
			break
		}
	}
	if key == "" {
		return nil, nil, nil
	}
	profile := offlineProfiles[key]
	invalid := errors.New("invalid offline embeddings configuration for the Go staging project")
	project, err := filepath.EvalSymlinks(input.Config.ProjectPath)
	if err != nil {
		return nil, nil, invalid
	}
	project, err = filepath.Abs(project)
	if err != nil {
		return nil, nil, invalid
	}
	modelRoot, err := filepath.EvalSymlinks(input.Config.EnvOverrides[key])
	if err != nil {
		return nil, nil, invalid
	}
	model, err := filepath.EvalSymlinks(filepath.Join(modelRoot, filepath.FromSlash(profile.repository)))
	if err != nil || !withinDirectory(modelRoot, model) || withinDirectory(project, model) || withinDirectory(model, project) {
		return nil, nil, errors.New("the pinned offline model must be inside its model root and outside the Go staging project")
	}
	source, err := os.OpenRoot(project)
	if err != nil {
		return nil, nil, invalid
	}
	defer func() {
		if root == nil {
			_ = source.Close()
		}
	}()
	api, err := source.Lstat(input.APIContext)
	if err != nil || !api.IsDir() {
		return nil, nil, invalid
	}
	state, err = readStageWorkerFile(source, filepath.Join(input.APIContext, "molecule.go.json"))
	var selected struct{ Injected []string }
	if err != nil || json.Unmarshal(state, &selected) != nil {
		return nil, nil, invalid
	}
	count := 0
	for _, name := range selected.Injected {
		for _, supported := range offlineProfiles {
			if name == supported.provider {
				if name != profile.provider {
					return nil, nil, invalid
				}
				count++
			}
		}
	}
	if count != 1 {
		return nil, nil, invalid
	}
	return source, state, nil
}

func withinDirectory(parent, child string) bool {
	name, err := filepath.Rel(parent, child)
	return err == nil && name != ".." && !strings.HasPrefix(name, ".."+string(filepath.Separator))
}

func readStageWorkerFile(root *os.Root, path string) ([]byte, error) {
	const maximum = 1 << 20
	invalid := errors.New("expected a bounded regular worker file")
	info, err := root.Lstat(path)
	if err != nil || !info.Mode().IsRegular() || info.Size() > maximum {
		return nil, invalid
	}
	file, err := root.Open(path)
	if err != nil {
		return nil, invalid
	}
	defer file.Close()
	actual, err := file.Stat()
	if err != nil || !os.SameFile(info, actual) {
		return nil, invalid
	}
	data, err := io.ReadAll(io.LimitReader(file, maximum+1))
	if err != nil || int64(len(data)) != info.Size() {
		return nil, invalid
	}
	return data, nil
}

func copyOfflineWorkerForCheck(source *os.Root, project, apiContext string, state []byte) error {
	worker := filepath.Join(apiContext, "embeddings-worker")
	info, err := source.Lstat(worker)
	if err != nil || !info.IsDir() {
		return errors.New("expected a regular offline embeddings worker directory")
	}
	files := map[string][]byte{filepath.Join(apiContext, "molecule.go.json"): state}
	for _, name := range []string{"package.json", "package-lock.json", "models.lock.json"} {
		path := filepath.Join(worker, name)
		data, err := readStageWorkerFile(source, path)
		if err != nil {
			return err
		}
		files[path] = data
	}
	if err := os.Mkdir(filepath.Join(project, worker), 0700); err != nil {
		return err
	}
	for name, data := range files {
		file, err := os.OpenFile(filepath.Join(project, name), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil {
			return err
		}
		_, writeErr := file.Write(data)
		if err := errors.Join(writeErr, file.Close()); err != nil {
			return err
		}
	}
	return nil
}

func writeCheckManifests(project, apiContext string, frontend bool) error {
	files := map[string]string{
		filepath.Join(apiContext, "go.mod"): "module example.invalid/go-staging-check\n\ngo 1.26.0\n",
		filepath.Join(apiContext, "go.sum"): "",
	}
	if frontend {
		files["package.json"] = `{"name":"go-staging-check","private":true,"workspaces":["app"]}`
		files["package-lock.json"] = `{"name":"go-staging-check","lockfileVersion":3,"packages":{"":{"name":"go-staging-check","workspaces":["app"]},"app":{"name":"go-staging-check-app"}}}`
		files[filepath.Join("app", "package.json")] = `{"name":"go-staging-check-app","private":true}`
	}
	for name, content := range files {
		path := filepath.Join(project, name)
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			return err
		}
		if err := os.WriteFile(path, []byte(content), 0600); err != nil {
			return err
		}
	}
	return nil
}

func validationRunner(project, slug string) dockercompose.Runner {
	file := filepath.Join(".molecule", "staging", "docker-compose.staging-"+slug+".yml")
	expected := []string{"compose", "-f", file, "-p", "molecule-staging-" + slug, "up", "--detach", "--build", "--wait"}
	return func(ctx context.Context, directory string, args []string, overrides map[string]string) ([]byte, error) {
		if directory != project || !slices.Equal(args, expected) {
			return nil, errors.New("unsafe Go staging check operation")
		}
		checkArgs := append(slices.Clone(expected[:5]), "config", "--quiet")
		command := exec.CommandContext(ctx, "docker", checkArgs...)
		command.Dir = project
		command.Env = make([]string, 0, 12)
		for _, key := range []string{"PATH", "HOME", "USERPROFILE", "SYSTEMROOT", "TMPDIR", "TEMP", "TMP", "DOCKER_CONFIG", "DOCKER_CLI_PLUGIN_EXTRA_DIRS"} {
			if value, ok := os.LookupEnv(key); ok {
				command.Env = append(command.Env, key+"="+value)
			}
		}
		for key, value := range overrides {
			command.Env = append(command.Env, key+"="+value)
		}
		command.Stdout, command.Stderr = io.Discard, io.Discard
		if err := command.Run(); err != nil {
			if errors.Is(err, exec.ErrNotFound) {
				return nil, errComposeMissing
			}
			return nil, errComposeCheck
		}
		return nil, nil
	}
}
