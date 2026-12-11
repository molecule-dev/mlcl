	flyOrganization, flyPrefix := setting("FLY_ORG_SLUG"), setting("FLY_SANDBOX_APP_PREFIX")
	if flyOrganization == "" || flyPrefix == "" {
		return nil, errors.New("set FLY_ORG_SLUG and an application-owned FLY_SANDBOX_APP_PREFIX")
	}
	flyToken := setting("FLY_API_TOKEN")
	if flyToken == "" {
		flyToken = setting("FLY_ACCESS_TOKEN")
	}
	codeSandbox, err := codebackend.New(codebackend.Config{
		Token:        flyToken,
		Organization: flyOrganization,
		AppPrefix:    flyPrefix,
		Region:       setting("FLY_SANDBOX_REGION"),
		BaseImage:    setting("FLY_SANDBOX_IMAGE"),
	})
	if err != nil {
		return nil, errors.New("check FLY_API_TOKEN and the Fly Machines code sandbox configuration")
	}
