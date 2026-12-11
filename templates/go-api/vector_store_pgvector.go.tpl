	const pgvectorURLKey = {{VECTOR_STORE_URL_ENV}}
	vectorSettings, vectorScope, err := vectorStoreSettings(ctx, &config, pgvectorURLKey)
	if err != nil {
		return nil, closeDatabase(err)
	}
	pgvectorURL := strings.TrimSpace(vectorSettings[pgvectorURLKey])
	if pgvectorURL == "" {
		return nil, closeDatabase(errors.New("configure " + pgvectorURLKey + " with the PostgreSQL vector database URL"))
	}
	vectorProvider, err := vectorstorebackend.Open(ctx, vectorstorebackend.Config{
		URL:    pgvectorURL,
		Prefix: "go_" + vectorScope + "_",
	})
	if err != nil {
		return nil, closeDatabase(errors.New("could not open pgvector; check " + pgvectorURLKey))
	}
	providerClosers = append(providerClosers, func() error {
		vectorProvider.Close()
		return nil
	})
	config.VectorStore = vectorProvider
