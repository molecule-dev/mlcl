	embeddingProvider, closeEmbeddingProvider, err := newManagedEmbeddings(setting, map[string]embeddingModelArtifact{
{{EMBEDDINGS_ARTIFACT_PINS}}
	})
	if err != nil {
		return nil, err
	}
	config.Embeddings = embeddingProvider
	providerClosers = append(providerClosers, closeEmbeddingProvider)
