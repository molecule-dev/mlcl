	limiter, err := ratelimitbackend.New(ratelimitbackend.Config{})
	if err != nil {
		return nil, errors.New("could not configure the memory rate limiter")
	}
	config.RateLimiter = limiter
