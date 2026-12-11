	webhookDelivery, err := webhookbackend.New(webhookbackend.Config{})
	if err != nil {
		return nil, closeDatabase(err)
	}
	providerClosers = append(providerClosers, func() error {
		shutdown, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		return webhookDelivery.Shutdown(shutdown)
	})
	config.Webhooks = webhookDelivery
