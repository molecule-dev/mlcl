	host := strings.TrimSpace(setting("{{SEARCH_HOST_ENV}}"))
	if host == "" {
		host = {{SEARCH_DEFAULT_HOST}}
	}
	port := strings.TrimSpace(setting("{{SEARCH_PORT_ENV}}"))
	if port == "" {
		port = {{SEARCH_DEFAULT_PORT}}
	}
	portNumber, err := strconv.Atoi(port)
	if err != nil || portNumber < 1 || portNumber > 65535 {
		return nil, closeDatabase(errors.New("configure {{SEARCH_PORT_ENV}} as a port from 1 to 65535"))
	}
	if net.ParseIP(host) == nil && strings.ContainsAny(host, ":/?@#[]") {
		return nil, closeDatabase(errors.New("configure {{SEARCH_HOST_ENV}} as a hostname or IP address"))
	}
	scheme := strings.TrimSpace(setting("{{SEARCH_PROTOCOL_ENV}}"))
	if scheme == "" {
		scheme = {{SEARCH_DEFAULT_PROTOCOL}}
	}
	address := url.URL{Scheme: scheme, Host: net.JoinHostPort(host, strconv.Itoa(portNumber))}
	endpoint, err := searchServiceEndpoint(address.String())
	if err != nil {
		return nil, closeDatabase(errors.New("configure Typesense as an HTTPS or loopback HTTP origin"))
	}
	searchKey := strings.TrimSpace(setting("{{SEARCH_KEY_ENV}}"))
	if searchKey == "" {
		return nil, closeDatabase(errors.New("configure {{SEARCH_KEY_ENV}} before starting the API"))
	}
	searchPrefix := strings.TrimSpace(setting("{{SEARCH_PREFIX_ENV}}"))
	if !searchPrefixPattern.MatchString(searchPrefix) {
		return nil, closeDatabase(errors.New("configure {{SEARCH_PREFIX_ENV}} with a unique search index prefix (ASCII letters, digits, underscores or hyphens)"))
	}
