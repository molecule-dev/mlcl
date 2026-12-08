	cacheServers := strings.TrimSpace(setting("{{CACHE_SERVERS_ENV}}"))
	if cacheServers == "" {
		return nil, errors.New("configure {{CACHE_SERVERS_ENV}} with a comma-separated list of host:port addresses")
	}
	cacheNamespace := strings.TrimSpace(setting("{{CACHE_NAMESPACE_ENV}}"))
	if cacheNamespace == "" {
		return nil, errors.New("configure {{CACHE_NAMESPACE_ENV}} with a namespace unique to this app")
	}
	cacheProvider, err := cachebackend.Open(ctx, cachebackend.Config{Servers: strings.Split(cacheServers, ","), Namespace: cacheNamespace})
	if err != nil {
		return nil, errors.New("could not initialize the Memcached cache; check its servers, namespace and availability")
	}
