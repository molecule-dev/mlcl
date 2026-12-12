	codeSandbox, err := codebackend.New(codebackend.Config{
		Scope:      setting("CODE_SANDBOX_DOCKER_SCOPE"),
		SocketPath: setting("DOCKER_SOCKET_PATH"),
		BaseImage:  setting("CODE_SANDBOX_DOCKER_IMAGE"),
	})
	if err != nil {
		return nil, errors.New("check CODE_SANDBOX_DOCKER_SCOPE, DOCKER_SOCKET_PATH and CODE_SANDBOX_DOCKER_IMAGE to configure Docker code sandboxes")
	}
