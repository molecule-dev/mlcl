	vectorStoreSecretRequired := {{VECTOR_STORE_SECRET_REQUIRED}}
	if err := application.Secrets().Register(secrets.Definition{
		Key:         {{VECTOR_STORE_SECRET_KEY}},
		Required:    &vectorStoreSecretRequired,
		Description: {{VECTOR_STORE_SECRET_DESCRIPTION}},
	}); err != nil {
		err = errors.New("could not declare the vector store credential")
		if closeErr := application.Close(); closeErr != nil {
			err = errors.Join(err, errors.New("could not close the application"))
		}
		return nil, err
	}
