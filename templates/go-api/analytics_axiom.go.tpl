func openAxiomAnalytics(ctx context.Context, application *app.Application) (*analyticsbackend.Provider, error) {
	const (
		tokenKey   = {{AXIOM_TOKEN_ENV}}
		datasetKey = {{AXIOM_DATASET_ENV}}
		orgKey     = {{AXIOM_ORG_ENV}}
		edgeKey    = {{AXIOM_EDGE_ENV}}
	)
	credentials := application.Secrets()
	optional := false
	if err := credentials.Register(
		secrets.Definition{Key: tokenKey, Required: &optional, Description: "Axiom ingest token for the selected dataset.", HelpURL: "https://app.axiom.co/settings/api-tokens"},
		secrets.Definition{Key: datasetKey, Required: &optional, Description: "Axiom analytics dataset."},
		secrets.Definition{Key: orgKey, Required: &optional, Description: "Axiom organization identifier for personal tokens."},
		secrets.Definition{Key: edgeKey, Required: &optional, Description: "Optional Axiom regional HTTPS ingest origin."},
	); err != nil {
		return nil, errors.New("could not declare Axiom analytics settings")
	}
	values, err := credentials.GetMany(ctx, []string{tokenKey, datasetKey, orgKey, edgeKey})
	if err != nil {
		return nil, errors.New("could not read Axiom analytics settings")
	}
	token, dataset, org := values[tokenKey], values[datasetKey], values[orgKey]
	if token == "" && dataset == "" {
		return analyticsbackend.New(analyticsbackend.Config{})
	}
	invalidHeader := func(r rune) bool { return r <= 0x20 || r >= 0x7f }
	if token == "" || strings.TrimSpace(dataset) == "" || strings.IndexFunc(token, invalidHeader) >= 0 {
		return nil, errors.New("configure both " + tokenKey + " and " + datasetKey + " for Axiom analytics")
	}
	if strings.IndexFunc(org, invalidHeader) >= 0 {
		return nil, errors.New("configure " + orgKey + " with a valid Axiom organization identifier")
	}
	base := analyticsbackend.DefaultAPIURL
	edge := strings.TrimSpace(values[edgeKey])
	if edge != "" {
		target, err := url.Parse(edge)
		if err != nil || target.Scheme != "https" || target.User != nil || target.Port() != "" ||
			target.RawQuery != "" || target.ForceQuery || target.Fragment != "" ||
			(target.Path != "" && target.Path != "/") || !strings.HasSuffix(strings.ToLower(target.Hostname()), ".edge.axiom.co") {
			return nil, errors.New("configure " + edgeKey + " with an Axiom regional HTTPS origin")
		}
		edge = "https://" + strings.ToLower(target.Hostname())
		base = edge
	}
	client, err := analyticshttpclient.New(analyticshttpclient.Config{
		BaseURL:         base,
		RejectRedirects: true,
	})
	if err != nil {
		return nil, errors.New("could not configure the Axiom analytics client")
	}
	provider, err := analyticsbackend.New(analyticsbackend.Config{
		Endpoint: analyticsbackend.DefaultAPIURL, EdgeURL: edge,
		Token: token, Dataset: dataset, Organization: org, Client: client,
	})
	if err != nil {
		return nil, errors.New("could not initialize Axiom analytics; check " + datasetKey)
	}
	return provider, nil
}
