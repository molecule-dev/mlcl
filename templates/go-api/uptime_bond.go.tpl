	if err := uptime.SetProvider(application.Registry(), uptimeProvider); err != nil {
		return nil, closeApplicationAfterUptimeError(application, "could not register the uptime provider")
	}
