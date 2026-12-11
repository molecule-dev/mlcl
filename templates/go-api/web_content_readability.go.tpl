	webContentProvider, err := webcontentbackend.New(webcontentbackend.Config{})
	if err != nil {
		return nil, errors.New("could not configure the Readability web content provider")
	}
