	var webSearchRegistrationErr error
	if len(application.Secrets().Definitions([]string{webSearchKeyEnv})) == 0 {
		webSearchRegistrationErr = application.Secrets().Register(webSearchSecrets...)
	}
	if webSearchRegistrationErr == nil {
		webSearchRegistrationErr = websearch.SetProvider(application.Registry(), webSearchProvider)
	}
	if webSearchRegistrationErr != nil {
		bondErr := errors.New("could not register the web search provider")
		if closeErr := application.Close(); closeErr != nil {
			bondErr = errors.Join(bondErr, errors.New("could not close the application"))
		}
		return nil, bondErr
	}
