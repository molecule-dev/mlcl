	uptimeKeyDefinition := secrets.Definition{
		Key:         {{UPTIME_KEY_ENV}},
		Description: "Molecule project API key or a scoped sandbox token for hosted uptime.",
		HelpURL:     "https://www.molecule.dev",
		Pattern:     {{UPTIME_KEY_PATTERN}},
	}
	secretProvider := secretbackend.New(secretbackend.Config{})
	uptimeKey, _, err := secretProvider.Get(ctx, uptimeKeyDefinition.Key)
	validUptimeKey, patternErr := regexp.MatchString(uptimeKeyDefinition.Pattern, uptimeKey)
	if err != nil || patternErr != nil || !validUptimeKey {
		return nil, errors.New("configure " + uptimeKeyDefinition.Key + " with a valid Molecule project API key or scoped sandbox token")
	}
	const uptimeEndpointEnv = {{UPTIME_URL_ENV}}
	uptimeEndpoint, _, err := secretProvider.Get(ctx, uptimeEndpointEnv)
	if err != nil {
		return nil, errors.New("could not read " + uptimeEndpointEnv)
	}
	uptimeProvider, err := uptimebackend.New(uptimebackend.Config{APIKey: uptimeKey, ServicesURL: uptimeEndpoint})
	if err != nil {
		return nil, errors.New("configure " + uptimeEndpointEnv + " with a valid Molecule services URL")
	}
	config.Secrets = secretProvider
