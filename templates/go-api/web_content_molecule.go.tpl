	const webContentKeyEnv = {{WEB_CONTENT_KEY_ENV}}
	webContentKey := setting(webContentKeyEnv)
	if webContentKey == "" || strings.IndexFunc(webContentKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + webContentKeyEnv + " with a server-side web content key")
	}
	webContentProvider, err := webcontentbackend.New(webcontentbackend.Config{
		APIKey: webContentKey, ServicesURL: setting({{WEB_CONTENT_URL_ENV}}),
	})
	if err != nil {
		return nil, errors.New("could not configure the hosted Molecule web content provider")
	}
