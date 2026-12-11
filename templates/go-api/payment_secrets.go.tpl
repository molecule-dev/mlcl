	if config.Secrets == nil {
		config.Secrets = paymentsecretsenv.New(paymentsecretsenv.Config{})
	}
