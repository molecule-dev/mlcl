func scaffoldEmailSettings(setting func(string) string, fromKey, originKey, defaultFrom string, requireOrigin bool) (mail.Address, string, error) {
	fromValue := setting(fromKey)
	from := strings.TrimSpace(fromValue)
	if from == "" {
		from = defaultFrom
	}
	sender, err := mail.ParseAddress(from)
	if err != nil || strings.ContainsAny(fromValue, "\x00\r\n") {
		return mail.Address{}, "", errors.New("configure " + fromKey + " as a valid email sender")
	}
	originValue := setting(originKey)
	address := strings.TrimSpace(originValue)
	if strings.ContainsAny(originValue, "\x00\r\n") {
		return mail.Address{}, "", errors.New("configure " + originKey + " as the password reset link origin")
	}
	if address == "" && !requireOrigin {
		return *sender, "", nil
	}
	origin, err := url.Parse(address)
	if err != nil || origin.Hostname() == "" || origin.User != nil || strings.Contains(address, "#") ||
		origin.RawQuery != "" || origin.ForceQuery || (origin.Path != "" && origin.Path != "/") {
		return mail.Address{}, "", errors.New("configure " + originKey + " as the password reset link origin")
	}
	loopback := strings.EqualFold(origin.Hostname(), "localhost") || net.ParseIP(origin.Hostname()).IsLoopback()
	if origin.Scheme != "https" && !(origin.Scheme == "http" && loopback) {
		return mail.Address{}, "", errors.New("configure " + originKey + " as an HTTPS or loopback HTTP origin")
	}
	return *sender, origin.Scheme + "://" + origin.Host, nil
}
