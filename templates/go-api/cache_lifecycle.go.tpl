	providerClosers = append(providerClosers, func() error {
		if err := cacheProvider.Close(); err != nil {
			return errors.New("could not close the application cache")
		}
		return nil
	})
