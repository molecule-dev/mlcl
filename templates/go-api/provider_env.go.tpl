func providerSettings() (func(string) string, error) {
	local, err := godotenv.Read()
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, errors.New("could not load provider settings from .env")
	}
	return func(key string) string {
		if value, ok := os.LookupEnv(key); ok {
			return value
		}
		return local[key]
	}, nil
}
