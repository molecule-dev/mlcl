	ocrModel := setting("OCR_MODEL")
	if ocrModel == "" || len(ocrModel) > 256 || strings.ContainsAny(ocrModel, "\r\n") {
		return nil, errors.Join(errors.New("configure OCR_MODEL with an available vision model"), application.Close())
	}
	ocrProvider := ocrbackend.New(ocrbackend.Config{Registry: application.Registry(), Model: ocrModel})
