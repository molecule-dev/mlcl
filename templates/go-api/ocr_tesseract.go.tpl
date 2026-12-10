	ocrProvider, err := ocrbackend.New(ocrbackend.Config{Language: setting("TESSERACT_LANGUAGE")})
	if err != nil {
		return nil, errors.New("install native Tesseract and configure a valid TESSERACT_LANGUAGE")
	}
	providerClosers = append(providerClosers, ocrProvider.Dispose)
