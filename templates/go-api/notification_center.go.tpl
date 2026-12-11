	notifications, err := notificationdb.Open(ctx, pool, notificationdb.Config{})
	if err != nil {
		return nil, closeDatabase(errors.New("could not initialize the database notification center"))
	}
	config.NotificationCenter = notifications
