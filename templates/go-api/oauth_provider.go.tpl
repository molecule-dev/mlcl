
	{{NAME}}ID := setting("{{CLIENT_ID_ENV}}")
	{{NAME}}Secret := setting("{{CLIENT_SECRET_ENV}}")
	if {{NAME}}ID == "" || {{NAME}}ID != strings.TrimSpace({{NAME}}ID) ||
		{{NAME}}Secret == "" || {{NAME}}Secret != strings.TrimSpace({{NAME}}Secret) {
		return errors.New("configure {{CLIENT_ID_ENV}} and {{CLIENT_SECRET_ENV}} as nonempty values with no surrounding whitespace")
	}
	{{NAME}}, err := oauth{{NAME}}.New(oauth{{NAME}}.Config{ClientID: {{NAME}}ID, ClientSecret: {{NAME}}Secret})
	if err != nil {
		return errors.New("could not configure {{NAME}} OAuth")
	}
	config.OAuthProviders["{{NAME}}"] = {{NAME}}
