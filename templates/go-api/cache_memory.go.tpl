	cacheProvider, err := cachebackend.New(cachebackend.Config{})
	if err != nil {
		return nil, errors.New("could not initialize the memory cache")
	}
