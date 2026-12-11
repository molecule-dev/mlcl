	webSearchProvider, err := websearchbackend.New(websearchbackend.Config{APIKey: webSearchKey})
	if err != nil {
		return nil, errors.New("could not configure the Brave web search provider")
	}
	webSearchSecrets := websearchbackend.SecretDefinitions()
