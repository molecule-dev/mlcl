const (
	postHogAPIKeyEnv = {{POSTHOG_API_KEY_ENV}}
	postHogHostEnv   = {{POSTHOG_HOST_ENV}}
	postHogGroupEnv  = {{POSTHOG_GROUP_TYPE_ENV}}
)

// The generated entry point loads .env before opening application providers.
// Record deployment settings before that load changes the process environment.
var (
	postHogKeyAtStartup  = os.Getenv(postHogAPIKeyEnv) != ""
	postHogHostAtStartup = os.Getenv(postHogHostEnv) != ""
)

func openPostHogAnalytics(setting func(string) string) (*analyticsbackend.Provider, error) {
	key := setting(postHogAPIKeyEnv)
	if key == "" {
		return analyticsbackend.New(analyticsbackend.Config{})
	}
	if strings.IndexFunc(key, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + postHogAPIKeyEnv + " with a valid PostHog project API key")
	}
	address := strings.TrimSpace(setting(postHogHostEnv))
	if address == "" {
		address = {{POSTHOG_DEFAULT_HOST}}
	}
	target, err := url.Parse(address)
	if err != nil || target.Hostname() == "" || target.User != nil ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" ||
		(target.Path != "" && target.Path != "/") ||
		(target.Scheme != "https" && (target.Scheme != "http" ||
			!strings.EqualFold(target.Hostname(), "localhost") && !net.ParseIP(target.Hostname()).IsLoopback())) {
		return nil, errors.New("configure " + postHogHostEnv + " as an HTTPS or loopback HTTP origin")
	}
	origin := strings.ToLower(target.Scheme + "://" + target.Host)
	switch origin {
	case {{POSTHOG_CLOUD_ORIGINS}}:
	default:
		// A custom endpoint and its credential must come from the same config source.
		keyFromEnvironment := postHogKeyAtStartup && os.Getenv(postHogAPIKeyEnv) != ""
		hostFromEnvironment := postHogHostAtStartup && os.Getenv(postHogHostEnv) != ""
		if keyFromEnvironment != hostFromEnvironment {
			return nil, errors.New("configure " + postHogAPIKeyEnv + " and " + postHogHostEnv + " together for a custom PostHog origin")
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
		APIKey: key, Host: origin, GroupType: strings.TrimSpace(setting(postHogGroupEnv)), Client: client,
		FlushAt: 20, FlushInterval: 10 * time.Second,
	})
	if err != nil {
		return nil, errors.New("could not initialize PostHog analytics")
	}
	return provider, nil
}
