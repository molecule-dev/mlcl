const vectorStoreNamespaceKey = {{VECTOR_STORE_NAMESPACE_ENV}}

var vectorStoreSegment = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`)

func vectorStoreSettings(ctx context.Context, config *app.Config, keys ...string) (map[string]string, string, error) {
	if config.Secrets == nil {
		config.Secrets = vectorstoreenv.New(vectorstoreenv.Config{})
	}
	values, err := config.Secrets.GetMany(ctx, append(keys, vectorStoreNamespaceKey))
	if err != nil {
		return nil, "", errors.New("could not read vector store settings")
	}
	namespace := strings.TrimSpace(values[vectorStoreNamespaceKey])
	if !vectorStoreSegment.MatchString(namespace) {
		return nil, "", errors.New("configure " + vectorStoreNamespaceKey + " with a unique vector store namespace")
	}
	digest := sha256.Sum256([]byte(namespace))
	return values, hex.EncodeToString(digest[:10]), nil
}
