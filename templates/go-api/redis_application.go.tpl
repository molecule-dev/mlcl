// scaffoldApplication closes the provider owned by this scaffold after draining the application.
type scaffoldApplication struct {
	*app.Application
	closeRateLimiter func() error
}

func (a *scaffoldApplication) Close() error {
	return errors.Join(a.Application.Close(), a.closeRateLimiter())
}
