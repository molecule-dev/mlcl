
func configureOAuth(config *app.Config, setting func(string) string) error {
	config.OAuthOrigin = strings.TrimSpace(setting("APP_ORIGIN"))
	if config.OAuthOrigin == "" {
		return errors.New("configure APP_ORIGIN before starting the API with OAuth")
	}
	config.OAuthProviders = make(map[string]oauth.Provider)
{{PROVIDERS}}
	return nil
}
