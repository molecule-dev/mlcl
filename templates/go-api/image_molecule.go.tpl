	const imageKeyEnv = {{IMAGE_KEY_ENV}}
	imageKey := setting(imageKeyEnv)
	if imageKey == "" || strings.IndexFunc(imageKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure " + imageKeyEnv + " with a server-side image key")
	}
	imageProvider, err := imagebackend.New(imagebackend.Config{
		APIKey: imageKey, ServicesURL: setting({{IMAGE_SERVICES_URL_ENV}}),
	})
	if err != nil {
		return nil, errors.New("could not configure the hosted Molecule image provider")
	}
