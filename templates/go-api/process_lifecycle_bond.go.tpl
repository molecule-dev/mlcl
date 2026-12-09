	if err := installScaffoldProcessLifecycle(application.Registry(), pool.Ping); err != nil {
		if closeErr := application.Close(); closeErr != nil {
			err = errors.Join(err, errors.New("could not close the application"))
		}
		return nil, err
	}
