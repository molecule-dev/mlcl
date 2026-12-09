	const imageGenerationKeyEnv = {{IMAGE_GENERATION_KEY_ENV}}
	imageGenerationKey := setting(imageGenerationKeyEnv)
	if !strings.HasPrefix(imageGenerationKey, "mk_") || len(imageGenerationKey) == len("mk_") ||
		strings.IndexFunc(imageGenerationKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + imageGenerationKeyEnv + " with a server-side Molecule project key")
	}
	imageGenerationProvider, err := imagegenerationbackend.New(imagegenerationbackend.Config{
		APIKey:      imageGenerationKey,
		ServicesURL: {{IMAGE_GENERATION_SERVICES_URL}},
	})
	if err != nil {
		return nil, errors.New("could not configure hosted Molecule image generation")
	}
	config.AIImageGeneration = imageGenerationProvider
