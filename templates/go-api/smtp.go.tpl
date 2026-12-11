	smtpHost := strings.TrimSpace(setting("{{SMTP_HOST_ENV}}"))
	smtpIP := net.ParseIP(smtpHost)
	if smtpHost == "" || smtpIP == nil && strings.ContainsAny(smtpHost, ":/?@#[] \t\r\n") {
		return nil, closeDatabase(errors.New("configure {{SMTP_HOST_ENV}} as a hostname or IP address"))
	}
	smtpPort, err := strconv.Atoi(strings.TrimSpace(setting("{{SMTP_PORT_ENV}}")))
	if err != nil || smtpPort < 1 || smtpPort > 65535 {
		return nil, closeDatabase(errors.New("configure {{SMTP_PORT_ENV}} as a port from 1 to 65535"))
	}
	smtpTLS := strings.TrimSpace(setting("{{SMTP_TLS_ENV}}"))
	if smtpTLS == "" {
		smtpTLS = "starttls"
	}
	smtpUser := strings.TrimSpace(setting("{{SMTP_USER_ENV}}"))
	smtpPassword := setting("{{SMTP_PASSWORD_ENV}}")
	smtpToken := setting("{{SMTP_ACCESS_TOKEN_ENV}}")
	switch smtpTLS {
	case "starttls", "implicit":
	case "plain":
		smtpLoopback := strings.EqualFold(smtpHost, "localhost") || smtpIP.IsLoopback()
		if !smtpLoopback || smtpUser != "" || smtpPassword != "" || smtpToken != "" {
			return nil, closeDatabase(errors.New("plain SMTP requires an unauthenticated loopback server"))
		}
	default:
		return nil, closeDatabase(errors.New("configure {{SMTP_TLS_ENV}} as starttls, implicit or plain"))
	}
	sender, err := mail.ParseAddress(setting("{{SMTP_FROM_ENV}}"))
	if err != nil {
		return nil, closeDatabase(errors.New("configure {{SMTP_FROM_ENV}} as a valid email sender"))
	}
	resetOrigin, err := url.Parse(strings.TrimSpace(setting("{{SMTP_ORIGIN_ENV}}")))
	if err != nil || resetOrigin.Hostname() == "" || resetOrigin.User != nil || resetOrigin.Fragment != "" ||
		resetOrigin.RawQuery != "" || resetOrigin.ForceQuery || (resetOrigin.Path != "" && resetOrigin.Path != "/") {
		return nil, closeDatabase(errors.New("configure {{SMTP_ORIGIN_ENV}} as the password reset link origin"))
	}
	resetLoopback := strings.EqualFold(resetOrigin.Hostname(), "localhost") || net.ParseIP(resetOrigin.Hostname()).IsLoopback()
	if resetOrigin.Scheme != "https" && !(resetOrigin.Scheme == "http" && resetLoopback) {
		return nil, closeDatabase(errors.New("configure {{SMTP_ORIGIN_ENV}} as an HTTPS or loopback HTTP origin"))
	}
	transport, err := smtpbackend.New(smtpbackend.Config{
		Host: smtpHost, Port: smtpPort, ImplicitTLS: smtpTLS == "implicit", RequireTLS: smtpTLS != "plain",
		User: smtpUser, Password: smtpPassword, AccessToken: smtpToken,
	})
	if err != nil {
		return nil, closeDatabase(errors.New("could not configure the SMTP transport; check its endpoint and credentials"))
	}
	config.Emails = transport
	config.EmailFrom = *sender
	config.PasswordResetOrigin = resetOrigin.Scheme + "://" + resetOrigin.Host
	providerClosers = append(providerClosers, transport.Disconnect)
