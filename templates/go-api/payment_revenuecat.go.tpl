	const paymentAPIKeyEnv = {{PAYMENT_API_KEY_ENV}}
	const paymentWebhookAuthEnv = {{PAYMENT_WEBHOOK_AUTH_ENV}}
	const paymentSigningEnv = {{PAYMENT_WEBHOOK_SECRET_ENV}}
	paymentKey := strings.TrimSpace(setting(paymentAPIKeyEnv))
	if paymentKey == "" || strings.ContainsAny(paymentKey, "\r\n\x00") {
		return nil, errors.New("configure " + paymentAPIKeyEnv + " for RevenueCat purchases")
	}
	paymentAuthorization := strings.TrimSpace(setting(paymentWebhookAuthEnv))
	paymentSigningKey := strings.TrimSpace(setting(paymentSigningEnv))
	if paymentAuthorization == "" && paymentSigningKey == "" || strings.ContainsAny(paymentAuthorization+paymentSigningKey, "\r\n\x00") {
		return nil, errors.New("configure " + paymentWebhookAuthEnv + " or " + paymentSigningEnv + " for RevenueCat notifications")
	}
	paymentProvider, err := paymentbackend.New(paymentbackend.Config{
		APIKey: paymentKey, WebhookAuthorization: paymentAuthorization, WebhookSecret: paymentSigningKey,
		AllowSandbox: setting({{PAYMENT_SANDBOX_ENV}}) == "true", BaseURL: paymentbackend.DefaultBaseURL,
	})
	if err != nil {
		return nil, errors.New("could not configure RevenueCat payments")
	}
	config.BillingProviders = map[string]payments.Verifier{"revenuecat": paymentProvider}
