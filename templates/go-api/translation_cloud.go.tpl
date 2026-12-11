	const translationKeyEnv = {{TRANSLATION_KEY_ENV}}
	translationKey := setting(translationKeyEnv)
	if translationKey == "" || strings.IndexFunc(translationKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + translationKeyEnv + " with a server-side translation API key")
	}
	translationEndpoint := {{TRANSLATION_ENDPOINT}}
{{TRANSLATION_FREE_ENDPOINT}}
	translationProvider, err := translationbackend.New(translationbackend.Config{
		APIKey: translationKey,
		BaseURL: translationEndpoint,
	})
	if err != nil {
		return nil, errors.New("could not configure translation with " + translationKeyEnv)
	}
	config.Translation = translationProvider
