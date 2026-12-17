---
name: kyc-identity-verification
intent: |
  - "Verify users' identity with a photo ID"
  - "KYC check before payouts"
  - "Stripe Identity verification"
  - "Require ID + selfie verification for sellers"
  - "Know your customer compliance"
keywords: [kyc, identity, id-verification, stripe-identity, document, selfie, compliance, webhook, aml]
---

# KYC identity verification (Stripe Identity)

**When to copy this example:** the app must confirm a user is a real person with a valid
government ID before some action (payouts, selling, higher limits, age-gated content).
The user does the document + selfie check on Stripe's hosted page. The app stores only the
decision, never the images. For taking payments, see `commerce/stripe-checkout/` (a
separate Stripe product and webhook).

## What you'll install

```bash
npx mlcl add @molecule/api-kyc-stripe-identity --inject
npx mlcl add @molecule/api-rate-limit-memory --inject
```

Run these from the project root. mlcl adds the core `@molecule/api-kyc` and writes
`api/src/bonds/kyc-stripe-identity.ts` (same as this example's
`api/bonds/kyc-stripe-identity.ts`). `POST /sessions` caps attempts with `consume()` from
`@molecule/api-rate-limit`, which needs the `@molecule/api-rate-limit-memory` provider
added above (or your existing rate-limit bond).

## Required env

```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_IDENTITY_WEBHOOK_SECRET=whsec_...   # signing secret of THIS webhook endpoint
SITE_ORIGIN=https://app.example.com         # frontend origin; Stripe returns users to $SITE_ORIGIN/identity/verify
```

Enable Identity in the Stripe dashboard first. The webhook secret is per endpoint: the
checkout webhook's `STRIPE_WEBHOOK_SECRET` will not verify Identity events.

## Database migration (required)

Run this migration before the first request (PostgreSQL shown):

```sql
CREATE TABLE IF NOT EXISTS kyc_verifications (
  id UUID PRIMARY KEY NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  last_error_code TEXT,
  last_error_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS kyc_verifications_user_created_idx ON kyc_verifications (user_id, created_at);
```

## Wiring

1. Mount `api/handlers/kyc.ts` at `/api/kyc`, after the session middleware.
2. Mount `api/handlers/kyc-webhook.ts` at `/api/webhooks/stripe-identity` with no auth in
   front. In the Stripe dashboard, point a webhook endpoint at that URL and subscribe it to
   `identity.verification_session.verified`, `identity.verification_session.requires_input`
   and `identity.verification_session.canceled` only. `processWebhook()` throws on any other
   type, so an extra event is answered 400 and Stripe retries it for days. For local
   development run
   `stripe listen --forward-to <api origin>/api/webhooks/stripe-identity` and use the
   `whsec_...` it prints as `STRIPE_IDENTITY_WEBHOOK_SECRET`.
3. Serve `IdentityVerificationPage` at `/identity/verify`.
4. Gate each restricted route with `requireVerifiedIdentity` from `api/lib/kyc-state.ts`,
   for example `router.post('/payouts', requireVerifiedIdentity, createPayout)`.

## Files in this example

| Path                                    | What it does                                                                                                                                                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/bonds/kyc-stripe-identity.ts`      | `setupKycStripeIdentity()`: `setProvider(provider)` from `@molecule/api-kyc`.                                                                                                                                |
| `api/lib/kyc-state.ts`                  | The `kyc_verifications` table helpers: `latestVerification()`, `isIdentityVerified()`, `applyStatus()` (never moves a session out of `verified`/`canceled`), and the `requireVerifiedIdentity` middleware (403 until verified). |
| `api/handlers/kyc.ts`                   | `POST /kyc/sessions` cancels any open session, creates a Stripe session, stores it as `pending`, returns `{ url }`. `GET /kyc/status` returns the stored status and refreshes it from Stripe while undecided. |
| `api/handlers/kyc-webhook.ts`           | `POST /webhooks/stripe-identity`: `processWebhook(req.headers, req.rawBody)` checks the signature, then moves the stored status. Forged or unsigned events get 400 and change nothing.                        |
| `app/pages/IdentityVerificationPage.tsx` | Shows the server's status, starts a session and redirects to Stripe's hosted page, and polls while the review runs. Never treats the return URL as success.                                                  |

## Anti-patterns

- Do not mark a user verified because they landed on the return URL, or from any flag the
  browser sends. Only a signature-checked webhook or a server-side
  `getVerificationStatus()` may change the stored status, and features are gated on that
  stored status server-side (`requireVerifiedIdentity`), not by hiding a button.
- Do not pass `req.body` to `processWebhook()`, and do not add a route-level
  `express.raw()`. Pass the raw string the server saved in `req.rawBody`; a re-serialized
  body never matches the signature.
- Do not invent `@molecule/api-stripe-identity`, `@molecule/api-identity` or
  `@molecule/api-kyc-stripe`. The packages are `@molecule/api-kyc` +
  `@molecule/api-kyc-stripe-identity`. Do not call the Stripe REST API or the `stripe`
  SDK from handlers either.
- Do not build your own ID upload and store passport photos. Redirect to `session.url`.
  Also never reuse an old `session.url` (hosted sessions expire): start a new session.
- Do not treat `requires_input` as final. The user can try again (a new session); only
  `verified` and `canceled` are terminal.

## Verify

Click **Start verification**: the browser lands on Stripe's hosted page, and a
`kyc_verifications` row exists with status `pending`. In test mode, complete the flow with
Stripe's test document: the webhook (or the page's polling) flips the row to `verified` and
the page says so. A restricted route answers 403 before and 2xx after. A POST to the
webhook URL with a made-up `stripe-signature` answers 400 and leaves the row unchanged.
