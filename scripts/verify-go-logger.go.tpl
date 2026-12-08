package main

import (
	"crypto/rand"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/core/logger"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

type loggerFixtureApp interface {
	http.Handler
	Registry() *bond.Registry
	Close() error
}

func TestGeneratedLogger(t *testing.T) {
	mode := os.Getenv("GO_MLCL_LOGGER_MODE")
	primary, primaryPath := openLoggerFixture(t, " Warn ")
	secondary, secondaryPath := openLoggerFixture(t, "go-unrecognized-level")
	gate := appLoggerGate(t, primary)
	otherGate := appLoggerGate(t, secondary)
	if gate == otherGate || gate.Level() != logger.Warn || otherGate.Level() != logger.Info {
		t.Fatal("the applications did not receive separate logger gates with their expected initial levels")
	}
	ctx := t.Context()
	bound := logger.NewBondProxy(primary.Registry(), nil)
	bound.Log(ctx, logger.Info, "go-logger-primary-info-suppressed")
	bound.Log(ctx, logger.Warn, "go-logger-primary-warn", logger.Field{Key: "component", Value: "go-logger-fixture"})
	if err := gate.SetLevel(logger.Debug); err != nil {
		t.Fatal("could not adjust the primary application level")
	}
	bound.Log(ctx, logger.Debug, "go-logger-primary-debug")
	otherGate.Log(ctx, logger.Debug, "go-logger-secondary-debug-suppressed")
	otherGate.Log(ctx, logger.Info, "go-logger-secondary-info")

	synthetic := "go-logger-sensitive-" + rand.Text()
	request := httptest.NewRequest(http.MethodGet, "/health/live?token="+synthetic, strings.NewReader(synthetic))
	request.Header.Set("Authorization", "Bearer "+synthetic)
	request.Header.Set("Cookie", "fixture="+synthetic)
	response := httptest.NewRecorder()
	primary.ServeHTTP(response, request)
	if response.Code != http.StatusOK {
		t.Fatal("request logging changed the live health response")
	}
	if err := gate.SetLevel(logger.Silent); err != nil {
		t.Fatal("could not silence the primary application logger")
	}
	bound.Log(ctx, logger.Error, "go-logger-primary-error-suppressed")

	primaryLog := readFixtureLog(t, primaryPath)
	secondaryLog := readFixtureLog(t, secondaryPath)
	for _, marker := range []string{"go-logger-primary-warn", "go-logger-primary-debug", "http.request", "/health/live"} {
		if !strings.Contains(primaryLog, marker) {
			t.Fatal("the primary application omitted an expected safe log event")
		}
	}
	for _, marker := range []string{"go-logger-primary-info-suppressed", "go-logger-primary-error-suppressed", "go-logger-secondary-info", synthetic} {
		if strings.Contains(primaryLog, marker) {
			t.Fatal("the primary application logged a suppressed, cross-app, or sensitive fixture value")
		}
	}
	if !strings.Contains(secondaryLog, "go-logger-secondary-info") || strings.Contains(secondaryLog, "go-logger-secondary-debug-suppressed") || strings.Contains(secondaryLog, "go-logger-primary") {
		t.Fatal("the primary gate or sink affected the secondary application")
	}
	assertFixtureLogFormat(t, mode, primaryLog)
}

func openLoggerFixture(t *testing.T, level string) (loggerFixtureApp, string) {
	t.Helper()
	t.Setenv("LOG_LEVEL", level)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-logger.sqlite"))
	path := filepath.Join(t.TempDir(), "go-logger-stderr.log")
	output, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		t.Fatal("could not open an isolated logger fixture sink")
	}
	t.Cleanup(func() { _ = output.Close() })
	application, err := func() (loggerFixtureApp, error) {
		original := os.Stderr
		os.Stderr = output
		defer func() { os.Stderr = original }()
		return newApplication(t.Context())
	}()
	if err != nil {
		t.Fatal("could not start the generated SQLite logger app")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated logger app")
		}
	})
	return application, path
}

func appLoggerGate(t *testing.T, application loggerFixtureApp) *logger.Proxy {
	t.Helper()
	sink, found := bond.Get[logger.Logger](application.Registry(), logger.Category)
	gate, ok := sink.(*logger.Proxy)
	if !found || !ok {
		t.Fatal("the application registry did not bind the native level gate")
	}
	return gate
}

func readFixtureLog(t *testing.T, path string) string {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal("could not read the application fixture log")
	}
	return string(data)
}

func assertFixtureLogFormat(t *testing.T, mode, output string) {
	t.Helper()
	var event string
	for _, line := range strings.Split(output, "\n") {
		if strings.Contains(line, "go-logger-primary-warn") {
			event = line
			break
		}
	}
	switch mode {
	case "console":
		if !strings.Contains(event, "level=WARN") || !strings.Contains(event, "component=go-logger-fixture") {
			t.Fatal("the console logger did not write a structured text line")
		}
	case "pino", "winston":
		var record map[string]any
		if json.Unmarshal([]byte(event), &record) != nil || record["component"] != "go-logger-fixture" {
			t.Fatal("the structured logger did not write a JSON event with its safe field")
		}
		if mode == "pino" && (record["level"] != float64(40) || record["msg"] != "go-logger-primary-warn") {
			t.Fatal("Pino's log level or message does not match its wire format")
		}
		if mode == "winston" && (record["level"] != "warn" || record["message"] != "go-logger-primary-warn") {
			t.Fatal("Winston's log level or message does not match its wire format")
		}
	default:
		t.Fatal("the logger fixture requires a known provider selection")
	}
}
