func openMixpanelAnalytics(setting func(string) string) (*analyticsbackend.Provider, error) {
	const (
		tokenEnv = {{MIXPANEL_TOKEN_ENV}}
		hostEnv = {{MIXPANEL_HOST_ENV}}
		groupTypeEnv = {{MIXPANEL_GROUP_TYPE_ENV}}
	)
	token := strings.TrimSpace(setting(tokenEnv))
	if token == "" {
		return analyticsbackend.New(analyticsbackend.Config{})
	}
	endpoint := strings.TrimSuffix(strings.ToLower(strings.TrimSpace(setting(hostEnv))), "/")
	if endpoint == "" {
		endpoint = {{MIXPANEL_DEFAULT_HOST}}
	} else if !strings.Contains(endpoint, "://") {
		endpoint = "https://" + endpoint
	}
	switch endpoint {
	case {{MIXPANEL_CLOUD_ORIGINS}}:
	default:
		return nil, errors.New("configure " + hostEnv + " with a Mixpanel HTTPS origin")
	}
	if strings.IndexFunc(token, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + tokenEnv + " with a valid Mixpanel project token")
	}
	client, err := analyticshttpclient.New(analyticshttpclient.Config{
		BaseURL: endpoint,
		RejectRedirects: true,
	})
	if err != nil {
		return nil, errors.New("could not configure the Mixpanel analytics client")
	}
	return analyticsbackend.New(analyticsbackend.Config{
		Endpoint: endpoint,
		Token: token,
		GroupType: strings.TrimSpace(setting(groupTypeEnv)),
		Client: client,
	})
}
