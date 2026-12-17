---
name: phone-otp-verification
intent: |
  - "Verify the user's phone number"
  - "Send an SMS code to confirm the number"
  - "Phone OTP / one-time passcode by text"
  - "Add a mobile number to the account settings"
  - "Make sure the phone number is real before texting it"
keywords: [phone, sms, otp, verification, verify-phone, mobile, text-code, twilio, e164]
---

# Phone number verification (SMS one-time code)

**When to copy this example:** the user wants to add and confirm a phone number on an
account: send a code by SMS, type it back, show the number masked, and let the user change
it later. Pairs with `notifications/sms-alerts/`: verify the number here, then text only
verified numbers there.

## What you'll install

```bash
npx mlcl add @molecule/api-phone-verification-sms @molecule/api-sms-twilio --inject
npx mlcl add @molecule/api-rate-limit-memory --inject
npx mlcl add @molecule/app-phone-verification-react --inject
```

Run these from the project root. mlcl adds the required cores
(`@molecule/api-phone-verification`, `@molecule/api-sms`), the companion locale bond
`@molecule/app-locales-phone-verification`, and writes the bond files in `api/src/bonds/`.
`setupSmsTwilio()` (generated) is already correct. Overwrite the generated
`api/src/bonds/phone-verification-sms.ts` with this example's file: the generated one keeps
codes in memory and has no password check or duplicate-number check. Call `setupSmsTwilio()`
before `setupPhoneVerificationSms()`.

The handler throttles with `consume()` from `@molecule/api-rate-limit`, which needs the
`@molecule/api-rate-limit-memory` provider added above (or your existing rate-limit bond).

## Required env

```
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM_NUMBER=+15551234567       # a Twilio number you own, E.164
PHONE_VERIFICATION_SECRET=...         # long random string; peppers the stored code hashes
PHONE_DEFAULT_COUNTRY_CODE=+1         # optional: prefix for numbers typed without +
```

## Database migration (required)

The database store needs three tables. Run this migration before the first request
(the same DDL `getPhoneVerificationMigrationSql()` / `PHONE_VERIFICATION_MIGRATION_SQL`
from `@molecule/api-phone-verification-sms` returns). It targets PostgreSQL.

```sql
CREATE TABLE IF NOT EXISTS phone_verification_challenges (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  phone TEXT NOT NULL,
  code_salt TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_phone_verification_challenges_subject ON phone_verification_challenges (subject_id);

CREATE TABLE IF NOT EXISTS phone_verification_events (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  phone TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_phone_verification_events_subject_sent ON phone_verification_events (subject_id, sent_at);
CREATE INDEX IF NOT EXISTS idx_phone_verification_events_phone_sent ON phone_verification_events (phone, sent_at);
CREATE INDEX IF NOT EXISTS idx_phone_verification_events_sent ON phone_verification_events (sent_at);

CREATE TABLE IF NOT EXISTS phone_verification_records (
  subject_id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL
);
```

`phone_verification_records` is the source of truth for the verified number. Read it with
`getPhoneVerificationStatus(userId)` from `@molecule/api-phone-verification`. The framework
`users` table has no phone column, and this example adds none. When an account is deleted,
delete its `phone_verification_records` row too (`deleteMany` on `subject_id`), or the
number stays "already in use" forever.

## Wiring

Mount the router from `api/handlers/phone-verification.ts` at `/api/phone-verification`,
after the session middleware. Render `PhoneSettingsPage` on the account settings route.

## Files in this example

| Path                                 | What it does                                                                                                                                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/bonds/phone-verification-sms.ts` | `setupPhoneVerificationSms()`: bonds the SMS provider with the database store, a translated SMS body, `verifyReauth` (account password via `checkPassword()` before a verified number is replaced) and `checkPhoneInUse`. |
| `api/handlers/phone-verification.ts` | `GET /status` (masked number, cooldown), `POST /request` and `POST /confirm`, the paths the React component calls. Maps every `PhoneVerificationError` to its HTTP status and `{ error }`, and caps attempts per user with `consume()`. |
| `app/pages/PhoneSettingsPage.tsx`    | Loads the status and renders `<PhoneVerification>` from `@molecule/app-phone-verification-react` with `requirePasswordOnChange`. Re-reads the server state after a successful confirm.                                        |

## Anti-patterns

- Do not generate, store or compare codes yourself (`Math.random()`, a `codes` table, a
  plain `===`). The provider makes the code with `crypto.randomInt`, stores only a salted
  HMAC, compares in constant time, expires it and kills it after 5 wrong guesses. Never
  return the code in a response or log it. In the sandbox, read the SMS with the
  `read_activity` tool.
- Do not invent `@molecule/api-otp`, `@molecule/api-sms-verification` or
  `@molecule/api-twilio-verify`, and do not use `@molecule/api-two-factor` for this (that
  is TOTP for authenticator apps). The packages are `@molecule/api-phone-verification` +
  `@molecule/api-phone-verification-sms` + an `@molecule/api-sms-*` transport.
- Do not keep the generated in-memory bond in production. Codes vanish on restart and
  each API instance only knows its own codes, so "Wrong code" appears for valid codes.
  Use `createDatabasePhoneVerificationStore()` and run the migration.
- Do not let a signed-in session replace a verified number without re-authentication.
  Wire `verifyReauth` on the API and `requirePasswordOnChange` (or
  `requireTwoFactorOnChange`) on the component. Both halves are needed.
- Do not throttle these routes by `req.ip` without `TRUST_PROXY`. Behind a proxy every
  request shares one IP, so one bucket throttles the whole app. Key the cap by the
  signed-in user, as the handler does.

## Verify

Open the settings page, click **Verify phone**, enter a number: a code arrives by SMS
(sandbox: `read_activity`, type `sms`). Typing it shows **Verified** and the masked number.
A wrong code shows the remaining attempts. Clicking **Change phone** asks for the current
password, and a wrong password is refused with 403. A second account entering the same
number gets 409. Requesting again within 30 seconds gets 429 with `Retry-After`.
