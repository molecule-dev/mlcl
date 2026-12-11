	imageProvider, err := imagebackend.New(imagebackend.Config{
		ImageMagickPath: strings.TrimSpace(setting({{IMAGE_MAGICK_ENV}})),
		FFmpegPath: strings.TrimSpace(setting({{IMAGE_FFMPEG_ENV}})),
{{IMAGE_AVIF_CONFIG}}
	})
	if err != nil {
		return nil, errors.New("could not initialize the Sharp image provider; configure ImageMagick 7 and optional FFmpeg")
	}
