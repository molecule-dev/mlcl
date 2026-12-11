	for _, endpointEnv := range []string{"AWS_TEXTRACT_ENDPOINT", "AWS_ENDPOINT_URL_TEXTRACT", "AWS_ENDPOINT_URL"} {
		if setting(endpointEnv) != "" {
			return nil, errors.New("the Textract scaffold requires a regional AWS endpoint")
		}
	}
	ocrRegion := setting("AWS_TEXTRACT_REGION")
	if ocrRegion == "" {
		ocrRegion = setting("AWS_REGION")
	}
	if ocrRegion == "" {
		ocrRegion = "us-east-1"
	}
	if len(ocrRegion) > 48 || !regexp.MustCompile(`^[a-z]{2}(-[a-z]+)+-[0-9]+$`).MatchString(ocrRegion) {
		return nil, errors.New("configure AWS_TEXTRACT_REGION with an AWS region")
	}
	ocrProvider, err := ocrbackend.Open(ctx, ocrbackend.Config{Region: ocrRegion})
	if err != nil {
		return nil, errors.New("could not configure AWS Textract")
	}
