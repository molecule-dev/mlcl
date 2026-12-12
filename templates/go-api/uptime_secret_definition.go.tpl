	if err := application.Secrets().Register(uptimeKeyDefinition); err != nil {
		return nil, closeApplicationAfterUptimeError(application, "could not declare the hosted uptime credential")
	}
