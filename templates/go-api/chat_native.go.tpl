	{
		provider, err := chat{{CHAT_NAME}}.New(chat{{CHAT_NAME}}.Config{
			APIKey: setting("{{CHAT_KEY_ENV}}"),
			BaseURL: setting("{{CHAT_BASE_ENV}}"),
			Model: setting("{{CHAT_MODEL_ENV}}"),
		})
		if err != nil {
			return nil, errors.Join(errors.New("configure the {{CHAT_NAME}} chat provider"), err)
		}
		config.ChatProviders["{{CHAT_NAME}}"] = provider
	}
