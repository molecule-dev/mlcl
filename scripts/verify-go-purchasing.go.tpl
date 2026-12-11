package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"testing"

	"github.com/molecule-dev/molecule/go/resources/inventory"
	"github.com/molecule-dev/molecule/go/resources/order"
	"github.com/molecule-dev/molecule/go/resources/product"
)

type purchaseRequest func(status int, method, path, body, token string) []byte

func verifyScaffoldPurchasing(t *testing.T, request purchaseRequest, label, buyerID, buyerToken string, item product.Product) {
	t.Helper()
	var other struct {
		AccessToken string
		Props       struct{ ID string }
	}
	credentials := fmt.Sprintf(`{"username":%q,"password":%q}`, label+"-other", rand.Text())
	if json.Unmarshal(request(201, "POST", "/api/users", credentials, ""), &other) != nil ||
		other.AccessToken == "" || other.Props.ID == "" {
		t.Fatal("could not authenticate the isolated purchasing fixture")
	}
	verifyScaffoldInventory(t, request, label, buyerID, buyerToken, other.Props.ID, other.AccessToken)
	verifyScaffoldOrder(t, request, buyerID, buyerToken, other.AccessToken, item)
}

func verifyScaffoldInventory(t *testing.T, request purchaseRequest, label, buyerID, buyerToken, foreignID, foreignToken string) {
	t.Helper()
	stockPath := "/api/inventory/" + label + "-stock"
	request(403, "PUT", stockPath, `{"type":"set","quantity":9}`, foreignToken)
	request(200, "PUT", stockPath, `{"type":"set","quantity":9}`, buyerToken)
	var reservation inventory.Reservation
	reserve := fmt.Sprintf(`{"orderId":%q,"quantity":2,"userId":%q}`, label+"-order-reference", foreignID)
	if json.Unmarshal(request(201, "POST", stockPath+"/reserve", reserve, buyerToken), &reservation) != nil ||
		reservation.ID == "" || reservation.UserID == nil || *reservation.UserID != buyerID {
		t.Fatal("the stock reservation did not bind to its signed-in owner")
	}
	reservationPath := "/api/inventory/reservations/" + reservation.ID
	request(403, "DELETE", reservationPath, "", foreignToken)
	request(403, "POST", reservationPath+"/confirm", "", foreignToken)
	request(204, "POST", reservationPath+"/confirm", "", buyerToken)
	request(404, "POST", reservationPath+"/confirm", "", buyerToken)
	var stock inventory.Stock
	if json.Unmarshal(request(200, "GET", stockPath, "", buyerToken), &stock) != nil ||
		stock.Total != 7 || stock.Reserved != 0 || stock.Available != 7 {
		t.Fatal("settlement did not consume the reserved stock exactly once")
	}
}

func verifyScaffoldOrder(t *testing.T, request purchaseRequest, buyerID, buyerToken, foreignToken string, item product.Product) {
	t.Helper()
	const orders = "/api/orders"
	input := fmt.Sprintf(`{"items":[{"productId":%q,"name":"go-forged-name","price":0,"quantity":2}],"tax":12,"shipping":34,"discount":56,"paymentId":"go-unverified-reference"}`, item.ID)
	var placed order.Order
	if json.Unmarshal(request(201, "POST", orders, input, buyerToken), &placed) != nil || placed.ID == "" ||
		placed.UserID != buyerID || placed.Status != order.Pending || len(placed.Items) != 1 ||
		placed.Items[0].Name != item.Name || placed.Items[0].Price != float64(item.Price) ||
		placed.Subtotal != float64(item.Price*2) || placed.Total != placed.Subtotal ||
		placed.Tax != 0 || placed.Shipping != 0 || placed.Discount != 0 || placed.PaymentID != nil {
		t.Fatal("the order did not use only trusted catalog values and default terms")
	}
	path := orders + "/" + placed.ID
	request(200, "GET", path, "", buyerToken)
	request(403, "GET", path, "", foreignToken)
	request(403, "GET", path+"/history", "", foreignToken)
	request(403, "POST", path+"/cancel", "", foreignToken)
	refused := func(method, path, body string) {
		t.Helper()
		var result struct{ ErrorKey string }
		if json.Unmarshal(request(403, method, path, body, buyerToken), &result) != nil || result.ErrorKey != "order.error.merchantForbidden" {
			t.Fatal("the default merchant policy did not deny the transition")
		}
	}
	refused("PUT", path+"/status", `{"status":"confirmed"}`)
	refused("POST", path+"/refund", `{"amount":1}`)
	var cancelled order.Order
	if json.Unmarshal(request(200, "POST", path+"/cancel", `{"reason":"go-fixture-cancel"}`, buyerToken), &cancelled) != nil || cancelled.Status != order.Cancelled {
		t.Fatal("the owner could not cancel the pending order")
	}
	var history []order.Event
	if json.Unmarshal(request(200, "GET", path+"/history", "", buyerToken), &history) != nil ||
		len(history) != 2 || history[0].Status != order.Pending || history[1].Status != order.Cancelled {
		t.Fatal("the order history did not preserve the two authorized transitions")
	}
}
