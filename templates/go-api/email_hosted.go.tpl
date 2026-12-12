	mailAPIKey, err := scaffoldHostedEmailKey(setting, "{{EMAIL_KEY_ENV}}")
	if err != nil {
		return nil, err
	}
	config.Emails, err = emailbackend.New(emailbackend.Config{
		APIKey:  mailAPIKey,
		BaseURL: "{{EMAIL_API_ORIGIN}}",{{EMAIL_SENDER_CONFIG}}
	})
	if err != nil {
		return nil, errors.New("could not configure the {{EMAIL_TRANSPORT}} email transport")
	}
