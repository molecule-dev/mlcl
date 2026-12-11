	queueRegion := strings.TrimSpace(setting("{{QUEUE_REGION_ENV}}"))
	if valid, _ := regexp.MatchString(`^[a-z]{2,4}(-[a-z0-9]+)+-[0-9]+$`, queueRegion); !valid {
		return nil, errors.New("configure {{QUEUE_REGION_ENV}} with the AWS region of the application queues")
	}
	queueAccount := strings.TrimSpace(setting("{{QUEUE_ACCOUNT_ENV}}"))
	if valid, _ := regexp.MatchString(`^[0-9]{12}$`, queueAccount); !valid {
		return nil, errors.New("configure {{QUEUE_ACCOUNT_ENV}} with the 12-digit AWS account that owns the queues")
	}
	queuePrefix := strings.TrimSpace(setting("{{QUEUE_SCOPE_ENV}}"))
	if valid, _ := regexp.MatchString(`^[A-Za-z0-9][A-Za-z0-9_-]{0,62}[-_]$`, queuePrefix); !valid {
		return nil, errors.New("configure {{QUEUE_SCOPE_ENV}} with an app-specific prefix of up to 64 letters, digits, hyphens or underscores ending in a hyphen or underscore")
	}
	queueProvider, err := queuebackend.Open(ctx, queuebackend.Config{
		Region: queueRegion, AccountID: queueAccount, Prefix: queuePrefix,
	})
	if err != nil {
		return nil, errors.New("could not initialize the SQS queue; check its AWS configuration and application scope")
	}
