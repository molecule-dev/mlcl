	identityKey := setting("STRIPE_SECRET_KEY")
	identityWebhook := setting("STRIPE_IDENTITY_WEBHOOK_SECRET")
	if identityKey == "" && identityWebhook == "" {
		return nil, errors.New("configure STRIPE_SECRET_KEY or STRIPE_IDENTITY_WEBHOOK_SECRET for Stripe Identity")
	}
	kycProvider, err := kycBackend.New(kycBackend.Config{
		APIKey: identityKey, WebhookSecret: identityWebhook,
		MetadataNamespace: setting("STRIPE_IDENTITY_METADATA_NAMESPACE"),
	})
	if err != nil {
		return nil, errors.New("configure Stripe Identity credentials and metadata namespace")
	}
