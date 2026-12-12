package main

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/core/queue"
)

const (
	sqsProbePrefix  = "codex-test-go-mlcl-fixture-"
	sqsProbeQueue   = sqsProbePrefix + "jobs"
	sqsProbeMissing = sqsProbePrefix + "missing"
	sqsProbeForeign = sqsProbePrefix + "different-account"
	sqsProbeAccount = "111122223333"
	sqsProbeRegion  = "us-east-1"
	sqsProbeKey     = "go-mlcl-sqs-synthetic-key"
	sqsProbeSecret  = "go-mlcl-sqs-synthetic-signing-secret"
	sqsProbeBody    = `{"job":"go-mlcl-sqs-fixture"}`
	sqsProbeID      = "go-mlcl-sqs-message"
	sqsProbeReceipt = "go-mlcl-sqs-receipt"
)

func TestGeneratedSQS(t *testing.T) {
	mode := os.Getenv("GO_MLCL_SQS_TEST_MODE")
	if mode == "" {
		t.Skip("generated SQS verifier mode was not set")
	}
	fixture := &sqsProbeService{calls: make(map[string]int)}
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fixture.serve(t, w, r)
	}))
	t.Cleanup(stub.Close)
	setSQSProbeEnvironment(t, stub.URL)
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-mlcl-sqs.sqlite"))

	switch mode {
	case "memory":
		verifySQSProbeMemory(t)
		if fixture.count() != 0 {
			t.Fatal("memory queue wiring issued an SQS request")
		}
	case "sqs":
		verifySQSProbeConfiguration(t, fixture)
		verifySQSProbeDelivery(t, fixture)
	default:
		t.Fatal("unknown generated SQS verifier mode")
	}
}

func setSQSProbeEnvironment(t *testing.T, endpoint string) {
	t.Helper()
	settingsDir := t.TempDir()
	for _, key := range []string{"AWS_CONFIG_FILE", "AWS_SHARED_CREDENTIALS_FILE"} {
		path := filepath.Join(settingsDir, key)
		if err := os.WriteFile(path, nil, 0600); err != nil {
			t.Fatal("could not isolate the AWS SDK configuration fixture")
		}
		t.Setenv(key, path)
	}
	for _, key := range []string{
		"AWS_PROFILE", "AWS_DEFAULT_PROFILE", "AWS_DEFAULT_REGION", "AWS_SESSION_TOKEN", "AWS_SECURITY_TOKEN",
		"AWS_WEB_IDENTITY_TOKEN_FILE", "AWS_ROLE_ARN", "AWS_ROLE_SESSION_NAME", "AWS_ACCOUNT_ID", "AWS_CA_BUNDLE",
		"AWS_CONTAINER_CREDENTIALS_RELATIVE_URI", "AWS_CONTAINER_CREDENTIALS_FULL_URI",
		"AWS_CONTAINER_AUTHORIZATION_TOKEN", "AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE", "AWS_ENDPOINT_URL",
	} {
		t.Setenv(key, "")
	}
	t.Setenv("AWS_REGION", sqsProbeRegion)
	t.Setenv("AWS_ACCESS_KEY_ID", sqsProbeKey)
	t.Setenv("AWS_SECRET_ACCESS_KEY", sqsProbeSecret)
	t.Setenv("AWS_EC2_METADATA_DISABLED", "true")
	t.Setenv("AWS_USE_FIPS_ENDPOINT", "false")
	t.Setenv("AWS_USE_DUALSTACK_ENDPOINT", "false")
	// A fallback to the SDK endpoint stays local and hits a route the fixture rejects.
	t.Setenv("AWS_IGNORE_CONFIGURED_ENDPOINT_URLS", "false")
	t.Setenv("AWS_ENDPOINT_URL_SQS", endpoint+"/go-mlcl-sqs-unexpected-default")
	t.Setenv("HTTP_PROXY", endpoint)
	t.Setenv("HTTPS_PROXY", endpoint)
	t.Setenv("NO_PROXY", "localhost,127.0.0.1,::1")
	t.Setenv("SQS_ENDPOINT", endpoint)
	t.Setenv("QUEUE_SQS_ACCOUNT_ID", sqsProbeAccount)
	t.Setenv("QUEUE_SQS_PREFIX", sqsProbePrefix)
}

func verifySQSProbeConfiguration(t *testing.T, fixture *sqsProbeService) {
	t.Helper()
	for _, config := range []struct{ key, value string }{
		{"AWS_REGION", "not-a-region.invalid"},
		{"QUEUE_SQS_ACCOUNT_ID", ""}, {"QUEUE_SQS_ACCOUNT_ID", "go-invalid-account"},
		{"QUEUE_SQS_PREFIX", ""}, {"QUEUE_SQS_PREFIX", "codex-test-go-mlcl-no-delimiter"},
	} {
		t.Run(config.key, func(t *testing.T) {
			t.Setenv(config.key, config.value)
			application, err := newApplication(t.Context())
			if err == nil {
				_ = application.Close()
				t.Fatal("generated SQS app accepted invalid configuration")
			}
			message := err.Error()
			if !strings.Contains(message, config.key) || strings.Contains(message, sqsProbeKey) || strings.Contains(message, sqsProbeSecret) ||
				(config.value != "" && strings.Contains(message, config.value)) {
				t.Fatal("SQS startup did not report a value-free configuration diagnostic")
			}
			if fixture.count() != 0 {
				t.Fatal("invalid SQS configuration reached the broker")
			}
		})
	}
}

func verifySQSProbeDelivery(t *testing.T, fixture *sqsProbeService) {
	t.Helper()
	ctx, cancel := context.WithTimeout(t.Context(), 12*time.Second)
	defer cancel()
	application, err := newApplication(ctx)
	if err != nil {
		t.Fatal("configured SQS app did not start")
	}
	t.Cleanup(func() { _ = application.Close() })
	registry := application.Registry()
	source, err := queue.GetProvider(registry)
	if err != nil || fixture.count() != 0 {
		t.Fatal("SQS startup did not bind a provider without contacting the broker")
	}
	if _, err := source.Queue(ctx, "codex-test-go-mlcl-neighbor-jobs"); err == nil || fixture.count() != 0 {
		t.Fatal("SQS did not reject an out-of-scope queue before HTTP")
	}
	if _, err := source.Queue(ctx, sqsProbeMissing); err == nil {
		t.Fatal("a missing SQS queue was automatically created")
	}
	if _, err := source.Queue(ctx, sqsProbeForeign); err == nil {
		t.Fatal("SQS accepted a queue URL from the wrong account")
	}
	message := queue.Message{Body: json.RawMessage(sqsProbeBody), Attributes: map[string]any{"retry": true}}
	if id, err := queue.Send(ctx, registry, sqsProbeQueue, message); err != nil || id != sqsProbeID {
		t.Fatal("generated SQS app could not send its isolated message")
	}
	deliveries, err := queue.Receive(ctx, registry, sqsProbeQueue, queue.ReceiveOptions{Limit: 1, Wait: 2 * time.Second, Visibility: 5 * time.Second})
	if err != nil || len(deliveries) != 1 {
		t.Fatal("generated SQS app did not receive its isolated message")
	}
	delivery := deliveries[0]
	if delivery.Message().ID != sqsProbeID || string(delivery.Message().Body) != sqsProbeBody || delivery.Message().Attributes["retry"] != true ||
		delivery.ReceiveCount() != 1 || delivery.Receipt() != sqsProbeReceipt || delivery.SentAt().IsZero() || delivery.Ack(ctx) != nil {
		t.Fatal("SQS delivery did not preserve message metadata or acknowledge its own receipt")
	}
	fixture.mu.Lock()
	defer fixture.mu.Unlock()
	if fixture.calls["GetQueueUrl"] != 4 || fixture.calls["SendMessage"] != 1 || fixture.calls["ReceiveMessage"] != 1 ||
		fixture.calls["DeleteMessage"] != 1 || len(fixture.calls) != 4 || !fixture.acknowledged {
		t.Fatal("SQS fixture received unexpected broker operations")
	}
}

func verifySQSProbeMemory(t *testing.T) {
	t.Helper()
	t.Setenv("QUEUE_SQS_ACCOUNT_ID", "go-invalid-account")
	t.Setenv("QUEUE_SQS_PREFIX", "go-invalid-prefix")
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("memory app depended on SQS settings")
	}
	t.Cleanup(func() { _ = application.Close() })
	registry := application.Registry()
	source, err := queue.GetProvider(registry)
	provider, ok := source.(queue.Provider)
	if err != nil || !ok {
		t.Fatal("generated app did not restore its memory queue provider")
	}
	const name = "go-mlcl-sqs-memory"
	if _, err := provider.Create(t.Context(), name, queue.Options{}); err != nil {
		t.Fatal("could not create the application-local memory queue")
	}
	if _, err := queue.Send(t.Context(), registry, name, queue.Message{Body: json.RawMessage(sqsProbeBody)}); err != nil {
		t.Fatal("could not send to the application-local memory queue")
	}
	deliveries, err := queue.Receive(t.Context(), registry, name, queue.ReceiveOptions{Limit: 1, Visibility: 5 * time.Second})
	if err != nil || len(deliveries) != 1 || string(deliveries[0].Message().Body) != sqsProbeBody || deliveries[0].Ack(t.Context()) != nil {
		t.Fatal("memory delivery did not work after provider selection")
	}
}

type sqsProbeService struct {
	mu                 sync.Mutex
	calls              map[string]int
	sent, acknowledged bool
}

func (fixture *sqsProbeService) serve(t *testing.T, w http.ResponseWriter, r *http.Request) {
	fixture.mu.Lock()
	defer fixture.mu.Unlock()
	bad := func() {
		t.Error("SQS request did not match the isolated signed JSON protocol")
		w.WriteHeader(http.StatusBadRequest)
	}
	target := r.Header.Get("X-Amz-Target")
	action, valid := strings.CutPrefix(target, "AmazonSQS.")
	fixture.calls[action]++
	authorization := r.Header.Get("Authorization")
	if !valid || r.Method != http.MethodPost || r.URL.Path != "/" || r.URL.RawQuery != "" ||
		r.Header.Get("Content-Type") != "application/x-amz-json-1.0" || !strings.HasPrefix(authorization, "AWS4-HMAC-SHA256 ") ||
		!strings.Contains(authorization, "Credential="+sqsProbeKey+"/") || !strings.Contains(authorization, "/"+sqsProbeRegion+"/sqs/aws4_request") ||
		r.Header.Get("X-Amz-Security-Token") != "" {
		bad()
		return
	}
	var request struct {
		QueueName, QueueOwnerAWSAccountId, QueueUrl, MessageBody, ReceiptHandle string
		MaxNumberOfMessages, WaitTimeSeconds, VisibilityTimeout                 int
		MessageAttributes                                                       map[string]struct{ DataType, StringValue string }
	}
	if json.NewDecoder(r.Body).Decode(&request) != nil {
		bad()
		return
	}
	w.Header().Set("Content-Type", "application/x-amz-json-1.0")
	queueURL := "http://" + r.Host + "/" + sqsProbeAccount + "/" + sqsProbeQueue
	response := map[string]any{}
	switch action {
	case "GetQueueUrl":
		if request.QueueOwnerAWSAccountId != sqsProbeAccount {
			bad()
			return
		}
		switch request.QueueName {
		case sqsProbeQueue:
			response["QueueUrl"] = queueURL
		case sqsProbeMissing:
			w.WriteHeader(http.StatusBadRequest)
			response["__type"] = "com.amazonaws.sqs#QueueDoesNotExist"
		case sqsProbeForeign:
			response["QueueUrl"] = "http://" + r.Host + "/222233334444/" + sqsProbeForeign
		default:
			bad()
			return
		}
	case "SendMessage":
		attribute := request.MessageAttributes["retry"]
		if request.QueueUrl != queueURL || request.MessageBody != sqsProbeBody || attribute.DataType != "String.Boolean" || attribute.StringValue != "true" {
			bad()
			return
		}
		fixture.sent = true
		response["MessageId"] = sqsProbeID
	case "ReceiveMessage":
		if request.QueueUrl != queueURL || !fixture.sent || fixture.acknowledged || request.MaxNumberOfMessages != 1 ||
			request.WaitTimeSeconds != 2 || request.VisibilityTimeout != 5 {
			bad()
			return
		}
		response["Messages"] = []map[string]any{{"MessageId": sqsProbeID, "Body": sqsProbeBody, "ReceiptHandle": sqsProbeReceipt,
			"Attributes":        map[string]string{"ApproximateReceiveCount": "1", "SentTimestamp": "1750000000000"},
			"MessageAttributes": map[string]any{"retry": map[string]string{"DataType": "String.Boolean", "StringValue": "true"}},
		}}
	case "DeleteMessage":
		if request.QueueUrl != queueURL || request.ReceiptHandle != sqsProbeReceipt || !fixture.sent || fixture.acknowledged {
			bad()
			return
		}
		fixture.acknowledged = true
	default:
		bad()
		return
	}
	_ = json.NewEncoder(w).Encode(response)
}

func (fixture *sqsProbeService) count() int {
	fixture.mu.Lock()
	defer fixture.mu.Unlock()
	count := 0
	for _, calls := range fixture.calls {
		count += calls
	}
	return count
}
