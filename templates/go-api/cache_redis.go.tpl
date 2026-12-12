	cacheURL := strings.TrimSpace(setting("{{CACHE_URL_ENV}}"))
	cacheEndpoint, err := url.Parse(cacheURL)
	if err != nil || (cacheEndpoint.Scheme != "redis" && cacheEndpoint.Scheme != "rediss") || cacheEndpoint.Hostname() == "" || cacheEndpoint.Fragment != "" {
		return nil, errors.New("configure {{CACHE_URL_ENV}} as a redis:// or rediss:// URL with a host")
	}
	cacheNamespace := strings.TrimSpace(setting("{{CACHE_NAMESPACE_ENV}}"))
	if cacheNamespace == "" {
		return nil, errors.New("configure {{CACHE_NAMESPACE_ENV}} with a namespace unique to this app")
	}
	cacheProvider, err := cachebackend.Open(ctx, cachebackend.Config{URL: cacheURL, Namespace: cacheNamespace})
	if err != nil {
		return nil, errors.New("could not initialize the Redis cache; check its URL, namespace and availability")
	}
