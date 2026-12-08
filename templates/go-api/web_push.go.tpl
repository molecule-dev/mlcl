	pushProvider, err := webpushbackend.New(webpushbackend.Config{
		VAPID: &pushnotifications.VAPIDConfig{
			Subject: strings.TrimSpace(setting("{{PUSH_SUBJECT_ENV}}")),
			VAPIDKeys: pushnotifications.VAPIDKeys{
				PublicKey:  strings.TrimSpace(setting("{{PUSH_PUBLIC_KEY_ENV}}")),
				PrivateKey: strings.TrimSpace(setting("{{PUSH_PRIVATE_KEY_ENV}}")),
			},
		},
	})
	if err != nil {
		return nil, closeDatabase(errors.New("configure {{PUSH_SUBJECT_ENV}}, {{PUSH_PUBLIC_KEY_ENV}} and {{PUSH_PRIVATE_KEY_ENV}} for Web Push"))
	}
	config.PushNotifications = pushProvider
