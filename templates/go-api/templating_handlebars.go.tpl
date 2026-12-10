	templateProvider, err := templatebackend.New(templatebackend.Config{})
	if err != nil {
		return nil, errors.New("could not initialize the Handlebars template provider")
	}
