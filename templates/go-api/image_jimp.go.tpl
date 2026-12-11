	imageProvider, err := imagebackend.New(imagebackend.Config{})
	if err != nil {
		return nil, errors.New("could not configure the local Jimp image provider")
	}
