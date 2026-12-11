	if err := modelhosting.SetProvider(application.Registry(), modelHost.Name(), modelHost); err != nil {
		return nil, closeDatabase(errors.New("could not register the model hosting provider"))
	}
