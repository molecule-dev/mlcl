package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
)

func TestScaffoldRealtimeTransport(t *testing.T) {
	route := os.Getenv("GO_SCAFFOLD_REALTIME_ROUTE")
	if route == "" {
		t.Skip("select the scaffold's installed realtime transport")
	}
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-scaffold-realtime.sqlite"))
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer application.Close()
	if _, err := application.Realtime().GetProvider(); err != nil {
		t.Fatal("the selected transport was not registered")
	}
	server := httptest.NewServer(application)
	defer server.Close()
	ctx, cancel := context.WithTimeout(t.Context(), 8*time.Second)
	defer cancel()
	request := func(method, path, body, token string, status int) *http.Response {
		t.Helper()
		req, err := http.NewRequestWithContext(ctx, method, server.URL+path, strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		if body != "" {
			contentType := "text/plain; charset=UTF-8"
			if path == "/api/users" {
				contentType = "application/json"
			}
			req.Header.Set("Content-Type", contentType)
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		response, err := server.Client().Do(req)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = response.Body.Close() })
		if response.StatusCode != status {
			t.Fatalf("%s %s returned HTTP %d, want %d", method, path, response.StatusCode, status)
		}
		return response
	}
	request(http.MethodGet, "/health/ready", "", "", http.StatusOK).Body.Close()
	response := request(http.MethodPost, "/api/users",
		`{"username":"go-scaffold-realtime","password":"`+rand.Text()+`"}`, "", http.StatusCreated)
	var session struct{ AccessToken string }
	if err := json.NewDecoder(response.Body).Decode(&session); err != nil || session.AccessToken == "" {
		t.Fatal("signup did not create an active session")
	}
	response.Body.Close()
	for _, candidate := range []string{"/sse", "/ws", "/socket.io"} {
		if candidate != route {
			request(http.MethodGet, candidate, "", "", http.StatusNotFound).Body.Close()
		}
	}
	switch route {
	case "/sse":
		request(http.MethodGet, route, "", "", http.StatusUnauthorized).Body.Close()
		stream := request(http.MethodGet, route, "", session.AccessToken, http.StatusOK)
		defer stream.Body.Close()
		line, err := bufio.NewReader(stream.Body).ReadString('\n')
		if err != nil || strings.TrimSpace(line) != "event: connected" {
			t.Fatal("the authorized SSE stream did not emit its connected event")
		}
	case "/ws":
		request(http.MethodGet, route, "", "", http.StatusUnauthorized).Body.Close()
		address := "ws" + strings.TrimPrefix(server.URL, "http") + route
		headers := http.Header{"Authorization": {"Bearer " + session.AccessToken}}
		conn, _, err := websocket.Dial(ctx, address, &websocket.DialOptions{HTTPHeader: headers})
		if err != nil {
			t.Fatal("the authorized websocket did not upgrade")
		}
		conn.CloseNow()
	case "/socket.io":
		const endpoint = "/socket.io/?EIO=4&transport=polling"
		request(http.MethodGet, endpoint, "", "", http.StatusUnauthorized).Body.Close()
		open := request(http.MethodGet, endpoint, "", session.AccessToken, http.StatusOK)
		payload, err := io.ReadAll(open.Body)
		open.Body.Close()
		var engine struct{ SID string }
		if err != nil || len(payload) < 2 || payload[0] != '0' || json.Unmarshal(payload[1:], &engine) != nil || engine.SID == "" {
			t.Fatal("the Socket.IO transport did not establish its Engine.IO connection")
		}
		poll := endpoint + "&sid=" + url.QueryEscape(engine.SID)
		request(http.MethodPost, poll, "40", session.AccessToken, http.StatusOK).Body.Close()
		namespace := request(http.MethodGet, poll, "", session.AccessToken, http.StatusOK)
		message, err := io.ReadAll(namespace.Body)
		namespace.Body.Close()
		if err != nil || !strings.HasPrefix(string(message), `40{"sid":`) {
			t.Fatal("the authenticated Socket.IO namespace did not connect")
		}
	default:
		t.Fatal("unrecognized realtime fixture route")
	}
}
