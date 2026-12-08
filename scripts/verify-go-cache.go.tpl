package main

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/bradfitz/gomemcache/memcache"
	"github.com/redis/go-redis/v9"

	"github.com/molecule-dev/molecule/go/core/cache"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

const cacheFixtureKey = "go-mlcl-cache-key"

func TestGeneratedCache(t *testing.T) {
	mode := os.Getenv("GO_MLCL_CACHE_MODE")
	namespace := os.Getenv("CACHE_NAMESPACE")
	if mode != "memory" && !strings.HasPrefix(namespace, "go-mlcl-cache-") {
		t.Fatal("cache fixture requires an isolated go-mlcl-cache- namespace")
	}
	ctx := t.Context()
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-cache-primary.sqlite"))
	primary := newCacheFixtureApp(t, mode, namespace)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-cache-neighbor.sqlite"))
	neighbor := newCacheFixtureApp(t, mode, namespace+"-neighbor")
	writeCacheFixtureValue(t, neighbor, "neighbor")
	assertCacheFixtureValue(t, primary, "", false)
	writeCacheFixtureValue(t, primary, "original")
	assertCacheFixtureValue(t, primary, "original", true)
	writeCacheFixtureValue(t, primary, "updated")
	assertCacheFixtureValue(t, primary, "updated", true)
	if found, err := cache.Has(ctx, primary, cacheFixtureKey); err != nil || !found {
		t.Fatal("the updated cache key is missing")
	}
	if removed, err := cache.Delete(ctx, primary, cacheFixtureKey); err != nil || !removed {
		t.Fatal("the selected cache did not delete the scoped key")
	}
	assertCacheFixtureValue(t, primary, "", false)
	assertCacheFixtureValue(t, neighbor, "neighbor", true)
	if removed, err := cache.Delete(ctx, neighbor, cacheFixtureKey); err != nil || !removed {
		t.Fatal("the fixture could not delete its neighboring key")
	}
}

func TestGeneratedRemoteCacheRequiresConfiguration(t *testing.T) {
	var endpoint string
	switch os.Getenv("GO_MLCL_CACHE_MODE") {
	case "redis":
		endpoint = "REDIS_URL"
	case "memcached":
		endpoint = "MEMCACHED_SERVERS"
	default:
		return
	}
	for _, key := range []string{"CACHE_NAMESPACE", endpoint} {
		t.Run(key, func(t *testing.T) {
			t.Setenv(key, "")
			application, err := newApplication(t.Context())
			if application != nil {
				_ = application.Close()
				t.Fatal("the remote cache started without its required setting")
			}
			if err == nil || !strings.Contains(err.Error(), key) {
				t.Fatal("the missing cache setting did not produce a configuration error")
			}
		})
	}
}

func newCacheFixtureApp(t *testing.T, mode, namespace string) *bond.Registry {
	t.Helper()
	t.Setenv("CACHE_NAMESPACE", namespace)
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("the generated app could not start with its selected cache")
	}
	registry := application.Registry()
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if _, err := cache.Delete(ctx, registry, cacheFixtureKey); err != nil {
			t.Error("could not remove the fixture cache key")
		}
		if err := application.Close(); err != nil {
			t.Error("could not close the generated application")
		}
		cleanCacheFixtureNamespace(t, ctx, mode, namespace)
	})
	store, err := cache.GetProvider(registry)
	provider, ok := store.(cache.Provider)
	if err != nil || !ok || provider.Ping(t.Context()) != nil {
		t.Fatal("the generated app registry has no ready, typed cache provider")
	}
	return registry
}

func writeCacheFixtureValue(t *testing.T, registry *bond.Registry, value string) {
	t.Helper()
	if err := cache.Set(t.Context(), registry, cacheFixtureKey, value, cache.Options{TTL: time.Minute}); err != nil {
		t.Fatal("could not write the fixture cache value")
	}
}

func assertCacheFixtureValue(t *testing.T, registry *bond.Registry, value string, expected bool) {
	t.Helper()
	result, found, err := cache.Get[string](t.Context(), registry, cacheFixtureKey)
	if err != nil || found != expected || result != value {
		t.Fatal("unexpected scoped cache read")
	}
}

// The live provider keeps one namespace generation marker with no TTL. Remove
// only the exact marker owned by this fixture, after deleting the fixture key.
func cleanCacheFixtureNamespace(t *testing.T, ctx context.Context, mode, namespace string) {
	t.Helper()
	marker := namespace + ":generation"
	switch mode {
	case "memory":
		return
	case "redis":
		options, err := redis.ParseURL(os.Getenv("REDIS_URL"))
		if err != nil {
			t.Error("could not configure Redis fixture cleanup")
			return
		}
		options.ContextTimeoutEnabled = true
		client := redis.NewClient(options)
		defer client.Close()
		if removed, err := client.Del(ctx, marker).Result(); err != nil || removed != 1 {
			t.Error("could not remove the owned Redis namespace marker")
		}
	case "memcached":
		client := memcache.New(strings.Split(os.Getenv("MEMCACHED_SERVERS"), ",")...)
		client.Timeout = time.Second
		defer client.Close()
		if err := client.Delete(marker); err != nil {
			if errors.Is(err, memcache.ErrCacheMiss) {
				t.Error("the Memcached fixture namespace marker was never created")
			} else {
				t.Error("could not remove the owned Memcached namespace marker")
			}
		}
	default:
		t.Error("the cache fixture has an unknown provider")
	}
}
