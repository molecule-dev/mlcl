	directory := setting("{{UPLOAD_DIRECTORY_ENV}}")
	if directory == "" {
		directory = {{UPLOAD_ALIAS}}.DefaultDirectory
	}
	{{UPLOAD_PROVIDER}}, err := {{UPLOAD_ALIAS}}.Open(ctx, directory, 0)
	if err != nil {
		return nil, closeDatabase(errors.New("could not open upload storage; check {{UPLOAD_DIRECTORY_ENV}}"))
	}
	providerClosers = append(providerClosers, func() error {
		if err := {{UPLOAD_PROVIDER}}.Close(); err != nil {
			return errors.New("could not close upload storage")
		}
		return nil
	})
