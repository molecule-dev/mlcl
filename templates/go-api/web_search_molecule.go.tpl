	webSearchProvider, err := websearchbackend.New(websearchbackend.Config{
		APIKey:      webSearchKey,
		ServicesURL: websearchbackend.DefaultServicesURL,
	})
	if err != nil {
		return nil, errors.New("could not configure the hosted Molecule web search provider")
	}
	webSearchKeyRequired := true
	webSearchSecrets := []secrets.Definition{{
		Key:         webSearchKeyEnv,
		Required:    &webSearchKeyRequired,
		Description: "Molecule project API key with broker or broker:web-search scope.",
		HelpURL:     "https://www.molecule.dev",
	}}
