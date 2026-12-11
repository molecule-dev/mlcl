package main

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/bonds/aivideo/minimax"
	"github.com/molecule-dev/molecule/go/core/aivideo"
)

const (
	videoFixtureKey   = "go-minimax-video-fixture"
	videoSubmitPath   = "/v2/video_generation"
	videoPollPath     = "/v2/query/video_generation/"
	videoFixtureJob   = "go-video/clip one"
	videoFixtureURL   = "https://example.com/go-video-fixture.mp4"
	videoErrorMessage = "go-private-video-error"
)

type videoRoundTrip func(*http.Request) (*http.Response, error)

func (trip videoRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return trip(r) }

func TestGeneratedGoVideoGeneration(t *testing.T) {
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "go-video.sqlite"))
	t.Setenv("MINIMAX_API_KEY", "")
	mode := os.Getenv("GO_MLCL_VIDEO_MODE")
	if mode == "core" {
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("core-only video generation could not start")
		}
		defer func() { _ = application.Close() }()
		if _, err := aivideo.RequireProvider(application.Registry()); !errors.Is(err, aivideo.ErrProvider) {
			t.Fatal("core-only selection registered an unexpected video provider")
		}
		return
	}
	if mode != "minimax" {
		t.Fatal("an explicit video fixture mode is required")
	}
	var submits, polls atomic.Int32
	installVideoFixture(t, &submits, &polls)
	for _, invalid := range []string{"", "go invalid video key"} {
		t.Setenv("MINIMAX_API_KEY", invalid)
		application, err := newApplication(t.Context())
		if application != nil {
			_ = application.Close()
		}
		if err == nil || !strings.Contains(err.Error(), "configure MINIMAX_API_KEY") {
			t.Fatal("MiniMax startup accepted a missing or malformed key")
		}
	}
	t.Setenv("MINIMAX_API_KEY", videoFixtureKey)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("video generation could not start")
	}
	defer func() {
		if application.Close() != nil {
			t.Error("could not close the generated video application")
		}
	}()
	provider, err := aivideo.RequireProvider(application.Registry())
	if err != nil || provider.Name() != "minimax" || submits.Load() != 0 || polls.Load() != 0 {
		t.Fatal("the video provider was missing or contacted the service during startup")
	}
	for _, invalid := range []aivideo.GenerateParams{
		{}, {Prompt: "go-video", Model: "go-invalid-model"},
		{Prompt: "go-video", Image: &aivideo.Media{URL: "http://127.0.0.1/go-private-video"}},
	} {
		if _, err := provider.Generate(t.Context(), invalid); !errors.Is(err, aivideo.ErrInput) {
			t.Fatal("MiniMax failed to reject a locally invalid request")
		}
	}
	if _, err := provider.GetStatus(t.Context(), "go-video/../go-invalid"); !errors.Is(err, aivideo.ErrInput) ||
		submits.Load() != 0 || polls.Load() != 0 {
		t.Fatal("invalid video requests reached the wire")
	}

	job, err := provider.Generate(t.Context(), aivideo.GenerateParams{Prompt: "go-video-fixture"})
	if err != nil || job.ID != videoFixtureJob || job.Model != "MiniMax-H3" || submits.Load() != 1 {
		t.Fatal("the generated API lost the submitted MiniMax job")
	}
	for _, state := range []aivideo.State{aivideo.Pending, aivideo.Processing, aivideo.Completed} {
		status, err := provider.GetStatus(t.Context(), job.ID)
		if err != nil || status.Status != state || status.ID != job.ID || status.Model != job.Model ||
			status.CreatedAt != "2023-11-14T22:13:20.125Z" {
			t.Fatal("the generated API lost the MiniMax lifecycle or timestamp")
		}
		if state == aivideo.Completed && (status.Result == nil || status.Result.URL != videoFixtureURL ||
			status.Result.MIMEType != "video/mp4" || status.Result.DurationSeconds == nil ||
			*status.Result.DurationSeconds != 5 || len(status.Result.Data) != 0 ||
			status.CompletedAt != "2023-11-14T22:13:25.250Z") {
			t.Fatal("the generated API lost the completed video metadata")
		}
	}
	failed, err := provider.GetStatus(t.Context(), "go-video-failed")
	if err != nil || failed.Status != aivideo.Failed || failed.Error == nil || failed.Error.Type != "fixture_denied" ||
		strings.Contains(failed.Error.Message, videoErrorMessage) {
		t.Fatal("the failed video job lost its safe state or exposed raw diagnostics")
	}
	for _, failure := range []struct {
		prompt string
		status int
		code   string
	}{
		{"go-video-refused", http.StatusTooManyRequests, "fixture_denied"},
		{"go-video-redirect", http.StatusTemporaryRedirect, ""},
	} {
		_, err := provider.Generate(t.Context(), aivideo.GenerateParams{Prompt: failure.prompt})
		var refusal *minimax.Failure
		if !errors.As(err, &refusal) || refusal.Status != failure.status || refusal.Code != failure.code ||
			strings.Contains(err.Error(), videoErrorMessage) || strings.Contains(err.Error(), videoFixtureKey) {
			t.Fatal("MiniMax exposed upstream details, retried, or followed a redirect")
		}
	}
	if submits.Load() != 3 || polls.Load() != 4 {
		t.Fatal("unexpected video fixture call counts")
	}
}

func installVideoFixture(t *testing.T, submits, polls *atomic.Int32) {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+videoFixtureKey {
			t.Error("the MiniMax request omitted its scoped authorization")
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodPost && r.URL.Path == videoSubmitPath:
			submits.Add(1)
			serveVideoSubmission(t, w, r)
		case r.Method == http.MethodGet && r.URL.EscapedPath() == videoPollPath+"go-video/clip%20one":
			statuses := []string{"queued", "running", "succeeded"}
			next := polls.Add(1) - 1
			if int(next) >= len(statuses) {
				t.Error("the MiniMax fixture received an unexpected extra poll")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			_, _ = io.WriteString(w, `{"task":{"id":"`+videoFixtureJob+`","model":"MiniMax-H3","status":"`+statuses[next]+`","created_at":1700000000.125,"updated_at":1700000005.25,"duration":5,"content":{"url":"`+videoFixtureURL+`"}}}`)
		case r.Method == http.MethodGet && r.URL.Path == videoPollPath+"go-video-failed":
			polls.Add(1)
			_, _ = io.WriteString(w, `{"task":{"id":"go-video-failed","status":"failed","error":{"code":"fixture_denied","message":"`+videoErrorMessage+`"}}}`)
		default:
			t.Error("the MiniMax fixture received an unexpected method or path")
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(server.Close)
	t.Setenv("MINIMAX_BASE_URL", server.URL+"/go-untrusted-video")
	t.Setenv("MINIMAX_VIDEO_MODEL", "go-untrusted-video-model")
	loopback, err := url.Parse(server.URL)
	if err != nil {
		t.Fatal("could not parse the video fixture URL")
	}
	transport := new(http.Transport)
	t.Cleanup(transport.CloseIdleConnections)
	previous := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = previous })
	http.DefaultTransport = videoRoundTrip(func(request *http.Request) (*http.Response, error) {
		path := request.URL.EscapedPath()
		if request.URL.Scheme != "https" || request.URL.Host != "api.minimax.io" || request.URL.User != nil ||
			request.URL.RawQuery != "" || path != videoSubmitPath && path != videoPollPath+"go-video/clip%20one" &&
			path != videoPollPath+"go-video-failed" {
			t.Error("the video fixture blocked an unexpected API request or media download")
			return nil, errors.New("unexpected video fixture request")
		}
		routed := request.Clone(request.Context())
		routed.URL.Scheme, routed.URL.Host = loopback.Scheme, loopback.Host
		return transport.RoundTrip(routed)
	})
}

func serveVideoSubmission(t *testing.T, w http.ResponseWriter, r *http.Request) {
	var body struct {
		Model, Resolution, Ratio string
		Duration                 int
		Content                  []struct{ Type, Text string }
	}
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") ||
		json.NewDecoder(r.Body).Decode(&body) != nil || len(body.Content) != 1 || body.Content[0].Type != "text" ||
		body.Model != "MiniMax-H3" || body.Duration != 5 || body.Resolution != "768P" || body.Ratio != "16:9" {
		t.Error("the MiniMax submission wire defaults changed")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	switch body.Content[0].Text {
	case "go-video-fixture":
		_, _ = io.WriteString(w, `{"task_id":"`+videoFixtureJob+`"}`)
	case "go-video-refused":
		w.WriteHeader(http.StatusTooManyRequests)
		_, _ = io.WriteString(w, `{"error":{"code":"fixture_denied","message":"`+videoErrorMessage+` `+videoFixtureKey+`"}}`)
	case "go-video-redirect":
		http.Redirect(w, r, "/go-unexpected-video-redirect", http.StatusTemporaryRedirect)
	default:
		t.Error("the MiniMax fixture received unexpected synthetic text")
		w.WriteHeader(http.StatusBadRequest)
	}
}
