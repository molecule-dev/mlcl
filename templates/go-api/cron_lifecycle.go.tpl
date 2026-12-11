	providerClosers = append(providerClosers, func() error {
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := cronProvider.Close(shutdown); err != nil {
			return errors.New("could not close the application cron provider")
		}
		return nil
	})
