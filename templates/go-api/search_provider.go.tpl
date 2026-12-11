	searchProvider, err := searchbackend.New({{SEARCH_CONFIG}})
	if err != nil {
		return nil, closeDatabase(errors.New("could not configure search provider"))
	}
{{SEARCH_PING}}
	config.Search = searchProvider
