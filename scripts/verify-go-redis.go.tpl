package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	redis "github.com/redis/go-redis/v9"

	"github.com/molecule-dev/molecule/go/core/ratelimit"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

func TestScaffoldRedisLifecycle(t *testing.T) {
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "go-redis-lifecycle.sqlite"))
	settings, err := redis.ParseURL(os.Getenv("REDIS_URL"))
	if err != nil || !strings.HasPrefix(settings.ClientName, "go-") {
		t.Fatal("the Redis lifecycle fixture requires its own go- client name")
	}
	name := settings.ClientName
	settings.ClientName += "-observer"
	observer := redis.NewClient(settings)
	t.Cleanup(func() {
		if err := observer.Close(); err != nil {
			t.Error("could not close the Redis observer")
		}
	})
	connected := func() bool {
		t.Helper()
		list, err := observer.ClientList(t.Context()).Result()
		if err != nil {
			t.Fatal("the Redis lifecycle fixture requires CLIENT LIST")
		}
		for _, field := range strings.Fields(list) {
			if field == "name="+name {
				return true
			}
		}
		return false
	}
	assertClosed := func() {
		t.Helper()
		for range 25 {
			if !connected() {
				return
			}
			time.Sleep(20 * time.Millisecond)
		}
		t.Fatal("the generated app left its Redis connection open")
	}

	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	closed := false
	t.Cleanup(func() {
		if !closed {
			if err := application.Close(); err != nil {
				t.Error("could not close the Redis scaffold")
			}
		}
	})
	if !connected() {
		t.Fatal("the selected Redis provider did not open its named connection")
	}
	provider, err := bond.Require[ratelimit.Provider](application.Registry(), ratelimit.Category)
	if err != nil {
		t.Fatal("the generated app did not register a rate limiter")
	}
	const key = "go-scaffold-redis"
	if result, err := provider.Consume(t.Context(), key, 1, ratelimit.Override{}); err != nil || !result.Allowed || result.Degraded {
		t.Fatal("the Redis limiter could not admit the isolated request")
	}
	if err := provider.Reset(t.Context(), key); err != nil {
		t.Fatal("could not remove the isolated Redis rate limit key")
	}
	if err := application.Close(); err != nil {
		t.Fatal("could not close the Redis scaffold")
	}
	closed = true
	assertClosed()
	if result, err := provider.Check(t.Context(), key); err != nil || result.Allowed || !result.Degraded {
		t.Fatal("the Redis limiter did not fail closed after losing its connection")
	}

	// An existing directory cannot be opened as the SQLite database file.
	// The limiter opens before the database, so this exercises downstream cleanup.
	t.Setenv("DATABASE_PATH", t.TempDir())
	if application, err = newApplication(t.Context()); err == nil || !strings.Contains(err.Error(), "could not open the database") {
		if application != nil {
			if err := application.Close(); err != nil {
				t.Error("could not close the unexpectedly started Redis scaffold")
			}
		}
		t.Fatal("expected the database startup to fail after opening Redis")
	}
	assertClosed()
}
