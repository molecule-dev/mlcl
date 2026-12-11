	roomKey := setting({{ROOM_API_KEY_ENV}})
	if roomKey == "" {
		return nil, errors.New("configure " + {{ROOM_API_KEY_ENV}} + " with a server-side Daily API key")
	}
	config.VideoRooms, err = roombackend.New(roombackend.Config{APIKey: roomKey})
	if err != nil {
		return nil, errors.New("could not configure the Daily video room provider")
	}
