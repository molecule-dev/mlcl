	if name := strings.TrimSpace(setting("AI_CHAT_DEFAULT_PROVIDER")); name != "" {
		selected, ok := config.ChatProviders[name]
		if !ok {
			return nil, errors.New("AI_CHAT_DEFAULT_PROVIDER must name a selected Go chat provider")
		}
		config.ChatProvider = selected
	}
