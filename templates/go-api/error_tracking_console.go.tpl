	consoleErrorTracking, err := errortrackingbackend.New(config.Logger)
	if err != nil {
		return nil, errors.New("configure a Go logger for console error tracking")
	}
	config.ErrorTracking = consoleErrorTracking
