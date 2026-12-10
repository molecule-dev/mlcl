package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/featureflags"
	"github.com/molecule-dev/molecule/go/core/i18n"
	"github.com/molecule-dev/molecule/go/core/notificationcenter"
	"github.com/molecule-dev/molecule/go/core/ratelimit"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

func TestScaffoldProviders(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	connection := filepath.Join(t.TempDir(), "go-feature-flags.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" ||
			!strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the feature flags test database")
		}
	})
	translator, ok := i18n.GetProvider(application.Registry())
	if !ok {
		t.Fatal("the generated app did not register its translator")
	}
	message, translated := translator.Match("queue.rabbitmq.error.sendBatchNotSupported", "fr-CA")
	if !translated || message != "sendBatch non pris en charge" {
		t.Fatal("the generated app did not load the additional RabbitMQ locale catalog")
	}
	provider, err := bond.Require[featureflags.Provider](application.Registry(), featureflags.Category)
	if err != nil {
		t.Fatal("the generated app did not register the feature flags provider")
	}
	const key = "go-provider-resource-separation"
	if _, err = provider.SetFlag(t.Context(), featureflags.Definition{Name: key, Enabled: true}); err != nil {
		t.Fatal("the registered provider could not store a definition")
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := provider.DeleteFlag(ctx, key); err != nil {
			t.Error("could not remove the provider fixture")
		}
	})

	request := func(status int, method, path, body, token string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if body != "" {
			req.Header.Set("Content-Type", "application/json")
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		application.ServeHTTP(response, req)
		if response.Code != status {
			t.Fatalf("feature flags fixture returned status %d, want %d", response.Code, status)
		}
		return response
	}
	type fixtureSession struct {
		AccessToken string
		Props       struct{ ID string }
	}
	signup := func() fixtureSession {
		t.Helper()
		credentials, err := json.Marshal(map[string]string{
			"username": "go-fixture-" + strings.ToLower(rand.Text()[:10]),
			"password": rand.Text(),
		})
		if err != nil {
			t.Fatal("could not create fixture credentials")
		}
		reply := request(http.StatusCreated, http.MethodPost, "/api/users", string(credentials), "")
		var session fixtureSession
		if json.Unmarshal(reply.Body.Bytes(), &session) != nil || session.AccessToken == "" || session.Props.ID == "" {
			t.Fatal("the scaffold fixture did not authenticate")
		}
		return session
	}
	owner := signup()
	reply := request(http.StatusCreated, http.MethodPost, "/api/flags",
		`{"key":"`+key+`","name":"Go scaffold fixture"}`, owner.AccessToken)
	var resource struct{ ID string }
	if json.Unmarshal(reply.Body.Bytes(), &resource) != nil || resource.ID == "" {
		t.Fatal("the feature flags resource did not store the same key")
	}
	request(http.StatusNoContent, http.MethodDelete, "/api/flags/"+resource.ID, "", owner.AccessToken)
	if enabled, err := provider.IsEnabled(t.Context(), key, nil); err != nil || !enabled {
		t.Fatal("deleting an HTTP flag changed the provider's separate definition")
	}

	center, err := bond.Require[notificationcenter.Provider](application.Registry(), notificationcenter.Category)
	if err != nil {
		t.Fatal("the generated app did not register the notification center")
	}
	notice, err := center.Send(t.Context(), owner.Props.ID, notificationcenter.Create{
		Type: "go-scaffold-inbox", Title: "Go scaffold", Body: "Isolated fixture",
		Channels: []notificationcenter.Channel{notificationcenter.InApp},
	})
	if err != nil || notice.ID == "" {
		t.Fatal("the notification center could not store an inbox message")
	}
	reply = request(http.StatusOK, http.MethodGet, "/api/notifications?type=go-scaffold-inbox", "", owner.AccessToken)
	var inbox notificationcenter.Page
	if json.Unmarshal(reply.Body.Bytes(), &inbox) != nil || inbox.Total != 1 || len(inbox.Items) != 1 || inbox.Items[0].ID != notice.ID {
		t.Fatal("the HTTP inbox did not see the provider's message")
	}
	other := signup()
	path := "/api/notifications/" + notice.ID
	request(http.StatusNotFound, http.MethodPost, path+"/read", "", other.AccessToken)
	request(http.StatusNotFound, http.MethodDelete, path, "", other.AccessToken)
	request(http.StatusNoContent, http.MethodPost, path+"/read", "", owner.AccessToken)
	if count, err := center.GetUnreadCount(t.Context(), owner.Props.ID); err != nil || count != 0 {
		t.Fatal("the HTTP read receipt did not update the provider's unread count")
	}
	request(http.StatusNoContent, http.MethodDelete, path, "", owner.AccessToken)

	limiter, err := bond.Require[ratelimit.Provider](application.Registry(), ratelimit.Category)
	if err != nil {
		t.Fatal("the generated app did not register a rate limiter")
	}
	if first, err := limiter.Consume(t.Context(), "go-scaffold-memory", 1, ratelimit.Override{}); err != nil || !first.Allowed {
		t.Fatal("the configured memory limiter could not admit a request")
	}
}
