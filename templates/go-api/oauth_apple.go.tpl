
	{{NAME}}ID := setting("{{CLIENT_ID_ENV}}")
	{{NAME}}Secret := setting("{{CLIENT_SECRET_ENV}}")
	{{NAME}}Team := setting("{{TEAM_ID_ENV}}")
	{{NAME}}KeyID := setting("{{KEY_ID_ENV}}")
	{{NAME}}Key := setting("{{PRIVATE_KEY_ENV}}")
	if {{NAME}}ID == "" || {{NAME}}ID != strings.TrimSpace({{NAME}}ID) || {{NAME}}Secret != strings.TrimSpace({{NAME}}Secret) {
		return errors.New("configure {{CLIENT_ID_ENV}} and avoid surrounding whitespace in the Apple OAuth client credentials")
	}
	if {{NAME}}Secret == "" && ({{NAME}}Team == "" || {{NAME}}Team != strings.TrimSpace({{NAME}}Team) ||
		{{NAME}}KeyID == "" || {{NAME}}KeyID != strings.TrimSpace({{NAME}}KeyID) || strings.TrimSpace({{NAME}}Key) == "") {
		return errors.New("configure {{CLIENT_SECRET_ENV}} or configure {{TEAM_ID_ENV}}, {{KEY_ID_ENV}}, and {{PRIVATE_KEY_ENV}} together")
	}
	{{NAME}}, err := oauth{{NAME}}.New(oauth{{NAME}}.Config{
		ClientID: {{NAME}}ID, ClientSecret: {{NAME}}Secret, TeamID: {{NAME}}Team, KeyID: {{NAME}}KeyID, PrivateKey: {{NAME}}Key,
	})
	if err != nil {
		return errors.New("could not configure {{NAME}} OAuth")
	}
	config.OAuthProviders["{{NAME}}"] = {{NAME}}
