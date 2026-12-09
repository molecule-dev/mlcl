func scaffoldSentrySettings(setting func(string) string, dsnEnv, environmentEnv, tracesSampleRateEnv string) (errortrackingbackend.Config, error) {
	dsn := setting(dsnEnv)
	if strings.TrimSpace(dsn) == "" {
		return errortrackingbackend.Config{}, errors.New(dsnEnv + " must be set to the Sentry project DSN")
	}
	if !isSentryProjectDSN(dsn) {
		return errortrackingbackend.Config{}, errors.New(dsnEnv + " must be a canonical HTTPS Sentry project DSN")
	}
	environment := setting(environmentEnv)
	if environment == "" {
		environment = setting("NODE_ENV")
	}
	if len(environment) > 64 || environment == "None" || strings.IndexFunc(environment, func(r rune) bool {
		return r <= ' ' || r == '/' || r == '\u007f'
	}) >= 0 {
		return errortrackingbackend.Config{}, errors.New(environmentEnv + " must be a valid Sentry environment name")
	}
	var sampleRate float64
	if configuredRate := strings.TrimSpace(setting(tracesSampleRateEnv)); configuredRate != "" {
		var err error
		sampleRate, err = strconv.ParseFloat(configuredRate, 64)
		if err != nil || !(sampleRate >= 0 && sampleRate <= 1) {
			return errortrackingbackend.Config{}, errors.New(tracesSampleRateEnv + " must be a number between zero and one")
		}
	}
	return errortrackingbackend.Config{DSN: dsn, Environment: environment, TracesSampleRate: sampleRate}, nil
}

func isSentryProjectDSN(raw string) bool {
	address, err := url.Parse(raw)
	if err != nil || address.Scheme != "https" || address.User == nil || address.Host != address.Hostname() ||
		address.RawQuery != "" || address.ForceQuery || strings.Contains(raw, "#") || address.EscapedPath() != address.Path {
		return false
	}
	key := address.User.Username()
	if _, hasPassword := address.User.Password(); hasPassword || key == "" || strings.IndexFunc(key, func(r rune) bool {
		return (r < 'a' || r > 'z') && (r < 'A' || r > 'Z') && (r < '0' || r > '9') && r != '-' && r != '_'
	}) >= 0 {
		return false
	}
	project := strings.TrimPrefix(address.Path, "/")
	if project == address.Path || !sentryDecimal(project) {
		return false
	}
	projectID, err := strconv.ParseUint(project, 10, 64)
	if err != nil || projectID == 0 {
		return false
	}
	host := strings.ToLower(address.Host)
	for _, suffix := range []string{".ingest.sentry.io", ".ingest.us.sentry.io", ".ingest.de.sentry.io"} {
		organization, found := strings.CutSuffix(host, suffix)
		if found && strings.HasPrefix(organization, "o") && sentryDecimal(organization[1:]) {
			return true
		}
	}
	return false
}

func sentryDecimal(value string) bool {
	return value != "" && strings.IndexFunc(value, func(r rune) bool { return r < '0' || r > '9' }) < 0
}
