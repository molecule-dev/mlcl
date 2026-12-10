	ocrKey := setting("MOLECULE_API_KEY")
	if ocrKey == "" || strings.IndexFunc(ocrKey, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return nil, errors.New("configure MOLECULE_API_KEY with a server-side project key for OCR")
	}
	ocrProvider, err := ocrbackend.New(ocrbackend.Config{APIKey: ocrKey, ServicesURL: "https://api.molecule.dev/api/v1/services"})
	if err != nil {
		return nil, errors.New("could not configure hosted OCR")
	}
