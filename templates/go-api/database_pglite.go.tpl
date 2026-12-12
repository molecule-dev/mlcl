	modules := strings.TrimSpace(os.Getenv("PGLITE_NODE_DIR"))
	if modules == "" {
		modules = {{PGLITE_RUNTIME_DIRECTORY}}
	}
{{PGLITE_BIGINT_SETUP}}
	vectorEnabled, err := envBool("PGLITE_PGVECTOR")
	if err != nil {
		return nil, err
	}
	var extensions []database.Extension
	if selected := strings.TrimSpace(os.Getenv("PGLITE_EXTENSIONS")); selected != "" {
		for _, name := range strings.Split(selected, ",") {
			extensions = append(extensions, database.Extension(strings.TrimSpace(name)))
		}
	}
	pool, err := database.OpenEmbedded(ctx, database.EmbeddedConfig{
		DataDir: connection, ModulesDir: modules{{PGLITE_BIGINT_CONFIG}},
		Options: database.EngineOptions{Vector: vectorEnabled, Extensions: extensions},
	})
	if errors.Is(err, database.ErrConfig) {
		return nil, errors.New("invalid PGlite configuration; check PGLITE_EXTENSIONS for unsupported or duplicate names")
	}
	if errors.Is(err, database.ErrEngine) {
		return nil, errors.New("could not start PGlite; confirm Node and the pinned packages are installed in " + {{PGLITE_RUNTIME_DIRECTORY}})
	}
	if errors.Is(err, database.ErrDirectoryInUse) {
		return nil, errors.New("another PGlite engine already owns the configured database directory")
	}
