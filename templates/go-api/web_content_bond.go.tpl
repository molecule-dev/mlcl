	var webContentRegistrationErr error
{{WEB_CONTENT_DEFINITIONS}}
	if webContentRegistrationErr == nil {
		webContentRegistrationErr = webcontent.SetProvider(application.Registry(), webContentProvider)
	}
	if webContentRegistrationErr != nil {
		bondErr := errors.New("could not register the web content provider")
		if closeErr := application.Close(); closeErr != nil {
			bondErr = errors.Join(bondErr, errors.New("could not close the application"))
		}
		return nil, bondErr
	}
