	spritePrefix := setting("SPRITES_NAME_PREFIX")
	if spritePrefix == "" {
		return nil, errors.New("set an application-owned SPRITES_NAME_PREFIX ending in a hyphen")
	}
	codeSandbox, err := codebackend.New(codebackend.Config{
		Token:      setting("SPRITE_TOKEN"),
		NamePrefix: spritePrefix,
	})
	if err != nil {
		return nil, errors.New("check SPRITE_TOKEN and SPRITES_NAME_PREFIX to configure Fly Sprites")
	}
