# PHP and Laravel backend

Create a standalone Laravel API or pair it with the standard React app. Both `--backend php` and `--language php` select the same backend.

Use Node.js 22 or later, npm, Git, PHP CLI 8.4 or later and Composer 2. The CI environment uses Node.js 24 and enables `pdo_sqlite`, `pdo_pgsql`, `pdo_mysql`, `redis`, `memcached`, `sockets`, `mbstring`, `curl`, `bcmath`, `xml`, `zip` and `intl`. Creation downloads a pinned revision of [Molecule](https://github.com/molecule-dev/molecule), Composer dependencies and published npm packages for the PHP contract tests.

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

| Capability           | Provider suffixes                                                                                                                                                     | Configuration                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Database             | `database-sqlite`, `database-postgresql`, `database-mysql`                                                                                                            | `DB_DATABASE` for a SQLite path or database name, plus `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` for a server              |
| Cache                | `cache-memcached`, `cache-redis`                                                                                                                                      | `MEMCACHED_SERVERS` or `REDIS_URL`                                                                                                  |
| Queue                | `queue-memory`, `queue-redis`, `queue-rabbitmq`                                                                                                                       | In-process memory, BullMQ over `REDIS_URL` or `RABBITMQ_URL`                                                                        |
| Email                | `emails-mailgun`, `emails-sendgrid`                                                                                                                                   | `MAILGUN_API_KEY` and `MAILGUN_DOMAIN`, or `SENDGRID_API_KEY`                                                                       |
| SMS                  | `sms-twilio`, `sms-vonage`, `sms-capture`                                                                                                                             | Use `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` or `VONAGE_API_KEY`, `VONAGE_API_SECRET`, `VONAGE_FROM_NUMBER`. |
| Audit logs           | `audit-database`, `audit-file`                                                                                                                                        | The file provider writes to `AUDIT_DIRECTORY` or Laravel’s log directory.                                                           |
| Geocoding            | `geolocation-photon`, `geolocation-nominatim`, `geolocation-mapbox`                                                                                                   | Configure `PHOTON_BASE_URL`, `NOMINATIM_BASE_URL` or `MAPBOX_ACCESS_TOKEN`.                                                         |
| Translation          | `ai-translation-google`, `ai-translation-deepl`                                                                                                                       | Set `GOOGLE_TRANSLATE_API_KEY` or `DEEPL_API_KEY`.                                                                                  |
| Analytics            | `analytics-axiom`, `analytics-mixpanel`, `analytics-posthog`                                                                                                          | `AXIOM_TOKEN` and `AXIOM_DATASET`, `MIXPANEL_TOKEN` or `POSTHOG_API_KEY`                                                            |
| Git hosts            | `git-provider-github`, `git-provider-gitlab`, `git-provider-gitea`, `git-provider-smolforge`                                                                          | Pass the host and access token with each repository request.                                                                        |
| Notifications        | `notifications-webhook`, `notifications-slack`                                                                                                                        | `NOTIFICATIONS_WEBHOOK_URL` and optional `NOTIFICATIONS_WEBHOOK_SECRET`, or `NOTIFICATIONS_SLACK_WEBHOOK_URL`                       |
| Logging              | `logger-console`, `logger-loglevel`                                                                                                                                   | `LOG_LEVEL` defaults to `info` in `Molecule\Core\Logger`.                                                                           |
| Error tracking       | `error-tracking-console`                                                                                                                                              | Writes events to the active logger. No external account is required.                                                                |
| HTTP client          | `http-fetch`, `http-axios`                                                                                                                                            | Set headers, timeout in milliseconds and redirect behavior per request.                                                             |
| Authenticator        | `two-factor-otplib`                                                                                                                                                   | Enroll a time-based one-time password through the signed-in user account.                                                           |
| Exchange rates       | `fx-rates-ecb`, `fx-rates-openexchange`                                                                                                                               | ECB uses public data. Open Exchange Rates needs `OPENEXCHANGE_APP_ID`.                                                              |
| Crypto prices        | `crypto-prices-coingecko`, `crypto-prices-coinmarketcap`                                                                                                              | `COINGECKO_API_KEY` or `COINMARKETCAP_API_KEY`                                                                                      |
| Secrets              | `secrets-env`, `secrets-doppler`                                                                                                                                      | Process environment or `DOPPLER_TOKEN`                                                                                              |
| Passwords            | `password-bcrypt`                                                                                                                                                     | Optional `SALT_ROUNDS`                                                                                                              |
| Realtime             | `realtime-ws`                                                                                                                                                         | `MOLECULE_REALTIME_ADDR` defaults to `127.0.0.1:4001`                                                                               |
| Uploads              | `uploads-filesystem`, `uploads-s3`                                                                                                                                    | `FILE_UPLOAD_PATH` or `AWS_S3_BUCKET`, the AWS SDK credential chain and optional `AWS_S3_ENDPOINT`                                  |
| Search               | `search-meilisearch`, `search-typesense`                                                                                                                              | `MEILISEARCH_URL` and `MEILISEARCH_API_KEY`, or `TYPESENSE_HOST`, `TYPESENSE_PORT` and `TYPESENSE_API_KEY`                          |
| Semantic search      | `semantic-search`                                                                                                                                                     | Select one embeddings provider and one vector store.                                                                                |
| Embeddings           | `ai-embeddings-openai`, `ai-embeddings-molecule`                                                                                                                      | `OPENAI_API_KEY` and optional `OPENAI_BASE_URL`, or `MOLECULE_API_KEY` and optional `MOLECULE_SERVICES_URL`                         |
| Vector store         | `ai-vector-store-memory`, `ai-vector-store-chroma`, `ai-vector-store-pgvector`                                                                                        | In-memory collections, `CHROMA_URL` and optional `CHROMA_API_KEY`, or the Laravel `pgsql` connection with pgvector                  |
| Permissions          | `permissions-custom`, `permissions-casbin`                                                                                                                            | Configure the permissions policy in your application.                                                                               |
| OCR                  | `ocr-textract`, `ocr-molecule`                                                                                                                                        | AWS SDK credentials and `AWS_TEXTRACT_REGION` or `MOLECULE_API_KEY`                                                                 |
| Moderation           | `content-moderation-openai`, `content-moderation-molecule`                                                                                                            | `OPENAI_API_KEY` or `MOLECULE_API_KEY`                                                                                              |
| Scheduled work       | `scheduler-default`, `scheduler-cloudflare`, `scheduler-postgresql`, `instance-leadership-postgresql`                                                                 | Use a long-running worker for timers and session pooling for PostgreSQL advisory locks                                              |
| Catalog and projects | `resource-project`, `resource-product`, `resource-property`, `resource-address`                                                                                       | Run migrations. Product writes require a verified administrator or product management permission                                    |
| Document services    | `pdf-molecule`, `image-molecule`, `templating-handlebars`                                                                                                             | Configure a service API key for hosted rendering. Compile only trusted templates                                                    |
| SQL search           | `search-sqlite`, `search-postgres`                                                                                                                                    | SQLite with FTS5 or PostgreSQL                                                                                                      |
| Notifications        | `notification-center-database`, `resource-notification`, `notifications-preferences`                                                                                  | Run migrations after injection                                                                                                      |
| Feature flags        | `feature-flags-database`, `resource-feature-flag`                                                                                                                     | Runtime and owner-scoped flags use separate tables                                                                                  |
| Monitoring           | `monitoring-default`, `upstream-balancer-default`                                                                                                                     | Provider state is process-local                                                                                                     |
| Web search           | `web-search-brave`, `web-search-molecule`                                                                                                                             | `BRAVE_SEARCH_API_KEY` or `MOLECULE_API_KEY`                                                                                        |
| Geolocation          | `geolocation-mapbox`                                                                                                                                                  | `MAPBOX_ACCESS_TOKEN`                                                                                                               |
| JWT                  | `jwt-jsonwebtoken`, `jwt-webcrypto`                                                                                                                                   | `JWT_SECRET` for HS256. The Web Crypto provider requires HS256.                                                                     |
| OAuth                | `oauth-google`, `oauth-discord`, `oauth-slack`, `oauth-linkedin`, `oauth-twitter`, `oauth-facebook`, `oauth-github`, `oauth-gitlab`, `oauth-apple`, `oauth-microsoft` | Set the provider's client ID and secret, for example `OAUTH_GOOGLE_CLIENT_ID` and `OAUTH_GOOGLE_CLIENT_SECRET`.                     |
| AI                   | `ai-anthropic`                                                                                                                                                        | `ANTHROPIC_API_KEY`                                                                                                                 |

For a standalone WebSocket server, inject `@molecule/api-realtime-ws` and run `php bin/realtime.php` in a separate terminal. The React workspace includes this provider by default.

To switch to PostgreSQL, create a database and configure its connection in the API environment. Then run the following from the API directory.

```sh
mlcl swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite
php bin/migrate.php
```

The swap changes the selected connection. Migration creates tables on the target. Transfer existing application data separately. When switching back to SQLite, clear the server-specific database settings or set `DB_DATABASE` to an absolute SQLite path.

Apple signs its client secret using `OAUTH_APPLE_CLIENT_ID`, `OAUTH_APPLE_TEAM_ID`, `OAUTH_APPLE_PRIVATE_KEY` and `OAUTH_APPLE_KEY_ID`. Microsoft uses `OAUTH_MICROSOFT_CLIENT_ID` and `OAUTH_MICROSOFT_CLIENT_SECRET`. Set `OAUTH_MICROSOFT_TENANT_ID` to override the default `common` tenant.

## Resolve providers in Laravel

For a GitHub integration, inject `@molecule/api-git-provider-github` and resolve the host with `app(\Molecule\Core\GitProvider::class)->requireGitProvider('github')`. Pass a trusted hostname such as `github.com` without the scheme to `getRepository()`, along with the repository `path` and `token`. Use a server-side token for private repositories.

The two notification channels can run together. Inject both providers and call `app(\Molecule\Core\Notifications::class)->notifyAll(['subject' => 'Deployment', 'body' => 'Ready'])` to send to both destinations. If you set `NOTIFICATIONS_WEBHOOK_SECRET`, the generic webhook includes an `X-Signature-256` header with `sha256=` followed by the hexadecimal HMAC-SHA256 of the raw request body. Keep webhook URLs and signing secrets private.

For structured error reports, inject `@molecule/api-error-tracking-console` and call `app(\Molecule\Core\ErrorTracking::class)->captureException($exception)` from your exception handler. Use `Molecule\Core\Logger` for application logs and `Molecule\Core\Http` for outbound HTTP calls. Laravel resolves the selected providers when the API boots.

## Index and search documents

For a single-process example, set `OPENAI_API_KEY` in the API environment and run the following commands. Indexing and querying send the text to the embeddings service and may incur charges.

```sh
mlcl add @molecule/api-semantic-search
mlcl add @molecule/api-ai-embeddings-openai @molecule/api-ai-vector-store-memory --inject
```

Use the same collection and embedding model for both operations in your Laravel code.

```php
$search = app(\Molecule\Core\SemanticSearch::class);
$search->indexDocuments([
    'collection' => 'guides',
    'documents' => [['id' => 'setup', 'text' => 'Configure PostgreSQL for the API.']],
]);
$hits = $search->search(['collection' => 'guides', 'query' => 'database setup', 'topK' => 3]);
```

The memory store lasts only for the lifetime of the provider instance. For searches across requests, use Chroma or PostgreSQL with pgvector. To use hosted Molecule embeddings, configure `MOLECULE_API_KEY` with the `broker` or `broker:embeddings` scope and run `mlcl swap @molecule/api-ai-embeddings-molecule --replace @molecule/api-ai-embeddings-openai`. If the model or vector dimensions change, index the documents again in a fresh collection.

## Check the project

```sh
mlcl check --steps typecheck,lint,build,unit --json
```

The optional scrypt extension accelerates password migration tests. Allow several minutes for the portable implementation. The PHP checks run PHPStan, Pint, Composer manifest validation and PHPUnit. From the workspace root, the same command also checks the React app. Plain `mlcl check` omits unit tests. Include `unit` to exercise the published npm references.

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

The verifier creates both project types and runs provider swaps and CLI checks with SQLite and PostgreSQL. Chromium exercises signup, an HttpOnly session across reload, profile and password changes, WebSocket presence, comment CRUD, task reordering and completion, bookmarks, follows, reactions, notification preferences, feature flags, targeting rules, project updates, non-admin catalog denials, property publication, shipping address defaults, sign-out, private route redirects and login with the new password. It then enrolls an authenticator and verifies that the API rejects a reused code. After each set of swaps the script boots Laravel and checks the database driver, the SQL store and the cache, queue, email, analytics, secrets, upload, JWT, authenticator, exchange rate, crypto price, named OAuth, HTTP, logger, notification, Git host, audit log, SMS, geocoding, translation, embedding, permissions, web search, OCR, content moderation, search, feature flags, notification center, monitoring, upstream balancer, scheduler, instance leadership, PDF, image and template bindings against the registry. The receipt includes the resolved classes. Vendor delivery and MySQL require separate testing.

A successful run prints the JSON receipt and writes it to the requested new file. In GitHub Actions, download `php-browser-e2e-receipt` from the `php-scaffolds` job. For local runtime development, point `MOLECULE_PHP_PATH` at a trusted checkout’s `php/` directory. Unset it to verify the pinned Git revision.

## Local browser evidence

The [Codex Cloud receipt](evidence/php-browser.json) records the remote runtime checkout at `63ec07fa1e8c6f3f6bf0ab77ae5bbc619de7cb8e`. It includes the Playwright and Chromium versions, the six checks and the seventeen browser steps for each database. The `php-scaffolds` workflow publishes its own receipt after a successful GitHub Actions run.
