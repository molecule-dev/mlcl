	modelHost, err := modelbackend.New(modelbackend.Config{
{{MODEL_HOSTING_CONFIG}}
	})
	if err != nil {
		return nil, errors.New("check " + {{MODEL_HOSTING_SETTINGS}} + " to configure model hosting")
	}
