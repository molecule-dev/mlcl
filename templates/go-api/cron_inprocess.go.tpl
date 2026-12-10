	cronProvider, err := cronbackend.New(cronbackend.Config{Timezone: strings.TrimSpace(setting({{CRON_TIMEZONE_ENV}}))})
	if err != nil {
		return nil, errors.New("could not initialize in-process cron; check " + {{CRON_TIMEZONE_ENV}})
	}
