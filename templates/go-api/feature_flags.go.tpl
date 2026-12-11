	flags, err := featureflagsdb.Open(ctx, pool, featureflagsdb.Config{})
	if err != nil {
		return nil, closeDatabase(errors.New("could not initialize the database feature flags provider"))
	}
	config.FeatureFlags = flags
