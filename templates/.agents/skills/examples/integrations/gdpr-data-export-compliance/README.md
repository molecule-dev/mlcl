---
name: gdpr-data-export-compliance
intent: |
  - "GDPR data export / download all my data"
  - "Right to erasure / right to be forgotten"
  - "Data subject access request (DSAR)"
  - "Let users delete their personal data"
  - "Privacy compliance self-service page"
keywords:
  [gdpr, privacy, compliance, export, erasure, dsar, portability, delete, personal-data, ccpa]
---

# GDPR self-service: data export and right to erasure

**When to copy this example:** users must be able to download everything the
app stores about them (Art. 15/20) and erase it (Art. 17) themselves, with
honest reporting of what the law makes you keep. This erases IMMEDIATELY. If you
want a 30-day undo window on account deletion, use `auth/account-deletion/` for
the account and keep this slice's export.

## What you'll install

```bash
npx mlcl add @molecule/api-compliance @molecule/api-compliance-gdpr --inject
npx mlcl add @molecule/api-rate-limit-memory --inject
```

Run them from the project root. `--inject` wires the bare GDPR `provider` in
`api/src/bonds/`. REPLACE that call with `api/bonds/compliance-gdpr.ts`, which
creates the provider with this app's data collectors. The bare provider exports
an empty object and erases nothing. The handler also calls `consume()` from
`@molecule/api-rate-limit`; reuse an existing rate-limit bond if one is wired.

No migration is needed: the collectors read tables a login-enabled app already
has (`users`, `usersSecrets`, `devices`) plus the app tables you list.

## Files in this example

| Path                           | What it does                                                                                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/compliance-gdpr.ts` | `setupCompliance()` calls `setProvider(createProvider({ legalObligationCategories, dataCollectors }))` from `@molecule/api-compliance`.                                                                                               |
| `api/lib/data-collectors.ts`   | One `DataCollector` per category: `profile` (users row, allow-listed fields; erasure anonymizes then deletes), `authentication` (device metadata; erases `usersSecrets` + `devices`), and your `APP_TABLES`. Exports `ERASURE_ORDER`. |
| `api/handlers/privacy.ts`      | Session-scoped: `GET /summary` (what is erased/kept + confirm email), `GET /export` (JSON download, `no-store`), `POST /erase { confirm_email }` (returns the real `DeletionResult` status). Rate-limited. Mount at `/api/privacy`.   |
| `app/pages/PrivacyPage.tsx`    | "Download my data" and "Erase my data" (enabled only once the typed email matches). The result names erased and legally retained categories.                                                                                          |

## Adapt the collectors first

Edit `APP_TABLES` in `api/lib/data-collectors.ts` so every table that holds a
user's data is listed under its category. Each table must key the owner by a
`user_id` column. Tables the app does not have are skipped, but a table you
forget is missing from the export AND survives the erasure. `billing` tables are
exported and kept (tax law). Their rows keep pointing at the anonymized user id.

## Mount the route (api/src/App/router.ts)

```ts
import privacyRouter from '../handlers/privacy.js'

router.use('/privacy', privacyRouter)
```

## Anti-patterns

- **Never accept a `userId` from the request.** Every route here uses
  `res.locals.session.userId`. An export or erase endpoint that takes a user id
  lets anyone download or wipe anyone else's data. An admin tool for DSARs needs
  its own admin-gated route.
- **Do not report "all your data was deleted" unconditionally.** Read
  `DeletionResult.status` (`completed`, `partial`, `failed`) and show
  `retainedCategories`. Legally retained billing data is real and must be disclosed.
- **Do not wire the bare `provider` export.** Without `dataCollectors`,
  `exportUserData()` returns `data: {}` and `deleteUserData()` erases nothing.
  Register ONE collector per category (the export is keyed by category, so a
  second collector for the same category overwrites the first), and give every
  erasable category a `delete` hook.
- **Do not erase `profile` first.** The provider runs categories in the order
  you pass, so pass `ERASURE_ORDER` (profile last). Deleting `users` before the
  rows that reference it fails on foreign keys after credentials are already
  gone. Do NOT forget `usersSecrets` either: it has no cascade and holds the
  password hash and 2FA secret.
- **Never export credentials.** Password hashes, 2FA secrets, push keys and
  OAuth tokens (`oauthData`) are not "personal data to port". Handing them to
  whoever holds the session is a security hole. The collectors allow-list fields.
- Do not invent `@molecule/api-gdpr` or `@molecule/api-privacy`. The packages
  are `@molecule/api-compliance` (core) + `@molecule/api-compliance-gdpr`.
- The GDPR provider keeps consent records and its processing log IN MEMORY:
  they vanish on restart and are not shared across instances. Record export and
  erasure requests durably with `compound/audit-log/` (store the user id and
  action only, never the exported data), and persist consent in your own table
  before you rely on `getConsent()`.

## Verify

Signed-in user opens the privacy page → **Download my data** → a
`my-data-YYYY-MM-DD.json` file with `profile`, `authentication.devices` and the
listed app tables, and no `passwordHash` / `twoFactorSecret` → the erase button
stays disabled until the exact account email is typed → **Erase my data** →
the result lists erased categories and "Kept because the law requires it:
billing" → **Continue** → the old session is signed out and logging in with the
old password fails. Another user's data is untouched, and no request
parameter can name a different user.
