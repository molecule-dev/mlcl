	const analyticsURLEnv = {{ANALYTICS_URL_ENV}}
	analyticsURL := strings.TrimSpace(setting(analyticsURLEnv))
	if analyticsURL == "" {
		return nil, errors.New("configure " + analyticsURLEnv + " with a trusted analytics endpoint")
	}
	analyticsTarget, err := url.Parse(analyticsURL)
	if err != nil || analyticsTarget.Hostname() == "" {
		return nil, errors.New("configure " + analyticsURLEnv + " with a valid analytics endpoint")
	}
	analyticsClient, err := analyticshttpclient.New(analyticshttpclient.Config{
		BaseURL:         analyticsTarget.Scheme + "://" + analyticsTarget.Host,
		RejectRedirects: true,
	})
	if err != nil {
		return nil, errors.New("configure " + analyticsURLEnv + " with a valid analytics endpoint")
	}
	analyticsProvider, err := analyticsbackend.New(analyticsbackend.Config{
		URL:    analyticsURL,
		Source: "go-api",
		Client: analyticsClient,
	})
	if err != nil {
		return nil, errors.New("configure " + analyticsURLEnv + " with an HTTPS or loopback analytics endpoint")
	}
