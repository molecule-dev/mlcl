package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/app"
	"github.com/molecule-dev/molecule/go/core/payments"
)

type goPaymentTransport func(*http.Request) (*http.Response, error)

func (roundTrip goPaymentTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return roundTrip(request)
}

type goPaymentSetup struct {
	ID           string
	CustomerID   string
	ClientSecret string
	Provider     string
}

func goPaymentRequest(t *testing.T, service *app.Application, status int, method, path, token, body, signature string) *httptest.ResponseRecorder {
	t.Helper()
	request := httptest.NewRequestWithContext(t.Context(), method, path, strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}
	if signature != "" {
		request.Header.Set("Stripe-Signature", signature)
	}
	reply := httptest.NewRecorder()
	service.ServeHTTP(reply, request)
	if reply.Code != status {
		t.Fatalf("payment fixture %s returned status %d, expected %d", path, reply.Code, status)
	}
	return reply
}

func goPaymentAccount(t *testing.T, service *app.Application, name string) string {
	t.Helper()
	token, _ := goPaymentIdentity(t, service, name)
	return token
}

func goPaymentIdentity(t *testing.T, service *app.Application, name string) (string, string) {
	t.Helper()
	body := fmt.Sprintf(`{"username":%q,"password":"go-payment-fixture-passphrase"}`, name)
	reply := goPaymentRequest(t, service, http.StatusCreated, http.MethodPost, "/api/users", "", body, "")
	var session struct {
		AccessToken string
		Props       struct{ ID string }
	}
	if err := json.Unmarshal(reply.Body.Bytes(), &session); err != nil || session.AccessToken == "" || session.Props.ID == "" {
		t.Fatal("payment fixture user did not authenticate")
	}
	return session.AccessToken, session.Props.ID
}

func goRequirePaymentSetup(t *testing.T, service *app.Application, owner string) goPaymentSetup {
	t.Helper()
	reply := goPaymentRequest(t, service, http.StatusCreated, http.MethodPost, "/api/me/payment-methods/setup-intent", owner, "", "")
	var setup goPaymentSetup
	if err := json.Unmarshal(reply.Body.Bytes(), &setup); err != nil || setup.ID == "" || setup.CustomerID == "" || setup.ClientSecret == "" ||
		setup.Provider != "stripe" || reply.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("payment fixture setup response did not match the owner-scoped contract")
	}
	return setup
}

func goPaymentStart(t *testing.T) *app.Application {
	t.Helper()
	service, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("the generated application could not start the selected payment provider")
	}
	t.Cleanup(func() { _ = service.Close() })
	return service
}

func goPaymentRejectStartup(t *testing.T, marker string) {
	t.Helper()
	service, err := newApplication(t.Context())
	if err == nil {
		_ = service.Close()
		t.Fatal("payment fixture unexpectedly started with invalid configuration")
	}
	if !strings.Contains(err.Error(), marker) {
		t.Fatal("payment startup did not report the expected configuration field")
	}
}

func goPaymentSignature(body, secret string, now time.Time) string {
	timestamp := fmt.Sprint(now.Unix())
	digest := hmac.New(sha256.New, []byte(secret))
	_, _ = digest.Write([]byte(timestamp + "." + body))
	return "t=" + timestamp + ",v1=" + hex.EncodeToString(digest.Sum(nil))
}

func TestGeneratedGoPayments(t *testing.T) {
	databasePath := filepath.Join(t.TempDir(), "go-payment-fixture.sqlite")
	t.Setenv(databaseEnv, databasePath)
	t.Setenv("NODE_ENV", "development")
	t.Setenv("HOST", "127.0.0.1")
	switch os.Getenv("GO_MLCL_PAYMENT_MODE") {
	case "stripe":
		goStripeContract(t)
	case "capture":
		goCaptureContract(t, databasePath)
	case "revenuecat":
		goRevenueCatContract(t)
	default:
		t.Fatal("payment fixture mode was not selected")
	}
}

func goRevenueCatContract(t *testing.T) {
	const key = "go-revenuecat-fixture-key"
	const notificationToken = "go-revenuecat-fixture-notification"
	const webhookKey = "go-revenuecat-fixture-signing"
	t.Setenv("REVENUECAT_SECRET_API_KEY", "")
	goPaymentRejectStartup(t, "REVENUECAT_SECRET_API_KEY")
	t.Setenv("REVENUECAT_SECRET_API_KEY", key)
	t.Setenv("REVENUECAT_WEBHOOK_AUTHORIZATION", "")
	t.Setenv("REVENUECAT_WEBHOOK_SIGNING_SECRET", "")
	goPaymentRejectStartup(t, "REVENUECAT_WEBHOOK_AUTHORIZATION")
	t.Setenv("REVENUECAT_WEBHOOK_AUTHORIZATION", "Bearer "+notificationToken)
	t.Setenv("REVENUECAT_WEBHOOK_SIGNING_SECRET", webhookKey)
	t.Setenv("REVENUECAT_BASE_URL", "http://127.0.0.1:1")

	var queries atomic.Int32
	var subscriber atomic.Value
	subscriber.Store("")
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, request *http.Request) {
		id := subscriber.Load().(string)
		queries.Add(1)
		if id == "" || request.Method != http.MethodGet || request.URL.EscapedPath() != "/v1/subscribers/"+url.PathEscape(id) ||
			request.Header.Get("Authorization") != "Bearer "+key {
			t.Error("RevenueCat fixture received an unexpected subscriber lookup")
			w.WriteHeader(http.StatusForbidden)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = fmt.Fprintf(w, `{"subscriber":{"original_app_user_id":%q,"entitlements":{"go-entitlement":{"product_identifier":"go-product"}},"subscriptions":{"go-product":{"store_transaction_id":"go-revenuecat-transaction","expires_date":%q}}}}`,
			id, time.Now().AddDate(0, 0, 7).UTC().Format(time.RFC3339))
	}))
	t.Cleanup(stub.Close)
	local, err := url.Parse(stub.URL)
	if err != nil || local.Hostname() != "127.0.0.1" {
		t.Fatal("RevenueCat fixture was not isolated to IPv4 loopback")
	}
	transport := &http.Transport{}
	t.Cleanup(transport.CloseIdleConnections)
	previous := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = previous })
	http.DefaultTransport = goPaymentTransport(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || request.URL.Host != "api.revenuecat.com" || request.URL.User != nil {
			return nil, errors.New("payment fixture blocks outbound traffic outside the RevenueCat authority")
		}
		outbound := request.Clone(request.Context())
		outbound.URL.Scheme, outbound.URL.Host = local.Scheme, local.Host
		outbound.Host = local.Host
		return transport.RoundTrip(outbound)
	})
	service, err := newApplication(t.Context(), func(_ context.Context, config *app.Config) error {
		config.BillingPlans = []payments.Plan{{Key: "go-premium", Platform: "revenuecat", ProductID: "go-entitlement"}}
		return nil
	})
	if err != nil {
		t.Fatal("the generated RevenueCat application could not start")
	}
	t.Cleanup(func() { _ = service.Close() })
	if len(service.Secrets().Definitions([]string{"REVENUECAT_SECRET_API_KEY", "REVENUECAT_WEBHOOK_AUTHORIZATION", "REVENUECAT_WEBHOOK_SIGNING_SECRET"})) != 3 {
		t.Fatal("the application did not register all RevenueCat credential declarations")
	}
	owner, ownerID := goPaymentIdentity(t, service, "go-revenuecat-owner")
	other, otherID := goPaymentIdentity(t, service, "go-revenuecat-other")
	subscriber.Store(ownerID)
	payload := fmt.Sprintf(`{"receipt":%q,"planKey":"go-premium"}`, ownerID)
	goPaymentRequest(t, service, http.StatusBadRequest, http.MethodPost, "/api/users/"+otherID+"/verify-payment/revenuecat", other, payload, "")
	if queries.Load() != 0 {
		t.Fatal("RevenueCat was queried for a purchase belonging to a different account")
	}
	reply := goPaymentRequest(t, service, http.StatusOK, http.MethodPost, "/api/users/"+ownerID+"/verify-payment/revenuecat", owner, payload, "")
	if queries.Load() != 1 || !strings.Contains(reply.Body.String(), `"planKey":"go-premium"`) {
		t.Fatal("the buyer did not receive the correct verified plan")
	}
	callback := "/api/users/payment-notification/revenuecat"
	body := `{"event":{"type":"TEST"}}`
	goPaymentRequest(t, service, http.StatusBadRequest, http.MethodPost, callback, notificationToken, body, "")
	request := httptest.NewRequestWithContext(t.Context(), http.MethodPost, callback, strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Authorization", "Bearer "+notificationToken)
	request.Header.Set("X-Revenuecat-Webhook-Signature", goPaymentSignature(body, webhookKey, time.Now()))
	notice := httptest.NewRecorder()
	service.ServeHTTP(notice, request)
	if notice.Code != http.StatusOK {
		t.Fatal("the authenticated RevenueCat test notification was not accepted")
	}
}

func goStripeContract(t *testing.T) {
	const key = "sk_test_go_scaffold_fixture"
	const webhookKey = "whsec_go_scaffold_fixture"
	t.Setenv("STRIPE_SECRET_KEY", "")
	t.Setenv("STRIPE_WEBHOOK_SECRET", webhookKey)
	goPaymentRejectStartup(t, "STRIPE_SECRET_KEY")
	t.Setenv("STRIPE_SECRET_KEY", key)
	t.Setenv("STRIPE_WEBHOOK_SECRET", "")
	goPaymentRejectStartup(t, "STRIPE_WEBHOOK_SECRET")
	t.Setenv("STRIPE_WEBHOOK_SECRET", webhookKey)
	t.Setenv("STRIPE_BASE_URL", "http://127.0.0.1:1")
	var clients, setups, redirected atomic.Int32
	var refuseRedirect atomic.Bool
	var owners sync.Map
	stub := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, request *http.Request) {
		if request.URL.Path == "/v1/go-forbidden-redirect" {
			redirected.Add(1)
			w.WriteHeader(http.StatusForbidden)
			return
		}
		if request.Method != http.MethodPost || request.Header.Get("Authorization") != "Bearer "+key || request.ParseForm() != nil {
			t.Error("Stripe fixture received an unexpected request")
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		owner := request.Form.Get("metadata[go-user-id]")
		if !strings.HasPrefix(owner, "go-") {
			t.Error("Stripe fixture metadata did not use the Go owner scope")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		switch request.URL.Path {
		case "/v1/customers":
			if !strings.HasPrefix(request.Header.Get("Idempotency-Key"), "go-card-customer-") {
				t.Error("Stripe customer idempotency key was outside the Go fixture scope")
			}
			customer := fmt.Sprintf("cus_go_fixture_%d", clients.Add(1))
			owners.Store(customer, owner)
			_ = json.NewEncoder(w).Encode(map[string]string{"id": customer})
		case "/v1/setup_intents":
			if refuseRedirect.Load() {
				http.Redirect(w, request, "https://api.stripe.com/v1/go-forbidden-redirect", http.StatusTemporaryRedirect)
				return
			}
			customer := request.Form.Get("customer")
			priorOwner, found := owners.Load(customer)
			if !found || priorOwner != owner || request.Form.Get("usage") != "off_session" ||
				request.Form.Get("payment_method_types[0]") != "card" ||
				!strings.HasPrefix(request.Header.Get("Idempotency-Key"), "go-card-setup-") {
				t.Error("Stripe setup did not preserve customer scope, intent usage, and idempotency")
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			intent := fmt.Sprintf("seti_go_fixture_%d", setups.Add(1))
			_ = json.NewEncoder(w).Encode(map[string]string{"id": intent, "customer": customer, "client_secret": intent + "_synthetic"})
		default:
			t.Error("Stripe fixture received an unexpected endpoint")
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	t.Cleanup(stub.Close)
	local, err := url.Parse(stub.URL)
	if err != nil || local.Hostname() != "127.0.0.1" {
		t.Fatal("Stripe stub was not isolated to IPv4 loopback")
	}
	transport := &http.Transport{}
	t.Cleanup(transport.CloseIdleConnections)
	previous := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = previous })
	http.DefaultTransport = goPaymentTransport(func(request *http.Request) (*http.Response, error) {
		if request.URL.Scheme != "https" || request.URL.Host != "api.stripe.com" || request.URL.User != nil {
			return nil, errors.New("payment fixture blocks outbound traffic outside the Stripe authority")
		}
		outbound := request.Clone(request.Context())
		outbound.URL.Scheme, outbound.URL.Host = local.Scheme, local.Host
		outbound.Host = local.Host
		return transport.RoundTrip(outbound)
	})
	service := goPaymentStart(t)
	if len(service.Secrets().Definitions([]string{"STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"})) != 2 {
		t.Fatal("the application did not register both Stripe secret declarations")
	}
	owner := goPaymentAccount(t, service, "go-stripe-owner")
	other := goPaymentAccount(t, service, "go-stripe-other")
	goPaymentRequest(t, service, http.StatusUnauthorized, http.MethodPost, "/api/me/payment-methods/setup-intent", "", "", "")
	first, second, separate := goRequirePaymentSetup(t, service, owner), goRequirePaymentSetup(t, service, owner), goRequirePaymentSetup(t, service, other)
	if first.CustomerID != second.CustomerID || first.CustomerID == separate.CustomerID || first.ID == second.ID || clients.Load() != 2 || setups.Load() != 3 {
		t.Fatal("Stripe fixture did not reuse one customer per owner across separate setup intents")
	}
	body := fmt.Sprintf(`{"id":"evt_go_fixture","type":"go-payment-fixture","created":%d,"data":{"object":{}}}`, time.Now().Unix())
	signature := goPaymentSignature(body, webhookKey, time.Now())
	path := "/api/users/payment-notification/stripe"
	goPaymentRequest(t, service, http.StatusBadRequest, http.MethodPost, path, "", body, "")
	goPaymentRequest(t, service, http.StatusBadRequest, http.MethodPost, path, "", body+" ", signature)
	goPaymentRequest(t, service, http.StatusOK, http.MethodPost, path, "", body, signature)
	refuseRedirect.Store(true)
	goPaymentRequest(t, service, http.StatusInternalServerError, http.MethodPost, "/api/me/payment-methods/setup-intent", owner, "", "")
	if redirected.Load() != 0 || setups.Load() != 3 || clients.Load() != 2 {
		t.Fatal("the generated Stripe client followed a redirect or made an unexpected request")
	}
}

func goCaptureContract(t *testing.T, databasePath string) {
	t.Setenv("PAYMENTS_CAPTURE_ENABLED", "false")
	goPaymentRejectStartup(t, "PAYMENTS_CAPTURE_ENABLED")
	t.Setenv("PAYMENTS_CAPTURE_ENABLED", "true")
	t.Setenv("NODE_ENV", "production")
	goPaymentRejectStartup(t, "local development")
	t.Setenv("NODE_ENV", "development")
	t.Setenv("HOST", "0.0.0.0")
	goPaymentRejectStartup(t, "HOST")
	t.Setenv("HOST", "127.0.0.1")
	t.Setenv("APP_ORIGIN", "https://go-payment.example.invalid")
	goPaymentRejectStartup(t, "APP_ORIGIN")
	t.Setenv("APP_ORIGIN", "http://127.0.0.1:4000")
	t.Setenv("PAYMENTS_CAPTURE_WEBHOOK_SECRET", "")
	goPaymentRejectStartup(t, "PAYMENTS_CAPTURE_WEBHOOK_SECRET")
	captureSecret := strings.Repeat("go-fixture-capture-", 3)
	t.Setenv("PAYMENTS_CAPTURE_WEBHOOK_SECRET", captureSecret)
	previous := http.DefaultTransport
	t.Cleanup(func() { http.DefaultTransport = previous })
	http.DefaultTransport = goPaymentTransport(func(*http.Request) (*http.Response, error) {
		t.Error("capture attempted an outbound HTTP request")
		return nil, context.Canceled
	})
	service := goPaymentStart(t)
	if len(service.Secrets().Definitions([]string{"PAYMENTS_CAPTURE_WEBHOOK_SECRET"})) != 1 {
		t.Fatal("the application did not register its separate capture signing secret declaration")
	}
	owner := goPaymentAccount(t, service, "go-capture-owner")
	setup := goRequirePaymentSetup(t, service, owner)
	if !strings.HasPrefix(setup.ID, "seti_capture_") || !strings.HasPrefix(setup.CustomerID, "cus_capture_") {
		t.Fatal("capture did not return its local setup intent and customer")
	}
	body := fmt.Sprintf(`{"id":"evt_go_capture_fixture","type":"go-payment-capture-fixture","created":%d,"data":{"object":{}}}`, time.Now().Unix())
	path := "/api/users/payment-notification/stripe"
	goPaymentRequest(t, service, http.StatusBadRequest, http.MethodPost, path, "", body, goPaymentSignature(body, os.Getenv("STRIPE_WEBHOOK_SECRET"), time.Now()))
	goPaymentRequest(t, service, http.StatusOK, http.MethodPost, path, "", body, goPaymentSignature(body, captureSecret, time.Now()))
	otherApplication := goPaymentStart(t)
	_ = goPaymentAccount(t, otherApplication, "go-capture-owner")
	if _, err := os.Stat(databasePath); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("capture touched the configured persistent database")
	}
}
