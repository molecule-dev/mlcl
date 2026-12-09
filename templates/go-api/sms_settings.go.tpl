var scaffoldSMSPhone = regexp.MustCompile(`^\+[1-9][0-9]{1,14}$`)
var scaffoldSMSName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9 ]{0,9}[A-Za-z0-9]$|^[A-Za-z]$`)
var scaffoldSMSLetter = regexp.MustCompile(`[A-Za-z]`)

func scaffoldSMSSender(sender string) bool {
	return scaffoldSMSPhone.MatchString(sender) ||
		scaffoldSMSName.MatchString(sender) && scaffoldSMSLetter.MatchString(sender)
}

func scaffoldSMSCredential(setting func(string) string, name string) (string, error) {
	value := setting(name)
	if value == "" {
		return "", errors.New("configure " + name + " before starting the SMS provider")
	}
	if strings.IndexFunc(value, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
		return "", errors.New("configure " + name + " with a single SMS credential")
	}
	return value, nil
}
