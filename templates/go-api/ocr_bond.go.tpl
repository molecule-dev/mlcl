	if err := ocr.SetProvider(application.Registry(), ocrProvider); err != nil {
		return nil, errors.Join(errors.New("could not register the OCR provider"), application.Close())
	}
