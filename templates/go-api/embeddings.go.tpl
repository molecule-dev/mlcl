	embeddingKey := strings.TrimSpace(setting({{EMBEDDINGS_KEY_ENV}}))
{{EMBEDDINGS_KEY_FALLBACK}}
	if embeddingKey == "" || strings.ContainsAny(embeddingKey, "\r\n") {
		return nil, errors.New({{EMBEDDINGS_KEY_ERROR}})
	}
	embeddingURL := strings.TrimRight(strings.TrimSpace(setting({{EMBEDDINGS_URL_ENV}})), "/")
	if embeddingURL == "" {
		embeddingURL = {{EMBEDDINGS_DEFAULT_URL}}
	}
	embeddingEndpoint, err := url.Parse(embeddingURL)
	if err != nil || embeddingEndpoint.Hostname() == "" || embeddingEndpoint.User != nil ||
		embeddingEndpoint.ForceQuery || embeddingEndpoint.RawQuery != "" || strings.Contains(embeddingURL, "#") ||
		(embeddingEndpoint.Scheme != "https" && !(embeddingEndpoint.Scheme == "http" && net.ParseIP(embeddingEndpoint.Hostname()).IsLoopback())) {
		return nil, errors.New({{EMBEDDINGS_URL_ENV}} + " must be an HTTPS URL or an HTTP URL with a loopback IP, without credentials, query, or fragment")
	}
	embeddingClient, err := embeddinghttp.New(embeddinghttp.Config{
		BaseURL: embeddingURL, RejectRedirects: true,
		Timeout: {{EMBEDDINGS_TIMEOUT}} * time.Second, MaxResponseBytes: {{EMBEDDINGS_LIMIT}} << 20,
	})
	if err != nil {
		return nil, errors.New("could not configure the embeddings HTTP client")
	}
	config.Embeddings, err = embeddingbackend.New(embeddingbackend.Config{
		APIKey: embeddingKey, {{EMBEDDINGS_URL_FIELD}}: embeddingURL, Client: embeddingClient,
	})
	if err != nil {
		return nil, errors.New("could not configure the embeddings provider")
	}
