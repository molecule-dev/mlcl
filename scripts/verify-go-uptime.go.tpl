package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/app"
	hosted "github.com/molecule-dev/molecule/go/bonds/uptime/molecule"
	"github.com/molecule-dev/molecule/go/core/uptime"
)

func TestGeneratedUptime(t *testing.T) {
	switch os.Getenv("GO_MLCL_UPTIME_MODE") {
	case "fetch":
		testGeneratedPublicFetch(t)
	case "molecule":
		testGeneratedHostedUptime(t)
	default:
		t.Fatal("the uptime fixture requires a known provider selection")
	}
}

func testGeneratedPublicFetch(t *testing.T) {
	var reached atomic.Int32
	local := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		reached.Add(1)
		w.WriteHeader(http.StatusOK)
	}))
	t.Cleanup(local.Close)
	application := openUptimeFixture(t)
	result, err := uptime.Probe(t.Context(), application.Registry(), uptime.Spec{URL: local.URL + "/go-uptime"})
	if err != nil || result.Status != uptime.Down || reached.Load() != 0 {
		t.Fatal("the generated Fetch provider did not refuse a loopback target before using the server")
	}
	if !uptime.IsPublicIPv4("1.1.1.1") || uptime.IsPublicIPv4("127.0.0.1") {
		t.Fatal("uptime address classification differs from the public-only policy")
	}
}

func testGeneratedHostedUptime(t *testing.T) {
	var random [24]byte
	if _, err := rand.Read(random[:]); err != nil {
		t.Fatal("could not create the synthetic uptime credential")
	}
	key := "mbk_" + hex.EncodeToString(random[:])
	remote := &uptimeFixtureService{t: t, key: key}
	server := httptest.NewServer(http.HandlerFunc(remote.serve))
	t.Cleanup(server.Close)
	// Exercise the native dotenv provider instead of the runner's process settings.
	t.Chdir(t.TempDir())
	for _, setting := range []string{"MOLECULE_API_KEY", "MOLECULE_SERVICES_URL"} {
		t.Setenv(setting, "")
		if err := os.Unsetenv(setting); err != nil {
			t.Fatal("could not isolate uptime fixture settings")
		}
	}
	if err := os.WriteFile(".env", []byte("MOLECULE_API_KEY="+key+"\nMOLECULE_SERVICES_URL="+server.URL+"/api/v1/services\n"), 0o600); err != nil {
		t.Fatal("could not write the isolated uptime fixture settings")
	}
	application := openUptimeFixture(t)
	report, err := application.Secrets().Report(t.Context(), []string{"MOLECULE_API_KEY"})
	safeReport, jsonErr := json.Marshal(report)
	if err != nil || jsonErr != nil || !report.OK || len(report.Entries) != 1 ||
		report.Entries[0].Key != "MOLECULE_API_KEY" || !report.Entries[0].Required ||
		strings.Contains(string(safeReport), key) {
		t.Fatal("the hosted credential is missing from the value-free application secret report")
	}
	provider, err := uptime.GetProvider(application.Registry())
	monitorClient, ok := provider.(*hosted.Provider)
	if err != nil || !ok {
		t.Fatal("the generated registry does not expose the selected hosted provider")
	}
	ctx := t.Context()
	spec := uptime.Spec{URL: "https://example.com/go-uptime-probe"}
	result, err := uptime.Probe(ctx, application.Registry(), spec)
	if err != nil || result.Status != uptime.Operational || result.HTTPStatus == nil || *result.HTTPStatus != http.StatusOK {
		t.Fatal("the app-scoped hosted probe did not return the stub result")
	}
	monitor, err := monitorClient.ScheduleMonitor(ctx, hosted.ScheduleInput{Spec: spec, IntervalSeconds: 60})
	if err != nil || monitor.ID != uptimeFixtureMonitor.ID {
		t.Fatal("the hosted provider did not schedule the owned monitor")
	}
	monitors, err := monitorClient.ListMonitors(ctx)
	if err != nil || len(monitors) != 1 || monitors[0].ID != monitor.ID {
		t.Fatal("the hosted provider did not list the owned monitor")
	}
	history, err := monitorClient.MonitorHistory(ctx, monitor.ID, 0)
	if err != nil || history.Monitor.ID != monitor.ID {
		t.Fatal("the hosted provider did not return the owned monitor history")
	}
	removal, err := monitorClient.RemoveMonitor(ctx, monitor.ID)
	if err != nil || !removal.Removed || removal.ID != monitor.ID || remote.active.Load() || remote.calls.Load() != 5 {
		t.Fatal("the hosted provider did not complete the scoped monitor lifecycle")
	}
}

func TestGeneratedHostedUptimeRequiresValidBootstrap(t *testing.T) {
	if os.Getenv("GO_MLCL_UPTIME_MODE") != "molecule" {
		return
	}
	for _, test := range []struct {
		name, key, url, errorSetting string
	}{
		{"missing key", "", "http://127.0.0.1:1", "MOLECULE_API_KEY"},
		{"invalid key", "go-invalid-fixture", "http://127.0.0.1:1", "MOLECULE_API_KEY"},
		{"public HTTP", "mk_go-fixture", "http://example.com/go-uptime", "MOLECULE_SERVICES_URL"},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Setenv("MOLECULE_API_KEY", test.key)
			t.Setenv("MOLECULE_SERVICES_URL", test.url)
			database := filepath.Join(t.TempDir(), "go-uptime-invalid.sqlite")
			t.Setenv(databaseEnv, database)
			application, err := newApplication(t.Context())
			if application != nil {
				_ = application.Close()
				t.Fatal("invalid uptime settings unexpectedly opened an application")
			}
			if err == nil || !strings.Contains(err.Error(), test.errorSetting) ||
				test.key != "" && strings.Contains(err.Error(), test.key) {
				t.Fatal("hosted uptime startup did not return a safe configuration diagnostic")
			}
			if _, err := os.Stat(database); !os.IsNotExist(err) {
				t.Fatal("invalid uptime settings did not fail before opening SQLite")
			}
		})
	}
}

func openUptimeFixture(t *testing.T) *app.Application {
	t.Helper()
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-uptime.sqlite"))
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated SQLite uptime app")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated uptime app")
		}
	})
	return application
}

var uptimeFixtureMonitor = hosted.Monitor{ID: "go-uptime-monitor", IntervalSeconds: 60}

type uptimeFixtureService struct {
	t      *testing.T
	key    string
	calls  atomic.Int32
	active atomic.Bool
}

func (s *uptimeFixtureService) serve(w http.ResponseWriter, r *http.Request) {
	s.calls.Add(1)
	if r.Method != http.MethodPost || r.Header.Get("Authorization") != "Bearer "+s.key {
		s.t.Error("hosted uptime request used the wrong method or authorization")
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	var body struct {
		uptime.NormalizedSpec
		ID              string `json:"id"`
		IntervalSeconds int    `json:"intervalSeconds"`
		MonitorID       string `json:"monitorId"`
		Limit           int    `json:"limit"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		s.t.Error("hosted uptime sent an invalid request body")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	var response any
	switch r.URL.Path {
	case "/api/v1/services/uptime/probe":
		if body.URL != "https://example.com/go-uptime-probe" || body.Method != http.MethodGet || body.TimeoutMS != uptime.DefaultTimeoutMS {
			s.t.Error("hosted uptime did not receive the normalized probe input")
		}
		status := http.StatusOK
		response = uptime.Result{Status: uptime.Operational, URL: body.URL, HTTPStatus: &status, CheckedAt: "2026-12-08T00:00:00Z"}
	case "/api/v1/services/uptime/schedule":
		if body.IntervalSeconds != 60 || !s.active.CompareAndSwap(false, true) {
			s.t.Error("hosted uptime did not schedule the monitor once at the expected interval")
		}
		response = map[string]hosted.Monitor{"monitor": uptimeFixtureMonitor}
	case "/api/v1/services/uptime/monitors":
		if !s.active.Load() {
			s.t.Error("hosted uptime listed monitors before scheduling the fixture monitor")
		}
		response = map[string][]hosted.Monitor{"monitors": {uptimeFixtureMonitor}}
	case "/api/v1/services/uptime/history":
		if body.MonitorID != uptimeFixtureMonitor.ID || body.Limit != 100 || !s.active.Load() {
			s.t.Error("hosted history did not use the owned monitor and default limit")
		}
		response = hosted.History{Monitor: uptimeFixtureMonitor, Checks: []hosted.Check{}}
	case "/api/v1/services/uptime/remove":
		if body.ID != uptimeFixtureMonitor.ID || !s.active.CompareAndSwap(true, false) {
			s.t.Error("hosted uptime did not remove the owned monitor")
		}
		response = hosted.Removal{ID: uptimeFixtureMonitor.ID, Removed: true}
	default:
		s.t.Error("hosted uptime used an unexpected fixture endpoint")
		w.WriteHeader(http.StatusNotFound)
		return
	}
	if err := json.NewEncoder(w).Encode(response); err != nil {
		s.t.Error("could not write the scoped hosted uptime response")
	}
}
