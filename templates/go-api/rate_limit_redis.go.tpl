	redisURL := strings.TrimSpace(setting("REDIS_URL"))
	endpoint, err := url.Parse(redisURL)
	if err != nil || (endpoint.Scheme != "redis" && endpoint.Scheme != "rediss") || endpoint.Hostname() == "" || endpoint.Fragment != "" {
		return nil, errors.New("configure REDIS_URL as a redis:// or rediss:// URL with a host")
	}
	namespace := strings.TrimSpace(setting("RATE_LIMIT_REDIS_NAMESPACE"))
	if namespace == "" {
		return nil, errors.New("configure RATE_LIMIT_REDIS_NAMESPACE with a namespace unique to this app")
	}
	limiter, err := ratelimitbackend.Open(ctx, ratelimitbackend.Config{
		URL:       redisURL,
		Namespace: namespace,
		FailOpen:  false,
	})
	if err != nil {
		return nil, errors.New("could not initialize the Redis rate limiter; check its URL, namespace and availability")
	}
	config.RateLimiter = limiter
	closeRateLimiter := func() error {
		if err := limiter.Close(); err != nil {
			return errors.New("could not close the Redis rate limiter")
		}
		return nil
	}
	defer func() {
		if resultErr != nil {
			resultErr = errors.Join(resultErr, closeRateLimiter())
		}
	}()
