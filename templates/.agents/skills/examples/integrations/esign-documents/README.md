---
name: esign-documents
intent: |
  - "Send a contract for e-signature"
  - "Let customers sign documents online"
  - "Dropbox Sign / HelloSign / DocuSign integration"
  - "Track who has signed a document"
  - "Download the signed PDF"
keywords: [esign, e-signature, signature, sign, contract, agreement, hellosign, dropbox-sign, docusign, pdf]
---

# E-signature documents (send → track → verified webhook → signed PDF)

**When to copy this example:** the user wants people to sign a document online:
send a contract, lease, NDA or consent form to one or more signers, see who has
signed, and download the signed PDF. Signing happens on the vendor's hosted page;
your app stores the request id and follows its status. To generate the PDF itself
first (an invoice or a filled-in contract), pair this with `commerce/pdf-invoices/`
and pass the PDF `Buffer` as the `document`.

## What you'll install

```bash
npx mlcl add @molecule/api-esign @molecule/api-esign-hellosign --inject
npx mlcl add @molecule/api-rate-limit-memory --inject
```

Run these from the project root. mlcl wires the provider in `api/src/bonds/` with
`setProvider(provider)` from `@molecule/api-esign`. The handlers call only the core
functions (`createSignatureRequest`, `getSignatureRequest`, `cancelSignatureRequest`,
`getSignedDocument`, `processWebhook`), so a different e-signature bond needs no
handler change. `POST /api/agreements` calls `consume()` from
`@molecule/api-rate-limit` because every send is billable and emails real people;
skip the second line if your project already wires a rate-limit bond
(`-memory` or `-redis`).

## Files in this example

| Path                                       | What it does                                                                                                                                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/lib/agreements.ts`                    | The `agreements` table: owner-scoped reads, insert with the provider's status (`awaiting_signatures`, never `signed`), `syncFromSignatureRequest()` to store what the provider reports, `markTerminal()` that never overwrites `signed`.                   |
| `api/handlers/agreements.ts`               | `GET /agreements`, `POST /agreements` (send, rate-limited), `GET /agreements/:id`, `POST /agreements/:id/refresh` (poll), `POST /agreements/:id/cancel`, `GET /agreements/:id/document.pdf` (only when `signed`). Every route requires a session and checks the owner. |
| `api/handlers/esign-webhook.ts`            | `POST /webhooks/esign` — public. Decodes the form-encoded callback, verifies it with `processWebhook()` (401 on a forgery, no state change), re-reads the request from the provider, and answers `Hello API Event Received`.                               |
| `app/components/SendForSignatureForm.tsx`  | Title, document URL, signers (add/remove), optional message. POSTs `/api/agreements`, guards against a double submit.                                                                                                                                        |
| `app/pages/AgreementsPage.tsx`             | The list: overall and per-signer status badges, "Check status", "Cancel request", and "Download signed PDF" (shown only when signed; fetched as a blob through the authenticated client).                                                                    |
| `app/locales/en/esign.ts`                  | English strings for every `esign.*` key the two screens use.                                                                                                                                                                                                |

## Wiring the routes (api/src/App/router.ts)

```ts
import agreementsRouter from '../handlers/agreements.js'
import esignWebhookRouter from '../handlers/esign-webhook.js'

router.use('/agreements', agreementsRouter)
router.use('/webhooks/esign', esignWebhookRouter)
```

Mount both after the user resource's `authorization.verifyMiddleware()` so
`res.locals.session` is set and anonymous requests still reach the webhook (it is
authenticated by the provider's signature, not a session). Then open the Dropbox
Sign dashboard (Settings → API → Account callback) and set the callback URL to
`${SITE_ORIGIN}/api/webhooks/esign`. The bond does not register it.

## Database migration

The app keeps its own record of each request. Save this as a new migration in
`api/migrations/` (name it like the injected ones, e.g.
`1766000000000_create_agreements_table.sql`, with a timestamp later than your
`users` migration) and run `npm run db:setup` in `api/`. It works on PostgreSQL
and SQLite. The database store supplies `id`; the handlers supply the timestamps.

```sql
CREATE TABLE agreements (
  id                   UUID PRIMARY KEY NOT NULL,
  owner_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title                TEXT NOT NULL,
  signature_request_id TEXT NOT NULL UNIQUE,
  status               TEXT NOT NULL,
  signers              TEXT NOT NULL,
  signed_at            TEXT,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL
);
CREATE INDEX agreements_owner_id_index ON agreements (owner_id);
```

`signers` holds the JSON signer list (`SignerWithStatus[]`); `status` is one of
`awaiting_signatures`, `signed`, `declined`, `cancelled`, `expired`.

## Required env

```
HELLOSIGN_API_KEY=...   # Dropbox Sign → Account settings → API. Server-side only;
                        # also the HMAC key that verifies every webhook.
SITE_ORIGIN=...         # your public origin, used for the callback URL above
```

The HelloSign bond has no test mode: every request is real and billable, and
signers get real emails. While developing, send only to addresses you control.

## Anti-patterns

- Do not mark a document signed when you create the request. Signing happens
  later on the vendor's page. Store the returned `SignatureRequest.id`, show
  `awaiting_signatures`, and move the status only from `processWebhook()` events
  or a `getSignatureRequest()` poll.
- Do not read the webhook body before `processWebhook()` returns. The route is
  public and anyone can POST a fake "all signed" event. Let its throw become a
  4xx, and answer 2xx for `type: 'unknown'` (the provider's test ping) so the
  callback is not disabled.
- Do not parse the Dropbox Sign callback with a JSON or raw-body-only parser.
  It arrives as a form with one `json` field. Pass the decoded fields
  (`{ json: '…' }`) to `processWebhook()`, and reply with the exact text
  `Hello API Event Received`, or Dropbox Sign retries and then disables the
  callback.
- Do not serve the signed PDF to anyone who knows an id. `getSignedDocument()`
  works only once the status is `signed`. Check that the caller owns the
  agreement (or is a party to it) on every read, and keep the provider's
  request id on the server.
- Do not invent `@molecule/api-docusign`, `@molecule/api-hellosign` or
  `@molecule/app-esign`. The packages are `@molecule/api-esign` (core) and
  `@molecule/api-esign-hellosign` (provider), and both run on the API only.
  Never call the vendor from the browser: that exposes `HELLOSIGN_API_KEY`.

## Verify

Send a document to an address you control. The row shows "Awaiting signatures"
and the signer shows "Pending", and the invitation arrives (in a molecule.dev
sandbox, read it with the `read_activity` tool). After the signer signs, the
callback arrives (or click "Check status"): the row flips to "Signed" and
"Download signed PDF" returns the PDF. A forged callback (wrong `event_hash`)
gets 401 and changes nothing. `GET /api/agreements/<someone else's id>` returns
404.
