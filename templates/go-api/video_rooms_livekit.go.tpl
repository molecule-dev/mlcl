	roomOrigin := setting({{ROOM_URL_ENV}})
	if roomOrigin != "" && !strings.Contains(roomOrigin, "://") {
		roomOrigin = "https://" + roomOrigin
	}
	roomTarget, err := url.Parse(roomOrigin)
	if err != nil || roomTarget.Hostname() == "" || roomTarget.User != nil || roomTarget.ForceQuery ||
		roomTarget.RawQuery != "" || roomTarget.Fragment != "" || roomTarget.RawPath != "" ||
		(roomTarget.Path != "" && roomTarget.Path != "/") {
		return nil, errors.New("configure " + {{ROOM_URL_ENV}} + " with a LiveKit server origin")
	}
	roomLoopback := strings.EqualFold(roomTarget.Hostname(), "localhost") || net.ParseIP(roomTarget.Hostname()).IsLoopback()
	if roomTarget.Scheme != "https" && roomTarget.Scheme != "wss" &&
		!(roomLoopback && (roomTarget.Scheme == "http" || roomTarget.Scheme == "ws")) {
		return nil, errors.New("configure " + {{ROOM_URL_ENV}} + " with a secure or loopback origin")
	}
	roomKey := setting({{ROOM_API_KEY_ENV}})
	roomSecret := setting({{ROOM_API_SECRET_ENV}})
	if roomKey == "" || roomSecret == "" {
		return nil, errors.New("configure " + {{ROOM_API_KEY_ENV}} + " and " + {{ROOM_API_SECRET_ENV}} + " for the selected LiveKit server")
	}
	config.VideoRooms, err = roombackend.New(roombackend.Config{
		Host: roomTarget.String(), APIKey: roomKey, APISecret: roomSecret,
	})
	if err != nil {
		return nil, errors.New("could not configure the LiveKit video room provider")
	}
