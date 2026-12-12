var searchPrefixPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{1,189}$`)

func searchLoopback(host string) bool {
	return strings.EqualFold(host, "localhost") || net.ParseIP(host).IsLoopback()
}

func searchServiceEndpoint(value string) (*url.URL, error) {
	endpoint, err := url.Parse(value)
	if err != nil || endpoint.Hostname() == "" || endpoint.User != nil ||
		endpoint.RawQuery != "" || endpoint.ForceQuery || endpoint.Fragment != "" ||
		(endpoint.Path != "" && endpoint.Path != "/") ||
		(endpoint.Scheme != "https" && !(endpoint.Scheme == "http" && searchLoopback(endpoint.Hostname()))) {
		return nil, errors.New("invalid search service origin")
	}
	return endpoint, nil
}
