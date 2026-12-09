package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/analytics"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

const (
	analyticsFixtureToken       = "go-axiom-fixture-token"
	analyticsFixtureDataset     = "go-analytics-dataset"
	analyticsFixtureOrg         = "go-analytics-org"
	analyticsFixtureCentral     = "api.axiom.co"
	analyticsFixtureEdge        = "go-analytics.aws.edge.axiom.co"
	analyticsFixturePath        = "/go-analytics-sink"
	analyticsFixturePerson      = "go-analytics-person"
	analyticsFixtureGroup       = "go-analytics-team"
	analyticsFixtureTrack       = "go-analytics-event"
	analyticsFixturePage        = "/go-analytics-page"
	analyticsFixtureFinal       = "go-analytics-final"
	analyticsFixtureRedirect    = "go-analytics-redirect"
	analyticsFixturePrivate     = "go-analytics-private-body"
	analyticsFixtureTime        = "2026-01-02T03:04:05.123Z"
	analyticsFixtureGroupType   = "go-analytics-team-type"
	analyticsFixturePostHogPath = "/batch/"
	postHogEntrypointChildEnv   = "GO_MLCL_POSTHOG_ENTRYPOINT_CHILD"
)

var analyticsFixtureKeys = []string{"AXIOM_TOKEN", "AXIOM_DATASET", "AXIOM_ORG_ID", "AXIOM_EDGE_URL"}

type analyticsFixtureTransport func(*http.Request) (*http.Response, error)

func (transport analyticsFixtureTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return transport(request)
}

type analyticsFixtureRecord struct {
	host, kind string
	payload    map[string]any
}

type analyticsFixtureSink struct {
	url, origin, posthogKey, mixpanelToken string
	records                                chan analyticsFixtureRecord
	requests, redirects, rejected          atomic.Int32
}

func TestAnalyticsProvider(t *testing.T) {
	mode := os.Getenv("GO_MLCL_ANALYTICS_MODE")
	if mode == "" {
		t.Skip("analytics verifier mode was not set")
	}
	sink := newAnalyticsFixtureSink(t)
	t.Setenv("AXIOM_TOKEN", analyticsFixtureToken)
	t.Setenv("AXIOM_DATASET", analyticsFixtureDataset)
	t.Setenv("AXIOM_ORG_ID", analyticsFixtureOrg)
	t.Setenv("AXIOM_EDGE_URL", "")
	t.Setenv("MOLECULE_ANALYTICS_URL", sink.url)
	switch mode {
	case "core":
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("core-only analytics app did not start")
		}
		t.Cleanup(func() { _ = application.Close() })
		if err := analytics.Track(t.Context(), application.Registry(), analytics.Event{Name: analyticsFixtureTrack}); !errors.Is(err, analytics.ErrUnbonded) {
			t.Fatal("core-only analytics installed an implicit provider")
		}
		verifyAnalyticsHealth(t, application)
		if sink.requests.Load() != 0 {
			t.Fatal("core-only analytics sent outbound data")
		}
	case "axiom":
		verifyAxiomScaffold(t, sink)
	case "http":
		verifyHTTPAnalyticsScaffold(t, sink)
	case "mixpanel":
		verifyMixpanelScaffold(t, sink)
	case "posthog":
		verifyPostHogScaffold(t, sink)
	default:
		t.Fatal("unknown analytics verifier mode")
	}
	if len(sink.records) != 0 || sink.rejected.Load() != 0 {
		t.Fatal("analytics attempted an unexpected outbound request")
	}
}

func verifyMixpanelScaffold(t *testing.T, sink *analyticsFixtureSink) {
	t.Helper()
	if sink.mixpanelToken == "" {
		t.Fatal("Mixpanel needs a synthetic project token")
	}
	t.Run("keyless startup", func(t *testing.T) {
		t.Setenv("MIXPANEL_TOKEN", "")
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("Mixpanel prevented unconfigured startup")
		}
		t.Cleanup(func() { _ = application.Close() })
		verifyAnalyticsHealth(t, application)
		sendAnalyticsFixtureEvents(t, application.Registry())
		if sink.requests.Load() != 0 {
			t.Fatal("unconfigured Mixpanel sent traffic")
		}
	})
	for _, invalid := range []string{"http://api.mixpanel.com", "https://api.mixpanel.com.go-analytics.invalid", "https://api.mixpanel.com/track"} {
		t.Setenv("MIXPANEL_HOST", invalid)
		expectAnalyticsStartupFailure(t, "MIXPANEL_HOST", invalid)
	}
	for _, test := range []struct{ setting, host string }{
		{"", "api.mixpanel.com"},
		{"https://api-eu.mixpanel.com/", "api-eu.mixpanel.com"},
		{"api-in.mixpanel.com", "api-in.mixpanel.com"},
	} {
		t.Run(test.host, func(t *testing.T) {
			t.Setenv("MIXPANEL_HOST", test.setting)
			application, err := newApplication(t.Context())
			if err != nil {
				t.Fatal("the selected Mixpanel origin did not start")
			}
			t.Cleanup(func() { _ = application.Close() })
			verifyAnalyticsHealth(t, application)
			registry := application.Registry()
			sendAnalyticsFixtureEvents(t, registry)
			track, person, page, group := sink.next(t), sink.next(t), sink.next(t), sink.next(t)
			for _, record := range []analyticsFixtureRecord{track, person, page, group} {
				if record.host != test.host {
					t.Fatal("Mixpanel used the wrong regional origin")
				}
			}
			trackProperties, _ := track.payload["properties"].(map[string]any)
			pageProperties, _ := page.payload["properties"].(map[string]any)
			personTraits, _ := person.payload["$set"].(map[string]any)
			groupTraits, _ := group.payload["$set"].(map[string]any)
			if track.kind != "/track" || track.payload["event"] != analyticsFixtureTrack || trackProperties["distinct_id"] != analyticsFixturePerson ||
				person.kind != "/engage" || person.payload["$distinct_id"] != analyticsFixturePerson || personTraits["$name"] != "go-analytics-name" ||
				page.kind != "/track" || pageProperties["page_path"] != analyticsFixturePage ||
				group.kind != "/groups" || group.payload["$group_id"] != analyticsFixtureGroup || group.payload["$group_key"] != analyticsFixtureGroupType ||
				groupTraits["plan"] != "go-analytics-plan" {
				t.Fatal("Mixpanel changed the event, person, page or group contract")
			}
			if err := analytics.FlushForApp(t.Context(), registry); err != nil || len(sink.records) != 0 {
				t.Fatal("Mixpanel did not deliver analytics synchronously")
			}
			if err := analytics.Track(t.Context(), registry, analytics.Event{Name: analyticsFixtureRedirect}); err == nil ||
				strings.Contains(err.Error(), analyticsFixturePrivate) || strings.Contains(err.Error(), sink.mixpanelToken) {
				t.Fatal("Mixpanel followed a redirect or exposed private configuration")
			}
		})
	}
	if sink.redirects.Load() != 3 {
		t.Fatal("Mixpanel did not exercise each regional redirect fixture")
	}
}

func verifyPostHogScaffold(t *testing.T, sink *analyticsFixtureSink) {
	t.Helper()
	if sink.posthogKey == "" {
		t.Fatal("a synthetic PostHog project API key is required for the fixture")
	}
	t.Setenv("POSTHOG_HOST", sink.origin)
	t.Run("disabled", func(t *testing.T) {
		t.Setenv("POSTHOG_API_KEY", "")
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("the unconfigured PostHog app did not start")
		}
		if err := errors.Join(
			analytics.Track(t.Context(), application.Registry(), analytics.Event{Name: analyticsFixtureTrack, UserID: analyticsFixturePerson}),
			application.Close(),
		); err != nil || sink.requests.Load() != 0 {
			t.Fatal("unconfigured PostHog did not stay inert")
		}
	})
	t.Run("invalid origin", func(t *testing.T) {
		const invalid = "http://go-posthog.invalid"
		t.Setenv("POSTHOG_HOST", invalid)
		expectAnalyticsStartupFailure(t, "POSTHOG_HOST", invalid)
	})
	t.Run("mixed credential and origin sources", func(t *testing.T) {
		t.Setenv("POSTHOG_API_KEY", sink.posthogKey)
		if err := os.Unsetenv("POSTHOG_API_KEY"); err != nil {
			t.Fatal("could not select the synthetic dotenv credential")
		}
		expectAnalyticsStartupFailure(t, "POSTHOG_HOST", sink.origin)
	})
	t.Run("normal entry point config sources", verifyPostHogEntrypointSources)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("the generated PostHog app did not start")
	}
	closed := false
	t.Cleanup(func() {
		if !closed {
			_ = application.Close()
		}
	})
	verifyAnalyticsHealth(t, application)
	registry := application.Registry()
	sendAnalyticsFixtureEvents(t, registry)
	if sink.requests.Load() != 0 {
		t.Fatal("PostHog sent events before its batch was flushed")
	}
	if err := analytics.FlushForApp(t.Context(), registry); err != nil {
		t.Fatal("PostHog could not flush the queued event batch")
	}
	for _, event := range []string{analyticsFixtureTrack, "$identify", "$pageview", "$groupidentify"} {
		record := sink.next(t)
		if record.kind != event {
			t.Fatal("PostHog did not preserve batch event ordering")
		}
		properties, _ := record.payload["properties"].(map[string]any)
		if event != "$groupidentify" && properties["distinct_id"] != analyticsFixturePerson {
			t.Fatal("PostHog changed the scoped user identifier")
		}
		switch event {
		case analyticsFixtureTrack:
			if record.payload["timestamp"] != analyticsFixtureTime {
				t.Fatal("PostHog did not preserve the UTC event timestamp")
			}
		case "$identify":
			traits, _ := properties["$set"].(map[string]any)
			if traits["name"] != "go-analytics-name" {
				t.Fatal("PostHog dropped the identify traits")
			}
		case "$pageview":
			if properties["$pathname"] != analyticsFixturePage {
				t.Fatal("PostHog dropped the page path")
			}
		case "$groupidentify":
			group, _ := properties["$group_set"].(map[string]any)
			if properties["$group_type"] != analyticsFixtureGroupType || properties["$group_key"] != analyticsFixtureGroup || group["plan"] != "go-analytics-plan" {
				t.Fatal("PostHog did not use the selected group type and scoped traits")
			}
		}
	}
	if err := analytics.Track(t.Context(), registry, analytics.Event{Name: analyticsFixtureFinal, UserID: analyticsFixturePerson}); err != nil {
		t.Fatal("PostHog could not queue the final event")
	}
	closed = true
	if err := application.Close(); err != nil || sink.next(t).kind != analyticsFixtureFinal {
		t.Fatal("application close did not drain the final PostHog event")
	}

	t.Run("redirect", func(t *testing.T) {
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("the generated PostHog redirect fixture did not start")
		}
		t.Cleanup(func() { _ = application.Close() })
		registry := application.Registry()
		if err := analytics.Track(t.Context(), registry, analytics.Event{Name: analyticsFixtureRedirect, UserID: analyticsFixturePerson}); err != nil {
			t.Fatal("PostHog could not queue the redirect event")
		}
		if err := analytics.FlushForApp(t.Context(), registry); err == nil || strings.Contains(err.Error(), analyticsFixturePrivate) || strings.Contains(err.Error(), sink.posthogKey) {
			t.Fatal("PostHog followed a redirect or exposed private data")
		}
		if sink.redirects.Load() != 1 {
			t.Fatal("PostHog did not reach the redirect fixture")
		}
	})
}

func verifyPostHogEntrypointSources(t *testing.T) {
	t.Helper()
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal("could not reserve the analytics entry point port")
	}
	t.Cleanup(func() { _ = listener.Close() })
	address := listener.Addr().String()
	host, port, err := net.SplitHostPort(address)
	if err != nil {
		t.Fatal("could not read the analytics entry point address")
	}
	binary, err := os.Executable()
	if err != nil {
		t.Fatal("could not locate the analytics test executable")
	}
	const key = "POSTHOG_API_KEY=go-posthog-entrypoint-fixture-key"
	origin := "POSTHOG_HOST=http://" + address
	for _, fixture := range []struct {
		name, childMode, dotenv, external string
	}{
		{name: "external key with dotenv origin", childMode: "mixed", dotenv: origin, external: key},
		{name: "external origin with dotenv key", childMode: "mixed", dotenv: key, external: origin},
		{name: "dotenv key and origin together", childMode: "paired", dotenv: key + "\n" + origin},
	} {
		t.Run(fixture.name, func(t *testing.T) {
			project := t.TempDir()
			if err := os.WriteFile(filepath.Join(project, ".env"), []byte(fixture.dotenv+"\n"), 0o600); err != nil {
				t.Fatal("could not write the private analytics entry point fixture")
			}
			ctx, cancel := context.WithTimeout(t.Context(), 20*time.Second)
			defer cancel()
			child := exec.CommandContext(ctx, binary, "-test.run=^TestPostHogEntrypointChild$", "-test.v")
			child.Dir = project
			// Allow only fixture settings so the child receives no ambient provider credentials.
			child.Env = []string{
				postHogEntrypointChildEnv + "=" + fixture.childMode,
				"HOST=" + host,
				"PORT=" + port,
				"DATABASE_PATH=" + filepath.Join(project, "go-posthog-entrypoint.sqlite"),
				"JWT_SECRET=go-posthog-entrypoint-fixture-jwt-key",
				"MOLECULE_TELEMETRY=0",
			}
			if fixture.external != "" {
				child.Env = append(child.Env, fixture.external)
			}
			output, err := child.CombinedOutput()
			if err != nil || !strings.Contains(string(output), "--- PASS: TestPostHogEntrypointChild") {
				t.Fatal("the analytics entry point did not enforce the expected PostHog config sources")
			}
		})
	}
}

func TestPostHogEntrypointChild(t *testing.T) {
	switch os.Getenv(postHogEntrypointChildEnv) {
	case "mixed":
		const want = "configure POSTHOG_API_KEY and POSTHOG_HOST together for a custom PostHog origin"
		if err := run(); err == nil || err.Error() != want {
			t.Fatal("the entry point did not reject the mixed configuration sources")
		}
	case "paired":
		var listenErr *net.OpError
		address := net.JoinHostPort(os.Getenv("HOST"), os.Getenv("PORT"))
		if err := run(); !errors.As(err, &listenErr) || listenErr.Op != "listen" ||
			listenErr.Addr == nil || listenErr.Addr.String() != address {
			t.Fatal("the entry point did not accept paired dotenv settings before the reserved bind")
		}
	default:
		t.Skip("not an analytics entry point subprocess")
	}
}

func verifyAxiomScaffold(t *testing.T, sink *analyticsFixtureSink) {
	t.Helper()
	t.Setenv("AXIOM_TOKEN", "")
	t.Setenv("AXIOM_DATASET", "")
	disabled, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("unconfigured Axiom app did not start with analytics disabled")
	}
	verifyAnalyticsHealth(t, disabled)
	provider, providerErr := analytics.GetProvider(disabled.Registry())
	state, hasState := provider.(interface{ Enabled() bool })
	trackErr := analytics.Track(t.Context(), disabled.Registry(), analytics.Event{Name: analyticsFixtureTrack})
	if err := disabled.Close(); err != nil {
		t.Fatal("unconfigured Axiom app did not close")
	}
	if providerErr != nil || !hasState || state.Enabled() || trackErr != nil || sink.requests.Load() != 0 {
		t.Fatal("unconfigured Axiom did not provide an inert analytics bond")
	}
	t.Setenv("AXIOM_DATASET", analyticsFixtureDataset)
	expectAnalyticsStartupFailure(t, "AXIOM_TOKEN", "")
	t.Setenv("AXIOM_TOKEN", analyticsFixtureToken)
	t.Setenv("AXIOM_DATASET", "")
	expectAnalyticsStartupFailure(t, "AXIOM_DATASET", "")
	t.Setenv("AXIOM_DATASET", analyticsFixtureDataset)
	for _, address := range []string{"https://edge.axiom.co.go-analytics.invalid", "http://" + analyticsFixtureEdge} {
		t.Setenv("AXIOM_EDGE_URL", address)
		expectAnalyticsStartupFailure(t, "AXIOM_EDGE_URL", address)
	}

	for _, key := range analyticsFixtureKeys[:3] {
		// The synthetic credential and scope now have to come from the scaffold's private .env.
		if err := os.Unsetenv(key); err != nil {
			t.Fatal("could not clear the analytics process override")
		}
	}
	for _, host := range []string{analyticsFixtureCentral, analyticsFixtureEdge} {
		t.Run(host, func(t *testing.T) {
			edge := ""
			if host == analyticsFixtureEdge {
				edge = "https://" + host
			}
			t.Setenv("AXIOM_EDGE_URL", edge)
			application, err := newApplication(t.Context())
			if err != nil {
				t.Fatal("Axiom app did not start from synthetic dotenv configuration")
			}
			closed := false
			t.Cleanup(func() {
				if !closed {
					_ = application.Close()
				}
			})
			definitions := application.Secrets().Definitions(analyticsFixtureKeys)
			if len(definitions) != len(analyticsFixtureKeys) {
				t.Fatal("Axiom did not register all optional configuration keys")
			}
			for index, definition := range definitions {
				if definition.Key != analyticsFixtureKeys[index] || definition.Required == nil || *definition.Required || definition.Description == "" {
					t.Fatal("Axiom configuration metadata did not match its optional settings")
				}
			}
			encoded, err := json.Marshal(definitions)
			if err != nil || containsAnalyticsFixtureValue(string(encoded)) {
				t.Fatal("Axiom metadata exposed fixture configuration values")
			}
			registry := application.Registry()
			verifyAnalyticsHealth(t, application)
			if host == analyticsFixtureCentral {
				sendAnalyticsFixtureEvents(t, registry)
				if err := analytics.FlushForApp(t.Context(), registry); err != nil {
					t.Fatal("Axiom did not flush the queued analytics batch")
				}
				verifyAnalyticsFixtureEvents(t, sink, host)
			}
			if err := analytics.Track(t.Context(), registry, analytics.Event{Name: analyticsFixtureFinal, UserID: analyticsFixturePerson}); err != nil {
				t.Fatal("Axiom did not queue the final event")
			}
			closed = true
			if err := application.Close(); err != nil {
				t.Fatal("Axiom app did not close cleanly")
			}
			final := sink.next(t)
			if final.host != host || final.kind != "track" || final.payload["event"] != analyticsFixtureFinal || final.payload["userId"] != analyticsFixturePerson {
				t.Fatal("Axiom app close did not deliver the final queued event to its configured origin")
			}
		})
	}
}

func verifyHTTPAnalyticsScaffold(t *testing.T, sink *analyticsFixtureSink) {
	t.Helper()
	for _, address := range []string{"", "http://go-analytics.invalid/sink", "https://go-fixture:go-private@go-analytics.invalid/sink"} {
		t.Setenv("MOLECULE_ANALYTICS_URL", address)
		expectAnalyticsStartupFailure(t, "MOLECULE_ANALYTICS_URL", address)
	}
	t.Setenv("MOLECULE_ANALYTICS_URL", sink.url)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("HTTP analytics app did not start with a loopback endpoint")
	}
	t.Cleanup(func() { _ = application.Close() })
	if len(application.Secrets().Definitions(analyticsFixtureKeys)) != 0 {
		t.Fatal("HTTP analytics declared an Axiom credential")
	}
	registry := application.Registry()
	verifyAnalyticsHealth(t, application)
	sendAnalyticsFixtureEvents(t, registry)
	verifyAnalyticsFixtureEvents(t, sink, "")
	if err := analytics.Track(t.Context(), registry, analytics.Event{Name: analyticsFixtureRedirect, UserID: analyticsFixturePerson}); err != nil {
		t.Fatal("HTTP analytics returned a delivery error to its caller")
	}
	if sink.redirects.Load() != 1 {
		t.Fatal("HTTP analytics did not reach the redirect fixture")
	}
}

func sendAnalyticsFixtureEvents(t *testing.T, registry *bond.Registry) {
	t.Helper()
	ctx := t.Context()
	stamp := time.Date(2026, 1, 2, 4, 4, 5, 123456789, time.FixedZone("go-analytics-zone", 3600))
	if err := errors.Join(
		analytics.Track(ctx, registry, analytics.Event{Name: analyticsFixtureTrack, UserID: analyticsFixturePerson, Timestamp: stamp}),
		analytics.Identify(ctx, registry, analytics.User{UserID: analyticsFixturePerson, Name: "go-analytics-name"}),
		analytics.Page(ctx, registry, analytics.PageView{UserID: analyticsFixturePerson, Path: analyticsFixturePage}),
		analytics.GroupForApp(ctx, registry, analyticsFixtureGroup, analytics.Properties{"plan": "go-analytics-plan"}),
	); err != nil {
		t.Fatal("application analytics rejected its scoped operations")
	}
}

func verifyAnalyticsFixtureEvents(t *testing.T, sink *analyticsFixtureSink, host string) {
	t.Helper()
	for _, kind := range []string{"track", "identify", "page", "group"} {
		record := sink.next(t)
		if record.kind != kind || record.host != host {
			t.Fatal("analytics wrote an unexpected event or origin")
		}
		payload := record.payload
		if kind != "group" && payload["userId"] != analyticsFixturePerson {
			t.Fatal("analytics dropped the scoped user identifier")
		}
		props := payload
		trackName, trackStamp, traitKey := "name", "timestamp", "traits"
		if host != "" {
			props, _ = payload["properties"].(map[string]any)
			trackName, trackStamp, traitKey = "event", "_time", "properties"
		}
		switch kind {
		case "track":
			if payload[trackName] != analyticsFixtureTrack || payload[trackStamp] != analyticsFixtureTime {
				t.Fatal("analytics changed the tracked event or its millisecond UTC timestamp")
			}
		case "identify":
			if props["name"] != "go-analytics-name" {
				t.Fatal("analytics dropped the identify properties")
			}
		case "page":
			if props["path"] != analyticsFixturePage {
				t.Fatal("analytics dropped the page path")
			}
		case "group":
			traits, _ := payload[traitKey].(map[string]any)
			if payload["groupId"] != analyticsFixtureGroup || traits["plan"] != "go-analytics-plan" {
				t.Fatal("analytics changed the group identifier or traits")
			}
		}
	}
}

func expectAnalyticsStartupFailure(t *testing.T, key, invalid string) {
	t.Helper()
	application, err := newApplication(t.Context())
	if err == nil {
		_ = application.Close()
		t.Fatal("analytics accepted invalid provider configuration")
	}
	message := err.Error()
	if !strings.Contains(message, key) || containsAnalyticsFixtureValue(message) || (invalid != "" && strings.Contains(message, invalid)) {
		t.Fatal("analytics startup error did not identify its setting safely")
	}
}

func containsAnalyticsFixtureValue(text string) bool {
	return strings.Contains(text, analyticsFixtureToken) || strings.Contains(text, analyticsFixtureDataset) || strings.Contains(text, analyticsFixtureOrg)
}

func verifyAnalyticsHealth(t *testing.T, application http.Handler) {
	t.Helper()
	response := httptest.NewRecorder()
	application.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/health/live", nil))
	if response.Code != http.StatusOK {
		t.Fatal("analytics app did not serve anonymous health traffic")
	}
}

func newAnalyticsFixtureSink(t *testing.T) *analyticsFixtureSink {
	t.Helper()
	sink := &analyticsFixtureSink{records: make(chan analyticsFixtureRecord, 16)}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sink.serve(t, w, r)
	}))
	t.Cleanup(server.Close)
	target, err := url.Parse(server.URL)
	if err != nil {
		t.Fatal("invalid analytics loopback fixture")
	}
	sink.url = server.URL + analyticsFixturePath + "?scope=go-analytics-fixture"
	sink.origin = server.URL
	sink.posthogKey = os.Getenv("POSTHOG_API_KEY")
	sink.mixpanelToken = os.Getenv("MIXPANEL_TOKEN")
	original := http.DefaultTransport
	http.DefaultTransport = analyticsFixtureTransport(func(request *http.Request) (*http.Response, error) {
		sink.requests.Add(1)
		address := request.URL
		allowed := (address.Scheme == target.Scheme && address.Host == target.Host && (address.Path == analyticsFixturePath || address.Path == analyticsFixturePostHogPath)) ||
			(address.Scheme == "https" && address.Host == analyticsFixtureCentral && address.Path == "/v1/datasets/"+analyticsFixtureDataset+"/ingest") ||
			(address.Scheme == "https" && address.Host == analyticsFixtureEdge && address.Path == "/v1/ingest/"+analyticsFixtureDataset) ||
			(address.Scheme == "https" && mixpanelFixtureHost(address.Host) && (address.Path == "/track" || address.Path == "/engage" || address.Path == "/groups"))
		if !allowed {
			sink.rejected.Add(1)
			return nil, errors.New("unexpected analytics destination or redirect")
		}
		local := request.Clone(request.Context())
		local.URL.Scheme, local.URL.Host, local.Host = target.Scheme, target.Host, address.Host
		return server.Client().Transport.RoundTrip(local)
	})
	t.Cleanup(func() { http.DefaultTransport = original })
	return sink
}

func mixpanelFixtureHost(host string) bool {
	return host == "api.mixpanel.com" || host == "api-eu.mixpanel.com" || host == "api-in.mixpanel.com"
}

func (sink *analyticsFixtureSink) serveMixpanel(t *testing.T, w http.ResponseWriter, r *http.Request) {
	t.Helper()
	var batch []map[string]any
	if r.Header.Get("Content-Type") != "application/json" || r.Header.Get("Authorization") != "" ||
		r.URL.Query().Get("ip") != "0" || r.URL.Query().Get("verbose") != "1" ||
		json.NewDecoder(r.Body).Decode(&batch) != nil || len(batch) != 1 {
		t.Error("Mixpanel did not use the expected native ingestion format")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	payload := batch[0]
	token := payload["$token"]
	if r.URL.Path == "/track" {
		properties, _ := payload["properties"].(map[string]any)
		token = properties["token"]
	}
	if sink.mixpanelToken == "" || token != sink.mixpanelToken {
		t.Error("Mixpanel did not use the selected fixture credential")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if payload["event"] == analyticsFixtureRedirect {
		sink.redirects.Add(1)
		w.Header().Set("Location", "https://go-analytics.invalid/forbidden")
		w.WriteHeader(http.StatusTemporaryRedirect)
		_, _ = io.WriteString(w, analyticsFixturePrivate)
		return
	}
	sink.records <- analyticsFixtureRecord{host: r.Host, kind: r.URL.Path, payload: payload}
	w.Header().Set("Content-Type", "application/json")
	_, _ = io.WriteString(w, `{"status":1}`)
}

func (sink *analyticsFixtureSink) next(t *testing.T) analyticsFixtureRecord {
	t.Helper()
	select {
	case record := <-sink.records:
		return record
	default:
		t.Fatal("analytics did not deliver the expected fixture event")
		return analyticsFixtureRecord{}
	}
}

func (sink *analyticsFixtureSink) serve(t *testing.T, w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		t.Error("analytics request did not use POST")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if mixpanelFixtureHost(r.Host) {
		sink.serveMixpanel(t, w, r)
		return
	}
	if r.URL.Path == analyticsFixturePostHogPath {
		var envelope struct {
			APIKey string           `json:"api_key"`
			Batch  []map[string]any `json:"batch"`
		}
		if r.Header.Get("Content-Type") != "application/json" || r.Header.Get("Authorization") != "" ||
			json.NewDecoder(r.Body).Decode(&envelope) != nil || len(envelope.Batch) == 0 || envelope.APIKey == "" || envelope.APIKey != sink.posthogKey {
			t.Error("PostHog did not preserve its own batch protocol and API key")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		for _, payload := range envelope.Batch {
			event, _ := payload["event"].(string)
			if event == analyticsFixtureRedirect {
				sink.redirects.Add(1)
				w.Header().Set("Location", "/go-analytics-forbidden")
				w.WriteHeader(http.StatusTemporaryRedirect)
				_, _ = io.WriteString(w, analyticsFixturePrivate)
				return
			}
			sink.records <- analyticsFixtureRecord{kind: event, payload: payload}
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Host == analyticsFixtureCentral || r.Host == analyticsFixtureEdge {
		if r.Header.Get("Content-Type") != "application/x-ndjson" || r.Header.Get("Authorization") != "Bearer "+analyticsFixtureToken ||
			r.Header.Get("X-Axiom-Org-Id") != analyticsFixtureOrg {
			t.Error("Axiom request did not send its media type and scoped credentials")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		scanner := bufio.NewScanner(r.Body)
		count := 0
		for scanner.Scan() {
			var payload map[string]any
			if json.Unmarshal(scanner.Bytes(), &payload) != nil || containsAnalyticsFixtureValue(string(scanner.Bytes())) {
				t.Error("Axiom request was not safe NDJSON")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			kind, _ := payload["kind"].(string)
			sink.records <- analyticsFixtureRecord{host: r.Host, kind: kind, payload: payload}
			count++
		}
		if count == 0 || scanner.Err() != nil {
			t.Error("Axiom sent an empty or unreadable ingest body")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = fmt.Fprintf(w, `{"ingested":%d,"failed":0}`, count)
		return
	}
	var envelope struct {
		Kind   string         `json:"kind"`
		Source string         `json:"source"`
		SentAt string         `json:"sentAt"`
		Event  map[string]any `json:"event"`
	}
	if r.URL.Query().Get("scope") != "go-analytics-fixture" || r.Header.Get("Content-Type") != "application/json" ||
		r.Header.Get("Authorization") != "" || r.Header.Get("X-Axiom-Org-Id") != "" ||
		json.NewDecoder(r.Body).Decode(&envelope) != nil || envelope.Source != "go-api" {
		t.Error("HTTP analytics did not preserve the endpoint path, query, or JSON envelope")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if _, err := time.Parse("2006-01-02T15:04:05.000Z", envelope.SentAt); err != nil {
		t.Error("HTTP analytics did not send a millisecond UTC envelope timestamp")
	}
	if envelope.Event["name"] == analyticsFixtureRedirect {
		sink.redirects.Add(1)
		w.Header().Set("Location", "/go-analytics-forbidden")
		w.WriteHeader(http.StatusTemporaryRedirect)
		_, _ = io.WriteString(w, analyticsFixturePrivate)
		return
	}
	sink.records <- analyticsFixtureRecord{kind: envelope.Kind, payload: envelope.Event}
	w.WriteHeader(http.StatusNoContent)
}
