	if len(application.Secrets().Definitions([]string{imageKeyEnv})) == 0 {
		imageRegistrationErr = application.Secrets().Register(imagebackend.SecretDefinitions()...)
	}
