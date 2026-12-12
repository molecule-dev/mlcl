	uploadProvider, err := uploadsbackend.New(uploadsbackend.Config{Targets: []uploadsbackend.Target{
		{Name: "filesystem", Storage: localUploads},
		{Name: "s3", Storage: remoteUploads},
	}})
	if err != nil {
		return nil, closeDatabase(errors.New("could not configure mirrored uploads"))
	}
	config.Uploads = uploadProvider
