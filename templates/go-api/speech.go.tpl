	const speechKeyEnv = {{SPEECH_KEY_ENV}}
	speechKey := setting(speechKeyEnv)
	if speechKey == "" || strings.IndexFunc(speechKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + speechKeyEnv + " with a server-side speech provider key")
	}
	speechProvider, err := speechbackend.New(speechbackend.Config{
		APIKey: speechKey,
		{{SPEECH_ENDPOINT}}
	})
	if err != nil {
		return nil, errors.New("could not configure the speech provider")
	}
	config.Speech = speechProvider
