package main

import (
	"crypto/rand"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/bonds/webhook/capture"
	webhookhttp "github.com/molecule-dev/molecule/go/bonds/webhook/http"
	"github.com/molecule-dev/molecule/go/core/webhook"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

type webhookApplication interface {
	Registry() *bond.Registry
	Close() error
}

func TestGeneratedWebhook(t *testing.T) {
	application, logPath := openWebhookFixture(t)
	registry := application.Registry()
	provider, err := webhook.GetProvider(registry)
	switch os.Getenv("GO_MLCL_WEBHOOK_MODE") {
	case "core":
		if provider != nil || !errors.Is(err, webhook.ErrProvider) || webhook.HasProvider(registry) {
			t.Fatal("the webhook core selected a delivery provider without explicit capture injection")
		}
	case "capture":
		if _, ok := provider.(*capture.Provider); err != nil || !ok || !webhook.HasProvider(registry) {
			t.Fatal("the application registry did not bind the native capture provider")
		}
		verifyWebhookCapture(t, webhook.NewService(registry), logPath)
	case "http":
		if _, ok := provider.(*webhookhttp.Provider); err != nil || !ok || !webhook.HasProvider(registry) {
			t.Fatal("the application registry did not bind the native HTTP provider")
		}
		verifyWebhookHTTP(t, webhook.NewService(registry))
	default:
		t.Fatal("the fixture requires a known webhook mode")
	}
}

func openWebhookFixture(t *testing.T) (webhookApplication, string) {
	t.Helper()
	t.Setenv("LOG_LEVEL", "info")
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-webhook.sqlite"))
	path := filepath.Join(t.TempDir(), "go-webhook-capture.log")
	output, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		t.Fatal("could not open the private webhook fixture log")
	}
	t.Cleanup(func() { _ = output.Close() })
	application, err := func() (webhookApplication, error) {
		original := os.Stderr
		os.Stderr = output
		defer func() { os.Stderr = original }()
		return newApplication(t.Context())
	}()
	if err != nil {
		t.Fatal("could not start the generated SQLite webhook app")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated webhook app")
		}
	})
	return application, path
}

func verifyWebhookHTTP(t *testing.T, service webhook.Service) {
	t.Helper()
	var contacted atomic.Int32
	loopback := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		contacted.Add(1)
		w.WriteHeader(http.StatusNoContent)
	}))
	t.Cleanup(loopback.Close)
	ctx := t.Context()
	event := "go-webhook-http-" + rand.Text()
	for _, endpoint := range []string{loopback.URL, "http" + strings.TrimPrefix(loopback.URL, "https")} {
		if _, err := service.Register(ctx, endpoint+"/go-webhook-destination", []string{event}, webhook.Options{}); !errors.Is(err, webhookhttp.ErrDestination) {
			t.Fatal("HTTP delivery accepted a loopback destination")
		}
	}
	if registrations, err := service.List(ctx); err != nil || registrations == nil || len(registrations) != 0 {
		t.Fatal("HTTP delivery kept a rejected registration")
	}
	if results, err := service.Dispatch(ctx, event, map[string]string{"body": "go-http-fixture"}); err != nil || results == nil || len(results) != 0 {
		t.Fatal("HTTP delivery dispatched to a rejected registration")
	}
	if contacted.Load() != 0 {
		t.Fatal("HTTP delivery contacted the local test receiver")
	}
}

func verifyWebhookCapture(t *testing.T, service webhook.Service, logPath string) {
	t.Helper()
	var contacted atomic.Int32
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		contacted.Add(1)
		w.WriteHeader(http.StatusOK)
	}))
	t.Cleanup(receiver.Close)
	ctx := t.Context()
	event := "go-webhook-fixture-" + rand.Text()
	private := "go-webhook-private-" + rand.Text()
	endpoint := receiver.URL + "/go-webhook-destination"
	registration, err := service.Register(ctx, endpoint, []string{event}, webhook.Options{Secret: private})
	if err != nil || !registration.Active || !strings.HasPrefix(registration.ID, "captured-") || registration.URL != endpoint ||
		len(registration.Events) != 1 || registration.Events[0] != event {
		t.Fatal("the webhook capture did not return a synthetic registration")
	}
	results, err := service.Dispatch(ctx, event, map[string]string{"body": private})
	if err != nil || len(results) != 1 || !results[0].Success || results[0].Status != http.StatusOK ||
		!strings.HasPrefix(results[0].DeliveryID, "captured-") {
		t.Fatal("the webhook capture did not return its synthetic dispatch result")
	}
	const retryID = "go-webhook-retry"
	retry, err := service.Retry(ctx, retryID)
	if err != nil || !retry.Success || retry.DeliveryID != retryID || retry.Status != http.StatusOK {
		t.Fatal("the webhook capture did not return its synthetic retry result")
	}
	if err := service.Unregister(ctx, registration.ID); err != nil {
		t.Fatal("the synthetic registration could not be released")
	}
	if list, err := service.List(ctx); err != nil || list == nil || len(list) != 0 {
		t.Fatal("the capture provider persisted a registration")
	}
	if history, err := service.GetDeliveryLog(ctx, registration.ID, webhook.Page{}); err != nil || history == nil || len(history) != 0 {
		t.Fatal("the capture provider persisted a delivery")
	}
	if contacted.Load() != 0 {
		t.Fatal("the capture provider dialed the webhook destination")
	}
	output, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatal("could not read the private webhook capture log")
	}
	text := string(output)
	if !strings.Contains(text, "webhook captured") || !strings.Contains(text, event) {
		t.Fatal("the application did not record the scoped capture metadata")
	}
	if strings.Contains(text, private) || strings.Contains(text, endpoint) {
		t.Fatal("capture logging exposed webhook content or endpoint details")
	}
}
