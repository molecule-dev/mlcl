	const photonURLEnv = {{GEOLOCATION_PHOTON_URL_ENV}}
	photonURL := strings.TrimSpace(setting(photonURLEnv))
	if photonURL == "" {
		return nil, errors.New("configure " + photonURLEnv + " with a trusted Photon service URL")
	}
	photonHTTP, err := geolocationhttp.New(geolocationhttp.Config{
		BaseURL:         photonURL,
		RejectRedirects: true,
	})
	if err != nil {
		return nil, errors.New("configure " + photonURLEnv + " with a valid Photon service URL")
	}
	photonProvider, err := geolocationbackend.New(geolocationbackend.Config{
		BaseURL: photonURL,
		HTTP:    photonHTTP,
	})
	if err != nil {
		return nil, errors.New("configure " + photonURLEnv + " with an HTTPS or loopback Photon service URL")
	}
