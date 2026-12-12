	const mjmlModuleEnv = {{MJML_MODULE_ENV}}
	mjmlModuleDirectory := strings.TrimSpace(setting(mjmlModuleEnv))
	if mjmlModuleDirectory == "" {
		return nil, errors.New("configure " + mjmlModuleEnv + " with the local MJML Node project")
	}
	mjmlRoot, err := os.OpenRoot(mjmlModuleDirectory)
	if err != nil {
		return nil, errors.New("could not open the configured MJML Node project")
	}
	mjmlPackage, inspectErr := mjmlRoot.Stat("node_modules/mjml/package.json")
	closeErr := mjmlRoot.Close()
	if inspectErr != nil || closeErr != nil || !mjmlPackage.Mode().IsRegular() {
		return nil, errors.New("install the local MJML compiler in the configured Node project")
	}
	templateProvider, err := templatebackend.New(templatebackend.Config{ModuleDirectory: mjmlModuleDirectory, ValidationLevel: templatebackend.Strict})
	if err != nil {
		return nil, errors.New("could not initialize the MJML template provider; check Node.js")
	}
