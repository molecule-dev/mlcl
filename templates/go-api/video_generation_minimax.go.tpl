	const videoKeyEnv = {{VIDEO_GENERATION_KEY_ENV}}
	videoKey := setting(videoKeyEnv)
	if videoKey == "" || strings.IndexFunc(videoKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + videoKeyEnv + " with a server-side video generation key")
	}
	config.Video = videobackend.New(videobackend.Config{
		APIKey: videoKey,
		BaseURL: videobackend.DefaultBaseURL,
		DefaultModel: videobackend.DefaultModel,
	})
