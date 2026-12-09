	const nominatimURLEnv = {{GEOLOCATION_NOMINATIM_URL_ENV}}
	const nominatimUserAgentEnv = {{GEOLOCATION_NOMINATIM_USER_AGENT_ENV}}
	const nominatimEmailEnv = {{GEOLOCATION_NOMINATIM_EMAIL_ENV}}
	nominatimURL := strings.TrimSpace(setting(nominatimURLEnv))
	if nominatimURL == "" {
		return nil, errors.New("configure " + nominatimURLEnv + " with a trusted Nominatim service URL")
	}
	nominatimUserAgentValue := setting(nominatimUserAgentEnv)
	nominatimUserAgent := strings.TrimSpace(nominatimUserAgentValue)
	if nominatimUserAgent == "" || strings.ContainsFunc(nominatimUserAgentValue, func(character rune) bool {
		return character < 0x20 || character == 0x7f
	}) {
		return nil, errors.New("configure " + nominatimUserAgentEnv + " with a valid application User-Agent")
	}
	nominatimHTTP, err := geolocationhttp.New(geolocationhttp.Config{
		BaseURL:         nominatimURL,
		RejectRedirects: true,
	})
	if err != nil {
		return nil, errors.New("configure " + nominatimURLEnv + " with a valid Nominatim service URL")
	}
	nominatimProvider, err := geolocationbackend.New(geolocationbackend.Config{
		BaseURL:   nominatimURL,
		UserAgent: nominatimUserAgent,
		Email:     strings.TrimSpace(setting(nominatimEmailEnv)),
		HTTP:      nominatimHTTP,
	})
	if err != nil {
		return nil, errors.New("configure " + nominatimURLEnv + " with an HTTPS or loopback Nominatim service URL")
	}
