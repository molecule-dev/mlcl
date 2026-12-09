	config.Webhooks = webhookcapture.New(webhookcapture.Config{
		Sink: {{CAPTURE_SINK}}.New(config.Logger),
	})
