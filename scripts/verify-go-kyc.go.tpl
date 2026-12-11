package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/molecule-dev/molecule/go/bonds/kyc/stripeidentity"
	"github.com/molecule-dev/molecule/go/core/kyc"
)

func TestGeneratedStripeIdentity(t *testing.T) {
	const webhookSecret = "go-scaffold-identity-webhook-fixture"
	t.Setenv("JWT_SECRET", strings.Repeat("x", 32))
	t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-identity.sqlite"))
	t.Setenv("STRIPE_SECRET_KEY", "")
	t.Setenv("STRIPE_IDENTITY_WEBHOOK_SECRET", webhookSecret)
	t.Setenv("STRIPE_IDENTITY_METADATA_NAMESPACE", "go-")
	application, err := newApplication(t.Context())
	if err != nil {
		t.Fatal("could not open the generated identity verification application")
	}
	t.Cleanup(func() { _ = application.Close() })
	provider, err := kyc.GetProvider(application.Registry())
	if err != nil {
		t.Fatal("Stripe Identity is missing from the application registry")
	}
	if _, err := provider.CreateVerificationSession(t.Context(), kyc.CreateOptions{
		UserID: "go-identity-owner", Type: kyc.Document,
	}); !errors.Is(err, stripeidentity.ErrConfig) {
		t.Fatal("a webhook-only identity provider accepted an outgoing verification request")
	}
	body := []byte(`{"id":"evt_go_fixture","type":"identity.verification_session.verified","data":{"object":{"id":"vs_go_fixture","type":"document","metadata":{"go-molecule_user_id":"go-identity-owner","go-purpose":"go-scaffold"}}}}`)
	stamp := time.Now().Unix()
	mac := hmac.New(sha256.New, []byte(webhookSecret))
	_, _ = fmt.Fprintf(mac, "%d.", stamp)
	_, _ = mac.Write(body)
	headers := make(http.Header)
	headers.Set("Stripe-Signature", fmt.Sprintf("t=%d,v1=%x", stamp, mac.Sum(nil)))
	event, err := provider.ProcessWebhook(t.Context(), headers, body)
	if err != nil || event.Type != kyc.EventVerified || event.SessionID != "vs_go_fixture" ||
		event.UserID != "go-identity-owner" || event.VerificationType != kyc.Document || len(event.Raw) != 0 {
		t.Fatal("Stripe Identity did not preserve the configured webhook scope")
	}
	if _, err := provider.ProcessWebhook(t.Context(), headers, append(body, ' ')); !errors.Is(err, stripeidentity.ErrSignature) {
		t.Fatal("the altered webhook passed signature verification")
	}
}
