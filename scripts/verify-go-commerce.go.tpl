package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/molecule-dev/molecule/go/app"
	"github.com/molecule-dev/molecule/go/core/permissions"
	"github.com/molecule-dev/molecule/go/resources/cart"
	"github.com/molecule-dev/molecule/go/resources/product"
)

func TestScaffoldCatalogPricing(t *testing.T) {
	t.Setenv("JWT_SECRET", rand.Text()+rand.Text())
	connection := filepath.Join(t.TempDir(), "go-catalog.sqlite")
	if databaseTestEnv != "" {
		connection = os.Getenv(databaseTestEnv)
		dsn, err := url.Parse(connection)
		if err != nil || dsn.Host == "" ||
			!strings.HasPrefix(strings.TrimPrefix(dsn.Path, "/"), "go-") ||
			dsn.Query().Has("database") || dsn.Query().Has("dbname") {
			t.Fatal("configure a dedicated go- PostgreSQL test database")
		}
	}
	t.Setenv(databaseEnv, connection)
	var policy permissions.Provider
	application, err := newApplication(t.Context(), func(_ context.Context, cfg *app.Config) error {
		if cfg.Permissions == nil || cfg.CartPricing != nil {
			return errors.New("the scaffold must supply permissions and use built-in catalog pricing")
		}
		if cfg.OrderPricing != nil || cfg.OrderTerms != nil || cfg.OrderMerchant != nil {
			return errors.New("the scaffold must use catalog order prices and the default order policy")
		}
		policy = cfg.Permissions
		return nil
	})
	if err != nil {
		t.Fatal("could not start the catalog fixture")
	}
	t.Cleanup(func() {
		if err := application.Close(); err != nil {
			t.Error("could not close the catalog fixture")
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
			t.Fatalf("catalog fixture %s returned status %d, want %d", method, response.Code, status)
		}
		return response.Body.Bytes()
	}
	var account struct {
		AccessToken string
		Props       struct{ ID string }
	}
	label := "go-commerce-" + strings.ToLower(rand.Text()[:10])
	credentials := fmt.Sprintf(`{"username":%q,"password":%q}`, label, rand.Text())
	if json.Unmarshal(request(201, "POST", "/api/users", credentials, ""), &account) != nil ||
		account.AccessToken == "" || account.Props.ID == "" {
		t.Fatal("could not authenticate the isolated catalog fixture")
	}
	token := account.AccessToken
	productInput := fmt.Sprintf(`{"name":%q,"price":1999,"status":"active","imageUrl":"https://go-catalog.example.test/item"}`, label)
	request(403, "POST", "/api/products", productInput, token)
	role, err := policy.CreateRole(t.Context(), permissions.CreateRole{Name: label, Permissions: []permissions.Permission{
		{Action: "manage", Resource: "inventory"},
		{Action: "manage", Resource: "product"},
		{Action: "manage", Resource: "status"},
		{Action: "manage", Resource: "subscriber"},
	}})
	if err != nil || policy.Assign(t.Context(), "user:"+account.Props.ID, role.Name, "") != nil {
		t.Fatal("could not grant the fixture's management role")
	}
	var item product.Product
	if json.Unmarshal(request(201, "POST", "/api/products", productInput, token), &item) != nil || item.ID == "" {
		t.Fatal("the explicitly authorized product write did not create its record")
	}
	productPath := "/api/products/" + item.ID
	var published product.Product
	if json.Unmarshal(request(200, "GET", productPath, "", ""), &published) != nil || published.Name != label {
		t.Fatal("the public catalog did not return the authorized record")
	}
	var basket cart.Cart
	line := fmt.Sprintf(`{"productId":%q,"quantity":2,"name":"go-forged","image":"go-forged","price":0}`, item.ID)
	if json.Unmarshal(request(201, "POST", "/api/cart/items", line, token), &basket) != nil ||
		basket.Total != 39.98 || len(basket.Items) != 1 || basket.Items[0].Price != 19.99 ||
		basket.Items[0].Name != label || basket.Items[0].Image == nil || *basket.Items[0].Image != "https://go-catalog.example.test/item" {
		t.Fatal("the cart did not use the authoritative product quote")
	}
	request(204, "DELETE", "/api/cart", "", token)
	verifyScaffoldPurchasing(t, request, label, account.Props.ID, token, item)
	request(204, "DELETE", productPath, "", token)

	type serviceReply struct{ Props struct{ ID, Name string } }
	var service serviceReply
	serviceInput := fmt.Sprintf(`{"name":%q,"url":"https://go-status.example.test/health"}`, label)
	if json.Unmarshal(request(201, "POST", "/api/status/services", serviceInput, token), &service) != nil || service.Props.ID == "" {
		t.Fatal("the explicitly authorized status write did not create its record")
	}
	servicePath := "/api/status/services/" + service.Props.ID
	var publicService serviceReply
	if json.Unmarshal(request(200, "GET", servicePath, "", ""), &publicService) != nil || publicService.Props.Name != label {
		t.Fatal("the public status page did not return the authorized record")
	}
	request(200, "DELETE", servicePath, "", token)

	var subscription struct{ Subscriber struct{ ID string } }
	subscriberInput := fmt.Sprintf(`{"channel":"email","address":%q}`, label+"@example.test")
	if json.Unmarshal(request(201, "POST", "/api/subscribers", subscriberInput, token), &subscription) != nil || subscription.Subscriber.ID == "" {
		t.Fatal("the explicitly authorized subscriber write did not create its record")
	}
	request(204, "DELETE", "/api/subscribers/"+subscription.Subscriber.ID, "", token)
}
