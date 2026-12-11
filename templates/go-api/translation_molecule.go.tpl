	const translationKeyEnv = {{TRANSLATION_KEY_ENV}}
	translationKey := setting(translationKeyEnv)
	if translationKey == "" || strings.IndexFunc(translationKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + translationKeyEnv + " with a server-side Molecule project key")
	}
	translationProvider, err := translationbackend.New(translationbackend.Config{
		APIKey: translationKey,
		ServicesURL: "https://api.molecule.dev/api/v1/services",
	})
	if err != nil {
		return nil, errors.New("could not configure the hosted Molecule translation provider")
	}
	config.Translation = translationProvider
