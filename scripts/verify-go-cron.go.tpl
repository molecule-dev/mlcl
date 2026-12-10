package main

import (
	"context"
	"errors"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/cron"
)

func TestGeneratedCronProvider(t *testing.T) {
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-cron.sqlite"))
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated cron app")
		}
	})
	registry := application.Registry()
	var runs atomic.Int32
	ticked := make(chan struct{}, 1)
	id, err := cron.Schedule(t.Context(), registry, "go-cron-fixture", "*/1 * * * * *", func(context.Context) error {
		if runs.Add(1) > 1 {
			select {
			case ticked <- struct{}{}:
			default:
			}
		}
		return nil
	}, cron.Options{RunOnInit: true, NoOverlap: true})
	if err != nil || id == "" || runs.Load() == 0 {
		t.Fatalf("generated app could not initialize its schedule: %v", err)
	}
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	select {
	case <-ticked:
	case <-ctx.Done():
		t.Fatal("the generated cron provider produced no scheduled tick")
	}
	if err := cron.Pause(registry, id); err != nil {
		t.Fatal(err)
	}
	if jobs, err := cron.List(registry); err != nil || len(jobs) != 1 || jobs[0].Status != cron.Paused {
		t.Fatal("the generated cron provider did not persist its pause state")
	}
	if err := cron.RunNow(t.Context(), registry, id); err != nil {
		t.Fatalf("manual runs should work during a pause: %v", err)
	}
	if err := cron.Resume(registry, id); err != nil {
		t.Fatal(err)
	}
	if err := cron.Cancel(registry, id); err != nil {
		t.Fatal(err)
	}
	if err := cron.RunNow(t.Context(), registry, id); !errors.Is(err, cron.ErrNotFound) {
		t.Fatal("the canceled job remained registered")
	}
}
