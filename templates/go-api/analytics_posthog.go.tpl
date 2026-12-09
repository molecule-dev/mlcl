func openPostHogAnalytics(setting func(string) string) (*analyticsbackend.Provider, error) {
	const (
		keyName   = {{POSTHOG_API_KEY_ENV}}
		hostName  = {{POSTHOG_HOST_ENV}}
		groupName = {{POSTHOG_GROUP_TYPE_ENV}}
	)
	key := setting(keyName)
	if key == "" {
		return analyticsbackend.New(analyticsbackend.Config{})
	}
	if strings.IndexFunc(key, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + keyName + " with a valid PostHog project API key")
	}
	address := strings.TrimSpace(setting(hostName))
	if address == "" {
		address = {{POSTHOG_DEFAULT_HOST}}
	}
	target, err := url.Parse(address)
	if err != nil || target.Hostname() == "" || target.User != nil ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" ||
		(target.Path != "" && target.Path != "/") ||
		(target.Scheme != "https" && (target.Scheme != "http" ||
			!strings.EqualFold(target.Hostname(), "localhost") && !net.ParseIP(target.Hostname()).IsLoopback())) {
		return nil, errors.New("configure " + hostName + " as an HTTPS or loopback HTTP origin")
	}
	origin := strings.ToLower(target.Scheme + "://" + target.Host)
	switch origin {
	case {{POSTHOG_CLOUD_ORIGINS}}:
	default:
		// A custom endpoint and its credential must come from the same config source.
		_, keyFromEnvironment := os.LookupEnv(keyName)
		_, hostFromEnvironment := os.LookupEnv(hostName)
		if keyFromEnvironment != hostFromEnvironment {
			return nil, errors.New("configure " + keyName + " and " + hostName + " together for a custom PostHog origin")
		}
	}
	client, err := analyticshttpclient.New(analyticshttpclient.Config{
		BaseURL:         origin,
		RejectRedirects: true,
	})
	if err != nil {
		return nil, errors.New("could not configure the PostHog analytics client")
	}
	provider, err := analyticsbackend.New(analyticsbackend.Config{
		APIKey: key, Host: origin, GroupType: strings.TrimSpace(setting(groupName)), Client: client,
		FlushAt: 20, FlushInterval: 10 * time.Second,
	})
	if err != nil {
		return nil, errors.New("could not initialize PostHog analytics")
	}
	return provider, nil
}
