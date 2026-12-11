	externalAuthSetting := func(keys ...string) string {
		for _, key := range keys {
			if value := setting(key); value != "" {
				return value
			}
		}
		return ""
	}
	externalAuth, err := externalAuthBackend.New(externalAuthBackend.Config{
		URL: externalAuthSetting("SUPABASE_URL", "VITE_SUPABASE_URL"),
		AnonKey: externalAuthSetting("SUPABASE_ANON_KEY", "VITE_SUPABASE_ANON_KEY", "VITE_SUPABASE_PUBLISHABLE_KEY"),
		ServiceRole: setting("SUPABASE_SERVICE_ROLE_KEY"),
	})
	if err != nil {
		return nil, errors.Join(errors.New("configure SUPABASE_URL and SUPABASE_ANON_KEY"), err)
	}
	config.ExternalAuth = externalAuth
