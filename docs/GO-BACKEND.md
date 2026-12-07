# Go backend support

The Go scaffold uses Go 1.26 or newer. The React full-stack scaffold also uses Node 22 or newer and npm. The active Molecule registry selects the runtime module and supported packages. See current implementation and test coverage in the [Molecule Go scorecard](https://github.com/molecule-dev/molecule/blob/go-backend/go/PARITY.md).

## Start a project

```sh
mlcl create go-demo --type api --language go
cd go-demo
go run .
```

The API starts on `127.0.0.1:4000` with an application-scoped registry, SQLite, and user, device, and session routes. The scaffold generates a local JWT secret in the ignored `.env` file. Set `PORT` or `HOST` to change the listener and `DATABASE_PATH` to change the SQLite file.

```sh
mlcl create go-demo --type full-stack --framework react --language go
cd go-demo
npm run dev
```

The full-stack scaffold combines the standard React app in `app/` with Go in `api/`. Vite proxies `/api` and `/health` to the Go server. Set `PORT` in the shell when changing the API port so both processes receive it.

Set `CORS_ORIGINS` to the permitted origins, comma-separated, if the client and API use different origins. Enable `SECURE_COOKIES=true` when serving HTTPS. `PARTITIONED_COOKIES=true` also requires HTTPS cookies and explicit origins. Deployment can provide `JWT_SECRET` through the process environment.

## Add a package or swap the database

```sh
mlcl add @molecule/api-resource-api-key --inject
mlcl add @molecule/api-resource-address @molecule/api-resource-follow --inject
mlcl swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite
```

Run these commands inside the standalone project or from the full-stack root. Dependencies come from the registry. Applying the same `add --inject` twice leaves one wiring entry per resource. Keep application code in `main.go`. The CLI checks changes against that code before replacing the generated wiring and records the selection in `molecule.go.json`.

Address, Bookmark, and Follow are opt-in. Select them at creation with `--packages` or later with `add --inject`. Each includes the user resource. Address operations under `/api/addresses` require authentication and access to the caller's own addresses. Follow mutations and viewer state require authentication. The target's follower list at `/api/{targetType}/{targetID}/followers` is public.

After swapping to PostgreSQL, supply `DATABASE_URL` when starting the API. Move existing data separately if needed. PostgreSQL unit checks require a separate `MOLECULE_TEST_POSTGRESQL_URL` with a `go-`-prefixed database name.

## Enable feature flags

```sh
mlcl add @molecule/api-resource-feature-flag --inject
mlcl add @molecule/api-feature-flags-database --inject
```

Select the HTTP resource to expose owner-scoped flags and targeting rules under `/api/flags`. Select the database provider to register `featureflags.Provider` for Go code. The provider includes the `@molecule/api-feature-flags` interface and uses the selected SQLite or PostgreSQL pool.

The HTTP resource stores flags and targeting rules in `feature_flags` and `feature_flag_targeting_rules`. The provider stores its definitions in `feature_flag_definitions`. Both packages can be selected in the same project.

## Configure OAuth

```sh
mlcl add @molecule/api-oauth-google @molecule/api-oauth-github --inject
```

Select one or both providers with `--packages` at creation or `add --inject` in an existing project. Set `OAUTH_GOOGLE_CLIENT_ID` and `OAUTH_GOOGLE_CLIENT_SECRET` for Google, and `OAUTH_GITHUB_CLIENT_ID` and `OAUTH_GITHUB_CLIENT_SECRET` for GitHub. Put these values in the API's ignored `.env` file or supply them through the deployment environment.

Set `APP_ORIGIN` to the origin that receives the OAuth callback. Use HTTPS for deployed apps or a loopback HTTP origin for local development. For a React full-stack project, use the frontend origin. Register the callback URL with the selected vendors. For example, an app that uses `/login` registers that path on its configured origin.

The client starts authorization at `GET /api/users/oauth/{provider}` with the callback path in `redirect_to`. It submits `server`, `code`, and `state` to `POST /api/users/log-in/oauth` with the session cookies. The Go app binds the exchange to the configured origin and consumes the state once.

## Enable notifications and configure rate limiting

```sh
mlcl add @molecule/api-resource-notification @molecule/api-notifications-preferences --inject
mlcl add @molecule/api-rate-limit-memory --inject
mlcl swap @molecule/api-rate-limit-redis --replace @molecule/api-rate-limit-memory
```

The notification resource mounts the authenticated inbox and its channel preferences under `/api/notifications`. It uses the runtime's database notification center by default. Select `@molecule/api-notification-center-database` explicitly to also register the provider for Go code in an app without inbox routes. The separate `@molecule/api-notifications-preferences` resource stores per-type preferences at `/api/me/notification-preferences`.

The Go runtime uses a process-local memory limiter for account routes by default. You can select one explicit provider with `--packages` or `add --inject`. Redis shares limits across instances. If Redis becomes unavailable, the limiter denies requests on rate-limited routes. Set `REDIS_URL` to an explicit `redis://` or `rediss://` URL and `RATE_LIMIT_REDIS_NAMESPACE` to a namespace shared by replicas of this app and unique to this deployment. Supply both through the API environment or its ignored `.env` file.

## Run checks

```sh
mlcl check --steps typecheck,lint,build,unit --json
mlcl check --steps serve
```

The first command reports the Go compiler, vet, build and test results. A full-stack check also reports the React results. The second command waits for readiness, checks it, and stops its processes. At the full-stack root, it checks readiness through Vite. Add `--ready` and `--run` to exercise a different endpoint with a custom assertion.

For local runtime development, point `MLCL_GO_RUNTIME_DIR` at a checkout of the Molecule `go/` module before running `create`. The scaffold records a Go module replacement for that checkout.

## Verification

From the mlcl checkout, set `MOLECULE_TEST_POSTGRESQL_URL` to a test role that can connect to the `postgres` maintenance database and create databases. Then run the verifier.

```sh
npm ci
npm run build
node scripts/verify-go-backend.mjs
```

The verifier uses the same published `@molecule/app-auth` client against these four configurations. The standalone probe uses the direct API URL. The full-stack probe fetches the React page, checks readiness through Vite and calls the API through that same origin.

| Project          | Initial database | Database after swap |
| ---------------- | ---------------- | ------------------- |
| Standalone API   | SQLite           | PostgreSQL          |
| React full-stack | SQLite           | PostgreSQL          |

For each configuration, the verifier registers a unique `go-` user, reads and updates the authenticated profile, signs out, signs in, lists devices, and exercises client refresh. It checks bearer rejection after sign-out, cookie attributes, credentialed CORS, session revocation, API-key ownership, and TOTP enrollment and verification. It also checks private Address and Bookmark ownership, public followers, and viewer-scoped Follow checks and mutations. Notification checks exercise owner-scoped inbox updates and verify that channel and per-type preferences are stored independently. The feature flag checks exercise owner-scoped routes and confirm that deleting an HTTP flag preserves a same-key provider definition. Loopback Google and GitHub servers verify OAuth authorization, PKCE, session issuance, and state replay rejection without live vendor credentials.

Use `go-` test database names and provision independent ports for simultaneous runs. Keep credential values out of assertions, command output and generated project source. The verification script must report which database and project type it exercised.

Set `MOLECULE_TEST_REDIS_URL` to a loopback Redis URL to also check provider swap, fail-closed behavior, and cleanup during shutdown and failed startup. The verifier uses a unique `go-` Redis namespace and checks only its named application connection.

The [reference client verifier](https://github.com/molecule-dev/mlcl/blob/3e4474190b2cc42c3c39fcf4bb0e12c459eb3ba5/scripts/verify-python-backend.mjs) and [full-stack generator](https://github.com/molecule-dev/mlcl/blob/3e4474190b2cc42c3c39fcf4bb0e12c459eb3ba5/src/lib/python-full-stack.ts) show how the existing backend uses the published client and standard frontend scaffold.
