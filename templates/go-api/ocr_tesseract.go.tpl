	ocrConfig := ocrbackend.Config{
		Language: setting("TESSERACT_LANGUAGE"),
		TessdataDir: setting("TESSERACT_DATA_DIR"),
	}
	modelSource := setting("TESSERACT_MODEL_SOURCE")
	modelCache := setting("TESSERACT_MODEL_CACHE")
	modelCompressed := setting("TESSERACT_MODEL_COMPRESSED")
	if modelSource != "" {
		ocrConfig.TrainedData = &ocrbackend.TrainedDataConfig{Source: modelSource, CacheDir: modelCache}
		if modelCompressed != "" {
			compressed, err := strconv.ParseBool(modelCompressed)
			if err != nil {
				return nil, errors.New("TESSERACT_MODEL_COMPRESSED must be true or false")
			}
			ocrConfig.TrainedData.Compressed = &compressed
		}
	} else if modelCache != "" || modelCompressed != "" {
		return nil, errors.New("configure TESSERACT_MODEL_SOURCE before setting its cache or compression")
	}
	ocrProvider, err := ocrbackend.New(ocrConfig)
	if err != nil {
		return nil, errors.New("install native Tesseract and configure valid language data or a model source with an absolute cache directory")
	}
	providerClosers = append(providerClosers, ocrProvider.Dispose)
