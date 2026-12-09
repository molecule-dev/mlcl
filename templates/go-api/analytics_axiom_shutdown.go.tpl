func() error {
		analyticsProvider, err := openAxiomAnalytics(ctx, application)
		if err != nil {
			return err
		}
		providerClosers = append(providerClosers, func() error {
			shutdownContext, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			if err := analyticsProvider.Shutdown(shutdownContext); err != nil {
				return errors.New("could not drain Axiom analytics")
			}
			return nil
		})
		return analytics.SetProvider(application.Registry(), analyticsProvider)
	}()
