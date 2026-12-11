	{
		key := setting("OPENAI_API_KEY")
		if key == "" {
			return nil, errors.New("configure OPENAI_API_KEY for the selected content classifier")
		}
		base := setting("OPENAI_MODERATION_BASE_URL")
		if base == "" {
			base = setting("OPENAI_BASE_URL")
		}
		classifier, err := classifierBackend.New(classifierBackend.Config{
			APIKey: key, BaseURL: base, Model: setting("OPENAI_MODERATION_MODEL"),
		})
		if err != nil {
			return nil, errors.Join(errors.New("configure Go OpenAI content moderation"), err)
		}
		config.ModerationClassifier = classifier
	}
