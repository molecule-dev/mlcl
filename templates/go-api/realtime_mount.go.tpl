	if config.Realtime != nil {
		return nil, errors.Join(errors.New("configure one application realtime transport"), application.Close())
	}
	transport, err := realtimebackend.New(realtimebackend.Config{
		Path: "{{REALTIME_ROUTE}}", AllowedOrigins: origins,
		Authenticate: func(request *http.Request) (string, bool) {
			account, ok := application.AuthenticateAccount(request)
			return account.UserID, ok
		},
	})
	if err != nil {
		return nil, errors.Join(err, application.Close())
	}
	providerClosers = append(providerClosers, transport.Close)
	if err := application.Realtime().SetProvider(transport); err != nil {
		return nil, errors.Join(err, application.Close())
	}
