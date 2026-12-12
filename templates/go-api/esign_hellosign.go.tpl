	{
		key := setting("HELLOSIGN_API_KEY")
		if key == "" {
			return nil, errors.New("configure HELLOSIGN_API_KEY for the selected e-signature provider")
		}
		allowLive := false
		if raw := setting("HELLOSIGN_LIVE_REQUESTS"); raw != "" {
			var err error
			allowLive, err = strconv.ParseBool(raw)
			if err != nil {
				return nil, errors.New("HELLOSIGN_LIVE_REQUESTS must be a boolean")
			}
		}
		provider, err := esignBackend.New(esignBackend.Config{
			APIKey: key, BaseURL: setting("HELLOSIGN_BASE_URL"), AllowLiveRequests: allowLive,
		})
		if err != nil {
			return nil, errors.Join(errors.New("configure Go Dropbox Sign"), err)
		}
		config.ESign = provider
	}
