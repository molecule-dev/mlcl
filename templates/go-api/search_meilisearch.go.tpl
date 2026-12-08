	address := strings.TrimSpace(setting("{{SEARCH_URL_ENV}}"))
	if address == "" {
		address = {{SEARCH_DEFAULT_URL}}
	}
	endpoint, err := searchServiceEndpoint(address)
	if err != nil {
		return nil, closeDatabase(errors.New("configure {{SEARCH_URL_ENV}} as an HTTPS or loopback HTTP origin"))
	}
	searchKey := strings.TrimSpace(setting("{{SEARCH_KEY_ENV}}"))
	if searchKey == "" && !searchLoopback(endpoint.Hostname()) {
		return nil, closeDatabase(errors.New("configure {{SEARCH_KEY_ENV}} for a non-loopback search service"))
	}
	searchPrefix := strings.TrimSpace(setting("{{SEARCH_PREFIX_ENV}}"))
	if !searchPrefixPattern.MatchString(searchPrefix) {
		return nil, closeDatabase(errors.New("configure {{SEARCH_PREFIX_ENV}} with a unique search index prefix (ASCII letters, digits, underscores or hyphens)"))
	}
