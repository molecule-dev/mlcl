# Rust backend

With Cargo and Clippy installed, create a standalone API or a React workspace.

```sh
mlcl create example-api --language rust --type api
mlcl create example-stack --language rust --type full-stack --framework react
```

A standalone project runs with `cargo run --locked`. In a full-stack project, run `npm run dev` from the root to start the API and React app. The API listens on `127.0.0.1:3000` by default and exposes `/health`, `/health/live`, and `/health/ready`. It includes password signup, device-backed sessions, scoped API keys, and TOTP enrollment. Set `MOLECULE_LISTEN_ADDR` to change the address.

The scaffold generates a session signing key in the API’s ignored `.env` file. Keep the same `MOLECULE_SESSION_KEY` across replicas. Use HTTPS for production requests.

The scaffold uses SQLite by default. To switch to PostgreSQL, run `mlcl swap @molecule/api-database-postgresql` and set `DATABASE_URL` in the API environment. The swap updates the project configuration and leaves data migration to the application. To load the standard CORS origin settings at startup, run `mlcl add @molecule/api-middleware-cors-express --inject`.

Run `mlcl add @molecule/api-resource-address --inject` to enable `/api/addresses`. The resource stores shipping and billing addresses for the signed-in user and installs its schema at startup.

Run `mlcl add @molecule/api-resource-bookmark --inject` for `/api/bookmarks` and `mlcl add @molecule/api-notifications-preferences --inject` for `/api/me/notification-preferences`. These resources also install their schemas at startup.

Run `mlcl add @molecule/api-resource-notification --inject` for `/api/notifications`, its unread count, read status, and preferences. MLCL wires the database notification center automatically. Application code creates notifications through the bonded `NotificationCenter` provider.

Inject `@molecule/api-resource-follow` for follow relationships, `@molecule/api-resource-reaction` for reactions, or `@molecule/api-resource-feature-flag` for flag administration under `/api/flags`. Reaction access policies use the application's shared bond registry.

Run `mlcl add @molecule/api-resource-comment --inject` for threaded comments and their stable numbers. The scaffold enables the memory rate limiter for comment creation. Private attachments and parent moderators use the same named access policies as reactions.

Run `mlcl add @molecule/api-resource-ai-models --inject` for the authenticated `/api/ai/models` catalog. The catalog lists selectable models from the injected providers and serves the current pricing metadata.

| Package to inject            | Configuration                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `@molecule/api-ai-anthropic` | `ANTHROPIC_API_KEY`                                                                     |
| `@molecule/api-ai-deepseek`  | `DEEPSEEK_API_KEY`                                                                      |
| `@molecule/api-ai-local`     | `LOCAL_AI_BASE_URL` or `OLLAMA_BASE_URL`, `LOCAL_AI_MODEL`, optional `LOCAL_AI_API_KEY` |
| `@molecule/api-ai-openai`    | `OPENAI_API_KEY`                                                                        |
| `@molecule/api-ai-xai`       | `XAI_API_KEY`                                                                           |

The local provider accepts OpenAI-compatible inference servers such as Ollama. Select its `local` bond and configure your server's model name when making requests.

Run `mlcl add @molecule/api-billing-routes --inject` for public pricing and signed-in billing status, checkout, cancellation, and customer portal routes. This installs payment records and user payment verification. The default catalog contains a free tier. Set `MOLECULE_BILLING_TIERS_JSON` to an ordered JSON array to define paid tiers with `id`, `name`, `features`, `priceMonthly` or `priceYearly` in minor units, and `stripePriceId`.

Inject `@molecule/api-payments-stripe` to enable Stripe checkout and enter `STRIPE_SECRET_KEY` and `APP_ORIGIN` in the API environment. The billing routes expose checkout prices when a payment provider is configured. The return page can verify the purchase through `/api/users/{id}/verify-payment/stripe` using its `subscriptionId`.

`mlcl check` runs Cargo type checking, Clippy, and the build. Add `--steps unit` to run the generated readiness test. From a mixed workspace, the CLI discovers both the Rust API and the React app. The generated `Cargo.toml` pins a Git revision of the Molecule Rust workspace while its crates are in preview. An initial build needs access to GitHub and crates.io.

## Verification

The scaffold matrix exercises `create`, `add --inject`, `swap`, `check`, and account routes using the published Molecule client. Standalone and React projects exercise the injected AI model catalog, billing, addresses, bookmarks, comments, notifications, notification preferences, follows, reactions, and feature flags. Set `MOLECULE_TEST_POSTGRESQL_URL` to include a disposable PostgreSQL database whose name begins with `rust-`.

```sh
node scripts/verify-rust-backend.mjs --scaffold
```

The client probe exercises registration, profile updates, login, devices, refresh, and logout revocation using the `@molecule/app-auth` release pinned by the CLI lockfile. It also checks API key creation, rotation and revocation, TOTP enrollment, and rejection of a reused authenticator code. Run it against a local API with those routes implemented. It creates a unique `rust-` account in the backing database.

```sh
node scripts/verify-rust-backend.mjs http://127.0.0.1:3000/api
```
