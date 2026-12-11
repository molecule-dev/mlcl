package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/molecule-dev/molecule/go/core/videorooms"
)

func TestGeneratedVideoRoomProvider(t *testing.T) {
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "go-rooms.sqlite"))
	t.Setenv("SECURE_COOKIES", "false")
	t.Setenv("PARTITIONED_COOKIES", "false")
	mode := os.Getenv("GO_MLCL_ROOM_MODE")
	switch mode {
	case "daily":
		key := os.Getenv("DAILY_CO_API_KEY")
		t.Setenv("DAILY_CO_API_KEY", "")
		if application, err := newApplication(t.Context()); err == nil {
			_ = application.Close()
			t.Fatal("Daily initialized without its server-side key")
		}
		t.Setenv("DAILY_CO_API_KEY", key)
		application, err := newApplication(t.Context())
		if err != nil {
			t.Fatal("could not initialize the generated Daily application")
		}
		defer application.Close()
		provider, err := videorooms.GetProvider(application.Registry())
		if err != nil || fmt.Sprint(provider) != "Daily.co video rooms provider" {
			t.Fatal("the generated application did not register Daily as its video room bond")
		}
	case "livekit":
		verifyGeneratedLiveKitRoom(t)
	default:
		t.Fatal("choose the generated Daily or LiveKit fixture")
	}
}

func verifyGeneratedLiveKitRoom(t *testing.T) {
	t.Helper()
	t.Setenv("LIVEKIT_URL", "http://go-room.example.test")
	if application, err := newApplication(t.Context()); err == nil {
		_ = application.Close()
		t.Fatal("LiveKit accepted cleartext for a remote server")
	}
	const name = "go-mlcl-private-room"
	var active atomic.Bool
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, request *http.Request) {
		if request.Method != http.MethodPost || !strings.HasPrefix(request.Header.Get("Authorization"), "Bearer ") {
			t.Error("the generated LiveKit call lacked authenticated Twirp semantics")
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		var payload struct {
			Name  string
			Names []string
			Room  string
		}
		if err := json.NewDecoder(request.Body).Decode(&payload); err != nil {
			t.Error("the generated LiveKit request did not send JSON")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		switch request.URL.Path {
		case "/twirp/livekit.RoomService/CreateRoom":
			if payload.Name != name {
				t.Error("the fixture tried to create an unscoped room")
			}
			active.Store(true)
			_, _ = io.WriteString(w, `{"name":"go-mlcl-private-room"}`)
		case "/twirp/livekit.RoomService/ListRooms":
			if len(payload.Names) != 1 || payload.Names[0] != name {
				t.Error("the fixture tried to read rooms outside its scope")
			}
			if active.Load() {
				_, _ = io.WriteString(w, `{"rooms":[{"name":"go-mlcl-private-room"}]}`)
			} else {
				_, _ = io.WriteString(w, `{"rooms":[]}`)
			}
		case "/twirp/livekit.RoomService/DeleteRoom":
			if payload.Room != name {
				t.Error("the fixture tried to remove an unscoped room")
			}
			active.Store(false)
			_, _ = io.WriteString(w, `{}`)
		default:
			t.Error("the generated provider called an unexpected endpoint")
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer server.Close()
	t.Setenv("LIVEKIT_URL", server.URL)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not initialize the generated LiveKit application")
	}
	defer application.Close()
	rooms := videorooms.NewService(application.Registry())
	created, err := rooms.CreateRoom(t.Context(), videorooms.CreateOptions{Name: name})
	if err != nil || created.Privacy != videorooms.Private || created.Token == "" || !strings.HasPrefix(created.URL, "ws://127.0.0.1:") {
		t.Fatal("the generated service did not create a scoped private room with a join token")
	}
	if room, err := rooms.GetRoom(t.Context(), name); err != nil || room.Name != name {
		t.Fatal("the generated service did not retrieve the scoped room")
	}
	if err := rooms.DeleteRoom(t.Context(), name); err != nil {
		t.Fatal("the generated service did not delete the scoped room")
	}
	if _, err := rooms.GetRoom(t.Context(), name); !errors.Is(err, videorooms.ErrNotFound) {
		t.Fatal("the generated service retained a deleted room")
	}
}
