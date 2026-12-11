	var sandboxAllowOut []string
	for _, destination := range strings.Split(setting("E2B_ALLOW_OUT"), ",") {
		if destination = strings.TrimSpace(destination); destination != "" {
			sandboxAllowOut = append(sandboxAllowOut, destination)
		}
	}
	codeSandbox, err := codebackend.New(codebackend.Config{
		Scope:    setting("E2B_SCOPE"),
		APIKey:   setting("E2B_API_KEY"),
		Template: setting("E2B_TEMPLATE_ID"),
		AllowOut: sandboxAllowOut,
	})
	if err != nil {
		return nil, errors.New("check E2B_SCOPE, E2B_API_KEY, E2B_TEMPLATE_ID and E2B_ALLOW_OUT to configure E2B code sandboxes")
	}
