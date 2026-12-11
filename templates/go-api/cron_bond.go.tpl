	if err := cron.SetProvider(application.Registry(), cronProvider); err != nil {
		bondErr := errors.New("could not register the cron provider")
		if closeErr := application.Close(); closeErr != nil {
			bondErr = errors.Join(bondErr, errors.New("could not close the application"))
		}
		return nil, bondErr
	}
