---
name: inbound-email-inbox
intent: |
  - "Receive emails in my app"
  - "Support inbox / email-to-ticket"
  - "Reply to customer emails from the app"
  - "Give my app (or AI agent) its own email address"
  - "Inbound email webhook (AgentMail / Mailgun / SES)"
keywords:
  [inbound, email, inbox, receive, reply, thread, agentmail, webhook, support, helpdesk, ticket]
---

# Inbound email inbox (receive by webhook, thread, reply)

**When to copy this example:** the app must RECEIVE email — a support inbox,
email-to-ticket, reply-by-email on a thread, or an AI agent with its own
address — and answer it from inside the app. For SENDING app email (welcome,
receipts, password reset) use `notifications/transactional-emails/` instead.

## What you'll install

```bash
npx mlcl add @molecule/api-emails-inbound @molecule/api-emails-inbound-agentmail --inject
```

Run it from the project root. `--inject` writes a bond file in `api/src/bonds/`
that calls `setProvider(provider)` from `@molecule/api-emails-inbound`, the same
wire as `api/bonds/emails-inbound-agentmail.ts` here. Keep one of the two.
The handlers only import the core (`verifySignature`, `parseWebhookPayload`,
`supportsReply`, `replyTo`), so swapping to `@molecule/api-emails-inbound-mailgun`
or `@molecule/api-emails-inbound-ses` changes the bond file only.

## Files in this example

| Path                                    | What it does                                                                                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/bonds/emails-inbound-agentmail.ts` | `setupInboundEmail()` calls `setProvider(provider)` to wire AgentMail. Call it once at startup.                                                                                                                                |
| `api/handlers/inbound-email.ts`         | `POST /webhook` (public): verifies the signature against `req.rawBody` (401 when forged, 503 when the secret is unset), parses, stores idempotently, answers 200 fast. Mount at `/api/inbound-email`.                          |
| `api/handlers/inbox.ts`                 | Staff-only: `GET /` lists the newest messages, `GET /:id/thread` returns one conversation, `POST /:id/reply { text }` replies through `replyTo()` to the stored sender (never a body-supplied address). Mount at `/api/inbox`. |
| `api/lib/inbound-store.ts`              | `saveInboundEmail()` dedupes on the provider message id and threads by `In-Reply-To` / `References`; `rowToInboundEmail()` rebuilds what `replyTo()` needs; `saveOutboundReply()` records the staff reply.                     |
| `app/pages/InboxPage.tsx`               | Thread list + conversation + reply box. Polls `GET /api/inbox` every 30 s and renders bodies as plain text only.                                                                                                               |

## Database migration

Add an `inbound_messages` migration (PostgreSQL or SQLite) and run it with the
API's migration runner (`npm run db:setup`) before the first webhook arrives.
Nothing creates the table at runtime.

```sql
CREATE TABLE inbound_messages (
  id                  UUID        PRIMARY KEY NOT NULL,
  provider_message_id TEXT        NOT NULL UNIQUE, -- InboundEmail.id: the retry dedupe key
  thread_id           TEXT        NOT NULL,        -- first message's Message-ID
  direction           TEXT        NOT NULL,        -- 'inbound' | 'outbound'
  from_address        TEXT        NOT NULL,
  to_addresses        TEXT        NOT NULL,        -- JSON array
  subject             TEXT        NOT NULL,
  text_body           TEXT,
  html_body           TEXT,                        -- stored, never rendered unsanitized
  message_id          TEXT,
  in_reply_to         TEXT,
  attachments         TEXT        NOT NULL,        -- JSON metadata: name / type / size
  replied_by          UUID,
  received_at         TIMESTAMPTZ NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL
);
CREATE INDEX inbound_messages_thread_idx ON inbound_messages (thread_id, received_at);
CREATE INDEX inbound_messages_message_id_idx ON inbound_messages (message_id);
```

The inbox is staff-only and reads a `role` column on the framework `users`
table, which does not exist by default. Add it and set `admin` or `support` on
the staff accounts (see `auth/role-based-access/`):

```sql
ALTER TABLE users ADD COLUMN role TEXT;
```

## Mount the routes (api/src/App/router.ts)

```ts
import inboundEmailRouter from '../handlers/inbound-email.js'
import inboxRouter from '../handlers/inbox.js'

router.use('/inbound-email', inboundEmailRouter) // public, signature-verified
router.use('/inbox', inboxRouter) // staff-only (requireStaff inside)
```

## Connect AgentMail

Nothing arrives until BOTH exist at AgentMail: an inbox (`POST /v0/inboxes`)
and a webhook for it (`POST /v0/webhooks` with
`url: https://<your-api>/api/inbound-email/webhook` and
`event_types: ['message.received']`). The webhook's `secret` in that response
is `AGENTMAIL_WEBHOOK_SECRET`. Subscribe to `message.received` only: any other
event type makes `parseWebhookPayload()` throw.

## Required env

```
AGENTMAIL_API_KEY=am_...          # fetches attachment bytes / bodies over the 1 MB webhook cap
AGENTMAIL_WEBHOOK_SECRET=whsec_...  # verifies the svix-* signature headers
AGENTMAIL_INBOX_ID=inbox_...      # REQUIRED for replies from the inbox UI (a later request)
```

`AGENTMAIL_INBOX_ID` is what lets `replyTo()` find the inbox for a message parsed
in an earlier request or before a restart. It also makes the webhook reject
events for any other inbox.

## Anti-patterns

- **Never trust the webhook before `verifySignature()`.** The endpoint is
  public; anyone can POST a fake email into a customer's thread. Verify first,
  against the exact bytes in `req.rawBody`. Re-stringified `req.body` never
  matches the HMAC, and a route-level `express.raw()` gets an empty stream
  because the global JSON parser already read it.
- **Do not map every webhook failure to 401.** A thrown `config.notConfigured`
  error (unset `AGENTMAIL_WEBHOOK_SECRET`) is a server misconfiguration and must
  surface as the error middleware's 503. A provider 429/5xx during parsing must
  surface as a 5xx so AgentMail redelivers. Swallowing either into a 200 or a
  401 loses mail silently.
- **Never render `htmlBody` with `dangerouslySetInnerHTML`.** An inbound email
  is attacker-controlled: a `<script>` or `onerror=` in it becomes stored XSS in
  your staff's browser. Show `textBody` (React escapes it) or sanitize first.
- **Do not reply to an address from the request body.** Reply to the stored
  sender through `replyTo()`, or the endpoint becomes an open relay. Check
  `supportsReply()` first: `replyTo()` throws on inbound-only providers.
- Do not invent `@molecule/api-inbound-email`, `@molecule/api-agentmail` or
  `@molecule/api-email-receive`. The packages are `@molecule/api-emails-inbound`
  (core) + `@molecule/api-emails-inbound-agentmail` / `-mailgun` / `-ses`.
- Do not create a duplicate row per delivery. Providers retry slow or failed
  webhooks; dedupe on `InboundEmail.id` (`provider_message_id UNIQUE`). Do not
  thread by subject line either: two customers can send the same subject.
- Do not store attachment base64 in the database. Keep metadata on the row and
  push `attachments[].contentBase64` to your uploads bond (see
  `uploads/file-attachments/`) when you need the files.

## Verify

The sandbox cannot receive real mail, so play the provider: POST a
`message.received` JSON body to `/api/inbound-email/webhook` with valid
`svix-id` / `svix-timestamp` / `svix-signature` headers (HMAC-SHA256 over
`id.timestamp.body`, keyed by the base64-decoded part of `AGENTMAIL_WEBHOOK_SECRET`
after `whsec_`, sent as `v1,<base64 digest>`)
→ 200 and one `inbound_messages` row → re-POST the same body → still one row
(`deduped: true`) → a forged signature → 401 and no row → a staff user opens
the inbox, sees the thread, replies → an `outbound` row joins the thread. A
non-staff user gets 403 from `GET /api/inbox`.
