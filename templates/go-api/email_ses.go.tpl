	if setting("{{SES_ENDPOINT_ENV}}") != "" {
		return nil, errors.New("clear {{SES_ENDPOINT_ENV}} to use the regional Amazon SES endpoint")
	}
	config.Emails, err = emailbackend.Open(ctx, emailbackend.Config{Region: setting("{{SES_REGION_ENV}}")})
	if err != nil {
		return nil, errors.New("could not configure Amazon SES from {{SES_REGION_ENV}} and the AWS credential chain")
	}
