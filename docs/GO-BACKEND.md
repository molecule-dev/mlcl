# Go backend support

The Go scaffold uses Go 1.26 or newer. The React full-stack scaffold also uses Node 22 or newer and npm. The active Molecule registry selects the runtime module and supported packages. See current implementation and test coverage in the [Molecule Go scorecard](https://github.com/molecule-dev/molecule/blob/go-backend/go/PARITY.md).

## Start a project

```sh
mlcl create go-demo --type api --backend go
cd go-demo
go run .
```

The API starts on `127.0.0.1:4000` with an application-scoped registry, SQLite, and user, device, and session routes. The scaffold generates a local JWT secret in the ignored `.env` file. Set `PORT` or `HOST` to change the listener and `DATABASE_PATH` to change the SQLite file.

```sh
mlcl create go-demo --type full-stack --framework react --backend go
cd go-demo
npm run dev
```

The full-stack scaffold combines the standard React app in `app/` with Go in `api/`. Vite proxies `/api` and `/health` to the Go server. Set `PORT` in the shell when changing the API port so both processes receive it.

`--language go` also selects the Go backend. With a full-stack preview running, the project root's `npm run test:e2e` runs its generated React Playwright suite.

Set `CORS_ORIGINS` to the permitted origins, comma-separated, if the client and API use different origins. Enable `SECURE_COOKIES=true` when serving HTTPS. `PARTITIONED_COOKIES=true` also requires HTTPS cookies and explicit origins. Deployment can provide `JWT_SECRET` through the process environment.

## Add a package or swap the database

```sh
mlcl add @molecule/api-resource-api-key --inject
mlcl add @molecule/api-resource-address @molecule/api-resource-follow --inject
mlcl swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite
```

Run these commands inside the standalone project or from the full-stack root. Dependencies come from the registry. Applying the same `add --inject` twice leaves one wiring entry per resource. Keep application code in `main.go`. With installation enabled, the CLI checks changes against that code before replacing the generated wiring and records the selection in `molecule.go.json`.

Use `add --inject --no-install` to defer downloading dependencies. The CLI updates the runtime requirement, generated wiring and package selection together, while honoring a Go module replacement that applies to the current requirement. Run `go mod tidy` when you are ready to fetch dependencies and update `go.sum`.

Address, Bookmark, and Follow are opt-in. Select them at creation with `--packages` or later with `add --inject`. Each includes the user resource. Address operations under `/api/addresses` require authentication and access to the caller's own addresses. Follow mutations and viewer state require authentication. The target's follower list at `/api/{targetType}/{targetID}/followers` is public.

After swapping to PostgreSQL, supply `DATABASE_URL` when starting the API. Move existing data separately if needed. PostgreSQL unit checks require a separate `MOLECULE_TEST_POSTGRESQL_URL` with a `go-`-prefixed database name. Apps created with `--packages @molecule/api-database-postgresql` list both settings in `.env.example`. Adding or swapping providers preserves existing environment files.

To use MySQL 8.4, pass `--packages @molecule/api-database-mysql` at creation or run `mlcl swap @molecule/api-database-mysql --replace @molecule/api-database-sqlite`. Set `MYSQL_URL` in the private API environment. Set `MOLECULE_TEST_MYSQL_URL` to a separate `go-`-prefixed database for `mlcl check`. The provider swap changes the generated wiring. Move application data separately.

To use PGlite on a host with Unix sockets, select `@molecule/api-database-pglite`. The API starts its own local engine and persists data in `.mlcl-go-pglite` by default. Set `PGLITE_DATA_DIR` to a private persistent directory for deployment. Use `PGLITE_NODE_DIR` when the locked runtime packages live outside the scaffold's `pglite-runtime` directory. Set `PGLITE_INT8_AS_STRING=true` to return exact decimal text for bigint values read by JavaScript. After `--skip-install`, run `npm ci --prefix pglite-runtime --ignore-scripts` from the API directory before starting the service.

Set `PGLITE_PGVECTOR=true` to make the pinned pgvector extension available. Add `CREATE EXTENSION IF NOT EXISTS vector` to your application migration before creating vector columns or indexes.

Set `PGLITE_EXTENSIONS` to a comma-separated list to make other bundled extensions available to migrations. Supported names are `age`, `pg_hashids`, `pg_ivm`, `pg_textsearch`, `pg_uuidv7`, and `pgtap`.

## Configure password hashing

Go scaffolds use bcrypt. Select `@molecule/api-password-scrypt` with `create --packages` or `add --inject` to use scrypt. For an app already using bcrypt, run `mlcl swap @molecule/api-password-scrypt --replace @molecule/api-password-bcrypt`. Existing bcrypt accounts can still sign in with their current credentials. New and changed scrypt passwords support up to 1,024 UTF-16 code units. Migrating scrypt accounts to bcrypt requires an account migration.

## Configure guest comments

Set `app.Config.AllowGuestComments` and register a `ResourceAccess` policy that grants `resource.Create` for anonymous viewers on the intended parent resources. Guest requests supply `authorName`. Signed-in requests use the authenticated account. Comment and reply listings accept `order=asc` or `order=desc`.

## Select additional locale catalogs

```sh
mlcl add @molecule/api-locales-queue-rabbitmq --inject
```

Go loads the catalogs for installed resources and any additional `@molecule/api-locales-*` packages you select. Each package contains its available languages. Requests can send `Accept-Language` on localized routes.

## Add libraries to the Go API

Select Go API packages by their Molecule package name in `create --packages` or `add --inject`. The generated build checks public entry points for packages listed as `library` in the Go registry. To use a library, import it and configure it explicitly in `main.go` or another application file. Database providers, resources, and the other packages with dedicated scaffold configuration are wired when selected.

```sh
mlcl add @molecule/api-export-pptx @molecule/api-canvas-render --inject
mlcl add @molecule/api-audio-render @molecule/api-video-render @molecule/api-animation-renderer --inject
```

In application code, import `utilities/exportpptx`, `utilities/canvasrender`, `utilities/audiorender`, `utilities/videorender`, or `utilities/animationrenderer` from `github.com/molecule-dev/molecule/go`. Animation includes the canvas library. Audio and video include the application's queue interface and use the in-process provider unless you select a different one.

Call `exportpptx.Export` to produce an editable PowerPoint document. Use `canvasrender.New` for SVG, PNG, or PDF output. For audio, video, or encoded animation, install FFmpeg on the API host and configure the renderer with application-owned input and output directories. Mount rendering handlers from your application when clients need access and apply your access policy to these routes.

## Configure model hosting

```sh
mlcl add @molecule/api-model-hosting-docker --inject
mlcl swap @molecule/api-model-hosting-koyeb --replace @molecule/api-model-hosting-docker
```

Select one provider at creation with `--packages`, or add it later. Set credentials and configuration in the Go API's private environment. The generated API registers the selected provider as both the default and its named application bond.

| Provider  | Environment settings                                                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker    | Set `MODEL_HOST_DOCKER_SCOPE` to a unique lowercase deployment identifier. `DOCKER_SOCKET` and `MODEL_HOST_PUBLIC_HOST` optionally change the local Engine socket and the advertised endpoint host. |
| Cloud Run | Set `GOOGLE_CLOUD_PROJECT` and `GOOGLE_SERVICE_ACCOUNT_JSON`.                                                                                                                                       |
| Koyeb     | Set `KOYEB_API_TOKEN`.                                                                                                                                                                              |
| Modal     | Set `MODAL_TOKEN_ID`, `MODAL_TOKEN_SECRET`, and `MODAL_WORKSPACE`. Use `MODAL_PROXY_TOKEN_ID` and `MODAL_PROXY_TOKEN_SECRET` together for private endpoints.                                        |
| RunPod    | Set `RUNPOD_API_KEY`.                                                                                                                                                                               |

Trusted handlers can resolve the default with `modelhosting.RequireProvider(application.Registry(), "")`. Apply the application's authorization policy before exposing deployment or endpoint management to clients. A swap changes where future operations run. Remove or migrate existing endpoints through their previous provider when appropriate.

## Configure code sandboxes

```sh
mlcl add @molecule/api-code-sandbox-docker --inject
mlcl swap @molecule/api-code-sandbox-e2b --replace @molecule/api-code-sandbox-docker
```

For Docker, set `CODE_SANDBOX_DOCKER_SCOPE` to a unique lowercase deployment identifier. The provider uses a local Unix socket and the already installed `node:22-slim` image by default. Set `DOCKER_SOCKET_PATH` or `CODE_SANDBOX_DOCKER_IMAGE` to change them.

Attach a named volume at `/workspace` to use Docker's passive reads and archive transfer. `ReadOnly` reads and exports files without running a process in the sandbox. `ImportFiles` restores validated data while the sandbox is running and assigns the files to the sandbox user.

For E2B, set a unique `E2B_SCOPE` and supply `E2B_API_KEY` in the API's private environment. `E2B_TEMPLATE_ID` selects the guest image and defaults to `base`. Leave `E2B_ALLOW_OUT` empty to deny guest egress, or provide a comma-separated list of approved destinations.

For `@molecule/api-code-sandbox-flyio`, set `FLY_API_TOKEN` or `FLY_ACCESS_TOKEN`, `FLY_ORG_SLUG`, and a deployment-specific `FLY_SANDBOX_APP_PREFIX`. Use `FLY_SANDBOX_REGION` and `FLY_SANDBOX_IMAGE` to select the Machine region and sandbox image.

For `@molecule/api-code-sandbox-flyio-sprites`, set `SPRITE_TOKEN` and a deployment-specific `SPRITES_NAME_PREFIX` ending in a hyphen. The provider uses private preview URLs.

Resolve the provider with `codesandbox.RequireProvider(application.Registry(), "")` in trusted server code. Authorize access to individual sandboxes before exposing their management or files. A provider swap changes future operations. Sandboxes and their data stay with their original provider.

## Verify identities through Supabase

```sh
mlcl add @molecule/api-external-auth-supabase --inject
```

Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in the API environment. Use `externalauth.VerifyUserToken` with `application.Registry()` in application handlers that accept a Supabase user token. Authorize the returned identity for the operation before acting on its behalf.

The Supabase provider's `AnonClient()` can call PostgREST with Row Level Security. Call `WithUserToken()` for the verified user's database scope. Server code can request `ServiceClient()` after supplying a separate `SUPABASE_SERVICE_ROLE_KEY`. Use that client only after authorizing the administrative operation.

## Enable Dropbox Sign

```sh
mlcl add @molecule/api-esign-hellosign --inject
```

Set `HELLOSIGN_API_KEY` in the API's private environment or `.env`. Use `esign.GetProvider(application.Registry())` in server handlers to create signature requests, retrieve their state and signed documents, or verify callbacks. The scaffold sends test invitations by default. Set `HELLOSIGN_LIVE_REQUESTS=true` when the application is ready to send invitations to real recipients.

## Configure realtime room transports

```sh
mlcl add @molecule/api-realtime-sse --inject
mlcl swap @molecule/api-realtime-ws --replace @molecule/api-realtime-sse
```

Choose SSE at `/sse`, WebSocket at `/ws`, or `@molecule/api-realtime-socketio` at `/socket.io`. Each transport uses the Go API's existing account cookie or authorization header. Pass the API origin to the realtime client and include the frontend origin in `CORS_ORIGINS` when using separate origins. For a same-origin deployment, route the selected transport path to the Go API alongside `/api`.

With `@molecule/api-resource-message` injected, these transports check the authenticated account's thread membership before joining a `thread:<id>` room. Other rooms use the application's realtime join policy.

Set `app.Config.RealtimeSetup` through the scaffold's `newApplication` configuration callback to register a room join guard. Have the guard check application membership before admitting a client. Client room joins require a guard by default. Use `application.Realtime()` in trusted server code to create rooms and publish events.

## Configure video rooms

```sh
mlcl add @molecule/api-video-rooms-daily-co --inject
mlcl swap @molecule/api-video-rooms-livekit --replace @molecule/api-video-rooms-daily-co
```

Select either provider with `--packages` at creation. Daily uses `DAILY_CO_API_KEY` for its hosted API. LiveKit uses `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` from the selected LiveKit deployment. Use HTTPS or WSS for remote LiveKit servers. Put credentials in the API's private environment.

Trusted Go handlers can call `videorooms.NewService(application.Registry())`. The service creates private rooms by default. Authorize participants before issuing join tokens.

## Configure OCR

```sh
mlcl add @molecule/api-ocr-tesseract --inject
mlcl swap @molecule/api-ocr-textract --replace @molecule/api-ocr-tesseract
```

Select one OCR provider when creating an API or add it to an existing project. Server handlers can use `ocr.RequireProvider(application.Registry())` to recognize a document. OCR uses the app's registry and leaves HTTP route authorization to the application.

| Provider                      | Configuration                                                                                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@molecule/api-ocr-tesseract` | Install the native `tesseract` executable and language data. Set `TESSERACT_LANGUAGE` for a language other than `eng`.                                    |
| `@molecule/api-ocr-textract`  | Set `AWS_TEXTRACT_REGION` and configure the API process's AWS credential chain. The scaffold uses a regional AWS endpoint.                                |
| `@molecule/api-ocr-molecule`  | Set the server-side `MOLECULE_API_KEY` in the API environment.                                                                                            |
| `@molecule/api-ocr-llm`       | Inject a vision-capable chat provider and set `OCR_MODEL` to a model it serves. If several chat providers are configured, set `AI_CHAT_DEFAULT_PROVIDER`. |
| `@molecule/api-ocr-teleocr`   | Run a local TeleOCR-compatible inference server. Set `LOCAL_AI_BASE_URL` for the app's local chat provider and optionally override `TELEOCR_MODEL`.       |

Tesseract uses installed language data by default. Set `TESSERACT_DATA_DIR` for a specific installed model directory. To load models from a directory or a trusted HTTPS mirror, set `TESSERACT_MODEL_SOURCE` and an absolute, application-owned `TESSERACT_MODEL_CACHE` path. The source serves `.traineddata.gz` files by default. Set `TESSERACT_MODEL_COMPRESSED=false` for uncompressed `.traineddata` files.

## Configure identity verification

```sh
mlcl add @molecule/api-kyc-stripe-identity --inject
```

Set `STRIPE_SECRET_KEY` for creating, reading, and canceling Stripe Identity sessions. Set `STRIPE_IDENTITY_WEBHOOK_SECRET` for signature verification. The application can use `kyc.GetProvider(application.Registry())` from trusted Go handlers. Authorize the account before opening its verification session. Set `STRIPE_IDENTITY_METADATA_NAMESPACE=go-` when sharing a Stripe test account with other runtimes.

## Configure uploads and search

```sh
mlcl add @molecule/api-uploads-filesystem @molecule/api-search-sqlite --inject
```

The filesystem provider stores uploads in `FILE_UPLOAD_PATH`, which defaults to `uploads` under the API's working directory. Use a directory owned by the application. Trusted Go code can retrieve the providers with `uploads.GetProvider` and `search.GetProvider` using the application's registry. Add any HTTP handlers in your application and enforce access there.

### Store uploads in S3

```sh
mlcl swap @molecule/api-uploads-s3 --replace @molecule/api-uploads-filesystem
```

Select `@molecule/api-uploads-s3` with `--packages` at creation or `add --inject` when adding uploads to an existing app. Set `AWS_S3_BUCKET` to an existing private bucket and `AWS_S3_PREFIX` to a dedicated key prefix. The scaffold adds a trailing slash when needed and checks that the bucket is reachable at startup.

Set `AWS_S3_REGION` for the bucket's region. For MinIO or another S3-compatible service, set `AWS_S3_ENDPOINT` and enable `AWS_S3_FORCE_PATH_STYLE=true` when the service uses path-style addressing. Supply `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` together for explicit credentials, with `AWS_SESSION_TOKEN` for temporary credentials. You can also use the AWS SDK's default credential chain.

The swap directs subsequent upload operations to S3. Move any existing files that the application still needs before starting it with the new storage provider.

Use `mlcl swap @molecule/api-uploads-mirror --replace @molecule/api-uploads-s3` to store every upload in both the application directory and the private S3 bucket. Use the same S3 settings and set `FILE_UPLOAD_PATH` to a private, writable directory. Both copies must succeed before the upload is committed. Reads try the filesystem first, then S3. Preserve the returned file ID when reading or deleting an upload.

From the built MLCL checkout, run `node scripts/verify-go-s3-uploads.mjs` to check filesystem, S3, and mirrored uploads in a generated SQLite app against loopback MinIO. Set `DEPLOY_TARGET_S3_ENDPOINT`, `DEPLOY_TARGET_S3_ACCESS_KEY_ID`, and `DEPLOY_TARGET_S3_SECRET_ACCESS_KEY`. The fixture uses `DEPLOY_TARGET_S3_REGION` when set and creates its own bucket with a `go-` name.

### Configure search

SQLite and PostgreSQL search use the application's database. Choose `@molecule/api-search-sqlite` for SQLite and `@molecule/api-search-postgres` for PostgreSQL. A database swap must leave the selected search provider compatible. To change engines while using SQL search, swap to a remote search provider, change the database, then swap to the matching SQL search provider. Rebuild your indexes after changing search providers.

| Search provider                      | Environment settings                                                                                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@molecule/api-search-elasticsearch` | `ELASTICSEARCH_URL` defaults to `http://localhost:9200`. Set `ELASTICSEARCH_API_KEY` or both `ELASTICSEARCH_USERNAME` and `ELASTICSEARCH_PASSWORD` for remote services. |
| `@molecule/api-search-meilisearch`   | `MEILISEARCH_URL` defaults to `http://localhost:7700`. Set `MEILISEARCH_API_KEY` for non-loopback or authenticated local services.                                      |
| `@molecule/api-search-typesense`     | `TYPESENSE_HOST`, `TYPESENSE_PORT`, and `TYPESENSE_PROTOCOL` default to `localhost`, `8108`, and `http`. Set `TYPESENSE_API_KEY`.                                       |

Give each deployment that shares a remote search service a distinct `SEARCH_INDEX_PREFIX`. Use HTTPS for non-loopback addresses. The app checks the selected search endpoint during startup.

Elasticsearch requires a lowercase prefix that starts with a letter or digit. The API key takes precedence over Basic authentication. Its startup check reads a fixture path under the configured namespace and accepts a missing document or index, so the credential only needs read access to that namespace for startup.

## Configure a vector store

Select memory, PostgreSQL pgvector, Chroma, or Pinecone explicitly. The Go vector-store core alone leaves the app's vector bond unconfigured. Memory keeps vectors in the running process and is suitable for development.

```sh
mlcl add @molecule/api-ai-vector-store-memory --inject
mlcl swap @molecule/api-ai-vector-store-pgvector --replace @molecule/api-ai-vector-store-memory --no-interactive
mlcl check --steps typecheck,lint,build,unit
```

Set `VECTOR_STORE_NAMESPACE` to an identifier unique to the app when using pgvector or Chroma. Keep it consistent across restarts. For pgvector, set `PGVECTOR_URL` to the PostgreSQL vector database. Provision the `vector` extension there. The app database and vector database are configured separately, so the API can use SQLite with pgvector.

For Chroma, set `CHROMA_URL` to the trusted HTTPS service origin or a local loopback origin. Set `CHROMA_TENANT` and `CHROMA_DATABASE` when using a nondefault namespace on the server, and set `CHROMA_API_KEY` for an authenticated endpoint. These settings belong in the API's private `.env`, in `api/` for React full-stack projects. The Chroma client refuses redirects.

For Pinecone, set `PINECONE_API_KEY` in the private API environment and choose an app-specific lowercase `PINECONE_INDEX_PREFIX` ending in a dash. Use the same prefix after restarts so the app can access its existing indexes. Set `PINECONE_CLOUD` and `PINECONE_REGION` for serverless indexes outside the default AWS `us-east-1` region.

Use `vectorstore.RequireProvider(application.Registry())` from server code. Each provider keeps its own vectors. Move records explicitly when changing storage.

Run `node scripts/verify-go-vector-store.mjs` with `MOLECULE_TEST_PGVECTOR_URL` pointing at a loopback PostgreSQL 16 service with pgvector and a role that can create isolated databases. Set `MOLECULE_TEST_CHROMA_URL` to a loopback Chroma service for live checks. The verifier uses a loopback protocol fixture when Chroma is unavailable.

## Configure geolocation

The Go geolocation core leaves the application unbonded until you select a provider. Mapbox, Photon, and Nominatim support forward and reverse geocoding, autocomplete, and distance calculations.

```sh
mlcl add @molecule/api-geolocation-mapbox --inject
mlcl swap @molecule/api-geolocation-photon --replace @molecule/api-geolocation-mapbox --no-interactive
mlcl swap @molecule/api-geolocation-nominatim --replace @molecule/api-geolocation-photon --no-interactive
mlcl check --steps typecheck,lint,build,unit
```

Set a scoped `MAPBOX_ACCESS_TOKEN` for Mapbox in the API's private `.env`. The server resolves it through the application secrets service and uses Mapbox's fixed HTTPS origin. For Photon, set `PHOTON_BASE_URL` to a trusted service you operate. For Nominatim, set `NOMINATIM_BASE_URL` to your trusted service and `NOMINATIM_USER_AGENT` to an identifying value for your app. If you set `NOMINATIM_EMAIL`, the provider includes it as a contact address in requests. Use HTTPS or a loopback HTTP address in local development. All three providers refuse redirects. A React full-stack project stores its Go API settings in `api/`. Generated examples leave these settings empty.

For Nominatim autocomplete, choose an instance whose policy allows it. The OpenStreetMap public instance forbids autocomplete and limits request rates. [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)

Application code can call `geolocation.New(application.Registry())` to use the typed service. Provider requests may send address or coordinate data to the selected service. Keep this choice explicit in production.

`node scripts/verify-go-geolocation.mjs` uses synthetic inputs and loopback servers to check the generated Go apps, provider swaps, app secret handling, and protocol behavior.

## Configure web content

```sh
mlcl add @molecule/api-web-content-readability --inject
mlcl swap @molecule/api-web-content-molecule --replace @molecule/api-web-content-readability --no-interactive
mlcl check --steps typecheck,lint,build,unit
```

Readability extracts supplied HTML and fetches public pages without browser scripts or credentials. Hosted Molecule also supports browser-backed page extraction. Set `MOLECULE_API_KEY` in the Go API's private `.env` with the `broker` or `broker:web-content` scope. Use `MOLECULE_SERVICES_URL` for a trusted alternate service. React full-stack projects keep Go API settings in `api/`.

Go application code uses `webcontent.FetchContent` and `webcontent.ExtractContent` with `application.Registry()`. The hosted provider sends the requested URL or HTML to the configured service.

## Configure public web search

Select a provider explicitly. The Go web search core alone leaves the application's web search bond unconfigured.

```sh
mlcl add @molecule/api-web-search-brave --inject
mlcl swap @molecule/api-web-search-molecule --replace @molecule/api-web-search-brave --no-interactive
mlcl check --steps typecheck,lint,build,unit
```

Set `BRAVE_SEARCH_API_KEY` for Brave or `MOLECULE_API_KEY` for hosted Molecule in the Go API's private `.env`. The hosted project key needs the `broker` or `broker:web-search` scope. For a React full-stack project the Go API lives in `api/`. The selected provider requires its key at startup. Generated examples leave the key empty, and adding or swapping a provider preserves the app's environment files.

The scaffold bonds the selected provider to `application.Registry()` through `core/websearch`. Call `websearch.RequireProvider(application.Registry())` from server code, then pass a query and `websearch.Options` to `Search`. Treat returned titles, links, and descriptions as untrusted data. The generated provider uses the service's public HTTPS endpoint and refuses redirects.

`node scripts/verify-go-web-search.mjs` checks both providers against isolated loopback stubs using synthetic keys. It checks the standalone swap, the generated React Go API, request formats, credential errors, redirects, and rate limiting.

## Configure logging

```sh
mlcl add @molecule/api-logger --inject
mlcl swap @molecule/api-logger-pino --replace @molecule/api-logger-console
mlcl swap @molecule/api-logger-winston --replace @molecule/api-logger-pino
mlcl swap @molecule/api-logger-axiom --replace @molecule/api-logger-winston
```

Select `@molecule/api-logger` at creation with `--packages` or inject it into an existing Go app. The scaffold selects the text console logger by default. Pino and Winston produce structured JSON. Axiom writes text to standard error and can send structured logs to a dataset.

Set both `AXIOM_TOKEN` and `AXIOM_DATASET` in the API environment or its ignored `.env` file to enable Axiom ingestion. Leave both blank for console-only logs. Set `AXIOM_ORG_ID` when a personal token needs an organization. `AXIOM_EDGE_URL` optionally selects an official regional HTTPS ingest origin. The scaffold rejects redirects and drains its Axiom queue during shutdown.

Set `LOG_LEVEL` in the API environment or its ignored `.env` file. The application uses `info` when the value is missing or unrecognized. Supported levels are `trace`, `debug`, `info`, `warn`, `error`, and `silent`. Go code can log through `logger.NewBondProxy(application.Registry(), nil)`. To adjust the level at runtime, use `bond.Get[logger.Logger]` with `logger.Category` and call `SetLevel` on the registered `*logger.Proxy`.

The request logger records the route pattern, method, status, and duration. Keep credentials and request payloads out of custom log messages and fields. Run `node scripts/verify-go-logger.mjs` from the built checkout to verify provider swaps, app-scoped levels, and request-log redaction.

## Configure error tracking

```sh
mlcl add @molecule/api-error-tracking-console --inject
mlcl swap @molecule/api-error-tracking-sentry --replace @molecule/api-error-tracking-console
```

Use a Molecule Go runtime that exposes application-scoped error tracking. The console provider sends reports to the app's selected logger. Sentry requires a canonical HTTPS project DSN in `SENTRY_DSN`. Supply a hosted organization ingest URL such as `https://examplePublicKey@o123.ingest.sentry.io/17`. `SENTRY_ENVIRONMENT` defaults to `NODE_ENV` when unset. Set `SENTRY_TRACES_SAMPLE_RATE` to a number from zero to one to enable trace sampling. The scaffold flushes the configured Sentry provider during shutdown.

Retrieve the selected provider with `errortracking.GetProvider(application.Registry())` from `github.com/molecule-dev/molecule/go/core/errortracking` in application code.

## Configure SMS delivery

```sh
mlcl add @molecule/api-sms-twilio --inject
mlcl swap @molecule/api-sms-vonage --replace @molecule/api-sms-twilio
```

Use a Molecule Go runtime that exposes application-scoped SMS delivery. Set the provider's credentials in the API environment or its private `.env`. Twilio uses `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER` or `TWILIO_MESSAGING_SERVICE_SID`. Vonage uses `VONAGE_API_KEY`, `VONAGE_API_SECRET`, and `VONAGE_FROM_NUMBER`. Configure an approved E.164 number or alphanumeric sender ID. The scaffold uses each provider's official HTTPS endpoint.

Call `sms.Send` from `github.com/molecule-dev/molecule/go/core/sms` with `application.Registry()` to deliver an SMS from application code. `node scripts/verify-go-sms-tracking.mjs` checks the generated provider bindings, swaps, and isolated loopback protocols with synthetic settings.

## Configure an outbound HTTP client

```sh
mlcl add @molecule/api-http --inject
mlcl swap @molecule/api-http-axios --replace @molecule/api-http-fetch
```

Select `@molecule/api-http` at creation with `--packages` or inject it into an existing Go app. The scaffold selects Fetch by default. Go code calls the typed `httpclient` helpers with `application.Registry()`. The Axios-compatible provider also supports request, response, and error interceptors on its client instance.

Set `HTTP_CLIENT_BASE_URL` in the API environment or its ignored `.env` file to make relative requests against a trusted origin. Absolute requests and request-level base URLs must stay on that origin when the setting is present. With no base URL, callers supply an absolute URL or a base URL per request. Pass only trusted destinations. The scaffold disables automatic redirects and uses the runtime defaults of a 10-second request timeout and a 4 MiB buffered response limit.

Run `node scripts/verify-go-http-client.mjs` from the built checkout to exercise Fetch and Axios swaps against loopback HTTP fixtures.

## Schedule recurring jobs

```sh
mlcl add @molecule/api-cron --inject
mlcl swap @molecule/api-cron-bullmq --replace @molecule/api-cron-node-cron
```

The default Go cron provider runs in-process. Set `MOLECULE_CRON_TIMEZONE` to an IANA timezone for schedules that omit a timezone. To share durable schedules across replicas, install `bullmq@5.81.3` and `ioredis@5.11.1` in a dedicated Node project and set `MOLECULE_BULLMQ_NODE_DIR` to that directory. Set `REDIS_URL` and a `MOLECULE_CRON_QUEUE` unique to the application. Every replica must register its handlers on boot. The app closes its cron provider during shutdown.

Use `cron.Schedule` from `github.com/molecule-dev/molecule/go/core/cron` with `application.Registry()`. Give recurring handlers idempotent side effects so a retried or concurrent execution remains safe.

## Configure job queues

```sh
mlcl add @molecule/api-queue --inject
mlcl swap @molecule/api-queue-redis --replace @molecule/api-queue-memory
mlcl swap @molecule/api-queue-rabbitmq --replace @molecule/api-queue-redis
```

Select `@molecule/api-queue` at creation with `--packages` or inject it into an existing Go app. The queue uses memory by default, so jobs live in the API process and disappear when it exits. Trusted Go code opens queues with `queue.OpenQueue(ctx, application.Registry(), name)` and can use `queue.Send`, `queue.Receive`, or `queue.Subscribe` through the application registry.

| Queue provider                 | Required settings                                                     |
| ------------------------------ | --------------------------------------------------------------------- |
| `@molecule/api-queue-memory`   | None.                                                                 |
| `@molecule/api-queue-redis`    | `REDIS_URL` (`redis://` or `rediss://`) and `QUEUE_REDIS_NAMESPACE`.  |
| `@molecule/api-queue-rabbitmq` | `RABBITMQ_URL` (`amqp://` or `amqps://`) and `QUEUE_RABBITMQ_PREFIX`. |

Give each deployment its own queue scope and share it with its replicas. Redis and RabbitMQ scopes start with a letter or digit and can include up to 80 letters, digits, underscores, and hyphens. The RabbitMQ scaffold appends a period to the scope. For example, a scope of `orders` permits `orders.process-payment`. Use a broker account with permissions limited to that application's queues. Put connection settings in the API environment or its ignored `.env` file. Redis and RabbitMQ check the connection at startup. Drain outstanding jobs before swapping providers.

To share Redis jobs with the TypeScript queue provider, run `npm ci --prefix bullmq-runtime --ignore-scripts` from the Go API directory. Set `QUEUE_REDIS_BULLMQ_NODE_DIR=bullmq-runtime`, `REDIS_URL` to the shared broker, and `QUEUE_REDIS_NAMESPACE` to the exact BullMQ prefix used by the TypeScript app, including any trailing colon. Provision Node.js and the installed directory wherever the API process runs. The Go API acquires a BullMQ lock for each received job and uses that lock to acknowledge or retry it.

Run `node scripts/verify-go-queue.mjs` from the built checkout with `MOLECULE_TEST_REDIS_URL` and `MOLECULE_TEST_RABBITMQ_URL` set to loopback services. Pass `--redis-only` to exercise the native Redis and BullMQ modes with Redis alone. The verifier creates temporary SQLite files and owns only its dedicated `go-` namespaces and queues.

### Use Amazon SQS

Select `@molecule/api-queue-sqs` with `mlcl create --packages` or run `mlcl add @molecule/api-queue-sqs --inject` if the app has no queue provider. For an app using memory, run `mlcl swap @molecule/api-queue-sqs --replace @molecule/api-queue-memory`.

Set `AWS_REGION` to the queues' AWS region and `QUEUE_SQS_ACCOUNT_ID` to the 12-digit owner account. Set `QUEUE_SQS_PREFIX` to a prefix unique to the deployment. Use up to 64 ASCII letters, digits, hyphens or underscores. Start with a letter or digit and end with a hyphen or underscore. Pass the full scoped queue name when opening a queue. For example, `orders-production-` permits `orders-production-delivery`.

The AWS SDK uses its default credential chain. Give the deployment an AWS role or profile limited to the queues it uses. The scaffold validates the settings at startup and resolves queues on demand. Provision queues in the configured account and region before starting workers. The scaffold leaves automatic queue creation disabled and starts with an empty settings example.

Run `node scripts/verify-go-sqs.mjs` from the built checkout to exercise the generated SQLite app, both swap directions, and scoped SQS operations against a loopback fixture with synthetic AWS credentials.

## Enable process lifecycle

```sh
mlcl create orders --type api --language go --packages @molecule/api-process-lifecycle
mlcl add @molecule/api-process-lifecycle --inject
mlcl check --steps typecheck,lint,build,unit
```

`@molecule/api-process-lifecycle` selects the native Go `net/http` provider through the existing `@molecule/api-process-lifecycle-express` package name. You can also select that provider directly. Each app owns its provider and registers a readiness check against its database. The HTTP listener serves `/health/live` and `/health/ready` through the lifecycle provider. Readiness requires two consecutive passing probes. During shutdown, readiness returns `503` and responses ask clients to close the connection while in-flight requests finish.

The generated entry point handles SIGINT and SIGTERM. It runs drain hooks, waits for routing to react to the failed readiness probe, drains HTTP requests, and runs ordered shutdown hooks before closing application services. The current Go runtime defaults to a five-second routing wait and a 25-second HTTP drain. Use `SHUTDOWN_LB_FLIP_WAIT_MS` and `SHUTDOWN_TIMEOUT_MS` to configure those intervals. Register hooks on the provider returned by `processlifecycle.GetProvider(application.Registry())` before serving.

Injection migrates the stock Go serving block and keeps the surrounding application code. If you wrote your own server startup, use the generated serving helper with an open listener and keep the application close deferred until it returns.

```go
listener, err := net.Listen("tcp", server.Addr)
if err != nil {
    return err
}
defer listener.Close()
return serveScaffoldHTTP(ctx, server, listener, application.Registry())
```

Run `node scripts/verify-go-process-lifecycle.mjs` from the built checkout to check scaffold creation, injection, readiness, and ordered shutdown with SQLite and a loopback HTTP listener.

## Stage Go apps with Docker Compose

```sh
mlcl stage up --check
mlcl stage up
mlcl stage list
mlcl stage status
mlcl stage logs --service api
mlcl stage down
```

Run these commands in a generated Go API or React full-stack project. Staging uses the native Go Docker Compose driver from the runtime version in the API `go.mod`. It requires Docker Compose 2.24 or newer, an API `go.sum`, and a root `package-lock.json` for React. Compose builds the Go API and optional Vite/Nginx images.

`stage up --check` validates the generated native Compose configuration in a temporary directory. The check creates no project staging state and starts no containers. A deployment binds only to loopback and scopes its Compose name and allocated ports to the project and branch. The native driver keeps its artifacts under `.molecule/staging/` and tracks environments in `.molecule/staging.json`.

SQLite staging uses `/srv/data/go-app.sqlite` on the staging volume. PostgreSQL staging uses the branch’s Compose database and private credentials. React staging serves the app through Nginx and forwards `/api` to the Go service. Go staging supports API, app, and combined logs.

### Stage a local embeddings worker

The native Compose driver stages either local embeddings provider with Molecule Go runtime `v0.0.0-20261209082827-d144372e8c8b` or newer. From the Go API directory, run the following if its `go.mod` uses an earlier version.

```sh
GOWORK=off go get github.com/molecule-dev/molecule/go@v0.0.0-20261209082827-d144372e8c8b
GOWORK=off go mod tidy
```

Keep the selected [local model bundle](#run-embeddings-on-a-local-cpu) outside the project and set the matching model-path setting in the API’s private `.env`. `mlcl stage up --check` verifies the worker manifests, pinned model files, and generated Compose configuration. The deployment image installs the locked Node worker and mounts the verified model repository read-only. You can inspect logs, check status, or bring the deployment down even if its model bundle is unavailable.

## Capture channel messages during development

```sh
mlcl add @molecule/api-channel-capture --inject
```

Select channel capture at creation with `--packages` or inject it into an existing Go app. It includes `@molecule/api-channel`. Go code obtains the app's provider with `channel.RequireProvider(application.Registry())`. Selecting the core alone leaves provider configuration to the application.

Capture intercepts sends locally and returns synthetic message receipts. The console activity sink records receipt metadata through the app logger when configured. Recipients, message text, buttons, and attachment details stay outside the capture log. Capture provides no inbound authentication capability. Use `channel.DecodeVerified` when handling inbound requests from a configured delivery provider.

Run `node scripts/verify-go-channel.mjs` to verify local capture alongside webhook capture and logging in a generated SQLite app.

## Capture webhooks during development

```sh
mlcl add @molecule/api-webhook-capture --inject
```

Select the capture provider at creation with `--packages` or inject it into an existing Go app. It includes `@molecule/api-webhook`. Go code calls `webhook.NewService(application.Registry())` to use the bound provider. Selecting the webhook core alone leaves provider configuration to the application.

Capture intercepts delivery locally and returns synthetic receipts. The console activity sink records the event name and receipt metadata through the app logger when one is configured. Capture excludes payloads and leaves registration and delivery-history lists empty.

## Deliver Go webhooks over HTTPS

```sh
mlcl add @molecule/api-webhook-http --inject
mlcl check
```

Select HTTP delivery at creation with `--packages @molecule/api-webhook-http`. If the app already uses capture, replace it with `mlcl swap @molecule/api-webhook-http --replace @molecule/api-webhook-capture`.

Register destinations through `webhook.NewService(application.Registry())` from authorized application code. The HTTP provider signs deliveries to public HTTPS endpoints and rejects private addresses and redirects. Registrations and recent delivery history are kept in memory for the running application. Application shutdown releases the provider's connections.

## Queue Go webhooks

```sh
mlcl add @molecule/api-webhook-queue --inject
mlcl check
```

Select the queue at creation with `--packages @molecule/api-webhook-queue`. Use `mlcl swap @molecule/api-webhook-queue --replace @molecule/api-webhook-http` to change the active HTTP provider, or use the capture package name with `--replace` to change from capture.

The queue accepts deliveries in the background and applies the same public HTTPS destination policy as direct HTTP delivery. Dispatch returns acceptance receipts. Use `GetDeliveryLog` to see final outcomes. The in-memory queue rejects a batch exceeding its available capacity with `ErrQueueFull`. Application shutdown gives accepted jobs up to two seconds to finish before canceling outstanding attempts.

Run `node scripts/verify-go-webhook.mjs` from the built checkout to verify the SQLite scaffold, provider swaps, loopback rejection, and queue shutdown in isolated fixtures.

## Configure uptime probes

```sh
mlcl add @molecule/api-uptime --inject
mlcl swap @molecule/api-uptime-molecule --replace @molecule/api-uptime-fetch
```

Select `@molecule/api-uptime` at creation or inject it into an existing Go app. The scaffold selects `@molecule/api-uptime-fetch` by default. Fetch runs bounded HTTP(S) probes against public IP addresses and checks each redirect target. Trusted Go code calls `uptime.Probe(ctx, application.Registry(), spec)` through the runtime interface. Add any HTTP handlers and authorization in your own app.

Select `@molecule/api-uptime-molecule` to use the hosted probe and scheduled-monitor service. Set `MOLECULE_API_KEY` in the API environment or its ignored `.env` file to a Molecule project API key or sandbox token with `broker` or `broker:uptime` scope. Set `MOLECULE_SERVICES_URL` when using an alternate trusted service endpoint. Startup validates the credential format and endpoint. The hosted service authorizes requests when the app uses it.

Run `node scripts/verify-go-uptime.mjs` from the built checkout to exercise the generated SQLite app, default Fetch guard, and hosted swaps against a loopback service with a synthetic credential.

## Configure speech

Select a speech provider when creating a Go API or inject it into an existing app.

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-ai-speech-molecule
mlcl add @molecule/api-ai-speech-molecule --inject
mlcl check
```

The hosted provider requires `MOLECULE_API_KEY` with `broker` or `broker:speech` scope. The OpenAI provider requires `OPENAI_API_KEY`. Set the selected key in the Go API environment or private `.env` before starting the app. Each provider uses its official HTTPS endpoint.

```sh
mlcl swap @molecule/api-ai-speech-openai --replace @molecule/api-ai-speech-molecule
```

Retrieve the provider with `aispeech.RequireProvider(application.Registry())` from `github.com/molecule-dev/molecule/go/core/aispeech`. Both providers support `aispeech.Synthesizer` and `aispeech.Transcriber`. OpenAI also supports `aispeech.Translator`. Select `@molecule/api-ai-speech` alone to use the core API without configuring a provider.

## Configure summarization

Select hosted Molecule summarization when creating a Go API or inject it into an existing app.

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-ai-summarization-molecule
mlcl add @molecule/api-ai-summarization-molecule --inject
mlcl check
```

Set `MOLECULE_API_KEY` in the Go API environment or its private `.env` to a Molecule project key with `broker` or `broker:ai-summarization` scope. The API requires a key at startup and uses the official hosted endpoint. The generated `.env.example` leaves the setting blank.

Retrieve the provider with `aisummary.RequireProvider(application.Registry())` from `github.com/molecule-dev/molecule/go/core/aisummary`. Select `@molecule/api-ai-summarization` alone to use the core API without configuring a provider.

## Configure video generation

Select MiniMax when creating a Go API or inject it into an existing app.

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-ai-video-generation-minimax
mlcl add @molecule/api-ai-video-generation-minimax --inject
mlcl check
```

Set `MINIMAX_API_KEY` in the API process environment or private `.env` before starting the app. The scaffold sends the key only to the official MiniMax endpoint and defaults to `MiniMax-H3`. To select another supported model, set `GenerateParams.Model` when submitting a job. The generated `.env.example` leaves the key blank.

Retrieve the provider with `aivideo.RequireProvider(application.Registry())` from `github.com/molecule-dev/molecule/go/core/aivideo`. Call `Generate` to submit an asynchronous job and `GetStatus` to retrieve its current state and completed video URL. Select `@molecule/api-ai-video-generation` alone to use the core API without configuring a provider.

## Configure analytics

Go analytics is opt-in. The core alone leaves the application's analytics bond unconfigured. Select Axiom, Mixpanel, PostHog, or a first-party HTTP sink.

```sh
mlcl add @molecule/api-analytics-axiom --inject
mlcl swap @molecule/api-analytics-http --replace @molecule/api-analytics-axiom --no-interactive
mlcl check --steps typecheck,lint,build,unit
```

Set `AXIOM_TOKEN` and `AXIOM_DATASET` together in the Go API's private `.env`. Set `AXIOM_ORG_ID` only when your token requires it. Axiom uses its central HTTPS endpoint by default. `AXIOM_EDGE_URL` can select an Axiom regional HTTPS origin under `edge.axiom.co`. The app uses its secrets service to read these values. Leaving both the token and dataset empty disables sending. The application drains queued Axiom events during bounded shutdown.

For PostHog, set `POSTHOG_API_KEY` to the project API key. `POSTHOG_HOST` defaults to `https://us.i.posthog.com`; use `https://eu.i.posthog.com` for an EU project or set your self-hosted origin. For self-hosted PostHog, configure the key and origin together in `.env` or together in the process environment. `POSTHOG_GROUP_TYPE` defaults to `company`. With a project key, the app batches events and drains them during bounded shutdown.

For Mixpanel, set `MIXPANEL_TOKEN` to the project token. `MIXPANEL_HOST` defaults to `https://api.mixpanel.com`. Select `https://api-eu.mixpanel.com` or `https://api-in.mixpanel.com` for a regional project. `MIXPANEL_GROUP_TYPE` defaults to `company`. Events are sent immediately when the token is set.

For the HTTP sink, set `MOLECULE_ANALYTICS_URL` to your explicit first-party HTTPS endpoint. Loopback HTTP works for local testing. All four clients refuse redirects. React full-stack projects store these settings in `api/.env`. Generated examples leave the settings empty.

Use `analytics.Track(ctx, application.Registry(), event)` to emit an event from app code. The scaffold leaves general request instrumentation up to the application.

`node scripts/verify-go-analytics.mjs` checks generated apps, provider swaps, Axiom shutdown and loopback protocols with synthetic events.

## Configure AI embeddings

Select a single provider with `--packages` when creating a Go backend or `add --inject` in an existing project. The core package `@molecule/api-ai-embeddings` can be added on its own without enabling a hosted provider. The selected provider binds to the application registry. The scaffold keeps embedding calls in your app code.

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-ai-embeddings-openai
mlcl add @molecule/api-ai-embeddings-openai --inject
mlcl swap @molecule/api-ai-embeddings-gemini --replace @molecule/api-ai-embeddings-openai
mlcl check --steps typecheck,lint,build,unit
```

| Provider                               | Required credential                     | Optional API base URL          |
| -------------------------------------- | --------------------------------------- | ------------------------------ |
| `@molecule/api-ai-embeddings-openai`   | `OPENAI_API_KEY`                        | `OPENAI_EMBEDDINGS_BASE_URL`   |
| `@molecule/api-ai-embeddings-gemini`   | `GOOGLE_AI_API_KEY` or `GEMINI_API_KEY` | `GEMINI_EMBEDDINGS_BASE_URL`   |
| `@molecule/api-ai-embeddings-molecule` | `MOLECULE_API_KEY`                      | `MOLECULE_EMBEDDINGS_BASE_URL` |

Supply the key in the Go API environment or private `.env` (`api/.env` for a full-stack project). The selected provider requires a key at startup. Generated `.env.example` files leave credentials blank. Each provider uses its official HTTPS API base by default. Set its optional API base only for a trusted gateway authorized to receive the key and embedding inputs. Include any API path prefix required by that gateway. Literal loopback IP addresses can use HTTP for local fixtures. The client refuses redirects.

Use `embeddings.RequireProvider(application.Registry())` from `github.com/molecule-dev/molecule/go/core/embeddings` to resolve the provider. Pass it to `embeddings.EmbedQuery` and `embeddings.EmbedDocuments`. Keep the model and vector dimensions consistent between indexing and queries. Plan to re-embed existing vectors when a swap changes the model or dimensions.

`node scripts/verify-go-embeddings.mjs` checks generated API and React Go backends, provider swaps, compiler rollback, and the three provider protocols on loopback with synthetic credentials and text.

### Run embeddings on a local CPU

Select `@molecule/api-ai-embeddings-local` for BGE small or `@molecule/api-ai-embeddings-embeddinggemma` for EmbeddingGemma text inference. Use `--packages` at creation, `add --inject` in an existing Go API, or `swap --replace` when changing the selected embeddings provider. The CLI creates `embeddings-worker/` in the API directory with the npm and model locks.

From the Go API directory, install the locked CPU worker with Node 22 or newer.

```sh
npm ci --prefix embeddings-worker --ignore-scripts
```

Use `embeddings-worker/models.lock.json` to obtain the listed files from the exact model revision. Place only those files under `<model-root>/<repository>/`, preserving the paths from the lock. Copy from a download or cache directory into a clean deployment directory so the model bundle contains only the listed files. Keep that bundle read-only in the running API.

| Provider                                     | Model bundle                               | Required Go API setting                    |
| -------------------------------------------- | ------------------------------------------ | ------------------------------------------ |
| `@molecule/api-ai-embeddings-local`          | `Xenova/bge-small-en-v1.5`, FP32           | `MOL_EMBEDDINGS_LOCAL_MODEL_PATH`          |
| `@molecule/api-ai-embeddings-embeddinggemma` | `onnx-community/embeddinggemma-2-ONNX`, q8 | `MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH` |

Set the provider’s model path to `<model-root>` in the API environment or its private `.env`. The app verifies the bundled file sizes and SHA-256 digests before opening the database and runs the Node worker without remote model downloads. `MOLECULE_EMBEDDINGS_NODE_DIR` can point to a relocated copy of the generated worker directory and its installed dependencies. Use a deployment image with Node and the pinned worker for local inference. The app starts the worker on the first embedding call and closes it during shutdown.

## Transform images

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-image-jimp
mlcl add @molecule/api-image-jimp --inject
mlcl swap @molecule/api-image-molecule --replace @molecule/api-image-jimp
```

Jimp processes JPEG, PNG, GIF, and TIFF locally in Go. Select `@molecule/api-image-sharp` for a deployment with ImageMagick 7 and optional FFmpeg. Install libavif's `avifenc` to retain EXIF, XMP, and ICC profiles in AVIF output when requested. Configure absolute executable paths through `MOLECULE_IMAGE_MAGICK_PATH`, `MOLECULE_IMAGE_FFMPEG_PATH`, and `MOLECULE_IMAGE_AVIF_ENCODER_PATH` when they are absent from `PATH`.

For `@molecule/api-image-molecule`, set `MOLECULE_API_KEY` to a server-side key with `broker` or `broker:image` scope. Use `MOLECULE_SERVICES_URL` only for a trusted gateway. Pass `application.Registry()` to functions such as `image.Resize` from `github.com/molecule-dev/molecule/go/core/image` to use the configured provider.

## Configure image generation

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-ai-image-generation-molecule
mlcl add @molecule/api-ai-image-generation-molecule --inject
```

Set `MOLECULE_API_KEY` to an image-generation-enabled Molecule project key in the API process environment or its private `.env`. The scaffold scopes the key to `https://api.molecule.dev/api/v1/services` and leaves the example setting blank.

For native providers, select one of the packages below and set its key in the API process environment or its private `.env`. The generated app sends each key only to that provider's service endpoint.

| Package                                       | Environment key     | Operations                   |
| --------------------------------------------- | ------------------- | ---------------------------- |
| `@molecule/api-ai-image-generation-minimax`   | `MINIMAX_API_KEY`   | Generate, edit               |
| `@molecule/api-ai-image-generation-openai`    | `OPENAI_API_KEY`    | Generate, edit               |
| `@molecule/api-ai-image-generation-stability` | `STABILITY_API_KEY` | Generate, transform, upscale |

```sh
mlcl swap @molecule/api-ai-image-generation-stability --replace @molecule/api-ai-image-generation-molecule
mlcl check
```

Use `aiimage.RequireProvider(application.Registry())` from `github.com/molecule-dev/molecule/go/core/aiimage` to retrieve the provider and call `Generate` for text-to-image requests. Select `@molecule/api-ai-image-generation` alone for the interface types. `node scripts/verify-go-hosted-image-generation.mjs` checks the generated binding and image request contract with synthetic loopback fixtures.

## Configure shipping

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-shipping-easypost
mlcl add @molecule/api-shipping-easypost --inject
mlcl swap @molecule/api-shipping-shippo --replace @molecule/api-shipping-easypost
mlcl check
```

Set `EASYPOST_API_KEY` or `SHIPPO_API_KEY` in the API process environment or its private `.env`. Retrieve the configured carrier through the application registry with `shipping.GetProvider` from `github.com/molecule-dev/molecule/go/core/shipping`.

Quotes and tracking work with the default configuration. Set `SHIPPING_ALLOW_LABEL_WRITES=true` when the application is ready to purchase or refund labels. Keep the quoted shipment identifier and selected rate together.

## Transcribe speech offline with Whistle

```sh
mlcl add @molecule/api-ai-speech-whistle --inject
```

Install `@molecule/api-ai-speech-whistle@1.1.5` in a dedicated Node project and set `MOLECULE_WHISTLE_NODE_DIR` to that directory. Set `NEEDLE_ENGINE_PATH`, `NEEDLE_WASM_PATH`, and `NEEDLE_WHISTLE_WEIGHTS` to trusted local files. The Go API starts the worker when it first transcribes audio and stops it on shutdown. It uses no API key. [Molecule Whistle setup](https://github.com/molecule-dev/molecule/blob/a6cdfdafb8d4f318f4158661a2eaeb4f3a494cf3/go/bonds/aispeech/whistle/README.md)

The provider accepts uncompressed WAV for batch transcription and PCM16 mono chunks for live transcription. Supported languages are English, German, French, Spanish, Italian, Dutch, and Polish. Use `mlcl swap @molecule/api-ai-speech-whistle --replace @molecule/api-ai-speech-openai` if the application already uses OpenAI speech.

## Configure translation

Select hosted Molecule translation at creation or inject it into an existing Go API.

```sh
mlcl create my-api --type api --backend go --packages @molecule/api-ai-translation-molecule
mlcl add @molecule/api-ai-translation-molecule --inject
```

Set `MOLECULE_API_KEY` in the API process environment or its private `.env`. The server requires a key at startup and scopes its use to `https://api.molecule.dev/api/v1/services`. The generated `.env.example` leaves the setting blank.

To use Amazon Translate, select `@molecule/api-ai-translation-amazon` at creation or swap from the existing provider.

```sh
mlcl swap @molecule/api-ai-translation-amazon --replace @molecule/api-ai-translation-molecule
```

Use the AWS SDK credential chain with a role authorized to call Amazon Translate. Set `AWS_TRANSLATE_REGION` in the API environment or private `.env` to select a region explicitly. The scaffold uses the SDK’s official regional Translate endpoint and falls back to `us-east-1` if the AWS configuration leaves the region unset.

Select `@molecule/api-ai-translation-google` or `@molecule/api-ai-translation-deepl` to use Google Cloud Translation or DeepL. Set `GOOGLE_TRANSLATE_API_KEY` or `DEEPL_API_KEY` in the API environment or private `.env` for the selected provider. The scaffold uses the provider's HTTPS endpoint and routes DeepL keys ending in `:fx` to the DeepL API Free endpoint.

```sh
mlcl swap @molecule/api-ai-translation-google --replace @molecule/api-ai-translation-amazon
mlcl swap @molecule/api-ai-translation-deepl --replace @molecule/api-ai-translation-google
```

Application code can call `translation.RequireProvider(application.Registry())` from `github.com/molecule-dev/molecule/go/core/translation` to retrieve the configured provider. Select `@molecule/api-ai-translation` by itself to use the package's types without selecting a provider.

### Translate locally with Bergamot

```sh
mlcl swap @molecule/api-ai-translation-bergamot --replace @molecule/api-ai-translation-molecule
```

Use `mlcl add @molecule/api-ai-translation-bergamot --inject` when adding translation to a project for the first time. Bergamot uses Node to run Firefox's CPU translation models. It downloads checksum-verified model files on first use and stores them in `BERGAMOT_CACHE_DIR`, which defaults to the user's Molecule cache. Supply `BERGAMOT_WASM_PATH` and `BERGAMOT_GLUE_PATH` together as absolute paths to use an installed runtime. For offline operation, populate the model cache before disconnecting the server.

## Configure application caching

```sh
mlcl add @molecule/api-cache-memory --inject
mlcl swap @molecule/api-cache-redis --replace @molecule/api-cache-memory
mlcl swap @molecule/api-cache-memcached --replace @molecule/api-cache-redis
```

Select one cache provider with `--packages` at creation or `add --inject` in an existing project. Use the typed helpers in `github.com/molecule-dev/molecule/go/core/cache` with the application's `Registry()` to read and write cached values. Cache selection is independent of request rate limiting.

| Cache provider                  | Environment settings                                                     |
| ------------------------------- | ------------------------------------------------------------------------ |
| `@molecule/api-cache-memory`    | No settings. Entries are bounded and local to each running API process.  |
| `@molecule/api-cache-redis`     | `REDIS_URL` (`redis://` or `rediss://`) and `CACHE_NAMESPACE`.           |
| `@molecule/api-cache-memcached` | `MEMCACHED_SERVERS` (comma-separated `host:port`) and `CACHE_NAMESPACE`. |

Use a distinct `CACHE_NAMESPACE` for each deployment, shared only by its replicas. Namespaces accept 1–80 letters, digits, periods, underscores, or hyphens. Supply remote settings in the API environment or its ignored `.env` file. Use TLS for remote Redis and keep Memcached on a private network. A remote cache must be reachable when the API starts. After a swap, repopulate any entries the application needs from its primary data store.

Run `node scripts/verify-go-cache.mjs` from the built MLCL checkout with `MOLECULE_TEST_REDIS_URL` and `MOLECULE_TEST_MEMCACHED_SERVERS` set to loopback services. The verifier uses temporary SQLite files and dedicated `go-` cache namespaces.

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

Select OAuth providers with `--packages` at creation or `add --inject` in an existing project. Supply each selected provider's credentials through the API's ignored `.env` file or the deployment environment.

| Provider  | Package                         | Required environment variables                               |
| --------- | ------------------------------- | ------------------------------------------------------------ |
| Discord   | `@molecule/api-oauth-discord`   | `OAUTH_DISCORD_CLIENT_ID`, `OAUTH_DISCORD_CLIENT_SECRET`     |
| Facebook  | `@molecule/api-oauth-facebook`  | `OAUTH_FACEBOOK_CLIENT_ID`, `OAUTH_FACEBOOK_CLIENT_SECRET`   |
| GitHub    | `@molecule/api-oauth-github`    | `OAUTH_GITHUB_CLIENT_ID`, `OAUTH_GITHUB_CLIENT_SECRET`       |
| GitLab    | `@molecule/api-oauth-gitlab`    | `OAUTH_GITLAB_CLIENT_ID`, `OAUTH_GITLAB_CLIENT_SECRET`       |
| Google    | `@molecule/api-oauth-google`    | `OAUTH_GOOGLE_CLIENT_ID`, `OAUTH_GOOGLE_CLIENT_SECRET`       |
| LinkedIn  | `@molecule/api-oauth-linkedin`  | `OAUTH_LINKEDIN_CLIENT_ID`, `OAUTH_LINKEDIN_CLIENT_SECRET`   |
| Microsoft | `@molecule/api-oauth-microsoft` | `OAUTH_MICROSOFT_CLIENT_ID`, `OAUTH_MICROSOFT_CLIENT_SECRET` |
| Slack     | `@molecule/api-oauth-slack`     | `OAUTH_SLACK_CLIENT_ID`, `OAUTH_SLACK_CLIENT_SECRET`         |
| X         | `@molecule/api-oauth-twitter`   | `OAUTH_TWITTER_CLIENT_ID`, `OAUTH_TWITTER_CLIENT_SECRET`     |

OAuth providers coexist. To replace one when multiple providers are active, pass its package name to `--replace`. Supply the new provider's credentials before restarting the API.

```sh
mlcl swap @molecule/api-oauth-discord --replace @molecule/api-oauth-github
```

When a selected package requires a newer Go runtime, MLCL pins the version required by that selection. An existing app keeps its current pin if it already satisfies the package requirements.

Set `APP_ORIGIN` to the origin that receives the OAuth callback. Use HTTPS for deployed apps or a loopback HTTP origin for local development. For a React full-stack project, use the frontend origin. Register the callback URL with the selected vendors. For example, an app that uses `/login` registers that path on its configured origin.

Accounts that sign in only through OAuth must set a password in account settings before enrolling in TOTP. Once TOTP is enabled, sign in with the account’s username or email, password, and current code.

The client starts authorization at `GET /api/users/oauth/{provider}` with the callback path in `redirect_to`. It submits `server`, `code`, and `state` to `POST /api/users/log-in/oauth` with the session cookies. The Go app binds the exchange to the configured origin and consumes the state once.

For Apple, register `APP_ORIGIN` followed by `/api/users/oauth/apple/callback` as the return URL. Set `OAUTH_APPLE_CLIENT_ID` to your Apple Services ID. Configure `OAUTH_APPLE_TEAM_ID`, `OAUTH_APPLE_KEY_ID`, and `OAUTH_APPLE_PRIVATE_KEY` together to sign short-lived client credentials, or supply an existing signed credential in `OAUTH_APPLE_CLIENT_SECRET`. Apple posts the authorization code to the Go callback. The callback completes sign-in using the initiating browser’s cookies and returns the browser to the requested app page.

Set `OAUTH_MICROSOFT_TENANT_ID` to constrain the Microsoft authorization endpoint to your tenant. It defaults to `common`. Discord and LinkedIn can verify a mailbox when their profile reports verified email. GitLab can verify a mailbox when its profile reports a confirmed email. Facebook, Microsoft, and X profile emails remain unverified and cannot claim an existing account.

## Render email templates

```sh
mlcl add @molecule/api-templating --inject
mlcl swap @molecule/api-templating-mjml --replace @molecule/api-templating-handlebars
```

Go selects the in-process Handlebars provider by default and escapes template data. To render responsive email with MJML, install `mjml@5.4.1` in a dedicated Node project and set `MOLECULE_MJML_NODE_DIR` to that directory. The generated application verifies the compiler installation at startup and uses strict validation for direct renders.

Use `templating.Render` or `templating.Compile` with `application.Registry()` from `github.com/molecule-dev/molecule/go/core/templating`.

## Configure SMTP password recovery and Web Push

```sh
mlcl add @molecule/api-smtp @molecule/api-push-notifications-web-push --inject
```

Select either provider at creation with `--packages` or add it later with `add --inject`. Set each selected provider’s settings in the API environment or its ignored `.env` file.

SMTP enables `POST /api/users/forgot-password` and `POST /api/users/reset-password`. Set `SMTP_HOST`, `SMTP_PORT`, and `EMAIL_FROM`. Set `APP_ORIGIN` to the HTTPS origin that serves the reset page, or use a loopback HTTP origin for local development. For a React full-stack project, use the frontend origin.

`SMTP_TLS` defaults to `starttls`. Choose `implicit` for an implicit TLS relay. For an authenticated relay, set `SMTP_USER` with either `SMTP_PASSWORD` or `SMTP_ACCESS_TOKEN`. Set `SMTP_TLS=plain` for an unauthenticated loopback relay such as local Mailpit.

Web Push requires `VAPID_EMAIL` and a matching `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` pair. The existing `GET /api/devices/push/public-key` route exposes the public key so browsers can create subscriptions.

Run `node scripts/verify-go-delivery.mjs` from the built MLCL checkout to verify a generated SQLite API. Set `MOLECULE_TEST_MAILPIT_URL` to the Mailpit API origin on `127.0.0.1`. The verifier uses SMTP port `1025` unless you set `MOLECULE_TEST_MAILPIT_SMTP_PORT`.

### Use capture or sendmail for Go email

Choose one Go email transport with `--packages` or `add --inject`. Use `swap` to change between capture, sendmail, and `@molecule/api-smtp`.

```sh
mlcl add @molecule/api-emails-capture --inject
mlcl swap @molecule/api-emails-sendmail --replace @molecule/api-emails-capture
```

Capture intercepts the message and writes a local activity event with the status and message ID. Recipients, subjects, bodies, and password reset codes stay out of the event. `EMAIL_FROM` defaults to `no-reply@example.test`. Set `APP_ORIGIN` to a valid reset origin when configuring the reset link.

Sendmail queues messages through a compatible local mail transfer agent. Set `EMAIL_FROM` and `APP_ORIGIN` in the API environment or private `.env`. Use HTTPS for the reset page origin, or loopback HTTP for local development. Set `SENDMAIL_PATH` to an absolute executable path when using a binary other than `/usr/sbin/sendmail`. The API checks the path at startup and invokes the binary when sending mail.

Run `node scripts/verify-go-email-transports.mjs` from the built checkout to verify capture, swaps, and the sendmail envelope and message with a fake local executable.

### Use Amazon SES, Mailgun, Resend, or SendGrid for Go email

Resend and SendGrid require Molecule Go `v0.0.0-20261209112724-804a1c839c90` or newer. Mailgun requires `v0.0.0-20261210145146-2bc666311c57` or newer. Amazon SES requires `v0.0.0-20261210172518-347f918511ad` or newer. Select one when creating the API, inject it into an existing project, or use `mlcl swap` to replace its selected email transport.

```sh
mlcl add @molecule/api-emails-resend --inject
mlcl swap @molecule/api-emails-sendgrid --replace @molecule/api-emails-resend
mlcl swap @molecule/api-emails-mailgun --replace @molecule/api-emails-sendgrid
mlcl swap @molecule/api-emails-ses --replace @molecule/api-emails-mailgun
```

Set `EMAIL_FROM` to a verified sender at the selected provider and `APP_ORIGIN` to the application's password reset origin. Place `RESEND_API_KEY` or `SENDGRID_API_KEY` in the API process environment or its private `.env`. The scaffold requires the selected key at startup and sends it only to `https://api.resend.com` or `https://api.sendgrid.com`, respectively.

For Mailgun, set `MAILGUN_API_KEY` and `MAILGUN_DOMAIN` in the API process environment or its private `.env`. The scaffold uses the US endpoint by default. Set `MAILGUN_API_HOST=api.eu.mailgun.net` for a domain in the EU region. `MAILGUN_TEST_MODE=true` requests validation without delivery.

For Amazon SES, set `AWS_SES_REGION` to the region where the sending identity is verified. It defaults to `us-east-1`. The API uses the standard AWS credential chain, including the workload’s IAM role when available. The scaffold requires the regional AWS endpoint.

Run `node scripts/verify-go-hosted-email-transports.mjs` from the built checkout to check provider selection and all four protocols against loopback fixtures using synthetic keys.

## Enable notifications and configure rate limiting

```sh
mlcl add @molecule/api-resource-notification @molecule/api-notifications-preferences --inject
mlcl add @molecule/api-rate-limit-memory --inject
mlcl swap @molecule/api-rate-limit-redis --replace @molecule/api-rate-limit-memory
```

The notification resource mounts the authenticated inbox and its channel preferences under `/api/notifications`. It uses the runtime's database notification center by default. Select `@molecule/api-notification-center-database` explicitly to also register the provider for Go code in an app without inbox routes. The separate `@molecule/api-notifications-preferences` resource stores per-type preferences at `/api/me/notification-preferences`.

The Go runtime uses a process-local memory limiter for account routes by default. You can select one explicit provider with `--packages` or `add --inject`. Redis shares limits across instances. If Redis becomes unavailable, the limiter denies requests on rate-limited routes. Set `REDIS_URL` to an explicit `redis://` or `rediss://` URL and `RATE_LIMIT_REDIS_NAMESPACE` to a namespace shared by replicas of this app and unique to this deployment. Supply both through the API environment or its ignored `.env` file.

## Configure permissions and parent ownership

```sh
mlcl add @molecule/api-permissions-custom --inject
mlcl swap @molecule/api-permissions-casbin --replace @molecule/api-permissions-custom
mlcl add @molecule/api-resource-tag @molecule/api-resource-version-history @molecule/api-trash --inject
```

Select the custom provider or `@molecule/api-permissions-casbin`. Both begin with an empty in-memory policy. Custom disables wildcard grants in the scaffold and supports scoped assignments and attribute conditions. The default Casbin model uses exact action and resource grants. To supply an application-specific provider, select `@molecule/api-permissions` and set `Config.Permissions` in your startup configuration.

The tag taxonomy and its resource listings are public. To administer the taxonomy, a signed-in user needs an explicit `manage` grant for `tag` assigned to their `user:<id>` subject. To attach or detach tags, the user must own the parent resource according to `Config.TagOwners`. Version history requires `Config.VersionOwners` for each parent type, including reads by version ID. Its restore operation appends a copy to the history. Trash requires `Config.TrashOwners` to create a snapshot. Existing trash entries are scoped to their session owner. Restoring an entry needs a matching `Config.TrashRestore` callback that validates the stored snapshot and writes through the supplied transaction.

Select `@molecule/api-resource-project` with `--packages` or `add --inject` to expose owner-scoped create, list, read, update, and delete under `/api/projects`. Its `project` and `projects` parent types are automatically recognized by selected tag, version history, and trash routes. Trash restoration still requires a callback for the stored parent type.

Select `@molecule/api-resource-task` to expose owner-scoped task CRUD and batch reorder under `/api/tasks`. Tasks can be selected independently of projects.

For application-defined parent types, all ownership maps start empty. In your `main.go`, pass your configuration function to `newApplication(startup, configureDocumentAccess)`. For an application-owned `documents` table, a function in a user-owned Go file can look up the signed-in user's access to each document.

```go
package main

import (
	"context"

	"github.com/molecule-dev/molecule/go/app"
	"github.com/molecule-dev/molecule/go/resources/tag"
	"github.com/molecule-dev/molecule/go/resources/trash"
	"github.com/molecule-dev/molecule/go/resources/versionhistory"
)

func configureDocumentAccess(_ context.Context, cfg *app.Config) error {
	pool := cfg.Database
	owner := func(ctx context.Context, parent tag.OwnerContext) (bool, error) {
		rows, err := pool.Query(ctx, `SELECT id FROM documents WHERE id = $1 AND "userId" = $2`,
			parent.ResourceID, parent.UserID)
		return len(rows.Values) == 1, err
	}
	cfg.TagOwners = map[string]tag.OwnerResolver{"documents": owner}
	cfg.VersionOwners = map[string]versionhistory.OwnerResolver{"documents": owner}
	cfg.TrashOwners = map[string]trash.OwnerResolver{"documents": owner}
	return nil
}
```

Register only the parent types whose ownership the application can check. The access configuration callback runs after the selected database and provider are initialized and before the HTTP server starts. Provision any grants explicitly in application code. Add a restore callback for each resource type the application can safely reconstruct.

## Enable commerce, status, and subscribers

```sh
mlcl add @molecule/api-resource-cart --inject
mlcl add @molecule/api-resource-status-page @molecule/api-resource-subscriber --inject
```

The cart selection includes `@molecule/api-resource-product`, so generated apps have an authoritative catalog for product and variant pricing. Product reads under `/api/products` and status reads under `/api/status` are public. Signed-in management requests require explicit `manage` grants for `product`, `status`, or `subscriber` respectively. Subscriber confirmation and unsubscribe routes use opaque tokens.

Cart routes under `/api/cart` require a signed-in owner. Item names, images and prices come from the server's quote for the submitted product and variant IDs. Older clients may still submit those display fields. Cart calculates the totals from the server quote and the validated quantity. The built-in catalog uses USD by default. Set `app.Config.CartCurrency` for a different supported currency.

For an external catalog, set `app.Config.CartPricing` to an application-owned `cart.PriceResolver` in the callback passed to `newApplication`. The resolver receives the transaction store, product ID and optional variant ID. Fetch the quote from trusted inventory, return the price in hundredths, and return `cart.ErrProductMissing` for unknown products or variants. To expose only the external catalog, set the resolver and remove `app.ResourceProduct` from `Config.Resources` in the same callback.

## Enable inventory and orders

```sh
mlcl add @molecule/api-resource-inventory --inject
mlcl add @molecule/api-resource-order --inject
```

Inventory routes under `/api/inventory` require a signed-in user. Stock adjustments and bulk updates require an explicit `manage` grant for `inventory`. Reservations bind to the signed-in user, and the owner can release or confirm them. Inventory accepts an order reference and can run independently of the Order and Product resources.

Order routes under `/api/orders` require a signed-in user. Order injection includes the Product catalog for authoritative item and variant quotes. The buyer can read their own orders and cancel a pending order. Other lifecycle transitions, including refunds, require an application-owned merchant policy. Use `app.Config.OrderLifecyclePolicy` to decide from the persisted order, proposed status, authenticated actor and originating HTTP request. Use `app.Config.OrderMerchant` when the actor, order ID and buyer ID are sufficient. Configure one of these policies. The default denies merchant transitions.

Use the callback passed to `newApplication` to supply optional Order providers. `app.Config.OrderTerms` resolves tax, shipping, discounts and a payment reference from trusted application data. The default terms use zero adjustments and omit the payment reference. `app.Config.OrderPricing` accepts an application-owned `order.PriceResolver`. Its `UnitHundredths` is a hundredth of the value written to the Order API's `price` field. The built-in catalog uses product prices in their smallest currency units for that field, and `app.Config.OrderCurrency` defaults to USD. If you remove Product routes, provide explicit pricing for each selected Order and Cart resource.

## Configure billing and saved payment methods

```sh
mlcl add @molecule/api-resource-payment --inject
mlcl add @molecule/api-resource-payment-method --inject
```

Each resource independently selects the `@molecule/api-payments` contracts. Select Payment to enable owner-authenticated plan changes, payment verification and billing portal routes under `/api/users/{id}`. The payment notification endpoint requires provider verification. Configure trusted `app.Config.BillingPlans` and named `BillingProviders` through the callback passed to `newApplication`. Hosted checkout and portal redirects also use the application's trusted `BillingRedirects` configuration.

Select Payment Method for owner-scoped routes under `/api/me/payment-methods`. Set `app.Config.PaymentMethods` to a `payments.MethodProvider`. An entry named `stripe` in `BillingProviders` can also supply this role when it implements `payments.MethodProvider`. The setup-intent route returns `503` until a provider is configured. The resource lists each user's stored methods separately. Attach payment methods through trusted server code after the provider confirms ownership.

### Connect Stripe

```sh
mlcl add @molecule/api-payments-stripe --inject
mlcl check
```

Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the API environment. The scaffold selects both payment resources, binds the Stripe provider for saved-card setup and billing verification, and verifies signed notifications at `/api/users/payment-notification/stripe`. Its HTTP client is scoped to `https://api.stripe.com` and refuses redirects. Configure your Stripe prices and the application's `BillingPlans` and `BillingRedirects` before enabling paid checkout.

### Connect RevenueCat

```sh
mlcl add @molecule/api-payments-revenuecat --inject
mlcl check
```

Set `REVENUECAT_SECRET_API_KEY` and configure `REVENUECAT_WEBHOOK_AUTHORIZATION`, `REVENUECAT_WEBHOOK_SIGNING_SECRET`, or both. When both are set, notifications at `/api/users/payment-notification/revenuecat` must pass both checks. Enable `REVENUECAT_ALLOW_SANDBOX=true` only for your sandbox app. Register trusted `app.Config.BillingPlans` with platform `revenuecat` and the matching RevenueCat entitlement or product identifier. Identify the signed-in account to the RevenueCat client SDK with its Molecule user ID before purchasing. The verification route checks that the receipt belongs to the authenticated account. RevenueCat enables the Payment resource. The Payment Method resource requires Stripe or local payment capture.

### Simulate payments locally

```sh
mlcl swap @molecule/api-payments-capture --replace @molecule/api-payments-stripe
mlcl check
mlcl swap @molecule/api-payments-stripe --replace @molecule/api-payments-capture
```

For capture, set `PAYMENTS_CAPTURE_ENABLED=true`, a loopback `APP_ORIGIN`, and a dedicated `PAYMENTS_CAPTURE_WEBHOOK_SECRET` of at least 32 bytes. Use the default loopback listener or set `HOST` to a loopback address. Capture starts with a fresh in-memory SQLite database and payment ledger on each launch. The local setup-intent route exercises the simulated provider. After swapping back to Stripe, the app uses its configured database and Stripe credentials.

## Enable reactions, comments, and reviews

```sh
mlcl add @molecule/api-resource-reaction @molecule/api-resource-comment --inject
mlcl add @molecule/api-resource-review --inject
```

Reaction, comment, and review routes use named parent policies from `app.Config.ResourceAccess`. For an application-owned parent type, set a `resource.AccessPolicy` from `github.com/molecule-dev/molecule/go/infrastructure/resource` through the callback passed to `newApplication`. Use the supplied database store, parent identity, viewer identity and action to check trusted application records. A parent without an applicable policy returns `404`. Selecting the Project resource supplies an owner policy by default for the singular `project` parent type. Writes require a signed-in user.

Review lists and rating summaries live under `/api/{resourceType}/{resourceId}/reviews`. Review details, updates, deletes, and helpful votes use `/api/reviews/{reviewId}` and its `/helpful` subroute. The review author can edit or delete the review where the parent policy permits access. Each signed-in account can mark an accessible review as helpful once.

## Enable threads and direct messages

```sh
mlcl add @molecule/api-resource-thread @molecule/api-resource-forum-thread --inject
mlcl add @molecule/api-resource-message --inject
```

Private Thread routes under `/api/threads` scope threads, messages, and read positions to the creator. Forum Thread uses `/api/threads` when selected by itself and `/api/forum/threads` alongside private Thread. Forum reads are public. Signed-in users can create, reply, and vote. An explicit `moderate` grant for `forum-thread` allows moderation, including changing pin and lock state. Set `app.Config.ForumThreadPath` in the callback passed to `newApplication` to choose another mount path.

Direct Message routes under `/api/message-threads` restrict conversations and unread counts to participants. Message edits and deletes require the original sender. An application can set `app.Config.Realtime` through the same configuration callback to publish message events and read receipts.

## Enable articles and the activity feed

```sh
mlcl add @molecule/api-resource-article @molecule/api-resource-activity-feed --inject
```

Articles under `/api/articles` are published by default. Set `status` to `draft` to keep an article visible only to its author. With Follow selected, `/api/articles/feed` lists published articles by followed authors. With Reaction selected, the article favorite routes are enabled. The selected Reaction and Comment resources recognize the built-in `article` and `articles` parent types and apply article visibility rules.

Activity feeds, counts, and resource timelines under `/api/activities` require a signed-in user. Activity entries are shared among signed-in users, and the server records the authenticated actor. Each user advances their own seen position using an activity ID returned by the feed.

## Enable reputation and badges

```sh
mlcl add @molecule/api-reputation --inject
```

The public `GET /api/users/{id}/reputation` route returns a score and level of zero for a fresh account. `GET /api/users/{id}/badges` returns an empty list until the application awards a badge. Trusted server code records reputation events and manages badge awards.

## Enable wiki pages and streaks

```sh
mlcl add @molecule/api-resource-wiki-page @molecule/api-streak --inject
```

Wiki routes under `/api/pages` require a signed-in user and an existing space. The space owner can create, edit, and delete pages. Signed-in users can read pages in public spaces. Use the `wikipage.Service` in the application's registry to create spaces from trusted Go code. An inaccessible or missing space returns `404`.

Streak routes under `/api/streaks/{activityKind}` read and record activity for the signed-in user. Records use the server clock. The default rules use a 24-hour window and grant zero freezes. Set `app.Config.StreakRules` through the callback passed to `newApplication` to supply application-owned rules.

## Enable workspaces

```sh
mlcl add @molecule/api-resource-workspace --inject
```

Routes under `/api/workspaces` require a signed-in user and apply workspace membership and role checks. Creating a workspace gives the signed-in user the owner role and assigns a unique slug. Members can read their workspaces. Admins can update workspace details and manage memberships and invitations within their role. Deleting a workspace requires an owner role.

A signed-in account can accept an active invitation once through `/api/workspaces/invites/accept` when its email matches the invitation. Workspace deletion removes its memberships and invitations.

## Enable meetings, event types, and bookings

```sh
mlcl add @molecule/api-resource-meeting @molecule/api-resource-event-type @molecule/api-resource-booking --inject
```

Routes under `/api/meetings` let signed-in users manage their own meeting records and nested action items. The server calculates the meeting duration from its start and end times.

Signed-in users manage their own event types and availability rules under `/api/event-types`. Active event types are public at `/api/event-types/by-slug/{slug}`. The corresponding `/availability` route takes a `date` and returns slots calculated from the owner's rules, event duration, and buffers.

Routes under `/api/bookings` require a signed-in user. Availability checks consider reservations for the supplied resource type and ID. The account that creates a booking can read, reschedule, confirm, cancel, or complete it according to its current status.

## Enable properties and room types

```sh
mlcl add @molecule/api-resource-property @molecule/api-resource-room-type --inject
```

Routes under `/api/properties` let a signed-in owner manage properties, units, photos, and amenities. Published properties and their details are public. The authenticated owner can read and list their own drafts. Room types have public list and detail routes under `/api/room-types`. Creating, updating, or deleting a room type requires an explicit `manage` grant for `roomType` in the application's permissions provider.

## Enable journals and sensor readings

```sh
mlcl add @molecule/api-resource-journal-entry @molecule/api-resource-readings --inject
```

Routes under `/api/journal` restrict entries, streaks, and JSON, CSV, or text exports to the signed-in owner. Set `app.Config.Encryption` in the callback passed to `newApplication` to encrypt journal bodies at rest. Routes under `/api/readings` let signed-in users ingest single or bulk readings and query their own data. Aggregation supports five-minute, hourly, and daily UTC buckets. The backend uses an atomic write for each bulk request.

## Enable courses and grades

```sh
mlcl add @molecule/api-resource-course @molecule/api-resource-grade --inject
```

The Course resource registers a `*course.Service` under `course.Category` in the application registry. Trusted Go code uses the service with a verified organization ID to manage courses, modules, and enrollments. Course is a server-side service with no HTTP routes.

Grade routes under `/api/grades`, `/api/enrollments/{id}/grade-average`, `/api/users/{id}/gpa`, and `/api/users/{id}/transcript` require a signed-in user. Users can read their own grades and aggregates. Editing grades or reading another user's grades requires an explicit `manage` grant for `grade`. Configure permissions through the callback passed to `newApplication`.

## Enable firmware releases and medication logs

```sh
mlcl add @molecule/api-resource-firmware @molecule/api-resource-medication --inject
```

Routes under `/api/firmware` let a signed-in owner manage firmware versions. To enable rollouts, provide an `app.Config.FirmwareInventory` implementation that resolves owned devices and persists their update commands in the rollout transaction. Configure `app.Config.FirmwareDeviceAuth` to validate device credentials and return the authenticated owner and device identity for status reports. Set both through the callback passed to `newApplication`. The default scaffold declines rollout creation and rejects device status reports until these integrations are configured.

Routes under `/api/medications` restrict schedules, dose logs, and adherence summaries to the signed-in owner. Dose log queries accept inclusive `from` and `to` timestamps. Deleting a schedule removes its dose history.

## Enable resource sharing and templates

```sh
mlcl add @molecule/api-resource-share @molecule/api-resource-template --inject
```

The Share resource exposes grant, role, and link reads under `/api/resource-shares` and `/api/resource-share-links`. Set named `app.Config.ShareOwners` policies through the callback passed to `newApplication`. A policy decides whether the authenticated caller can administer the stored parent for the `resource.Moderate` action. Use `app.Config.ShareTeams` to look up trusted team membership for role resolution. Grant and link changes go through an authorized editor from the registered `*share.Service` in trusted server code. A share link's slug is a bearer credential.

Routes under `/api/resource-templates` let signed-in users create and instantiate saved JSON snapshots. Templates default to private. Set `isPublic` to make a template visible to other signed-in users. Only the author can change or delete a template. Instantiation returns a substituted payload, resolved values, and missing variables.

## Enable invoices

```sh
mlcl add @molecule/api-resource-invoice --inject
```

Routes under `/api/invoices` let signed-in owners create and filter invoices, update their terms, and record payment amounts. The backend computes subtotal, tax, and total from line items and generates invoice numbers for each owner. Recording a payment updates the balance and status in one transaction.

## Enable project AI conversations

```sh
mlcl add @molecule/api-resource-ai-conversation --inject
```

Only the project owner can send messages, read history, or clear the conversation at `/api/projects/{projectId}/chat`. To enable generation, select a chat provider or configure a trusted `ai.Provider` in `app.Config.ChatProvider` through the callback passed to `newApplication`. Set `app.Config.ConversationModels` to allow callers to request specific model names. The default scaffold saves the owner's message and sends a localized error and terminal event over SSE when generation is unavailable.

## Configure chat providers

```sh
mlcl add @molecule/api-ai-openai @molecule/api-ai-moonshot --inject
mlcl swap @molecule/api-ai-google --replace @molecule/api-ai-moonshot
mlcl check --steps typecheck,unit
```

Set the selected providers' API keys in the Go API's private environment or `.env`. The example uses `OPENAI_API_KEY` and `MOONSHOT_API_KEY`, then `GOOGLE_AI_API_KEY` after the swap. Go projects also support Alibaba, Anthropic, DeepSeek, MiniMax, xAI, Zhipu, and local OpenAI-compatible servers. A new project created with `--packages` includes the selected providers' variables in `.env.example`.

Select a provider by name with `ai.GetProviderByName(application.Registry(), name)`. A single configured provider resolves as the default. With several providers, set `AI_CHAT_DEFAULT_PROVIDER` to a selected name for callers that omit it. The app refuses to start if the setting names an unselected provider.

The document extraction, email composition, image generation, moderation, quiz generation, retrieval-augmented QA, and workflow engine packages can also be selected with `mlcl add --inject`. The scaffold compiles each selected library's constructor. Construct the library in application code with its registry and the dependencies required by the operation.

## Configure content classification

```sh
mlcl add @molecule/api-content-moderation-openai --inject
mlcl swap @molecule/api-content-moderation-molecule --replace @molecule/api-content-moderation-openai
```

Set `OPENAI_API_KEY` for the OpenAI classifier or `MOLECULE_API_KEY` for the hosted Molecule classifier. Resolve the selected provider with `moderation.RequireClassifier(application.Registry())` in your server-side content handler and use `Check` or `CheckImage` before persisting content. Configure the full `moderation.Provider` separately when the application also manages user reports.

## Enable the AI model catalog

```sh
mlcl add @molecule/api-resource-ai-models --inject
```

Signed-in clients can read the catalog at `GET /api/ai/models`. The response contains selectable models for the app's active AI providers, with pricing effective at request time. Selecting the catalog requires the user resource and includes it automatically.

The default scaffold returns `{"models":[]}` after authentication. Provide a trusted `ai.Provider` in `app.Config.ChatProvider` through the callback passed to `newApplication`, or register named AI providers in the application registry.

## Run checks

```sh
mlcl check --steps typecheck,lint,build,unit --json
mlcl check --steps serve
```

The first command reports the Go compiler, vet, build and test results. A full-stack check also reports the React results. The second command waits for readiness, checks it, and stops its processes. At the full-stack root, it checks readiness through Vite. Add `--ready` and `--run` to exercise a different endpoint with a custom assertion.

For local runtime development, point `MLCL_GO_RUNTIME_DIR` at a checkout of the Molecule `go/` module before running `create`. The scaffold records a Go module replacement for that checkout.

## Verification

From the mlcl checkout, set `MOLECULE_TEST_POSTGRESQL_URL` to a test role that can connect to the `postgres` maintenance database and create databases. Set `MOLECULE_TEST_REDIS_URL` to the local test Redis server. Then install the pinned Chromium browser and run the verifier.

```sh
npm ci
npm run build
npx --no-install playwright install chromium
node scripts/verify-go-backend.mjs
```

The verifier uses the same published `@molecule/app-auth` client against these four configurations. The standalone probe uses the direct API URL. The full-stack probe checks readiness through Vite and runs the generated app's `npm run test:e2e` against the live Go backend using Chromium and an isolated Redis namespace.

| Project          | Initial database | Database after swap |
| ---------------- | ---------------- | ------------------- |
| Standalone API   | SQLite           | PostgreSQL          |
| React full-stack | SQLite           | PostgreSQL          |

For each configuration, the verifier registers a unique `go-` user, reads and updates the authenticated profile, signs out, signs in, lists devices, and exercises client refresh. It checks bearer rejection after sign-out, cookie attributes, credentialed CORS, session revocation, API-key ownership, and TOTP enrollment and verification. It also checks private Address and Bookmark ownership, public followers, and viewer-scoped Follow checks and mutations. Notification checks exercise owner-scoped inbox updates and verify that channel and per-type preferences are stored independently. The feature flag checks exercise owner-scoped routes and confirm that deleting an HTTP flag preserves a same-key provider definition. Access checks cover empty policies in both permissions providers, explicit tag grants, and owner-scoped tag associations, version history, and trash. Project checks cover owner-only CRUD, the built-in version and trash ownership lookup, and the requirement for an explicit trash restore callback. Task checks cover private CRUD and the effect of a mixed-owner reorder on both accounts. Loopback GitHub, GitLab, Google, Microsoft, and X servers use synthetic credentials to verify OAuth authorization, PKCE, session issuance, state replay rejection, and mailbox ownership.

Commerce checks exercise empty management grants, public status and product reads, isolated carts, and catalog pricing with deliberately forged request fields. The verifier also checks that selecting a cart stages its product dependency and that injection wires both resources. Inventory checks cover owner-only reservations and single settlement. Order checks cover catalog-derived prices and default terms, owner-only reads and pending cancellation, and denied merchant transitions. Billing checks exercise missing-provider behavior and use typed local fixtures for account-bound setup and first-claim receipt verification. Reaction and comment checks cover private Project interactions and a separate application-defined parent policy.

Property checks cover draft isolation and published details. Room Type and Grade checks verify that ordinary accounts receive no management grants. Journal and Readings checks exercise private exports, bulk ingestion, and UTC aggregation. A trusted fixture creates a course enrollment through the registered Course service, grants grade management explicitly, and verifies the student's grade and transcript through the generated application.

Use `go-` test database names and provision independent ports for simultaneous runs. Keep credential values out of assertions, command output and generated project source. The verification script must report which database and project type it exercised.

The Chromium test signs up through the React UI, verifies the session after a hard reload, saves and reloads a Settings profile edit, signs out through the UI, checks private-route redirection, then tries invalid credentials followed by a valid login. Each SQLite and PostgreSQL browser run requires zero page errors and unexpected API 5xx responses. Set `MOLECULE_GO_E2E_RECEIPT_DIR` to retain the two allowlisted JSON receipts. Go CI uploads them with the resolved Go module version and checksums, the unchanged-client and `mlcl check` results, and the database swap result for PostgreSQL.

The separate Redis check verifies provider swap, fail-closed behavior, and cleanup during shutdown and failed startup. It uses a unique `go-` namespace and checks its named application connection.

The [reference client verifier](https://github.com/molecule-dev/mlcl/blob/3e4474190b2cc42c3c39fcf4bb0e12c459eb3ba5/scripts/verify-python-backend.mjs) and [full-stack generator](https://github.com/molecule-dev/mlcl/blob/3e4474190b2cc42c3c39fcf4bb0e12c459eb3ba5/src/lib/python-full-stack.ts) show how the existing backend uses the published client and standard frontend scaffold.
