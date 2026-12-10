	if err := kyc.SetProvider(application.Registry(), kycProvider); err != nil {
		return nil, errors.Join(errors.New("could not register the identity verification provider"), application.Close())
	}
