	config.Emails = emailbackend.New(emailbackend.Config{
		Sink: emailactivity.New(config.Logger), IncludePayload: false,
	})
