// scaffoldApplication drains the application and releases its managed providers.
type scaffoldApplication struct {
	*app.Application
	closeProviders func() error
{{REALTIME_HANDLER_FIELD}}
}

func (a *scaffoldApplication) Close() error {
	return errors.Join(a.Application.Close(), a.closeProviders())
}
