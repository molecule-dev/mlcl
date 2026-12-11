	if err := application.Secrets().Register({{PAYMENT_SECRET_DEFINITIONS}}); err != nil {
		if closeErr := application.Close(); closeErr != nil {
			err = errors.Join(err, errors.New("could not close the application"))
		}
		return nil, err
	}
