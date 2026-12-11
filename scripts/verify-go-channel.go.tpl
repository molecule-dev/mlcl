package main

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/app"
	"github.com/molecule-dev/molecule/go/bonds/channel/capture"
	"github.com/molecule-dev/molecule/go/core/channel"
	"github.com/molecule-dev/molecule/go/core/webhook"
)

func TestGeneratedChannel(t *testing.T) {
	application, logPath := openChannelFixture(t)
	registry := application.Registry()
	var contacted atomic.Int32
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		contacted.Add(1)
		w.WriteHeader(http.StatusOK)
	}))
	t.Cleanup(receiver.Close)
	webhookPayload := "go-channel-webhook-payload-" + rand.Text()
	event := "go-channel-webhook-event-" + rand.Text()
	endpoint := receiver.URL + "/go-channel-webhook-destination"
	verifyAdjacentWebhook(t, application, endpoint, event, webhookPayload)
	provider, err := channel.RequireProvider(registry)
	mode := os.Getenv("GO_MLCL_CHANNEL_MODE")
	var result string
	private := []string{receiver.URL, webhookPayload}
	switch mode {
	case "core":
		if provider != nil || !errors.Is(err, channel.ErrProvider) || channel.HasProvider(registry, "") {
			t.Fatal("the channel core implicitly selected a provider")
		}
	case "capture":
		if _, ok := provider.(*capture.Provider); err != nil || !ok || !channel.HasProvider(registry, "") {
			t.Fatal("the application registry did not bind the native channel capture provider")
		}
		result, private = captureFixtureMessage(t, provider, receiver.URL, private)
	default:
		t.Fatal("the fixture requires a known channel mode")
	}
	if contacted.Load() != 0 {
		t.Fatal("one of the local capture providers contacted the loopback tripwire")
	}
	output, err := os.ReadFile(logPath)
	if err != nil {
		t.Fatal("could not read the private activity log")
	}
	text := string(output)
	if !strings.Contains(text, "webhook captured") || !strings.Contains(text, event) {
		t.Fatal("channel configuration interfered with the existing webhook capture")
	}
	if mode == "capture" && (!strings.Contains(text, "channel captured") || !strings.Contains(text, result)) {
		t.Fatal("the application did not record channel receipt metadata")
	}
	for _, marker := range private {
		if strings.Contains(text, marker) {
			t.Fatal("activity logging exposed a private fixture field or endpoint")
		}
	}
}

func openChannelFixture(t *testing.T) (*app.Application, string) {
	t.Helper()
	t.Setenv("LOG_LEVEL", "info")
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-channel.sqlite"))
	path := filepath.Join(t.TempDir(), "go-channel-capture.log")
	output, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		t.Fatal("could not open the private channel fixture log")
	}
	t.Cleanup(func() { _ = output.Close() })
	application, err := func() (*app.Application, error) {
		original := os.Stderr
		os.Stderr = output
		defer func() { os.Stderr = original }()
		return newApplication(t.Context())
	}()
	if err != nil {
		t.Fatal("could not start the generated SQLite channel app")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated channel app")
		}
	})
	return application, path
}

func verifyAdjacentWebhook(t *testing.T, application *app.Application, endpoint, event, payload string) {
	t.Helper()
	service := webhook.NewService(application.Registry())
	registration, err := service.Register(t.Context(), endpoint, []string{event}, webhook.Options{})
	if err != nil || !strings.HasPrefix(registration.ID, "captured-") {
		t.Fatal("the neighboring webhook capture did not register synthetically")
	}
	results, err := service.Dispatch(t.Context(), event, map[string]string{"go-webhook-field": payload})
	if err != nil || len(results) != 1 || !results[0].Success {
		t.Fatal("the neighboring webhook capture did not dispatch synthetically")
	}
}

func captureFixtureMessage(t *testing.T, provider channel.Provider, endpoint string, private []string) (string, []string) {
	t.Helper()
	marker := "go-channel-private-" + rand.Text()
	recipient := endpoint + "/go-channel-recipient-" + marker
	attachment := endpoint + "/go-channel-attachment-" + marker
	data := []byte("go-channel-bytes-" + marker)
	message := channel.Outbound{
		Kind: channel.Rich, Text: "go-channel-text-" + marker, ThreadID: "go-channel-thread-" + marker,
		Buttons: []channel.Button{{Label: "go-channel-button-" + marker, Value: "go-channel-value-" + marker}},
		Attachments: []channel.Attachment{{
			URL: attachment, Filename: "go-channel-file-" + marker, Caption: "go-channel-caption-" + marker, Data: data,
		}},
	}
	result, err := provider.SendMessage(t.Context(), recipient, message)
	if err != nil || provider.Name() != "capture" || !strings.HasPrefix(result.MessageID, "captured-") || result.DeliveredAt.IsZero() {
		t.Fatal("channel capture did not return the native synthetic message receipt")
	}
	_, err = channel.DecodeVerified(provider, nil, []byte(`{"message":"go-channel-unsigned"}`))
	if provider.ListSupportedFeatures().SignedWebhooks || !errors.Is(err, channel.ErrUnauthorized) {
		t.Fatal("the capture provider accepted an unsigned inbound message")
	}
	return result.MessageID, append(private, marker, base64.StdEncoding.EncodeToString(data))
}
