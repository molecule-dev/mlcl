package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/app"
	"github.com/molecule-dev/molecule/go/core/database"
	"github.com/molecule-dev/molecule/go/core/payments"
	"github.com/molecule-dev/molecule/go/infrastructure/resource"
)

type scaffoldCardProvider struct{}

func (scaffoldCardProvider) CreateCustomer(_ context.Context, input payments.CustomerInput) (string, error) {
	user, found := strings.CutPrefix(input.Metadata["go-user-id"], "go-")
	if !found || user == "" || input.IdempotencyKey != "go-card-customer-"+user {
		return "", payments.ErrInvalidProof
	}
	return "go-customer-" + user, nil
}

func (scaffoldCardProvider) CreateSetup(_ context.Context, input payments.SetupInput) (payments.SetupIntent, error) {
	user, found := strings.CutPrefix(input.Metadata["go-user-id"], "go-")
	if !found || input.CustomerID != "go-customer-"+user || !strings.HasPrefix(input.IdempotencyKey, "go-card-setup-") {
		return payments.SetupIntent{}, payments.ErrInvalidProof
	}
	return payments.SetupIntent{ID: "go-setup-" + rand.Text(), CustomerID: input.CustomerID, ClientSecret: "go-" + rand.Text()}, nil
}

func (scaffoldCardProvider) Card(context.Context, string) (payments.Card, error) {
	return payments.Card{}, payments.ErrInvalidProof
}

func (scaffoldCardProvider) DetachCard(context.Context, string) error {
	return payments.ErrInvalidProof
}

const scaffoldPlanKey = "go-verified-plan"
const scaffoldPlanProduct = "go-verified-product"
const scaffoldBillingPlatform = "go-store"

type scaffoldReceiptProvider struct{ receipt, transaction string }

func (scaffoldReceiptProvider) VerificationFlow() payments.VerificationFlow {
	return payments.StoreReceipt
}

func (p scaffoldReceiptProvider) VerifyPayment(_ context.Context, proof payments.Proof) (payments.Verified, error) {
	if proof.Receipt != p.receipt || proof.ProductID != scaffoldPlanProduct {
		return payments.Verified{}, payments.ErrInvalidProof
	}
	return payments.Verified{TransactionID: p.transaction, ProductID: proof.ProductID}, nil
}

func TestScaffoldConfiguredAccess(t *testing.T) {
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	connection := filepath.Join(t.TempDir(), "go-configured-access.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" || !strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	label := "go-config-" + strings.ToLower(rand.Text()[:10])
	const parentType = "go-private-fixture"
	var ownerID string
	provider := scaffoldReceiptProvider{receipt: "go-receipt-" + rand.Text(), transaction: "go-charge-" + rand.Text()}
	application, err := newApplication(t.Context(), func(_ context.Context, cfg *app.Config) error {
		cfg.BillingPlans = []payments.Plan{{Key: scaffoldPlanKey, Platform: scaffoldBillingPlatform, ProductID: scaffoldPlanProduct}}
		cfg.BillingProviders = map[string]payments.Verifier{scaffoldBillingPlatform: provider}
		cfg.PaymentMethods = scaffoldCardProvider{}
		cfg.ResourceAccess = map[string]resource.AccessPolicy{parentType: func(_ context.Context, store database.DataStore, request resource.AccessRequest) (bool, error) {
			return store != nil && request.ResourceType == parentType && request.ResourceID == label &&
				ownerID != "" && request.ViewerID == ownerID && (request.Action == resource.Read || request.Action == resource.Create), nil
		}}
		return nil
	})
	if err != nil {
		t.Fatal("could not start the configured-resource fixture")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the configured-resource fixture")
		}
	})
	request := func(status int, method, path, body, token string) []byte {
		t.Helper()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if body != "" {
			req.Header.Set("Content-Type", "application/json")
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		response := httptest.NewRecorder()
		application.ServeHTTP(response, req)
		if response.Code != status {
			t.Fatalf("configured-resource fixture %s returned status %d, want %d", method, response.Code, status)
		}
		return response.Body.Bytes()
	}
	signup := func(name string) (id, token string) {
		t.Helper()
		var user struct {
			AccessToken string
			Props       struct{ ID string }
		}
		credentials := fmt.Sprintf(`{"username":%q,"password":%q}`, name, rand.Text())
		if json.Unmarshal(request(201, "POST", "/api/users", credentials, ""), &user) != nil || user.AccessToken == "" || user.Props.ID == "" {
			t.Fatal("could not authenticate the isolated configured-resource fixture")
		}
		return user.Props.ID, user.AccessToken
	}
	ownerID, ownerToken := signup(label)
	otherID, otherToken := signup(label + "-other")
	setup := func(token, id string) {
		t.Helper()
		var intent payments.SetupIntent
		if json.Unmarshal(request(201, "POST", "/api/me/payment-methods/setup-intent", "", token), &intent) != nil ||
			intent.ID == "" || intent.ClientSecret == "" || intent.CustomerID != "go-customer-"+id {
			t.Fatal("the typed payment provider did not bind setup to the signed-in customer")
		}
	}
	setup(ownerToken, ownerID)
	setup(ownerToken, ownerID)
	setup(otherToken, otherID)
	proofPath := func(id string) string { return "/api/users/" + id + "/verify-payment/" + scaffoldBillingPlatform }
	proof := fmt.Sprintf(`{"planKey":%q,"receipt":%q}`, scaffoldPlanKey, provider.receipt)
	var result struct{ Props struct{ PlanKey string } }
	if json.Unmarshal(request(200, "POST", proofPath(ownerID), proof, ownerToken), &result) != nil || result.Props.PlanKey != scaffoldPlanKey {
		t.Fatal("the configured verifier did not activate its trusted plan")
	}
	var denied struct{ ErrorKey string }
	if json.Unmarshal(request(403, "POST", proofPath(otherID), proof, otherToken), &denied) != nil || denied.ErrorKey != "user.payment.transactionAlreadyClaimed" {
		t.Fatal("a second account could claim the same verified payment")
	}

	parent := "/api/" + parentType + "/" + label
	request(201, "POST", parent+"/reactions", `{"type":"go-fixture-reaction"}`, ownerToken)
	request(200, "GET", parent+"/reactions", "", ownerToken)
	request(404, "GET", parent+"/reactions", "", otherToken)
	request(404, "GET", parent+"/reactions", "", "")
	var comment struct{ ID string }
	if json.Unmarshal(request(201, "POST", parent+"/comments", `{"body":"go fixture comment"}`, ownerToken), &comment) != nil || comment.ID == "" {
		t.Fatal("the configured parent policy did not permit its owner's comment")
	}
	commentPath := "/api/comments/" + comment.ID
	request(200, "GET", commentPath, "", ownerToken)
	request(404, "GET", commentPath, "", otherToken)
	request(404, "PUT", commentPath, `{"body":"go foreign edit"}`, otherToken)
	request(204, "DELETE", commentPath, "", ownerToken)
	request(204, "DELETE", parent+"/reactions?type=go-fixture-reaction", "", ownerToken)
}
