
func (a *scaffoldApplication) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	const route = "{{REALTIME_ROUTE}}"
	if path := r.URL.Path; path == route || route == "/socket.io" && path == route+"/" {
		a.realtimeHandler.ServeHTTP(w, r)
		return
	}
	a.Application.ServeHTTP(w, r)
}
