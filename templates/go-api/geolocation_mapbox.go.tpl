func registerMapbox(ctx context.Context, application *app.Application) error {
	const tokenKey = {{GEOLOCATION_TOKEN_ENV}}
	credentials := application.Secrets()
	if err := credentials.Register(geolocationbackend.SecretDefinitions()...); err != nil {
		return errors.New("could not declare the Mapbox credential")
	}
	token, err := credentials.GetRequired(ctx, tokenKey)
	if err != nil || strings.IndexFunc(token, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return errors.New("configure " + tokenKey + " with a server-side Mapbox access token")
	}
	provider, err := geolocationbackend.New(geolocationbackend.Config{
		AccessToken: token,
		BaseURL:     "https://api.mapbox.com",
	})
	if err != nil {
		return errors.New("could not configure the Mapbox geolocation provider")
	}
	return geolocation.New(application.Registry()).SetProvider(provider)
}
