	const webSearchKeyEnv = {{WEB_SEARCH_KEY_ENV}}
	webSearchKey := setting(webSearchKeyEnv)
	if webSearchKey == "" || strings.IndexFunc(webSearchKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + webSearchKeyEnv + " with a server-side web search key")
	}
