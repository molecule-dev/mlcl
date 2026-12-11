	listener, err := net.Listen("tcp", server.Addr)
	if err != nil {
		return err
	}
	defer listener.Close()
	return serveScaffoldHTTP(ctx, server, listener, application.Registry())
