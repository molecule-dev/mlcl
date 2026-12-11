	queueURL := strings.TrimSpace(setting("{{QUEUE_URL_ENV}}"))
	queueEndpoint, err := url.Parse(queueURL)
	if err != nil || (queueEndpoint.Scheme != "amqp" && queueEndpoint.Scheme != "amqps") || queueEndpoint.Hostname() == "" || queueEndpoint.Fragment != "" {
		return nil, errors.New("configure {{QUEUE_URL_ENV}} as an amqp:// or amqps:// URL with a host")
	}
	queueNamespace := strings.TrimSuffix(strings.TrimSpace(setting("{{QUEUE_SCOPE_ENV}}")), ".")
	if valid, _ := regexp.MatchString(`^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$`, queueNamespace); !valid || strings.EqualFold(queueNamespace, "amq") {
		return nil, errors.New("configure {{QUEUE_SCOPE_ENV}} with a queue namespace unique to this app")
	}
	queueProvider, err := queuebackend.Open(ctx, queuebackend.Config{URL: queueURL, Prefix: queueNamespace + "."})
	if err != nil {
		return nil, errors.New("could not initialize RabbitMQ; check its URL, namespace and availability")
	}
