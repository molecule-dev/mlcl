	if err := httpclient.SetClient(application.Registry(), httpProvider); err != nil {
		if closeErr := application.Close(); closeErr != nil {
			err = errors.Join(err, errors.New("could not close the application"))
		}
		return nil, err
	}
