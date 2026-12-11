	const translationRegionEnv = {{TRANSLATION_REGION_ENV}}
	translationSettings, err := translationawsconfig.LoadDefaultConfig(ctx,
		translationawsconfig.WithDefaultRegion("us-east-1"),
		translationawsconfig.WithRegion(strings.TrimSpace(setting(translationRegionEnv))),
	)
	if err != nil || translationSettings.Credentials == nil {
		return nil, errors.New("could not load AWS configuration for Amazon Translate")
	}
	translationRegion := translationSettings.Region
	if len(translationRegion) == 0 || len(translationRegion) > 63 ||
		strings.HasPrefix(translationRegion, "-") || strings.HasSuffix(translationRegion, "-") ||
		strings.IndexFunc(translationRegion, func(r rune) bool {
			return (r < 'a' || r > 'z') && (r < '0' || r > '9') && r != '-'
		}) >= 0 {
		return nil, errors.New("configure " + translationRegionEnv + " with a valid AWS region")
	}
	// Scope the AWS credential provider to the SDK's regional Translate endpoint.
	endpoint, err := translationawssdk.NewDefaultEndpointResolverV2().ResolveEndpoint(ctx,
		translationawssdk.EndpointParameters{Region: &translationRegion},
	)
	if err != nil {
		return nil, errors.New("could not resolve the Amazon Translate service endpoint")
	}
	translationProvider, err := translationbackend.Open(ctx, translationbackend.Config{
		Region:      translationRegion,
		Endpoint:    endpoint.URI.String(),
		Credentials: translationSettings.Credentials,
	})
	if err != nil {
		return nil, errors.New("could not configure the Amazon Translate provider")
	}
	config.Translation = translationProvider
