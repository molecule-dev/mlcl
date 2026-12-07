	for _, configure := range configureAccess {
		if configure == nil || configure(ctx, &config) != nil {
			return nil, closeDatabase(errors.New("could not configure application access"))
		}
	}
