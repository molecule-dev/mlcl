	var imageRegistrationErr error
{{IMAGE_DEFINITIONS}}
	if imageRegistrationErr == nil {
		imageRegistrationErr = image.SetProvider(application.Registry(), imageProvider)
	}
	if imageRegistrationErr != nil {
		bondErr := errors.New("could not register the image provider")
		if closeErr := application.Close(); closeErr != nil {
			bondErr = errors.Join(bondErr, errors.New("could not close the application"))
		}
		return nil, bondErr
	}
