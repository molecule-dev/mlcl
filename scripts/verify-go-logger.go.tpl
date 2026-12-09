package main

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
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

type axiomFixtureTransport func(*http.Request) (*http.Response, error)

func (transport axiomFixtureTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

func TestGeneratedAxiomLogger(t *testing.T) {
	if os.Getenv("GO_MLCL_LOGGER_MODE") != "axiom" {
		t.Skip("this fixture requires the Axiom logger")
	}
	const dataset = "go-logger-fixture"
	token := "go-logger-synthetic-" + rand.Text()
	requests := make(chan string, 8)
	receiver := httptest.NewServer(http.HandlerFunc(func(response http.ResponseWriter, request *http.Request) {
		if request.Method != http.MethodPost || request.URL.Path != "/v1/datasets/"+dataset+"/ingest" ||
			request.Header.Get("Authorization") != "Bearer "+token ||
			request.Header.Get("Content-Type") != "application/x-ndjson" {
			t.Error("the Axiom logger changed the synthetic ingest protocol")
			response.WriteHeader(http.StatusBadRequest)
			return
		}
		body, err := io.ReadAll(io.LimitReader(request.Body, 64<<10))
		if err != nil {
			t.Error("could not read the synthetic Axiom batch")
			response.WriteHeader(http.StatusBadRequest)
			return
		}
		select {
		case requests <- string(body):
		default:
			t.Error("the Axiom logger sent too many fixture batches")
		}
		response.WriteHeader(http.StatusNoContent)
	}))
	defer receiver.Close()
	loopback, err := url.Parse(receiver.URL)
	if err != nil {
		t.Fatal("the synthetic receiver did not have a loopback origin")
	}
	transport := http.DefaultTransport
	http.DefaultTransport = axiomFixtureTransport(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || request.URL.Host != "api.axiom.co" {
			return nil, errors.New("the fixture refused a non-Axiom origin")
		}
		local := request.Clone(request.Context())
		local.URL.Scheme, local.URL.Host = loopback.Scheme, loopback.Host
		local.Host = loopback.Host
		return transport.RoundTrip(local)
	})
	defer func() { http.DefaultTransport = transport }()

	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-axiom-logger.sqlite"))
	t.Setenv("LOG_LEVEL", "warn")
	t.Setenv("AXIOM_TOKEN", token)
	t.Setenv("AXIOM_DATASET", "")
	t.Setenv("AXIOM_ORG_ID", "")
	t.Setenv("AXIOM_EDGE_URL", "")
	verifyRejected := func(message string) {
		t.Helper()
		application, err := newApplication(t.Context())
		if err == nil {
			_ = application.Close()
			t.Fatal("invalid Axiom settings started the generated app")
		}
		if !strings.Contains(err.Error(), message) || strings.Contains(err.Error(), token) {
			t.Fatal("Axiom startup did not report its safe configuration error")
		}
	}
	verifyRejected("configure both AXIOM_TOKEN and AXIOM_DATASET")
	t.Setenv("AXIOM_DATASET", dataset)
	t.Setenv("AXIOM_EDGE_URL", "https://axiom.invalid")
	verifyRejected("configure AXIOM_EDGE_URL with an Axiom regional HTTPS origin")
	t.Setenv("AXIOM_EDGE_URL", "")

	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated Axiom logger app")
	}
	bound := logger.NewBondProxy(application.Registry(), nil)
	bound.Log(t.Context(), logger.Info, "go-axiom-logger-suppressed")
	bound.Log(t.Context(), logger.Warn, "go-axiom-logger-warning", logger.Field{Key: "component", Value: dataset})
	if err := application.Close(); err != nil {
		t.Fatal("could not close and drain the generated Axiom logger")
	}
	close(requests)
	var matching int
	for batch := range requests {
		if strings.Contains(batch, token) || strings.Contains(batch, "go-axiom-logger-suppressed") {
			t.Fatal("the Axiom batch included a synthetic credential or suppressed log")
		}
		for _, line := range strings.Split(strings.TrimSpace(batch), "\n") {
			var event struct{ Kind, Level, Message, Fields string }
			if json.Unmarshal([]byte(line), &event) != nil {
				t.Fatal("the Axiom batch was not NDJSON")
			}
			if event.Message == "go-axiom-logger-warning" {
				var fields map[string]any
				if event.Kind != "log" || event.Level != "warn" ||
					json.Unmarshal([]byte(event.Fields), &fields) != nil || fields["component"] != dataset {
					t.Fatal("the generated Axiom logger changed its structured log event")
				}
				matching++
			}
		}
	}
	if matching != 1 {
		t.Fatal("the pending warning did not reach the local fixture once at shutdown")
	}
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
	case "console", "axiom":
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
