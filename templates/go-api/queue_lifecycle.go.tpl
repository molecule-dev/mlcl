	providerClosers = append(providerClosers, func() error {
		if err := queueProvider.Close(); err != nil {
			return errors.New("could not close the application queue provider")
		}
		return nil
	})
