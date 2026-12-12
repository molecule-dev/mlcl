	address := strings.TrimSpace(setting("{{SEARCH_URL_ENV}}"))
	if address == "" {
		address = {{SEARCH_DEFAULT_URL}}
	}
	endpoint, err := searchServiceEndpoint(address)
	if err != nil {
		return nil, closeDatabase(errors.New("configure {{SEARCH_URL_ENV}} as an HTTPS or loopback HTTP origin"))
	}
	searchKey := setting("{{SEARCH_KEY_ENV}}")
	searchUsername := setting("{{SEARCH_USERNAME_ENV}}")
	searchPassword := setting("{{SEARCH_PASSWORD_ENV}}")
	if searchKey == "" {
		if (searchUsername == "") != (searchPassword == "") {
			return nil, closeDatabase(errors.New("configure both {{SEARCH_USERNAME_ENV}} and {{SEARCH_PASSWORD_ENV}} for Elasticsearch Basic authentication"))
		}
		if searchUsername == "" && !searchLoopback(endpoint.Hostname()) {
			return nil, closeDatabase(errors.New("configure {{SEARCH_KEY_ENV}} or Elasticsearch Basic authentication for a non-loopback search service"))
		}
	}
	searchPrefix := strings.TrimSpace(setting("{{SEARCH_PREFIX_ENV}}"))
	if !searchPrefixPattern.MatchString(searchPrefix) || searchPrefix != strings.ToLower(searchPrefix) ||
		strings.HasPrefix(searchPrefix, "_") || strings.HasPrefix(searchPrefix, "-") || len(searchPrefix)+len("-go-ready") > 190 {
		return nil, closeDatabase(errors.New("configure {{SEARCH_PREFIX_ENV}} with a unique lowercase Elasticsearch index prefix"))
	}
