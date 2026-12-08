	logProvider, err := loggerbackend.New(loggerbackend.Options{Destination: os.Stderr})
	if err != nil {
		return nil, errors.New("could not initialize the Pino logger")
	}
