---
name: shipping-labels-tracking
intent: |
  - "Show live shipping rates at checkout"
  - "Buy and print shipping labels"
  - "Track a package"
  - "Compare USPS / UPS / FedEx prices"
  - "EasyPost or Shippo integration"
keywords: [shipping, labels, tracking, rates, carriers, easypost, shippo, usps, ups, fedex, fulfillment, parcel]
---

# Shipping labels & tracking (live rates → buy label → stored label → tracking)

**When to copy this example:** the user ships physical goods and wants carrier
rates for a parcel, a purchased label to print, and tracking status. Pairs with
`commerce/stripe-checkout/`: charge the customer, then buy the label for the paid
order.

## What you'll install

```bash
npx mlcl add @molecule/api-shipping @molecule/api-shipping-easypost --inject
```

Run it from the project root. mlcl wires the provider in `api/src/bonds/` with
`setProvider(provider)` from `@molecule/api-shipping`. The handler calls only the
core functions (`createShipment`, `createLabel`, `trackPackage`, `voidLabel`). For
Shippo, use `npx mlcl add @molecule/api-shipping-shippo --inject` instead; nothing
else changes. EasyPost takes ONE parcel per shipment (it throws on more); Shippo
quotes multi-piece shipments.

## Files in this example

| Path                                  | What it does                                                                                                                                                                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/lib/ship-from.ts`                | The origin address from `SHIP_FROM_*` env (server-side, never a client field).                                                                                                                                                    |
| `api/lib/shipments.ts`                | The `shipments` table: owner-scoped reads, the quoted rates stored exactly as returned (with `rateId`), exact decimal price sorting, client-safe shapes, `storeLabelCopy()` (downloads the label file once and keeps it).         |
| `api/handlers/shipments.ts`           | `GET /shipments`, `POST /shipments/quote`, `POST /shipments/:id/purchase` (claims the row first so one label is bought per shipment), `GET /shipments/:id/label`, `GET /shipments/:id/tracking` (5-min cache), `POST /shipments/:id/void`. |
| `app/pages/ShippingPage.tsx`          | Destination + parcel form with explicit units → rate list (price, carrier, service, days) → "Buy label" → shipment list with Download label / Track / Void.                                                                        |
| `app/components/TrackingTimeline.tsx` | Status badge, estimated delivery and the carrier's scan history (newest first), with a Refresh that asks the carrier again.                                                                                                       |
| `app/locales/en/shipping.ts`          | English strings for every `shipping.*` key.                                                                                                                                                                                        |

## Wiring the routes (api/src/App/router.ts)

```ts
import shipmentsRouter from '../handlers/shipments.js'

router.use('/shipments', shipmentsRouter)
```

Mount it after the user resource's `authorization.verifyMiddleware()`. Every route
needs a session and only returns the caller's own shipments.

## Database migration

Save this as a new migration in `api/migrations/` (e.g.
`1766000000000_create_shipments_table.sql`, timestamped after your `users`
migration) and run `npm run db:setup` in `api/`. It works on PostgreSQL and
SQLite. The database store supplies `id`.

```sql
CREATE TABLE shipments (
  id                   UUID PRIMARY KEY NOT NULL,
  owner_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status               TEXT NOT NULL,
  provider_shipment_id TEXT NOT NULL,
  to_address           TEXT NOT NULL,
  parcel               TEXT NOT NULL,
  rates                TEXT NOT NULL,
  quoted_at            TEXT NOT NULL,
  label_id             TEXT,
  carrier              TEXT,
  service              TEXT,
  tracking_number      TEXT,
  label_cost           TEXT,
  label_currency       TEXT,
  label_url            TEXT,
  label_content_type   TEXT,
  label_data           TEXT,
  tracking_status      TEXT,
  tracking_events      TEXT,
  tracking_eta         TEXT,
  tracked_at           TEXT,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL
);
CREATE INDEX shipments_owner_id_index ON shipments (owner_id);
```

`status` is `quoted` → `purchasing` → `purchased` (or `voided`). `rates`,
`to_address`, `parcel` and `tracking_events` hold JSON; `label_data` holds the
label file as base64 (labels are small). If you print at high volume, store the
bytes with `@molecule/api-uploads` instead and keep only the file id here.

## Required env

```
EASYPOST_API_KEY=EZTK...   # TEST key while developing (free test labels);
                           # the production key (EZAK...) buys real postage
SHIP_FROM_NAME=...         # the origin printed on every label
SHIP_FROM_STREET1=...
SHIP_FROM_CITY=...
SHIP_FROM_STATE=...
SHIP_FROM_POSTAL_CODE=...
SHIP_FROM_COUNTRY=US       # ISO 3166-1 alpha-2
SHIP_FROM_PHONE=...        # most carriers require a sender phone
```

`storeLabelCopy()` downloads the label from the URL the provider returns, which
can be on a different host from the provider's API. If your server restricts
outbound hosts, allow that host too. Until the copy succeeds,
`GET /shipments/:id/label` answers 502 and retries on the next download.

## Anti-patterns

- Do not buy a label with `getRates()`. It drops the shipment id that
  `createLabel()` needs. Call `createShipment()` → `{ shipmentId, rates }` and
  store both between the quote and the purchase.
- Do not rebuild the rate from carrier, service and price, or accept one from the
  client. Pass back the exact `ShippingRate` object from the quote: its `rateId`
  is what the provider buys, and a rate without it is rejected. The client sends
  only the `rateId`, which the server looks up in its stored quote.
- Do not link the user to `label.labelUrl`. It is an expiring vendor URL that
  stops working. Download the file once, keep your own copy, and serve it from
  your own owner-checked route.
- Do not do float math on `MonetaryAmount.amount`. It is a decimal string so
  nothing is lost; compare or sum it as integer minor units (see
  `sortByPrice()`), and use `Number()` only to format it for display.
- Do not let a double click buy two labels, and do not invent
  `@molecule/api-easypost`, `@molecule/api-shipping-ups` or `@molecule/app-shipping`.
  Claim the row (`quoted` → `purchasing`) before calling `createLabel()`. The
  packages are `@molecule/api-shipping` + `@molecule/api-shipping-easypost` (or
  `-shippo`), and they are API-only: the browser must never see `EASYPOST_API_KEY`.

## Verify

With a test key, quote a 10×8×4 in, 2 lb parcel to a real US address: several
carrier/service options appear, cheapest first, each with a price. Re-quote at
20 lb or to a farther address: the prices go up. Buy the cheapest: the shipment
shows a tracking number and "Download label" returns the PNG/PDF. "Track" shows a
status and scan history (with a test key, EasyPost returns simulated test scans).
A second "Buy label" on the same quote returns 409. Requesting another
user's `/api/shipments/<id>/label` returns 404.
