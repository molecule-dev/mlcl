	{
		key := setting("MOLECULE_API_KEY")
		if key == "" {
			return nil, errors.New("configure MOLECULE_API_KEY for the selected hosted content classifier")
		}
		classifier, err := classifierBackend.New(classifierBackend.Config{
			APIKey: key, ServicesURL: setting("MOLECULE_SERVICES_URL"),
		})
		if err != nil {
			return nil, errors.Join(errors.New("configure Go Molecule content moderation"), err)
		}
		config.ModerationClassifier = classifier
	}
