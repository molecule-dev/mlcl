func closeApplicationAfterUptimeError(application *app.Application, message string) error {
	err := errors.New(message)
	if closeErr := application.Close(); closeErr != nil {
		return errors.Join(err, errors.New("could not close the application"))
	}
	return err
}
