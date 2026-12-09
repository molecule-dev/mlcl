func() error {
		analyticsProvider, err := {{OPEN_ANALYTICS_PROVIDER}}
		if err != nil {
			return err
		}
		providerClosers = append(providerClosers, func() error {
			shutdownContext, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			if err := analyticsProvider.Shutdown(shutdownContext); err != nil {
				return errors.New({{ANALYTICS_SHUTDOWN_ERROR}})
			}
			return nil
		})
		return analytics.SetProvider(application.Registry(), analyticsProvider)
	}()
