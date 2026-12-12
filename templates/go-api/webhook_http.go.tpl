	webhookDelivery, err := webhookbackend.New(webhookbackend.Config{})
	if err != nil {
		return nil, closeDatabase(err)
	}
	providerClosers = append(providerClosers, func() error {
		webhookDelivery.Close()
		return nil
	})
	config.Webhooks = webhookDelivery
