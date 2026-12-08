	directory := setting("{{UPLOAD_DIRECTORY_ENV}}")
	if directory == "" {
		directory = uploadsbackend.DefaultDirectory
	}
	uploadProvider, err := uploadsbackend.Open(ctx, directory, 0)
	if err != nil {
		return nil, closeDatabase(errors.New("could not open upload storage; check {{UPLOAD_DIRECTORY_ENV}}"))
	}
	config.Uploads = uploadProvider
	providerClosers = append(providerClosers, func() error {
		if err := uploadProvider.Close(); err != nil {
			return errors.New("could not close upload storage")
		}
		return nil
	})
