	config.Webhooks = webhookcapture.New(webhookcapture.Config{
		Sink: activitysink.New(config.Logger),
	})
