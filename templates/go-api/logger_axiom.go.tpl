	logToken := setting({{AXIOM_TOKEN_ENV}})
	logDataset := setting({{AXIOM_DATASET_ENV}})
	logOrganization := setting({{AXIOM_ORG_ENV}})
	logIngest := loggerbackend.IngestConfig{Endpoint: {{AXIOM_DEFAULT_ORIGIN}}}
	logIngestDisabled := logToken == "" && logDataset == ""
	if !logIngestDisabled {
		invalidHeader := func(r rune) bool { return r <= 0x20 || r >= 0x7f }
		if logToken == "" || strings.TrimSpace(logDataset) == "" || strings.IndexFunc(logToken, invalidHeader) >= 0 {
			return nil, errors.New("configure both " + {{AXIOM_TOKEN_ENV}} + " and " + {{AXIOM_DATASET_ENV}} + " for Axiom logging")
		}
		if strings.IndexFunc(logOrganization, invalidHeader) >= 0 {
			return nil, errors.New("configure " + {{AXIOM_ORG_ENV}} + " with a valid Axiom organization identifier")
		}
		base := logIngest.Endpoint
		if edge := strings.TrimSpace(setting({{AXIOM_EDGE_ENV}})); edge != "" {
			target, err := url.Parse(edge)
			if err != nil || target.Scheme != "https" || target.User != nil || target.Port() != "" ||
				target.RawQuery != "" || target.ForceQuery || target.Fragment != "" ||
				(target.Path != "" && target.Path != "/") || target.RawPath != "" ||
				!strings.HasSuffix(strings.ToLower(target.Hostname()), {{AXIOM_EDGE_SUFFIX}}) {
				return nil, errors.New("configure " + {{AXIOM_EDGE_ENV}} + " with an Axiom regional HTTPS origin")
			}
			logIngest.EdgeURL = "https://" + strings.ToLower(target.Hostname())
			base = logIngest.EdgeURL
		}
		client, err := loggerhttpclient.New(loggerhttpclient.Config{BaseURL: base, RejectRedirects: true})
		if err != nil {
			return nil, errors.New("could not configure the Axiom logger client")
		}
		logIngest.Token = logToken
		logIngest.Dataset = logDataset
		logIngest.Organization = logOrganization
		logIngest.Client = client
	}
	logProvider, err := loggerbackend.New(loggerbackend.Config{
		IngestConfig: logIngest, DisableIngest: logIngestDisabled,
	})
	if err != nil {
		return nil, errors.New("could not initialize the Axiom logger")
	}
	providerClosers = append(providerClosers, func() error {
		drain, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := logProvider.Shutdown(drain); err != nil {
			return errors.New("could not drain the Axiom logger")
		}
		return nil
	})
