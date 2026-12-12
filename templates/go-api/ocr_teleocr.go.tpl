	ocrModel := setting("TELEOCR_MODEL")
	if len(ocrModel) > 256 || strings.ContainsAny(ocrModel, "\r\n") {
		return nil, errors.Join(errors.New("configure TELEOCR_MODEL with the served TeleOCR model"), application.Close())
	}
	if ocrModel == "" {
		ocrModel = ocrbackend.DefaultModel
	}
	ocrProvider := ocrbackend.New(ocrbackend.Config{Registry: application.Registry(), Provider: "local", Model: ocrModel})
