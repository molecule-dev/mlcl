	smsKey, err := scaffoldSMSCredential(setting, "{{SMS_KEY_ENV}}")
	if err != nil {
		return nil, err
	}
	smsSecret, err := scaffoldSMSCredential(setting, "{{SMS_SECRET_ENV}}")
	if err != nil {
		return nil, err
	}
	const smsSenderSetting = "{{SMS_FROM_ENV}}"
	smsSender := setting(smsSenderSetting)
	if !scaffoldSMSSender(smsSender) {
		return nil, errors.New("configure " + smsSenderSetting + " as an E.164 number or approved sender ID")
	}
	smsProvider, err := smsbackend.New(smsbackend.Config{
		APIKey:      smsKey,
		APISecret:   smsSecret,
		DefaultFrom: smsSender,
		BaseURL:     "{{SMS_API_ORIGIN}}",
	})
	if err != nil {
		return nil, errors.New("could not configure the Vonage SMS provider")
	}
	config.SMS = smsProvider
