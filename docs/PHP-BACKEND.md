# PHP and Laravel backend

Create a standalone Laravel API or pair it with the standard React app. Both `--backend php` and `--language php` select the same backend.

Use Node.js 22 or later, npm, Git, PHP CLI 8.4 or later and Composer 2. The CI environment uses Node.js 24 and enables `pdo_sqlite`, `pdo_pgsql`, `pdo_mysql`, `redis`, `memcached`, `sockets`, `mbstring`, `curl`, `bcmath`, `xml` and `zip`. Creation downloads a pinned revision of [Molecule](https://github.com/molecule-dev/molecule), Composer dependencies and published npm packages for the PHP contract tests.

## Start a standalone API

```sh
mlcl create example-api --language php --type api
cd example-api
php bin/migrate.php
php -S 127.0.0.1:3000 -t public public/index.php
```

From another terminal, run `curl -fsS http://127.0.0.1:3000/health/ready` to check the database connection. The default configuration uses SQLite and includes the user and device resources. The migration command creates the SQLite file and installs the schema.

## Start a React workspace

```sh
mlcl create example-stack --backend php --type full-stack --framework react
cd example-stack
npm run dev
```

Open the URL Vite prints. The root command runs migrations, starts Laravel on `127.0.0.1:4000`, starts the WebSocket server on `127.0.0.1:4001` and serves the React app. Vite proxies `/api/realtime` to the WebSocket server and other `/api` and `/health` requests to Laravel. The application lives in `app/` and the API in `api/`.

The PHP scaffold supports custom API and React full-stack projects. Omit `--template`, `--runtime`, `--activity-capture` and `--api-contract`. Use `--packages` to select extra packages at creation. With `--skip-install`, run the printed setup commands before starting the project. Add `--json` to read those commands from `pendingSetup`.

Keep the API’s generated `.env` private. The scaffold generates `APP_KEY` and `JWT_SECRET` for local use. Sessions use HS256 with that secret. To use RS256, set `JWT_ALGORITHM=RS256` and supply matching PEM keys in `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY`. Use HTTPS in production for the secure HttpOnly session cookies.

## Add and swap providers

Run these commands from the API directory or the workspace root. The first command activates the authenticated comment routes. The next two select a cache and then replace it.

```sh
mlcl add @molecule/api-resource-comment --inject
mlcl add @molecule/api-cache-memcached --inject
mlcl swap @molecule/api-cache-redis --replace @molecule/api-cache-memcached
```

The API’s `molecule.php.json` records the runtime revision, selected database, declared packages and active bindings. An `add` without `--inject` only declares the package. Laravel reads the injected list through `config/bonds.php`. A swap requires an active provider for the same contract. Restart running services after configuration changes. Named providers can coexist. For example, inject both `@molecule/api-oauth-google` and `@molecule/api-oauth-discord`. Use `--replace @molecule/api-oauth-discord` when switching just Discord to Slack.

Check `config/packages.json` in the generated API for the package IDs available at its pinned revision. The following table uses the suffix after `@molecule/api-`.

| Capability     | Provider suffixes                                                                                                                   | Configuration                                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Database       | `database-sqlite`, `database-postgresql`, `database-mysql`                                                                          | `DB_DATABASE` for a SQLite path or database name, plus `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` for a server |
| Cache          | `cache-memcached`, `cache-redis`                                                                                                    | `MEMCACHED_SERVERS` or `REDIS_URL`                                                                                     |
| Queue          | `queue-memory`, `queue-redis`, `queue-rabbitmq`                                                                                     | In-process memory, BullMQ over `REDIS_URL` or `RABBITMQ_URL`                                                           |
| Email          | `emails-mailgun`, `emails-sendgrid`                                                                                                 | `MAILGUN_API_KEY` and `MAILGUN_DOMAIN`, or `SENDGRID_API_KEY`                                                          |
| Analytics      | `analytics-axiom`, `analytics-mixpanel`, `analytics-posthog`                                                                        | `AXIOM_TOKEN` and `AXIOM_DATASET`, , `MIXPANEL_TOKEN` or `POSTHOG_API_KEY`                                             |
| Authenticator  | `two-factor-otplib`                                                                                                                 | Enroll a time-based one-time password through the signed-in user account.                                              |
| Exchange rates | `fx-rates-ecb`, `fx-rates-openexchange`                                                                                             | ECB uses public data. Open Exchange Rates needs `OPENEXCHANGE_APP_ID`.                                                 |
| Crypto prices  | `crypto-prices-coingecko`, `crypto-prices-coinmarketcap`                                                                            | `COINGECKO_API_KEY` or `COINMARKETCAP_API_KEY`                                                                         |
| Secrets        | `secrets-env`, `secrets-doppler`                                                                                                    | Process environment or `DOPPLER_TOKEN`                                                                                 |
| Passwords      | `password-bcrypt`                                                                                                                   | Optional `SALT_ROUNDS`                                                                                                 |
| Realtime       | `realtime-ws`                                                                                                                       | `MOLECULE_REALTIME_ADDR` defaults to `127.0.0.1:4001`                                                                  |
| Uploads        | `uploads-filesystem`, `uploads-s3`                                                                                                  | `FILE_UPLOAD_PATH` or `AWS_S3_BUCKET`, the AWS SDK credential chain and optional `AWS_S3_ENDPOINT`                     |
| Search         | `search-meilisearch`, `search-typesense`                                                                                            | `MEILISEARCH_URL` and `MEILISEARCH_API_KEY`, or `TYPESENSE_HOST`, `TYPESENSE_PORT` and `TYPESENSE_API_KEY`             |
| Web search     | `web-search-brave`                                                                                                                  | `BRAVE_SEARCH_API_KEY`                                                                                                 |
| Geolocation    | `geolocation-mapbox`                                                                                                                | `MAPBOX_ACCESS_TOKEN`                                                                                                  |
| JWT            | `jwt-jsonwebtoken`, `jwt-webcrypto`                                                                                                 | `JWT_SECRET` for HS256. The Web Crypto provider requires HS256.                                                        |
| OAuth          | `oauth-google`, `oauth-discord`, `oauth-slack`, `oauth-linkedin`, `oauth-twitter`, `oauth-facebook`, `oauth-github`, `oauth-gitlab` | Set the provider's client ID and secret, for example `OAUTH_GOOGLE_CLIENT_ID` and `OAUTH_GOOGLE_CLIENT_SECRET`.        |
| AI             | `ai-anthropic`                                                                                                                      | `ANTHROPIC_API_KEY`                                                                                                    |

For a standalone WebSocket server, inject `@molecule/api-realtime-ws` and run `php bin/realtime.php` in a separate terminal. The React workspace includes this provider by default.

To switch to PostgreSQL, create a database and configure its connection in the API environment. Then run the following from the API directory.

```sh
mlcl swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite
php bin/migrate.php
```

The swap changes the selected connection. Migration creates tables on the target. Transfer existing application data separately. When switching back to SQLite, clear the server-specific database settings or set `DB_DATABASE` to an absolute SQLite path.

## Check the project

```sh
mlcl check --steps typecheck,lint,build,unit --json
```

The PHP checks run PHPStan, Pint, Composer manifest validation and PHPUnit. From the workspace root, the same command also checks the React app. Plain `mlcl check` omits unit tests. Include `unit` to exercise the published npm references.

## Reproduce the Chromium run

From an `mlcl` source checkout, use disposable loopback services. The verifier applies migrations and creates test accounts. The example assumes a local PostgreSQL role with access to an existing `php_scaffolds` database, Redis and Memcached.

```sh
npm ci
npm run build
npx --no-install playwright install --with-deps chromium
export MOLECULE_TEST_POSTGRESQL_URL=postgresql://postgres@127.0.0.1:5432/php_scaffolds
export MOLECULE_TEST_REDIS_URL=redis://127.0.0.1:6379/0
export MOLECULE_TEST_MEMCACHED_SERVERS=127.0.0.1:11211
export MOLECULE_PHP_BROWSER_RECEIPT="$(mktemp -d)/php-browser-e2e.json"
node scripts/verify-php-backend.mjs --scaffold --browser
```

The verifier creates both project types and runs provider swaps and CLI checks with SQLite and PostgreSQL. Chromium exercises signup, an HttpOnly session across reload, profile and password changes, WebSocket presence, comment CRUD, sign-out, private route redirects and login with the new password. It then enrolls an authenticator and verifies that the API rejects a reused code. After each set of swaps the script boots Laravel and checks the database driver, the SQL store and the cache, queue, email, analytics, secrets, upload, JWT, authenticator, exchange rate, crypto price and named OAuth bindings against the registry. The receipt includes the resolved classes. Vendor delivery and MySQL require separate testing.

A successful run prints the JSON receipt and writes it to the requested new file. In GitHub Actions, download `php-browser-e2e-receipt` from the `php-scaffolds` job. For local runtime development, point `MOLECULE_PHP_PATH` at a trusted checkout’s `php/` directory. Unset it to verify the pinned Git revision.

## Local browser evidence

The [Codex Cloud receipt](evidence/php-browser.json) records the remote runtime checkout at `abd28cb0552534320493176df24763d78aa40468`. It includes the Playwright and Chromium versions, the six checks and the eleven browser steps for each database. The `php-scaffolds` workflow publishes its own receipt after a successful GitHub Actions run.
