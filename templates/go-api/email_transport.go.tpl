	mailFrom, resetLinkOrigin, err := scaffoldEmailSettings(setting, "{{EMAIL_FROM_ENV}}", "{{EMAIL_ORIGIN_ENV}}", "{{EMAIL_DEFAULT_FROM}}", {{EMAIL_REQUIRE_ORIGIN}})
	if err != nil {
		return nil, err
	}
	config.EmailFrom = mailFrom
	config.PasswordResetOrigin = resetLinkOrigin
