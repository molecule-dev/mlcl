	var providerClosers []func() error
	closeProviders := func() error {
		var err error
		for index := len(providerClosers) - 1; index >= 0; index-- {
			err = errors.Join(err, providerClosers[index]())
		}
		return err
	}
	defer func() {
		if resultErr != nil {
			resultErr = errors.Join(resultErr, closeProviders())
		}
	}()
