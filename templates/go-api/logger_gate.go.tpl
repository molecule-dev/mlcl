	logLevel, _ := logger.ParseLevel(strings.TrimSpace(setting("{{LOG_LEVEL_ENV}}")))
	logGate := logger.NewProxy(nil, os.Stderr)
	if err := errors.Join(logGate.SetLevel(logLevel), logGate.SetLogger(logProvider)); err != nil {
		return nil, errors.New("could not configure the application logger")
	}
	config.Logger = logGate
