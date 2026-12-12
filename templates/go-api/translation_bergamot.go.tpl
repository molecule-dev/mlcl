	const bergamotWASMEnv = {{BERGAMOT_WASM_PATH_ENV}}
	const bergamotGlueEnv = {{BERGAMOT_GLUE_PATH_ENV}}
	translationProvider, err := translationbackend.New(translationbackend.Config{
		CacheDir: setting({{BERGAMOT_CACHE_DIR_ENV}}),
		WASMPath: setting(bergamotWASMEnv),
		GluePath: setting(bergamotGlueEnv),
	})
	if err != nil {
		return nil, errors.New("check Bergamot cache settings and configure " + bergamotWASMEnv + " and " + bergamotGlueEnv + " together with absolute paths")
	}
	providerClosers = append(providerClosers, translationProvider.Close)
	config.Translation = translationProvider
