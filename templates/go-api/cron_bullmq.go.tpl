	cronRedisURL := strings.TrimSpace(setting({{CRON_REDIS_ENV}}))
	cronQueueName := strings.TrimSpace(setting({{CRON_QUEUE_ENV}}))
	cronRuntimeDirectory := strings.TrimSpace(setting({{CRON_NODE_DIR_ENV}}))
	if cronRedisURL == "" || cronQueueName == "" || cronRuntimeDirectory == "" {
		return nil, errors.New("configure " + {{CRON_REDIS_ENV}} + ", " + {{CRON_QUEUE_ENV}} + " and " + {{CRON_NODE_DIR_ENV}} + " for BullMQ cron")
	}
	cronProvider, err := cronbackend.New(ctx, cronbackend.Config{
		RedisURL: cronRedisURL, QueueName: cronQueueName, NodeDir: cronRuntimeDirectory,
		Timezone: strings.TrimSpace(setting({{CRON_TIMEZONE_ENV}})),
	})
	if err != nil {
		return nil, errors.New("could not initialize BullMQ cron; check Redis, the dedicated queue name, timezone and Node runtime")
	}
