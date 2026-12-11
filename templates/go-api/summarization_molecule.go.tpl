	const summarizationKeyEnv = {{SUMMARIZATION_KEY_ENV}}
	summarizationKey := setting(summarizationKeyEnv)
	if summarizationKey == "" || strings.IndexFunc(summarizationKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + summarizationKeyEnv + " with a server-side Molecule project key")
	}
	summarizationProvider, err := summarizationbackend.New(summarizationbackend.Config{
		APIKey: summarizationKey,
		ServicesURL: summarizationbackend.DefaultServicesURL,
	})
	if err != nil {
		return nil, errors.New("could not configure the hosted Molecule summarization provider")
	}
	config.AISummarization = summarizationProvider
