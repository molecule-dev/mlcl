	sendmailSetting := setting("{{SENDMAIL_PATH_ENV}}")
	sendmailPath := strings.TrimSpace(sendmailSetting)
	if sendmailPath == "" {
		sendmailPath = "/usr/sbin/sendmail"
	}
	if !filepath.IsAbs(sendmailPath) || strings.ContainsAny(sendmailSetting, "\x00\r\n") {
		return nil, errors.New("configure {{SENDMAIL_PATH_ENV}} as an absolute sendmail executable path")
	}
	sendmailBinary, err := exec.LookPath(sendmailPath)
	if err != nil {
		return nil, errors.New("configure {{SENDMAIL_PATH_ENV}} as an existing executable sendmail binary")
	}
	config.Emails, err = emailbackend.New(emailbackend.Config{Path: sendmailBinary})
	if err != nil {
		return nil, errors.New("could not configure the Go sendmail transport")
	}
