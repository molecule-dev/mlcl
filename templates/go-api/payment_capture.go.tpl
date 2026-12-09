	const paymentCaptureEnabledEnv = {{PAYMENT_CAPTURE_ENABLED_ENV}}
	const paymentCaptureOriginEnv = {{PAYMENT_CAPTURE_ORIGIN_ENV}}
	const paymentSigningEnv = {{PAYMENT_WEBHOOK_SECRET_ENV}}
	if setting(paymentCaptureEnabledEnv) != "true" || strings.EqualFold(strings.TrimSpace(setting("NODE_ENV")), "production") {
		return nil, errors.New("enable payment capture for local development with " + paymentCaptureEnabledEnv + "=true")
	}
	isPaymentLoopback := func(host string) bool {
		return strings.EqualFold(host, "localhost") || net.ParseIP(host).IsLoopback()
	}
	if host := setting("HOST"); host != "" && !isPaymentLoopback(host) {
		return nil, errors.New("configure HOST as a loopback address for payment capture")
	}
	paymentOrigin, err := url.Parse(strings.TrimSpace(setting(paymentCaptureOriginEnv)))
	if err != nil || paymentOrigin.User != nil || (paymentOrigin.Scheme != "http" && paymentOrigin.Scheme != "https") ||
		!(paymentOrigin.Path == "" || paymentOrigin.Path == "/") || paymentOrigin.RawQuery != "" || paymentOrigin.ForceQuery || paymentOrigin.Fragment != "" {
		return nil, errors.New("configure " + paymentCaptureOriginEnv + " as a loopback origin for payment capture")
	}
	if !isPaymentLoopback(paymentOrigin.Hostname()) {
		return nil, errors.New("configure " + paymentCaptureOriginEnv + " as a loopback origin for payment capture")
	}
	paymentSigningKey := setting(paymentSigningEnv)
	if len(paymentSigningKey) < 32 || strings.TrimSpace(paymentSigningKey) != paymentSigningKey || strings.ContainsAny(paymentSigningKey, "\r\n\x00") {
		return nil, errors.New("configure " + paymentSigningEnv + " with a separate development signing secret of at least 32 bytes")
	}
	paymentRedirects := payments.RedirectConfig{AppOrigin: paymentOrigin.String(), LocalDevelopment: true}
	paymentTargets, err := payments.NewRedirects(paymentRedirects)
	if err != nil {
		return nil, errors.New("could not configure local payment capture redirects")
	}
	paymentProvider, err := paymentbackend.New(paymentbackend.Config{
		WebhookSecret: paymentSigningKey, Redirects: paymentTargets,
	})
	if err != nil {
		return nil, errors.New("could not configure local payment capture")
	}
	connection = ":memory:"
	config.PaymentMethods = paymentProvider
	config.BillingProviders = map[string]payments.Verifier{"stripe": paymentProvider}
	config.BillingRedirects = paymentRedirects
