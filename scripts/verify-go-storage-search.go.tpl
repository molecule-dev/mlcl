package main

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/bonds/uploads/mirror"
	"github.com/molecule-dev/molecule/go/core/search"
	"github.com/molecule-dev/molecule/go/core/uploads"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

func TestScaffoldStorageSearch(t *testing.T) {
	t.Setenv("FILE_UPLOAD_PATH", filepath.Join(t.TempDir(), "go-uploads"))
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated uploads and search application")
	}
	closed := false
	t.Cleanup(func() {
		if !closed && application.Close() != nil {
			t.Error("could not close the generated application")
		}
	})
	storage, err := uploads.GetProvider(application.Registry())
	if err != nil {
		t.Fatal("the application did not bind its uploads provider")
	}
	index, err := search.GetProvider(application.Registry())
	if err != nil {
		t.Fatal("the application did not bind its search provider")
	}
	var independent bond.Registry
	if uploads.HasProvider(&independent) || search.HasProvider(&independent) {
		t.Fatal("the selected providers escaped the application registry")
	}
	mode := os.Getenv("GO_STORAGE_SEARCH_MODE")
	if mode != "mirror" {
		verifyUpload(t, storage)
	}
	switch mode {
	case "mirror":
		provider, ok := storage.(*mirror.Provider)
		if !ok || provider.Ping(t.Context()) != nil {
			t.Fatal("the mirror did not reach both configured upload targets")
		}
		targets := provider.Targets()
		if len(targets) != 2 || targets[0].Name != "filesystem" || targets[1].Name != "s3" ||
			!targets[0].Required || !targets[1].Required {
			t.Fatal("the generated mirror did not require both copies")
		}
		verifyLocalIndex(t, index)
	case "sql":
		verifyLocalIndex(t, index)
	case "meili":
		verifyRemoteSearch(t, index, "MEILISEARCH_URL", "ftp://127.0.0.1")
	case "typesense":
		verifyRemoteSearch(t, index, "TYPESENSE_API_KEY", "")
	case "elasticsearch":
		verifyElasticsearch(t, index)
	default:
		t.Fatal("set the generated search verification mode")
	}

	closed = true
	if err := application.Close(); err != nil {
		t.Fatal("could not close the generated application")
	}
	if err := storage.Ping(t.Context()); err == nil {
		t.Fatal("closing the application left the filesystem provider open")
	}
}

func verifyUpload(t *testing.T, storage uploads.Provider) {
	t.Helper()
	const content = "go-scaffold-upload"
	file, err := storage.Upload(t.Context(), uploads.Input{
		Body: strings.NewReader(content), Field: "file", Filename: "go-upload.txt", MIMEType: "text/plain",
	})
	if err != nil || !file.Uploaded || file.ID == "" || file.Size != int64(len(content)) {
		t.Fatal("the filesystem provider did not store the fixture")
	}
	reader, err := storage.Get(t.Context(), file.ID)
	if err != nil {
		t.Fatal("the filesystem provider could not reopen its fixture")
	}
	body, readErr := io.ReadAll(reader)
	if err := errors.Join(readErr, reader.Close()); err != nil || string(body) != content {
		t.Fatal("the stored upload did not round-trip")
	}
	if err := storage.Delete(t.Context(), file.ID); err != nil {
		t.Fatal("the filesystem provider could not remove its fixture")
	}
	if reader, err := storage.Get(t.Context(), file.ID); !errors.Is(err, uploads.ErrMissing) {
		if reader != nil {
			_ = reader.Close()
		}
		t.Fatal("the removed fixture did not return the missing-upload error")
	}
	if _, err := storage.Upload(t.Context(), uploads.Input{
		Body: strings.NewReader(content), Filename: "go-upload.html", MIMEType: "text/html",
	}); !errors.Is(err, uploads.ErrActiveType) {
		t.Fatal("the generated filesystem provider accepted an active content type")
	}
}

func verifyLocalIndex(t *testing.T, provider search.Provider) {
	t.Helper()
	ctx := t.Context()
	const name = "go-scaffold"
	schema := search.Schema{
		Fields: map[string]search.FieldType{"title": search.Text}, Searchable: []string{"title"},
	}
	if err := provider.CreateIndex(ctx, name, schema); err != nil {
		t.Fatal("could not create the isolated SQL search index")
	}
	defer func() {
		if err := provider.DeleteIndex(ctx, name); err != nil {
			t.Error("could not remove the isolated SQL search index")
		}
	}()
	document := search.Document{ID: "go-document", Fields: map[string]any{"title": "Quartz fixture"}}
	if err := provider.Index(ctx, name, document); err != nil {
		t.Fatal("the selected SQL search provider did not index the fixture")
	}
	result, err := provider.Search(ctx, name, search.Query{Text: "quartz"})
	if err != nil || len(result.Hits) != 1 || result.Hits[0].ID != document.ID {
		t.Fatal("the selected SQL search provider did not return the indexed fixture")
	}
}

func verifyRemoteSearch(t *testing.T, provider search.Provider, invalidSetting, invalidValue string) {
	t.Helper()
	client, ok := provider.(interface{ Ping(context.Context) error })
	if !ok || client.Ping(t.Context()) != nil {
		t.Fatal("the configured search provider did not reach its loopback health endpoint")
	}
	verifyInvalidSearchSetting(t, "SEARCH_INDEX_PREFIX", "")
	verifyInvalidSearchSetting(t, invalidSetting, invalidValue)
}

func verifyInvalidSearchSetting(t *testing.T, key, value string) {
	t.Helper()
	t.Run(key, func(t *testing.T) {
		t.Setenv(key, value)
		application, err := newApplication(t.Context())
		if application != nil {
			_ = application.Close()
		}
		if err == nil || !strings.Contains(err.Error(), key) {
			t.Fatal("the application did not reject invalid search configuration")
		}
	})
}

func verifyElasticsearch(t *testing.T, provider search.Provider) {
	t.Helper()
	verifyElasticsearchDocument(t, provider)
	verifyInvalidSearchSetting(t, "SEARCH_INDEX_PREFIX", "Go-invalid")
	verifyInvalidSearchSetting(t, "ELASTICSEARCH_URL", "http://192.0.2.1:9200")

	t.Run("basic authentication", func(t *testing.T) {
		t.Setenv("ELASTICSEARCH_API_KEY", "")
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("the app did not start with Elasticsearch Basic authentication")
		}
		t.Cleanup(func() {
			if err := application.Close(); err != nil {
				t.Error("could not close the Basic-auth app")
			}
		})
		basic, err := search.GetProvider(application.Registry())
		if err != nil {
			t.Fatal("the app did not bind the Basic-auth search provider")
		}
		verifyElasticsearchDocument(t, basic)
		verifyInvalidSearchSetting(t, "ELASTICSEARCH_PASSWORD", "")
	})
}

func verifyElasticsearchDocument(t *testing.T, provider search.Provider) {
	t.Helper()
	document, err := provider.Get(t.Context(), "go-fixture", "go-document")
	if err != nil || document["title"] != "Go Elasticsearch fixture" {
		t.Fatal("the scoped Elasticsearch provider did not return its loopback fixture")
	}
}
