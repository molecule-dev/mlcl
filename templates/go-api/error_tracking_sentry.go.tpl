	sentrySettings, err := scaffoldSentrySettings(setting, {{SENTRY_DSN_ENV}}, {{SENTRY_ENVIRONMENT_ENV}}, {{SENTRY_TRACES_SAMPLE_RATE_ENV}})
	if err != nil {
		return nil, err
	}
	sentryErrorTracking, err := errortrackingbackend.New(sentrySettings)
	if err != nil {
		return nil, errors.New("could not configure Sentry error tracking")
	}
	config.ErrorTracking = sentryErrorTracking
	providerClosers = append(providerClosers, func() error {
		shutdownContext, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		if !sentryErrorTracking.Flush(shutdownContext) {
			return errors.New("could not flush Sentry error tracking")
		}
		return nil
	})
