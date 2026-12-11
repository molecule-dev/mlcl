	config.Channel = channelcapture.New(channelcapture.Config{
		Sink: {{CAPTURE_SINK}}.New(config.Logger),
	})
