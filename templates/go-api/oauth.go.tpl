
func configureOAuth(config *app.Config) error {
	local, err := godotenv.Read()
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return errors.New("could not load OAuth settings from .env")
	}
	setting := func(key string) string {
		if value, ok := os.LookupEnv(key); ok {
			return value
		}
		return local[key]
	}
	config.OAuthOrigin = strings.TrimSpace(setting("APP_ORIGIN"))
	if config.OAuthOrigin == "" {
		return errors.New("configure APP_ORIGIN before starting the API with OAuth")
	}
	config.OAuthProviders = make(map[string]oauth.Provider)
{{PROVIDERS}}
	return nil
}
