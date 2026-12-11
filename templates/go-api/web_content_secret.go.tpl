	if len(application.Secrets().Definitions([]string{webContentKeyEnv})) == 0 {
		webContentRegistrationErr = application.Secrets().Register(webcontentbackend.SecretDefinitions()...)
	}
