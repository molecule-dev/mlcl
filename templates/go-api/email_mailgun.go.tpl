	mailAPIKey, err := scaffoldHostedEmailKey(setting, "{{EMAIL_KEY_ENV}}")
	if err != nil {
		return nil, err
	}
	mailDomain := setting("{{MAILGUN_DOMAIN_ENV}}")
	if mailDomain == "" {
		return nil, errors.New("configure {{MAILGUN_DOMAIN_ENV}} with a verified sending domain")
	}
	var mailOrigin string
	switch setting("{{MAILGUN_HOST_ENV}}") {
	case "", strings.TrimPrefix("{{MAILGUN_US_ORIGIN}}", "https://"), "{{MAILGUN_US_ORIGIN}}":
		mailOrigin = "{{MAILGUN_US_ORIGIN}}"
	case strings.TrimPrefix("{{MAILGUN_EU_ORIGIN}}", "https://"), "{{MAILGUN_EU_ORIGIN}}":
		mailOrigin = "{{MAILGUN_EU_ORIGIN}}"
	default:
		return nil, errors.New("configure {{MAILGUN_HOST_ENV}} with an official Mailgun hostname")
	}
	mailSandbox := false
	if value := setting("{{MAILGUN_SANDBOX_ENV}}"); value != "" {
		mailSandbox, err = strconv.ParseBool(value)
		if err != nil {
			return nil, errors.New("{{MAILGUN_SANDBOX_ENV}} must be a boolean")
		}
	}
	config.Emails, err = emailbackend.New(emailbackend.Config{
		APIKey: mailAPIKey, Domain: mailDomain, BaseURL: mailOrigin, Sandbox: mailSandbox,
	})
	if err != nil {
		return nil, errors.New("configure {{MAILGUN_DOMAIN_ENV}} with a valid sending domain")
	}
