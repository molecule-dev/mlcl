	uploadSettings := uploadsbackend.ConfigFromEnvironment()
	uploadSettings.Bucket = strings.TrimSpace(uploadSettings.Bucket)
	if bucket := strings.TrimSpace(setting("{{UPLOAD_BUCKET_ENV}}")); bucket != "" {
		uploadSettings.Bucket = bucket
	}
	if uploadSettings.Bucket == "" {
		return nil, closeDatabase(errors.New("configure {{UPLOAD_BUCKET_ENV}} with an existing private bucket"))
	}
	uploadPrefix := strings.TrimRight(strings.TrimSpace(setting("{{UPLOAD_PREFIX_ENV}}")), "/")
	if uploadPrefix == "" {
		return nil, closeDatabase(errors.New("configure {{UPLOAD_PREFIX_ENV}} with an application-specific key prefix"))
	}
	uploadSettings.Prefix = uploadPrefix + "/"
	if region := strings.TrimSpace(setting("{{UPLOAD_REGION_ENV}}")); region != "" {
		uploadSettings.Region = region
	}
	if endpoint := strings.TrimSpace(setting("{{UPLOAD_ENDPOINT_ENV}}")); endpoint != "" {
		uploadSettings.Endpoint = endpoint
	}
	if raw := strings.TrimSpace(setting("{{UPLOAD_PATH_STYLE_ENV}}")); raw != "" {
		pathStyle, err := strconv.ParseBool(raw)
		if err != nil {
			return nil, closeDatabase(errors.New("configure {{UPLOAD_PATH_STYLE_ENV}} as a boolean"))
		}
		uploadSettings.PathStyle = pathStyle
	}
	uploadSettings.AccessKeyID = strings.TrimSpace(setting("{{UPLOAD_ACCESS_KEY_ENV}}"))
	uploadSettings.SecretAccessKey = setting("{{UPLOAD_SECRET_KEY_ENV}}")
	uploadSettings.SessionToken = setting("{{UPLOAD_SESSION_TOKEN_ENV}}")
	if (uploadSettings.AccessKeyID == "") != (uploadSettings.SecretAccessKey == "") ||
		(uploadSettings.AccessKeyID == "" && uploadSettings.SessionToken != "") {
		return nil, closeDatabase(errors.New("configure {{UPLOAD_ACCESS_KEY_ENV}} and {{UPLOAD_SECRET_KEY_ENV}} together when using explicit S3 credentials"))
	}
	uploadProvider, err := uploadsbackend.Open(ctx, uploadSettings)
	if err != nil {
		return nil, closeDatabase(errors.New("could not open S3 uploads; check the bucket, prefix and connection settings"))
	}
	config.Uploads = uploadProvider
	providerClosers = append(providerClosers, uploadProvider.Close)
