	{
		profile, err := chatcompatible.ConfigurationWithLookup("{{CHAT_NAME}}", setting)
		if err != nil {
			return nil, errors.Join(errors.New("configure the {{CHAT_NAME}} chat provider"), err)
		}
		provider, err := chatcompatible.New(profile)
		if err != nil {
			return nil, errors.Join(errors.New("configure the {{CHAT_NAME}} chat provider"), err)
		}
		config.ChatProviders["{{CHAT_NAME}}"] = provider
	}
