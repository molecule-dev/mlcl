	const (
		pineconeTokenKey  = {{VECTOR_STORE_PINECONE_KEY_ENV}}
		pineconePrefixKey = {{VECTOR_STORE_PINECONE_PREFIX_ENV}}
		pineconeCloudKey  = {{VECTOR_STORE_PINECONE_CLOUD_ENV}}
		pineconeRegionKey = {{VECTOR_STORE_PINECONE_REGION_ENV}}
	)
	if config.Secrets == nil {
		config.Secrets = vectorstoreenv.New(vectorstoreenv.Config{})
	}
	pineconeSettings, err := config.Secrets.GetMany(ctx, []string{pineconeTokenKey, pineconePrefixKey, pineconeCloudKey, pineconeRegionKey})
	if err != nil {
		return nil, closeDatabase(errors.New("could not read Pinecone vector store settings"))
	}
	pineconeToken := pineconeSettings[pineconeTokenKey]
	if pineconeToken == "" || strings.ContainsFunc(pineconeToken, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) {
		return nil, closeDatabase(errors.New("configure " + pineconeTokenKey + " with a valid Pinecone API key"))
	}
	pineconePrefix := pineconeSettings[pineconePrefixKey]
	if !regexp.MustCompile(`^[a-z0-9][a-z0-9-]{1,22}-$`).MatchString(pineconePrefix) {
		return nil, closeDatabase(errors.New("configure " + pineconePrefixKey + " with a unique lowercase Pinecone prefix ending in a dash"))
	}
	pineconeProvider, err := vectorstorebackend.New(vectorstorebackend.Config{
		APIKey: pineconeToken, IndexPrefix: pineconePrefix,
		Cloud: pineconeSettings[pineconeCloudKey], Region: pineconeSettings[pineconeRegionKey],
	})
	if err != nil {
		return nil, closeDatabase(errors.New("could not configure Pinecone; check " + pineconeCloudKey + " and " + pineconeRegionKey))
	}
	config.VectorStore = pineconeProvider
