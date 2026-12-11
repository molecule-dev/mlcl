	queueProvider, err := queuebackend.New(queuebackend.Config{})
	if err != nil {
		return nil, errors.New("could not initialize the memory queue")
	}
