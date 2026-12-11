	if err := codesandbox.SetProvider(application.Registry(), codeSandbox.Name(), codeSandbox); err != nil {
		return nil, closeDatabase(errors.New("could not register the code sandbox provider"))
	}
