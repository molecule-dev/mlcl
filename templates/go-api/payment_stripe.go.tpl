	const paymentAPIKeyEnv = {{PAYMENT_API_KEY_ENV}}
	const paymentSigningEnv = {{PAYMENT_WEBHOOK_SECRET_ENV}}
	paymentKey := strings.TrimSpace(setting(paymentAPIKeyEnv))
	if paymentKey == "" || strings.ContainsAny(paymentKey, "\r\n\x00") {
		return nil, errors.New("configure " + paymentAPIKeyEnv + " for Stripe payments")
	}
	paymentSigningKey := strings.TrimSpace(setting(paymentSigningEnv))
	if paymentSigningKey == "" || strings.ContainsAny(paymentSigningKey, "\r\n\x00") {
		return nil, errors.New("configure " + paymentSigningEnv + " for Stripe payment notifications")
	}
	paymentClient, err := paymenthttp.New(paymenthttp.Config{
		BaseURL: "https://api.stripe.com", RejectRedirects: true,
	})
	if err != nil {
		return nil, errors.New("could not configure the Stripe HTTP client")
	}
	paymentProvider, err := paymentbackend.New(paymentbackend.Config{
		APIKey: paymentKey, WebhookSecret: paymentSigningKey, Client: paymentClient,
	})
	if err != nil {
		return nil, errors.New("could not configure Stripe payments")
	}
	config.PaymentMethods = paymentProvider
	config.BillingProviders = map[string]payments.Verifier{"stripe": paymentProvider}
