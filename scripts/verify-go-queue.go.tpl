package main

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/bonds/queue/redis"
	"github.com/molecule-dev/molecule/go/core/queue"
	"github.com/molecule-dev/molecule/go/infrastructure/bond"
)

func TestGeneratedQueueDelivery(t *testing.T) {
	mode, namespace := os.Getenv("GO_MLCL_QUEUE_MODE"), os.Getenv("GO_MLCL_QUEUE_NAMESPACE")
	if !strings.HasPrefix(namespace, "go-mlcl-queue-") {
		t.Fatal("queue fixtures require an isolated go-mlcl-queue- namespace")
	}
	mainName, neighborName := namespace+".jobs", namespace+".jobs"
	if mode == "rabbitmq" {
		neighborName = namespace + "-neighbor.jobs"
	}
	main, provider := openQueueFixture(t, namespace)
	neighbor, neighborProvider := openQueueFixture(t, namespace+"-neighbor")
	primary := createOwnedQueue(t, provider, mainName)
	other := createOwnedQueue(t, neighborProvider, neighborName)
	if mode == "rabbitmq" {
		if _, err := provider.Queue(t.Context(), neighborName); err == nil {
			t.Fatal("the RabbitMQ queue scope accepted a neighboring app's queue")
		}
		names, err := provider.List(t.Context())
		if err != nil || !slices.Equal(names, []string{mainName}) {
			t.Fatal("RabbitMQ exposed a queue outside its application scope")
		}
	}
	ctx := t.Context()
	first := json.RawMessage(`{"job":"go-mlcl-primary"}`)
	second := json.RawMessage(`{"job":"go-mlcl-neighbor"}`)
	messageID, err := queue.Send(ctx, main, mainName, queue.Message{Body: first})
	if err != nil || messageID == "" {
		t.Fatal("could not send the primary fixture message")
	}
	if _, err := queue.Send(ctx, neighbor, neighborName, queue.Message{Body: second}); err != nil {
		t.Fatal("could not send the neighboring fixture message")
	}
	wait := queue.ReceiveOptions{Limit: 1, Wait: 2 * time.Second, Visibility: 5 * time.Second}
	delivery := receiveOwnedDelivery(t, main, mainName, wait, first)
	if delivery.Message().ID != messageID || delivery.Nack(ctx) != nil {
		t.Fatal("could not release the exact primary message for redelivery")
	}
	redelivered := receiveOwnedDelivery(t, main, mainName, wait, first)
	if redelivered.Message().ID != messageID || redelivered.Ack(ctx) != nil {
		t.Fatal("could not acknowledge the redelivered primary message")
	}
	if size, err := primary.Size(ctx); err != nil || size != 0 {
		t.Fatal("the primary queue did not drain after acknowledgement")
	}
	if size, err := other.Size(ctx); err != nil || size != 1 {
		t.Fatal("the neighboring app's queue changed during primary acknowledgement")
	}
	if err := receiveOwnedDelivery(t, neighbor, neighborName, wait, second).Ack(ctx); err != nil {
		t.Fatal("could not acknowledge the neighboring fixture message")
	}
	testQueueFixtureSubscription(t, main, mainName, first)
}

func TestGeneratedRemoteQueueRequiresConfiguration(t *testing.T) {
	var endpoint, scope string
	switch os.Getenv("GO_MLCL_QUEUE_MODE") {
	case "redis":
		endpoint, scope = "REDIS_URL", "QUEUE_REDIS_NAMESPACE"
	case "rabbitmq":
		endpoint, scope = "RABBITMQ_URL", "QUEUE_RABBITMQ_PREFIX"
	default:
		return
	}
	for _, config := range []struct{ key, value string }{{endpoint, ""}, {scope, ""}, {scope, "invalid..scope"}} {
		t.Run(config.key, func(t *testing.T) {
			t.Setenv(config.key, config.value)
			database := filepath.Join(t.TempDir(), "go-invalid-queue.sqlite")
			t.Setenv(databaseEnv, database)
			application, err := newApplication(t.Context())
			if application != nil {
				_ = application.Close()
				t.Fatal("invalid queue settings unexpectedly opened an application")
			}
			if err == nil || !strings.Contains(err.Error(), config.key) {
				t.Fatal("missing queue settings did not report a configuration diagnostic")
			}
			if _, err := os.Stat(database); !os.IsNotExist(err) {
				t.Fatal("invalid queue settings did not fail before opening SQLite")
			}
		})
	}
}

func openQueueFixture(t *testing.T, namespace string) (*bond.Registry, queue.Provider) {
	t.Helper()
	t.Setenv("QUEUE_REDIS_NAMESPACE", namespace)
	t.Setenv("QUEUE_RABBITMQ_PREFIX", namespace)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-queue.sqlite"))
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not start the generated SQLite queue app")
	}
	registry := application.Registry()
	bound, err := queue.GetProvider(registry)
	provider, ok := bound.(queue.Provider)
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the generated queue app")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		if ok && provider.Ping(ctx) == nil {
			t.Error("the bound queue provider remained open after application shutdown")
		}
	})
	if err != nil || !ok || provider.Ping(t.Context()) != nil {
		t.Fatal("the generated registry did not bind a ready queue provider")
	}
	if os.Getenv("QUEUE_REDIS_BULLMQ_NODE_DIR") != "" {
		if _, compatible := provider.(*redis.BullMQProvider); !compatible {
			t.Fatal("the generated registry did not bind the requested BullMQ provider")
		}
	}
	return registry, provider
}

func createOwnedQueue(t *testing.T, provider queue.Provider, name string) queue.Queue {
	t.Helper()
	result, err := provider.Create(t.Context(), name, queue.Options{})
	if err != nil {
		t.Fatal("could not create the owned fixture queue")
	}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := provider.Delete(ctx, name); err != nil {
			t.Error("could not delete the owned fixture queue")
		}
	})
	return result
}

func receiveOwnedDelivery(t *testing.T, registry *bond.Registry, name string, options queue.ReceiveOptions, expected json.RawMessage) queue.Delivery {
	t.Helper()
	messages, err := queue.Receive(t.Context(), registry, name, options)
	if err != nil || len(messages) != 1 || !slices.Equal(messages[0].Message().Body, expected) {
		t.Fatal("the selected queue did not return the expected scoped delivery")
	}
	return messages[0]
}

func testQueueFixtureSubscription(t *testing.T, registry *bond.Registry, name string, body json.RawMessage) {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 6*time.Second)
	defer cancel()
	if _, err := queue.Send(ctx, registry, name, queue.Message{Body: body}); err != nil {
		t.Fatal("could not send the subscriber fixture message")
	}
	received := make(chan string, 1)
	active, err := queue.Subscribe(ctx, registry, name, queue.ReceiveOptions{Wait: time.Second, Visibility: 5 * time.Second}, func(_ context.Context, delivery queue.Delivery) error {
		select {
		case received <- string(delivery.Message().Body):
		default:
		}
		return nil
	})
	if err != nil {
		t.Fatal("the selected queue did not start a subscriber")
	}
	defer active.Stop()
	select {
	case delivered := <-received:
		if delivered != string(body) {
			t.Fatal("the subscriber did not receive the scoped fixture message")
		}
	case <-active.Done:
		t.Fatal("the subscriber stopped before delivering the fixture message")
	case <-ctx.Done():
		t.Fatal("the subscriber did not receive the fixture message within its budget")
	}
	active.Stop()
	select {
	case <-active.Done:
	case <-ctx.Done():
		t.Fatal("the subscriber did not stop within its budget")
	}
}
