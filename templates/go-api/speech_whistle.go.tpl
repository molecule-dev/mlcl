	speechEngine, err := speechbackend.OpenNeedle(speechbackend.NeedleConfig{
		NodeDir: setting({{WHISTLE_NODE_DIR_ENV}}),
		EnginePath: setting({{WHISTLE_ENGINE_PATH_ENV}}),
		WASMPath: setting({{WHISTLE_WASM_PATH_ENV}}),
		WeightsPath: setting({{WHISTLE_WEIGHTS_PATH_ENV}}),
	})
	if err != nil {
		return nil, errors.New("configure valid local Whistle engine, WASM and weights files")
	}
	providerClosers = append(providerClosers, speechEngine.Close)
	speechRuntime, err := speechbackend.NewRuntime(speechEngine)
	if err != nil {
		return nil, errors.New("could not create the Whistle speech runtime")
	}
	speechProvider, err := speechbackend.New(speechbackend.Config{Runtime: speechRuntime})
	if err != nil {
		return nil, errors.New("could not configure the Whistle speech provider")
	}
	config.Speech = speechProvider
