	const smsAccountSetting = "{{SMS_ACCOUNT_ENV}}"
	smsAccount := setting(smsAccountSetting)
	if matched, _ := regexp.MatchString(`^AC[0-9A-Fa-f]{32}$`, smsAccount); !matched {
		return nil, errors.New("configure " + smsAccountSetting + " with a Twilio account SID")
	}
	smsToken, err := scaffoldSMSCredential(setting, "{{SMS_TOKEN_ENV}}")
	if err != nil {
		return nil, err
	}
	const smsSenderSetting = "{{SMS_FROM_ENV}}"
	const smsServiceSetting = "{{SMS_MESSAGING_SERVICE_ENV}}"
	smsSender, smsService := setting(smsSenderSetting), setting(smsServiceSetting)
	if smsService != "" {
		if matched, _ := regexp.MatchString(`^MG[0-9A-Fa-f]{32}$`, smsService); !matched {
			return nil, errors.New("configure " + smsServiceSetting + " with a Twilio messaging service SID")
		}
	}
	if smsSender == "" && smsService == "" {
		return nil, errors.New("configure " + smsSenderSetting + " or " + smsServiceSetting + " before starting Twilio SMS")
	}
	if smsSender != "" && !scaffoldSMSSender(smsSender) {
		return nil, errors.New("configure " + smsSenderSetting + " as an E.164 number or approved sender ID")
	}
	smsProvider, err := smsbackend.New(smsbackend.Config{
		AccountSID:          smsAccount,
		AuthToken:           smsToken,
		DefaultFrom:         smsSender,
		MessagingServiceSID: smsService,
		BaseURL:             "{{SMS_API_ORIGIN}}",
	})
	if err != nil {
		return nil, errors.New("could not configure the Twilio SMS provider")
	}
	config.SMS = smsProvider
