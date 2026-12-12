	httpConfig := httpclient.NativeConfig{
		BaseURL:         strings.TrimSpace(setting("{{HTTP_BASE_URL_ENV}}")),
		RejectRedirects: true,
	}
	httpProvider, err := httpbackend.New({{HTTP_CONFIG}})
	if err != nil {
		return nil, errors.New("configure {{HTTP_BASE_URL_ENV}} with a valid HTTP or HTTPS base URL")
	}
