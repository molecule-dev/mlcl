	modules := strings.TrimSpace(os.Getenv("PGLITE_NODE_DIR"))
	if modules == "" {
		modules = {{PGLITE_RUNTIME_DIRECTORY}}
	}
{{PGLITE_BIGINT_SETUP}}
	pool, err := database.OpenEmbedded(ctx, database.EmbeddedConfig{DataDir: connection, ModulesDir: modules{{PGLITE_BIGINT_CONFIG}}})
	if errors.Is(err, database.ErrEngine) {
		return nil, errors.New("could not start PGlite; confirm Node and the pinned packages are installed in " + {{PGLITE_RUNTIME_DIRECTORY}})
	}
	if errors.Is(err, database.ErrDirectoryInUse) {
		return nil, errors.New("another PGlite engine already owns the configured database directory")
	}
