	const (
		chromaURLKey      = {{VECTOR_STORE_URL_ENV}}
		chromaTokenKey    = {{VECTOR_STORE_CHROMA_KEY_ENV}}
		chromaTenantKey   = {{VECTOR_STORE_CHROMA_TENANT_ENV}}
		chromaDatabaseKey = {{VECTOR_STORE_CHROMA_DATABASE_ENV}}
	)
	vectorSettings, vectorScope, err := vectorStoreSettings(ctx, &config,
		chromaURLKey, chromaTokenKey, chromaTenantKey, chromaDatabaseKey)
	if err != nil {
		return nil, closeDatabase(err)
	}
	chromaURL := strings.TrimSpace(vectorSettings[chromaURLKey])
	chromaTarget, err := url.Parse(chromaURL)
	if err != nil || chromaTarget.Hostname() == "" || chromaTarget.User != nil || chromaTarget.RawQuery != "" ||
		chromaTarget.ForceQuery || chromaTarget.Fragment != "" || (chromaTarget.Path != "" && chromaTarget.Path != "/") {
		return nil, closeDatabase(errors.New("configure " + chromaURLKey + " with a Chroma service origin"))
	}
	chromaHost := chromaTarget.Hostname()
	if chromaTarget.Scheme != "https" && (chromaTarget.Scheme != "http" ||
		(!strings.EqualFold(chromaHost, "localhost") && !net.ParseIP(chromaHost).IsLoopback())) {
		return nil, closeDatabase(errors.New("configure " + chromaURLKey + " with an HTTPS or loopback origin"))
	}
	chromaTenant, chromaDatabase := vectorSettings[chromaTenantKey], vectorSettings[chromaDatabaseKey]
	if chromaTenant != "" && !vectorStoreSegment.MatchString(chromaTenant) {
		return nil, closeDatabase(errors.New("configure " + chromaTenantKey + " with a valid Chroma tenant"))
	}
	if chromaDatabase != "" && !vectorStoreSegment.MatchString(chromaDatabase) {
		return nil, closeDatabase(errors.New("configure " + chromaDatabaseKey + " with a valid Chroma database"))
	}
	chromaHeader := make(http.Header)
	if chromaToken := vectorSettings[chromaTokenKey]; chromaToken != "" {
		if strings.IndexFunc(chromaToken, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
			return nil, closeDatabase(errors.New("configure " + chromaTokenKey + " with a valid Chroma API key"))
		}
		chromaHeader.Set("Authorization", "Bearer "+chromaToken)
	}
	chromaClient, err := vectorstorehttp.New(vectorstorehttp.Config{
		BaseURL:          chromaURL,
		Header:           chromaHeader,
		MaxResponseBytes: 16 << 20,
		RejectRedirects:  true,
	})
	if err != nil {
		return nil, closeDatabase(errors.New("could not configure the Chroma vector client"))
	}
	vectorProvider, err := vectorstorebackend.New(vectorstorebackend.Config{
		URL:      chromaURL,
		Tenant:   chromaTenant,
		Database: chromaDatabase,
		Prefix:   "go-" + vectorScope + "-",
		Client:   chromaClient,
	})
	if err != nil {
		return nil, closeDatabase(errors.New("could not configure the Chroma vector store"))
	}
	config.VectorStore = vectorProvider
