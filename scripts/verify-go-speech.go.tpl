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
	"slices"
	"strings"
	"sync/atomic"
	"testing"

	moleculespeech "github.com/molecule-dev/molecule/go/bonds/aispeech/molecule"
	"github.com/molecule-dev/molecule/go/core/aispeech"
)

const (
	moleculeSynthPath = "/api/v1/services/speech/synthesize"
	moleculeTransPath = "/api/v1/services/speech/transcribe"
	openAISynthPath   = "/v1/audio/speech"
	openAITransPath   = "/v1/audio/transcriptions"
	openAITranslate   = "/v1/audio/translations"
	fixtureAudio      = "go-audio"
	fixtureAudio64    = "Z28tYXVkaW8="
)

type speechRoundTrip func(*http.Request) (*http.Response, error)

func (trip speechRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return trip(r) }

type speechFixture struct {
	host, keyEnv, key string
	paths             []string
}

func TestGeneratedGoSpeech(t *testing.T) {
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "go-speech.sqlite"))
	t.Setenv("MOLECULE_API_KEY", "")
	t.Setenv("OPENAI_API_KEY", "")
	mode := os.Getenv("GO_MLCL_SPEECH_MODE")
	if mode == "whistle" {
		verifyGeneratedWhistle(t)
		return
	}
	if mode == "core" {
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("core-only speech could not start")
		}
		defer func() { _ = application.Close() }()
		if _, err := aispeech.RequireProvider(application.Registry()); !errors.Is(err, aispeech.ErrNotConfigured) {
			t.Fatal("core-only selection registered an unexpected speech provider")
		}
		return
	}
	fixtures := map[string]speechFixture{
		"molecule": {"api.molecule.dev", "MOLECULE_API_KEY", "mk_go-speech-fixture", []string{moleculeSynthPath, moleculeTransPath}},
		"openai":   {"api.openai.com", "OPENAI_API_KEY", "go-openai-speech-fixture", []string{openAISynthPath, openAITransPath, openAITranslate}},
	}
	fixture, ok := fixtures[mode]
	if !ok {
		t.Fatal("an explicit speech fixture mode is required")
	}
	calls := installSpeechFixture(t, fixture)
	for _, invalidKey := range []string{"", "go invalid speech key"} {
		t.Setenv(fixture.keyEnv, invalidKey)
		app, err := newApplication(t.Context())
		if app != nil {
			_ = app.Close()
		}
		if err == nil || !strings.Contains(err.Error(), "configure "+fixture.keyEnv) {
			t.Fatal("speech startup accepted a missing or invalid selected key")
		}
	}
	t.Setenv(fixture.keyEnv, fixture.key)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("the selected speech application could not start")
	}
	defer func() {
		if application.Close() != nil {
			t.Error("the generated speech application could not close")
		}
	}()
	provider, err := aispeech.RequireProvider(application.Registry())
	if err != nil || provider.Name() != mode || calls.Load() != 0 {
		t.Fatal("the selected speech provider was missing or contacted the service during startup")
	}
	synth, synthesis := provider.(aispeech.Synthesizer)
	trans, transcription := provider.(aispeech.Transcriber)
	translate, translation := provider.(aispeech.Translator)
	if !synthesis || !transcription || translation != (mode == "openai") {
		t.Fatal("the speech provider reported the wrong typed capabilities")
	}
	if _, err := synth.Synthesize(t.Context(), aispeech.Synthesis{}); err == nil {
		t.Fatal("speech accepted empty synthesis input")
	}
	if _, err := trans.Transcribe(t.Context(), aispeech.Transcription{}); err == nil || calls.Load() != 0 {
		t.Fatal("invalid speech input reached the wire")
	}
	if mode == "molecule" {
		_, err := synth.Synthesize(t.Context(), aispeech.Synthesis{Input: strings.Repeat("🌍", 2049)})
		var failure *moleculespeech.ServiceError
		if !errors.As(err, &failure) || failure.Status != http.StatusRequestEntityTooLarge || calls.Load() != 0 {
			t.Fatal("hosted speech failed to reject oversized Unicode input locally")
		}
	}
	audio, err := synth.Synthesize(t.Context(), aispeech.Synthesis{
		Input: "go-speech-input", ResponseFormat: "wav", Instructions: "go-speech-instructions",
	})
	if err != nil || string(audio.Audio) != fixtureAudio || audio.ContentType != "audio/wav" {
		t.Fatal("the generated application lost the speech audio output")
	}
	input := aispeech.AudioInput{Audio: audio.Audio, Filename: "go-speech.wav", Prompt: "go-speech-hint"}
	result, err := trans.Transcribe(t.Context(), aispeech.Transcription{
		AudioInput: input, Language: "en", TimestampGranularity: "both",
	})
	if err != nil || result.Text != "go-speech-transcript" || result.Language != "en" || len(result.Segments) != 1 || result.Segments[0].End != 1.25 {
		t.Fatal("the generated application lost transcript text or timing")
	}
	wantCalls := int32(4)
	if mode == "openai" {
		input.ResponseFormat = "text"
		out, err := translate.Translate(t.Context(), input)
		if err != nil || out.Text != "go-translated-speech" {
			t.Fatal("the OpenAI speech translation capability was miswired")
		}
		wantCalls++
	}
	_, err = synth.Synthesize(t.Context(), aispeech.Synthesis{Input: "go-speech-refusal"})
	if err == nil || strings.Contains(err.Error(), fixture.key) || strings.Contains(err.Error(), "go-private-speech-error") {
		t.Fatal("the speech provider lost or exposed a service refusal")
	}
	if mode == "molecule" {
		var failure *moleculespeech.ServiceError
		if !errors.As(err, &failure) || failure.Status != http.StatusPaymentRequired || failure.ErrorKey != "broker.error.budgetExceeded" {
			t.Fatal("the hosted speech refusal lost its stable status or key")
		}
	} else if !strings.Contains(err.Error(), "HTTP 401") {
		t.Fatal("the OpenAI speech refusal lost its safe HTTP status")
	}
	_, err = synth.Synthesize(t.Context(), aispeech.Synthesis{Input: "go-speech-redirect"})
	if err == nil || !strings.Contains(err.Error(), "HTTP 307") || calls.Load() != wantCalls {
		t.Fatal("the generated speech provider failed to refuse a redirect")
	}
}

func verifyGeneratedWhistle(t *testing.T) {
	t.Helper()
	t.Run("missing engine", func(t *testing.T) {
		t.Setenv("NEEDLE_ENGINE_PATH", "")
		application, err := newApplication(t.Context())
		if application != nil {
			_ = application.Close()
		}
		if err == nil || !strings.Contains(err.Error(), "configure valid local Whistle") {
			t.Fatal("the scaffold did not require local Whistle files")
		}
	})
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("the generated offline speech application could not start")
	}
	t.Cleanup(func() {
		if application.Close() != nil {
			t.Error("the generated offline speech application could not close")
		}
	})
	provider, err := aispeech.RequireProvider(application.Registry())
	if err != nil || provider.Name() != "whistle" {
		t.Fatal("the generated API did not bind Whistle")
	}
	transcriber, batch := provider.(aispeech.Transcriber)
	stream, streaming := provider.(aispeech.StreamingTranscriber)
	_, synthesis := provider.(aispeech.Synthesizer)
	if !batch || !streaming || !stream.AppendOnly() || synthesis {
		t.Fatal("Whistle did not expose the expected transcription capabilities")
	}
	if audio := os.Getenv("GO_MLCL_WHISTLE_AUDIO"); audio != "" {
		wav, err := os.ReadFile(audio)
		if err != nil {
			t.Fatal("could not read the generated Whistle audio fixture")
		}
		result, err := transcriber.Transcribe(t.Context(), aispeech.Transcription{
			AudioInput: aispeech.AudioInput{Audio: wav}, Language: "en", TimestampGranularity: "word",
		})
		if err != nil || result.Text != "The little red fox jumps over the lazy dog." || len(result.Words) != 9 {
			t.Fatal("the generated application could not transcribe through the local Whistle worker")
		}
	}
}

func installSpeechFixture(t *testing.T, fixture speechFixture) *atomic.Int32 {
	t.Helper()
	var calls atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		if r.Method != http.MethodPost || r.Header.Get("Authorization") != "Bearer "+fixture.key {
			t.Error("the speech request omitted its scoped authorization")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		switch r.URL.Path {
		case moleculeSynthPath, openAISynthPath:
			serveSpeechSynthesis(t, w, r, fixture.key)
		case moleculeTransPath:
			var payload map[string]any
			if json.NewDecoder(r.Body).Decode(&payload) != nil || payload["audio"] != fixtureAudio64 ||
				payload["filename"] != "go-speech.wav" || payload["language"] != "en" ||
				payload["prompt"] != "go-speech-hint" || payload["timestampGranularity"] != nil {
				t.Error("the hosted speech transcription JSON changed")
			}
			serveSpeechTranscript(w)
		case openAITransPath, openAITranslate:
			serveOpenAISpeechText(t, w, r)
		default:
			t.Error("the speech fixture received an unexpected path")
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(server.Close)
	// Alternate ambient endpoints must never carry either selected provider's key.
	t.Setenv("MOLECULE_SERVICES_URL", server.URL+"/go-untrusted-speech")
	t.Setenv("OPENAI_BASE_URL", server.URL+"/go-untrusted-speech")
	loopback, err := url.Parse(server.URL)
	if err != nil {
		t.Fatal("could not parse the speech fixture URL")
	}
	transport := new(http.Transport)
	t.Cleanup(transport.CloseIdleConnections)
	previous := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = previous })
	http.DefaultTransport = speechRoundTrip(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || request.URL.Host != fixture.host || request.URL.User != nil ||
			request.URL.RawQuery != "" || !slices.Contains(fixture.paths, request.URL.EscapedPath()) {
			t.Error("the speech fixture blocked an unexpected outbound request")
			return nil, errors.New("unexpected speech fixture request")
		}
		routed := request.Clone(request.Context())
		routed.URL.Scheme, routed.URL.Host = loopback.Scheme, loopback.Host
		return transport.RoundTrip(routed)
	})
	return &calls
}

func serveSpeechSynthesis(t *testing.T, w http.ResponseWriter, r *http.Request, fixtureKey string) {
	var body map[string]any
	if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") || json.NewDecoder(r.Body).Decode(&body) != nil {
		t.Error("the speech synthesis request omitted JSON")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	molecule := r.URL.Path == moleculeSynthPath
	switch body["input"] {
	case "go-speech-input":
		if body["model"] != "tts-1" || body["voice"] != "alloy" {
			t.Error("the provider changed its default voice or speech model")
		}
		if molecule {
			if body["responseFormat"] != "wav" || body["instructions"] != nil {
				t.Error("the hosted speech synthesis JSON changed")
			}
			w.Header().Set("Content-Type", "application/json")
			_, _ = io.WriteString(w, `{"audio":"`+fixtureAudio64+`","contentType":"audio/wav"}`)
			return
		}
		if body["response_format"] != "wav" || body["speed"] != float64(1) || body["instructions"] != "go-speech-instructions" {
			t.Error("the OpenAI speech synthesis JSON changed")
		}
		w.Header().Set("Content-Type", "audio/wav")
		_, _ = io.WriteString(w, fixtureAudio)
	case "go-speech-refusal":
		status := http.StatusUnauthorized
		if molecule {
			status = http.StatusPaymentRequired
		}
		w.WriteHeader(status)
		_, _ = io.WriteString(w, `{"errorKey":"broker.error.budgetExceeded","error":"go-private-speech-error `+fixtureKey+`"}`)
	case "go-speech-redirect":
		http.Redirect(w, r, "/go-unexpected-speech-redirect", http.StatusTemporaryRedirect)
	default:
		t.Error("the speech fixture received unexpected synthetic text")
		w.WriteHeader(http.StatusBadRequest)
	}
}

func serveSpeechTranscript(w http.ResponseWriter) {
	w.Header().Set("Content-Type", "application/json")
	_, _ = io.WriteString(w, `{"text":"go-speech-transcript","language":"en","segments":[{"text":"go-speech-transcript","start":0,"end":1.25}]}`)
}

func serveOpenAISpeechText(t *testing.T, w http.ResponseWriter, r *http.Request) {
	if err := r.ParseMultipartForm(1 << 16); err != nil {
		t.Error("OpenAI speech did not send multipart audio")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	defer func() { _ = r.MultipartForm.RemoveAll() }()
	file, header, err := r.FormFile("file")
	if err != nil {
		t.Error("OpenAI speech omitted its audio file")
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	defer file.Close()
	audio, err := io.ReadAll(io.LimitReader(file, 64))
	if err != nil || string(audio) != fixtureAudio || header.Filename != "go-speech.wav" ||
		r.FormValue("model") != "whisper-1" || r.FormValue("prompt") != "go-speech-hint" {
		t.Error("OpenAI speech changed the multipart audio or model options")
	}
	if r.URL.Path == openAITranslate {
		if r.FormValue("response_format") != "text" || r.FormValue("language") != "" {
			t.Error("OpenAI speech changed its translation fields")
		}
		_, _ = io.WriteString(w, "go-translated-speech")
		return
	}
	if r.FormValue("language") != "en" || r.FormValue("response_format") != "verbose_json" ||
		!slices.Equal(r.MultipartForm.Value["timestamp_granularities[]"], []string{"word", "segment"}) {
		t.Error("OpenAI speech changed transcription language or timing options")
	}
	serveSpeechTranscript(w)
}
