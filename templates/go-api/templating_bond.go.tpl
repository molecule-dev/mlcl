	if err := templating.SetProvider(application.Registry(), templateProvider); err != nil {
		bondErr := errors.New("could not register the template provider")
		if closeErr := application.Close(); closeErr != nil {
			bondErr = errors.Join(bondErr, errors.New("could not close the application"))
		}
		return nil, bondErr
	}
