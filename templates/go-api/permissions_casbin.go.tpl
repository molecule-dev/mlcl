	policy, err := permissionsbackend.Open(permissionsbackend.Config{})
	if err != nil {
		return nil, closeDatabase(errors.New("could not initialize the Casbin permissions provider"))
	}
	config.Permissions = policy
