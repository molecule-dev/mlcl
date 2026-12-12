	{
		const keyEnv = {{SHIPPING_KEY_ENV}}
		key := setting(keyEnv)
		if key == "" || strings.IndexFunc(key, func(r rune) bool { return r <= 0x20 || r >= 0x7f }) >= 0 {
			return nil, errors.New("configure " + keyEnv + " for the selected Go shipping provider")
		}
		allowLabelWrites := false
		if raw := setting("SHIPPING_ALLOW_LABEL_WRITES"); raw != "" {
			var err error
			allowLabelWrites, err = strconv.ParseBool(raw)
			if err != nil {
				return nil, errors.New("SHIPPING_ALLOW_LABEL_WRITES must be a boolean")
			}
		}
		provider, err := shippingbackend.New(shippingbackend.Config{
			APIKey: key, BaseURL: {{SHIPPING_ENDPOINT}}, AllowLabelWrites: allowLabelWrites,
		})
		if err != nil {
			return nil, errors.New("could not configure the selected Go shipping provider")
		}
		config.Shipping = provider
	}
