package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/processlifecycle"
)

const (
	lifecycleProbePath     = "/go-mlcl-lifecycle-held"
	lifecycleProbeBody     = "go-lifecycle-finished"
	lifecycleDrainFirst    = "go-drain-first"
	lifecycleDrainSecond   = "go-drain-second"
	lifecycleShutdownFirst = "go-shutdown-first"
	lifecycleShutdownLast  = "go-shutdown-last"
)

type lifecycleProbeListener struct {
	net.Listener
	closed chan struct{}
	once   sync.Once
}

func (listener *lifecycleProbeListener) Close() error {
	err := listener.Listener.Close()
	listener.once.Do(func() { close(listener.closed) })
	return err
}

func TestGeneratedProcessLifecycle(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 24*time.Second)
	defer cancel()
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-process-lifecycle.sqlite"))
	t.Setenv("JWT_SECRET", strings.Repeat("go-lifecycle-fixture", 2))
	t.Setenv("CORS_ORIGINS", "")
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	application, err := newApplication(ctx)
	if err != nil {
		t.Fatal("generated lifecycle app did not start")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated lifecycle app")
		}
	})
	provider, err := processlifecycle.GetProvider(application.Registry())
	if err != nil {
		t.Fatal("generated app did not register a process lifecycle provider")
	}

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal("could not open a loopback listener for the lifecycle fixture")
	}
	observed := &lifecycleProbeListener{Listener: listener, closed: make(chan struct{})}
	t.Cleanup(func() { _ = observed.Close() })
	endpoint := "http://" + listener.Addr().String()
	started, release, handled := make(chan struct{}), make(chan struct{}), make(chan struct{})
	resumeWork := sync.OnceFunc(func() { close(release) })
	allowFlip := make(chan struct{})
	resumeDrain := sync.OnceFunc(func() { close(allowFlip) })
	events := make(chan string, 8)
	registerLifecycleProbeHooks(t, provider, allowFlip, handled, events)
	server := &http.Server{
		ReadHeaderTimeout: 2 * time.Second,
		Handler: http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			if req.URL.Path != lifecycleProbePath {
				application.ServeHTTP(w, req)
				return
			}
			close(started)
			defer close(handled)
			select {
			case <-release:
				_, _ = io.WriteString(w, lifecycleProbeBody)
			case <-req.Context().Done():
			}
		}),
	}
	serving, stop := context.WithCancel(ctx)
	finished := make(chan struct{})
	result := make(chan error, 1)
	go func() {
		defer close(finished)
		result <- serveScaffoldHTTP(serving, server, observed, application.Registry())
	}()
	t.Cleanup(func() {
		resumeDrain()
		resumeWork()
		stop()
		_ = server.Close()
		select {
		case <-finished:
		case <-time.After(8 * time.Second):
			t.Error("lifecycle server did not stop after fixture cleanup")
		}
	})
	client := &http.Client{Timeout: 18 * time.Second, Transport: &http.Transport{}, CheckRedirect: func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}}
	t.Cleanup(client.CloseIdleConnections)
	checkLifecycleProbeReadiness(t, ctx, client, endpoint, provider)

	workResult := make(chan bool, 1)
	go func() {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint+lifecycleProbePath, nil)
		if err != nil {
			workResult <- false
			return
		}
		response, err := client.Do(req)
		if err != nil {
			workResult <- false
			return
		}
		defer response.Body.Close()
		body, err := io.ReadAll(io.LimitReader(response.Body, 1<<10))
		workResult <- err == nil && response.StatusCode == http.StatusOK && string(body) == lifecycleProbeBody
	}()
	awaitLifecycleProbe(t, ctx, started, "ordinary request never reached the lifecycle server")
	if provider.InFlightRequests() != 1 {
		t.Fatal("lifecycle server did not track the in-flight HTTP request")
	}
	stop()
	expectLifecycleProbeEvent(t, ctx, events, lifecycleDrainFirst)
	draining, status, closeConnection := readLifecycleProbe(t, ctx, client, endpoint+"/health/ready")
	if status != http.StatusServiceUnavailable || !closeConnection || draining.Status != "draining" ||
		draining.State != processlifecycle.Draining || draining.InFlight != 1 || len(draining.Checks) != 0 {
		t.Fatal("draining readiness did not return 503 and close its connection while tracking the open request")
	}
	if live, status, _ := readLifecycleProbe(t, ctx, client, endpoint+"/health/live"); status != http.StatusOK || live.Status != "live" {
		t.Fatal("liveness did not stay healthy during draining")
	}
	flipStarted := time.Now()
	resumeDrain()
	expectLifecycleProbeEvent(t, ctx, events, lifecycleDrainSecond)
	awaitLifecycleProbe(t, ctx, observed.closed, "lifecycle server did not close the listener after draining readiness")
	if time.Since(flipStarted) < 4500*time.Millisecond {
		t.Fatal("lifecycle server did not allow the production readiness flip before closing its listener")
	}
	if provider.InFlightRequests() != 1 || len(events) != 0 || len(result) != 0 {
		t.Fatal("lifecycle shutdown did not wait for the held HTTP request")
	}
	resumeWork()
	if !awaitLifecycleProbe(t, ctx, workResult, "held lifecycle request did not return") {
		t.Fatal("the lifecycle server did not complete its held HTTP response")
	}
	expectLifecycleProbeEvent(t, ctx, events, lifecycleShutdownFirst)
	expectLifecycleProbeEvent(t, ctx, events, lifecycleShutdownLast)
	if err := awaitLifecycleProbe(t, ctx, result, "lifecycle server did not return after shutdown"); err != nil {
		t.Fatal("generated lifecycle server reported a shutdown error")
	}
	verifyLifecycleProbeShutdown(t, ctx, provider, events)
}

func registerLifecycleProbeHooks(t *testing.T, provider processlifecycle.Provider, allowFlip, handled <-chan struct{}, events chan<- string) {
	t.Helper()
	for _, entry := range []struct {
		name  string
		order int
	}{{lifecycleDrainSecond, 20}, {lifecycleDrainFirst, 10}} {
		_, err := provider.RegisterDrainHook(processlifecycle.DrainHook{Name: entry.name, Order: entry.order, Timeout: 8 * time.Second,
			Run: func(ctx context.Context, reason string) error {
				if reason != "context canceled" || provider.State() != processlifecycle.Draining || provider.InFlightRequests() != 1 {
					return errors.New("drain hook did not see the expected lifecycle state")
				}
				events <- entry.name
				if entry.name == lifecycleDrainFirst {
					select {
					case <-allowFlip:
					case <-ctx.Done():
						return ctx.Err()
					}
				}
				return nil
			},
		})
		if err != nil {
			t.Fatal("could not register the ordered lifecycle drain hooks")
		}
	}
	for _, entry := range []struct {
		name  string
		order int
	}{{lifecycleShutdownLast, 20}, {lifecycleShutdownFirst, 10}} {
		_, err := provider.RegisterShutdownHook(processlifecycle.ShutdownHook{Name: entry.name, Order: entry.order, Timeout: 2 * time.Second,
			Run: func(context.Context) error {
				events <- entry.name
				select {
				case <-handled:
					if provider.InFlightRequests() == 0 {
						return nil
					}
				default:
				}
				return errors.New("shutdown hook ran before the ordinary request completed")
			},
		})
		if err != nil {
			t.Fatal("could not register the ordered lifecycle shutdown hooks")
		}
	}
}

func verifyLifecycleProbeShutdown(t *testing.T, ctx context.Context, provider processlifecycle.Provider, events <-chan string) {
	t.Helper()
	drain, err := provider.RunDrainHooks(ctx, "go-lifecycle-repeat")
	if err != nil || len(drain) != 2 || drain[0].Name != lifecycleDrainFirst || drain[1].Name != lifecycleDrainSecond || !drain[0].OK || !drain[1].OK {
		t.Fatal("lifecycle drain hooks did not finish in order")
	}
	shutdown, err := provider.RunShutdownHooks(ctx, "go-lifecycle-repeat")
	if err != nil || shutdown.State != processlifecycle.Stopped || shutdown.Reason != "context canceled" || shutdown.InFlightAtStart != 0 ||
		len(shutdown.Hooks) != 2 || shutdown.Hooks[0].Name != lifecycleShutdownFirst || shutdown.Hooks[1].Name != lifecycleShutdownLast ||
		!shutdown.Hooks[0].OK || !shutdown.Hooks[1].OK || provider.State() != processlifecycle.Stopped || len(events) != 0 {
		t.Fatal("lifecycle shutdown hooks did not finish once and in order after draining traffic")
	}
}

func checkLifecycleProbeReadiness(t *testing.T, ctx context.Context, client *http.Client, endpoint string, provider processlifecycle.Provider) {
	t.Helper()
	boot, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	clock := time.NewTicker(10 * time.Millisecond)
	defer clock.Stop()
	for provider.State() != processlifecycle.Ready || !provider.IsWarm() {
		awaitLifecycleProbe(t, boot, clock.C, "lifecycle did not warm up and enter the ready state")
	}
	first, code, _ := readLifecycleProbe(t, boot, client, endpoint+"/health/ready")
	if code != http.StatusServiceUnavailable || first.Status != "not_ready" || !first.Warm || !first.databaseReady() {
		t.Fatal("lifecycle readiness did not require consecutive probes with a healthy database")
	}
	for range 5 {
		ready, status, _ := readLifecycleProbe(t, boot, client, endpoint+"/health/ready")
		if status == http.StatusOK && ready.Status == "ready" && ready.State == processlifecycle.Ready && ready.Warm && ready.databaseReady() {
			if live, code, _ := readLifecycleProbe(t, boot, client, endpoint+"/health/live"); code == http.StatusOK && live.Status == "live" {
				return
			}
			t.Fatal("lifecycle liveness did not return its live report")
		}
	}
	t.Fatal("repeated healthy database probes did not make the generated lifecycle app ready")
}

type lifecycleProbeHealth struct {
	Status   string                         `json:"status"`
	State    processlifecycle.State         `json:"state"`
	Warm     bool                           `json:"warm"`
	InFlight int                            `json:"inFlightRequests"`
	Checks   []processlifecycle.CheckReport `json:"checks"`
}

func (report lifecycleProbeHealth) databaseReady() bool {
	for _, check := range report.Checks {
		if check.Name == "database" {
			return check.OK && check.Critical && !check.TimedOut
		}
	}
	return false
}

func readLifecycleProbe(t *testing.T, ctx context.Context, client *http.Client, endpoint string) (lifecycleProbeHealth, int, bool) {
	t.Helper()
	probe, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	request, err := http.NewRequestWithContext(probe, http.MethodGet, endpoint, nil)
	if err != nil {
		t.Fatal("could not construct a lifecycle probe request")
	}
	response, err := client.Do(request)
	if err != nil {
		t.Fatal("the lifecycle probe did not reach its loopback listener")
	}
	defer response.Body.Close()
	var report lifecycleProbeHealth
	if response.Header.Get("Cache-Control") != "no-store" || json.NewDecoder(io.LimitReader(response.Body, 64<<10)).Decode(&report) != nil {
		t.Fatal("the lifecycle probe did not return uncached JSON")
	}
	return report, response.StatusCode, response.Close || strings.EqualFold(response.Header.Get("Connection"), "close")
}

func expectLifecycleProbeEvent(t *testing.T, ctx context.Context, events <-chan string, want string) {
	t.Helper()
	if event := awaitLifecycleProbe(t, ctx, events, "lifecycle hook did not run within its budget"); event != want {
		t.Fatal("lifecycle hooks ran out of order")
	}
}

func awaitLifecycleProbe[T any](t *testing.T, ctx context.Context, done <-chan T, failure string) T {
	t.Helper()
	select {
	case value := <-done:
		return value
	case <-ctx.Done():
		t.Fatal(failure)
		var zero T
		return zero
	}
}
