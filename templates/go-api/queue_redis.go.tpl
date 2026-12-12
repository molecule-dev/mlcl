	queueURL := strings.TrimSpace(setting("{{QUEUE_URL_ENV}}"))
	queueEndpoint, err := url.Parse(queueURL)
	if err != nil || (queueEndpoint.Scheme != "redis" && queueEndpoint.Scheme != "rediss") || queueEndpoint.Hostname() == "" || queueEndpoint.Fragment != "" {
		return nil, errors.New("configure {{QUEUE_URL_ENV}} as a redis:// or rediss:// URL with a host")
	}
	queueNamespace := strings.TrimSpace(setting("{{QUEUE_SCOPE_ENV}}"))
	queueNodeDir := strings.TrimSpace(setting("{{QUEUE_BULLMQ_NODE_DIR_ENV}}"))
	queueScopePattern := `^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$`
	if queueNodeDir != "" {
		queueScopePattern = `^[A-Za-z0-9][A-Za-z0-9_:-]{0,127}$`
	}
	if valid, _ := regexp.MatchString(queueScopePattern, queueNamespace); !valid {
		return nil, errors.New("configure {{QUEUE_SCOPE_ENV}} with a queue namespace unique to this app")
	}
	var queueProvider queue.Provider
	if queueNodeDir != "" {
		queueProvider, err = queuebackend.OpenBullMQ(ctx, queuebackend.BullMQConfig{URL: queueURL, NodeDir: queueNodeDir, Prefix: queueNamespace})
		if err != nil {
			return nil, errors.New("could not initialize the BullMQ queue; check {{QUEUE_BULLMQ_NODE_DIR_ENV}} and Redis availability")
		}
	} else {
		queueProvider, err = queuebackend.Open(ctx, queuebackend.Config{URL: queueURL, Prefix: queueNamespace})
	}
	if err != nil {
		return nil, errors.New("could not initialize the Redis queue; check its URL, namespace and availability")
	}
