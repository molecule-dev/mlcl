	const imageGenerationKeyEnv = {{IMAGE_GENERATION_KEY_ENV}}
	imageGenerationKey := setting(imageGenerationKeyEnv)
	if imageGenerationKey == "" || strings.IndexFunc(imageGenerationKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + imageGenerationKeyEnv + " with a server-side image-generation API key")
	}
	imageGenerationProvider, err := imagegenerationbackend.New(imagegenerationbackend.Config{
		APIKey:  imageGenerationKey,
		BaseURL: {{IMAGE_GENERATION_BASE_URL}},
	})
	if err != nil {
		return nil, errors.New("could not configure the selected image-generation provider")
	}
	config.AIImageGeneration = imageGenerationProvider
