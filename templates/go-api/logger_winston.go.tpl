	logProvider, err := loggerbackend.New(loggerbackend.Options{
		Transports: []loggerbackend.Transport{{Type: "console", Writer: os.Stderr}},
	})
	if err != nil {
		return nil, errors.New("could not initialize the Winston logger")
	}
	providerClosers = append(providerClosers, func() error {
		if err := logProvider.Close(); err != nil {
			return errors.New("could not close the application logger")
		}
		return nil
	})
