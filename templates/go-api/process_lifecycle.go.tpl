func installScaffoldProcessLifecycle(registry *bond.Registry, ping func(context.Context) error) error {
	provider, err := lifecyclebackend.New(lifecyclebackend.Config{})
	if err != nil {
		return err
	}
	if _, err := provider.RegisterReadinessCheck(processlifecycle.Check{
		Name: "database",
		Run: func(ctx context.Context) processlifecycle.CheckResult {
			return processlifecycle.CheckResult{OK: ping(ctx) == nil}
		},
	}); err != nil {
		return err
	}
	return processlifecycle.SetProvider(registry, provider)
}

func serveScaffoldHTTP(ctx context.Context, server *http.Server, listener net.Listener, registry *bond.Registry) error {
	provider, err := processlifecycle.GetProvider(registry)
	if err != nil {
		return err
	}
	_, err = lifecyclebackend.Serve(ctx, server, listener, provider, lifecyclebackend.ServeOptions{Production: true})
	return err
}
