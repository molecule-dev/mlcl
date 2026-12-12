func scaffoldHostedEmailKey(setting func(string) string, name string) (string, error) {
	key := setting(name)
	if key == "" {
		return "", errors.New("configure " + name + " with a server-side email API key")
	}
	if strings.IndexFunc(key, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return "", errors.New("configure " + name + " as a single API credential")
	}
	return key, nil
}
