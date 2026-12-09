# Python API projects

Use Python 3.12 or newer and install `uv`. Create a FastAPI project with the Molecule User resource and use the standard CLI commands to wire additional Python capabilities.

```bash
mlcl create my-api --type api --backend python --packages @molecule/api-resource-user --no-interactive
cd my-api
mlcl add @molecule/api-resource-device --inject
mlcl check --steps typecheck,lint,build,unit
uv run --env-file .env uvicorn app:app --no-access-log --port 4000
```

Add custom routes and application code in `app.py`. `mlcl` records installed and injected capability IDs in `molecule.python.json` and manages `molecule_generated.py`. The scaffold generates local JWT keys in the ignored `.env` file. Configure deployment keys independently of that file.

Set `DATABASE_URL` for the PostgreSQL service before starting a project after a provider swap.

```bash
mlcl swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite --no-interactive
mlcl check --steps typecheck,lint,build,unit
```

The CLI pins the Python distribution to the Molecule source revision recorded in `registry.json` and refreshes the generated pin when it changes the project's packages. For work across the two repos, set `MLCL_PYTHON_SOURCE` to the checkout's `python/` directory before creating a project. Package changes preserve that editable source.

The [Molecule Python parity scorecard](https://github.com/molecule-dev/molecule/blob/python-backend/python/PARITY.md) shows which package behaviors have verification. The published Molecule auth client uses the same user and device routes with either database provider.

Add `@molecule/api-resource-bookmark` or `@molecule/api-resource-feature-flag` with `--inject` for the authenticated `/api/bookmarks` and `/api/flags` routes. To evaluate application-wide flags from Python, install `@molecule/api-feature-flags-database` and use `FeatureFlags(app.state.bonds)`. The provider follows the active database when it is swapped and keeps its flag definitions in `molecule_feature_flags`.

Add `@molecule/api-resource-address` with `--inject` for private shipping and billing addresses. Add `@molecule/api-resource-task` for authenticated tasks with date filtering, completion tracking, and bulk reordering.

Add `@molecule/api-resource-project` for private project settings and package selection. Add `@molecule/api-resource-event-type` for a host's event catalog, recurring availability rules, and public slot lookup by event slug.

Add `@molecule/api-search-sqlite` with `--inject` to enable full-text article queries on SQLite. Choose `@molecule/api-search-postgres` when starting with PostgreSQL. Swapping the database also switches an installed search bond to the corresponding implementation. Each search index lives in the database it uses.

Swap the active search bond to `@molecule/api-search-meilisearch` to use a Meilisearch service. Set `MEILISEARCH_URL` and, for authenticated deployments, `MEILISEARCH_API_KEY` before starting the project. This search swap keeps the application database selected.

For `@molecule/api-search-typesense`, set `TYPESENSE_HOST`, `TYPESENSE_PORT`, `TYPESENSE_PROTOCOL`, and `TYPESENSE_API_KEY`. For `@molecule/api-search-elasticsearch`, use `ELASTICSEARCH_URL` and configure `ELASTICSEARCH_API_KEY` or `ELASTICSEARCH_USERNAME` and `ELASTICSEARCH_PASSWORD` when the service requires authentication.

## Full-stack projects

Use the standard app scaffold with a Python API in `api/` and the selected frontend in `app/`. The frontend uses the same-origin `/api` proxy in development.

```bash
mlcl create my-project --type full-stack --backend python --framework react --no-interactive
cd my-project
mlcl add @molecule/api-resource-device --inject
mlcl check --steps typecheck,lint,build,unit
npm run dev
```

By default the app runs on port 3000 and the API on port 4000. When changing the API port, set both `UVICORN_PORT` and `PORT` to the new value so the app proxy uses the same port. Use `mlcl inject -p app` to regenerate frontend wiring and `mlcl inject -p api` to regenerate backend wiring.

Install Chromium with `npx --no-install playwright install chromium`. With `npm run dev` running, use `npm run test:e2e` from the project root to run its scaffolded browser tests. Set `APP_BASE` when the running frontend uses a different origin.

The `mlcl` Python CI job also drives the React signup, session reload, profile update, sign-out, and login flows in Chromium. It runs the generated Playwright suite on SQLite and after swapping to PostgreSQL with live Redis, Meilisearch, Chroma, and the RabbitMQ and SQS queue providers. The job uploads a JSON receipt with revisions, the service matrix, and test results.

In the Molecule MCP server, call `scaffold_project` with `backend: "python"` and `type: "api"` or `type: "full-stack"`. Use `mlcl add --inject` to enable the article resource, TOTP provider, or an email provider. The email-capture bond retains development messages in memory and Resend uses `RESEND_API_KEY` from the process environment.

Add `@molecule/api-crypto-prices-coingecko` with `--inject` to register CoinGecko. It uses the public service by default and switches to CoinGecko Pro if `COINGECKO_API_KEY` is set. Use `mlcl swap @molecule/api-crypto-prices-coinmarketcap --replace @molecule/api-crypto-prices-coingecko --no-interactive` to switch to CoinMarketCap, then configure `COINMARKETCAP_API_KEY` for that service.

For equity quotes, add `@molecule/api-equity-prices-alpha-vantage` or `@molecule/api-equity-prices-polygon` with `--inject`. Set `ALPHA_VANTAGE_API_KEY` or `POLYGON_API_KEY` for the selected bond. Projects using the retired IEX Cloud bond can switch with `mlcl swap`.

Add `@molecule/api-fx-rates-ecb` with `--inject` for the public ECB reference feed. Swap it to `@molecule/api-fx-rates-openexchange` and set `OPENEXCHANGE_APP_ID` to use Open Exchange Rates. Either provider can use the project's bonded cache to share rate snapshots.

Add `@molecule/api-weather-open-meteo` with `--inject` for current weather plus daily and hourly forecasts through `Weather(app.state.bonds)`. To use OpenWeather One Call, swap to `@molecule/api-weather-openweather` and set `OPENWEATHER_API_KEY`.

Add `@molecule/api-geolocation-photon` with `--inject` for keyless geocoding through `Geolocation(app.state.bonds)`. Swap to the Nominatim, Google Maps, Mapbox, or Molecule geolocation bond to use a different backend. Set `NOMINATIM_USER_AGENT` to identify your application and use a self-hosted Nominatim instance for autocomplete. Set `GOOGLE_MAPS_API_KEY`, `MAPBOX_ACCESS_TOKEN`, or `MOLECULE_API_KEY` for the corresponding credentialed provider.

Add `@molecule/api-middleware-body-parser-express` to parse JSON and URL-encoded bodies in FastAPI. For multipart routes, also add `@molecule/api-uploads-filesystem` and use `receive_uploads` as the route dependency. `FILE_UPLOAD_PATH` sets the target directory for uploads.

Add `@molecule/api-http-fetch` with `--inject` for the outbound HTTP client. Use `Http(app.state.bonds)` to send requests. Swap to `@molecule/api-http-axios` for request, response, and error interceptors, or to `@molecule/api-http-relay` for a configured egress relay. The relay reads `MOLECULE_EGRESS_RELAY_URL` and `MOLECULE_EGRESS_CREDENTIAL` from the process environment.

Add `@molecule/api-secrets-env` with `--inject` to access environment and dotenv values through `Secrets(app.state.bonds)`. Swap to `@molecule/api-secrets-doppler` with `DOPPLER_TOKEN`, or to `@molecule/api-secrets-molecule` with `MOLECULE_VAULT_TOKEN` and `MOLECULE_APP_ID`. Call `build_config_report()` for a report that records which settings are available without revealing their values.

Add `@molecule/api-content-markdown` with `--inject` to load Markdown files and their front matter through `Content(app.state.bonds)`. Use `@molecule/api-email-templates` with an email transport to render and send the built-in transactional templates through `EmailTemplates(app.state.bonds)`.

Add `@molecule/api-permissions-custom` with `--inject` for in-memory role and attribute checks through `Permissions(app.state.bonds)`. For scoped assignments, pass the trusted assignment scope in the authorization context. Swap to `@molecule/api-permissions-casbin` for Casbin RBAC rules. The Python Casbin bond rejects attribute conditions and scoped assignments because its role model uses subject, action, and resource.

Add `@molecule/api-audit-database` with `--inject` to record, query, and export audit entries through `Audit(app.state.bonds)`. The audit table uses the active SQLite or PostgreSQL bond. To store records in rotated NDJSON files, swap to `@molecule/api-audit-file` and set `AUDIT_LOG_DIRECTORY` to an existing writable directory.

Add `@molecule/api-queue-memory` with `--inject` for development queues through `Queues(app.state.bonds)`. Swap to `@molecule/api-queue-redis` and set `REDIS_URL` to share BullMQ jobs with a TypeScript backend. Redis `receive` peeks at waiting jobs. Use `subscribe` for worker locks, retries, and acknowledgement.

Swap to `@molecule/api-queue-rabbitmq` with `RABBITMQ_URL` for durable AMQP queues. Use `@molecule/api-queue-sqs` with `AWS_REGION` and the standard AWS credential chain for an existing SQS queue. For local SQS emulation, set `SQS_ENDPOINT`.

Add `@molecule/api-process-lifecycle-express` with `--inject` for the FastAPI implementation of the process lifecycle bond. Use `ProcessLifecycle(app.state.bonds)` to register readiness checks and startup, drain, and shutdown hooks. The database participates in readiness, and Redis and RabbitMQ queues report connectivity as noncritical checks.

When you inject the lifecycle bond into a project created with an earlier scaffold, `mlcl` updates the original generated health smoke test to check liveness.

Add `@molecule/api-webhook-capture` with `--inject` to capture webhook dispatches through the activity sink. Swap to `@molecule/api-webhook-http` for signed delivery to public URLs, or to `@molecule/api-webhook-queue` for asynchronous delivery with retry and status lookup through `Webhooks(app.state.bonds)`.

Add `@molecule/api-cron-node-cron` with `--inject` for in-process schedules through `Cron(app.state.bonds)`. Swap to `@molecule/api-cron-bullmq` and set `REDIS_URL` to use persistent BullMQ schedules. Register the async handler under the same job name when each worker starts.

Add `@molecule/api-sms-capture` with `--inject` for development sends through `SMS(app.state.bonds)`. Swap to `@molecule/api-sms-twilio` with `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_FROM_NUMBER`, or to `@molecule/api-sms-vonage` with `VONAGE_API_KEY`, `VONAGE_API_SECRET`, and `VONAGE_FROM_NUMBER`. The Vonage bond accepts a delivery receipt callback in `callbackUrl`.

Add `@molecule/api-resource-notification` with `--inject` for the authenticated inbox at `/api/notifications`. The notification center follows the selected database and exposes programmatic sends through `NotificationCenter(app.state.bonds)`. Add `@molecule/api-notifications-preferences` for per-event channel toggles at `/api/me/notification-preferences`.

Add `@molecule/api-notifications-slack` and `@molecule/api-notifications-webhook` together with `--inject` to send through named channels using `Notifications(app.state.bonds).notify_all(...)`. Configure `NOTIFICATIONS_SLACK_WEBHOOK_URL` and `NOTIFICATIONS_WEBHOOK_URL` for the destinations. Use `--replace` when swapping a specific named channel.

Add one or more messaging bonds in the `@molecule/api-channel-*` family with `--inject`. Use `Channels(app.state.bonds).require_provider_by_name(...)` to select Slack, Telegram, Discord, Messenger, WhatsApp, or the development capture adapter. Verify each incoming webhook against its raw body before normalizing the payload.

Add `@molecule/api-logger-console` with `--inject` for application logs through `Logs(app.state.bonds)`. Set `LOG_LEVEL` to control the minimum severity. Swap to `@molecule/api-logger-loglevel` for a named console logger, `@molecule/api-logger-pino` for JSON records, or `@molecule/api-logger-winston` for the customizable Python logger with console, file, stream, and HTTP transports.

Add `@molecule/api-analytics-axiom` with `--inject` to send events through `Analytics(app.state.bonds)`. Swap to `@molecule/api-logger-axiom` to retain local console output and mirror logs to the configured Axiom dataset. Both bonds read `AXIOM_TOKEN` and `AXIOM_DATASET`, with `AXIOM_ORG_ID` and `AXIOM_EDGE_URL` available for personal tokens and regional ingest. The generated app drains queued events during shutdown.

Swap the analytics provider to `@molecule/api-analytics-http` with `MOLECULE_ANALYTICS_URL` for first-party JSON delivery, `@molecule/api-analytics-mixpanel` with `MIXPANEL_TOKEN`, or `@molecule/api-analytics-posthog` with `POSTHOG_API_KEY`. Set `POSTHOG_HOST` for a regional or self-hosted instance.

Add `@molecule/api-middleware-analytics` with `--inject` to send completed request metrics through the selected analytics provider. Events use the route template and omit query parameters.

Add `@molecule/api-encryption-aes` with `--inject` for authenticated encryption through `Encryption(app.state.bonds)`. `mlcl` generates a development `ENCRYPTION_KEY` in the ignored `.env` if the project has no entry for it. Python and TypeScript can read each other's encrypted fields and streamed archives when the key and context match.

Add `@molecule/api-error-tracking-console` with `--inject` for local error reports through `ErrorTracking(app.state.bonds)`. Swap to `@molecule/api-error-tracking-sentry` and set `SENTRY_DSN` to deliver buffered events to Sentry. FastAPI reports unhandled requests through the configured tracker.

Add `@molecule/api-monitoring-default` with `--inject` to register database, cache, HTTP, bond, and custom health checks through `Monitoring(app.state.bonds)`. `run_all()` reports the overall status and the result of each probe.

Add `@molecule/api-instance-leadership-postgresql` with `--inject` to start leader-only work through `InstanceLeadership(app.state.bonds)`. Set `DATABASE_URL` to PostgreSQL so each contender can open a dedicated advisory-lock connection.

Add `@molecule/api-multi-tenancy-schema` with `--inject` to manage tenant records and scopes through `Tenancy(app.state.bonds)`. Mount the tenant middleware with a resolver that checks the authenticated principal's membership, and use the resolved tenant ID in the application's data queries.

Add `@molecule/api-oauth-github` with `--inject` to enable GitHub sign-in on the User resource. Set `APP_ORIGIN`, `OAUTH_GITHUB_CLIENT_ID`, and `OAUTH_GITHUB_CLIENT_SECRET`. Register the app's return paths in GitHub and let the existing Molecule auth client adopt the device-backed session returned by the OAuth callback.

Apple, GitLab, Google, Microsoft, and X OAuth bonds can be added alongside GitHub. To replace a particular provider, pass its package ID to `swap --replace`. Apple uses its Sign in with Apple team ID, key ID, and P-256 private key alongside its client ID. Its callback accepts `form_post` and forwards the code and state to the User resource.

Add `@molecule/api-entitlements` to use application-defined tiers with FastAPI dependencies. Define the tier registry in the app and bond it through `Entitlements(app.state.bonds)`. The guards read the signed user session and return the standard upgrade payload when the account exceeds its tier.

Add `@molecule/api-payments-capture` with `--inject` to simulate Stripe checkout, renewals, refunds, and saved cards in a local ledger. Select the bond by its `stripe` name in `Payments(app.state.bonds)`. The capture bond generates signed webhook requests for local testing. Supply `PAYMENTS_CAPTURE_WEBHOOK_SECRET` when two local processes need to share signatures.

Add `@molecule/api-resource-payment` to migrate the SQL payment records and enable the User billing routes with an installed payment bond. Register the application's price and product IDs through the generated API's `plans` bond. The `Payment` resource applies the same transaction ownership checks on SQLite and PostgreSQL.

Swap `@molecule/api-payments-capture` for `@molecule/api-payments-stripe` to use the Stripe API with the same named payment role. Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and the site's `APP_ORIGIN`.

PayPal and RevenueCat can be installed alongside Stripe. PayPal uses the sandbox unless `PAYPAL_BASE_URL` points at the live API. RevenueCat verifies the authenticated account's app user ID. Supply a trusted user mapping in the API if the app uses separate RevenueCat IDs.

Apple App Store and Google Play install as named `apple` and `google` payment providers. Set `APPLE_SHARED_SECRET` and `APPLE_IAP_BUNDLE_ID` for Apple receipts and signed notifications. Set `GOOGLE_API_SERVICE_KEY_OBJECT` and `GOOGLE_PLAY_PACKAGE_NAME` for Google Play verification.

Add `@molecule/api-resource-payment-method` to enable authenticated SetupIntents and saved-card management. It uses the provider registered as `stripe` and reuses the account's recorded billing customer when one exists.

Add `@molecule/api-billing-routes` with `--inject` to mount the `/api/billing` contract. The generated options include a free tier. Configure `BillingRoutesOptions` with the application's paid tiers and provider price IDs to sell them through billing checkout.

Add a transcript bond with `--inject` and switch readers with `swap`. The Python catalog supports Aider, Claude Code, Cline and Roo Code, Codex, Cursor, Gemini CLI, GitHub Copilot and VS Code Chat, Molecule IDE, OpenCode, Pi, and Markdown chat. Select `@molecule/api-agent-transcript-autodetect` to detect the export format automatically. Add `@molecule/api-text-provenance-overlap` to attribute document paragraphs to turns and recorded edits. `@molecule/api-breach-check` provides the HIBP password range check.

Add `@molecule/api-sitemap-xml` with `--inject` to generate sitemaps and RSS or Atom feeds through `Sitemaps(app.state.bonds)`. Use `@molecule/api-stack-fingerprint` to group V8 and Firefox stack traces with the same identifiers as the TypeScript utility.

Add `@molecule/api-scheduler-default` with `--inject` for in-process interval jobs. Swap to `@molecule/api-scheduler-postgresql` for per-task advisory locks through `DATABASE_URL`, or `@molecule/api-scheduler-cloudflare` for a Worker's scheduled callback. Register tasks through `Scheduler(app.state.bonds)` and start the provider on the application event loop.

Add `@molecule/api-oauth-client-generic` with `--inject` for external OAuth 2.0 APIs. `OAuthClients(app.state.bonds)` handles authorization URLs, PKCE, token exchange, refresh, and revocation.

Add `@molecule/api-push-capture` for local push testing. Swap to `@molecule/api-push-notifications-molecule` for hosted push delivery and set `MOLECULE_API_KEY`. Use `--activity-capture` at project creation or add `@molecule/api-activity-capture --inject` to configure outbound activity with `MOLECULE_ACTIVITY_URL`. Set `MOLECULE_ACTIVITY_MODE=tee` when you want both delivery and a captured outcome.

Swap to `@molecule/api-push-notifications-web-push` to send directly using `VAPID_EMAIL`, `VAPID_PUBLIC_KEY`, and `VAPID_PRIVATE_KEY`.

Swap the email provider to Mailgun, SendGrid, Amazon SES, or sendmail. Set the provider's key or use the AWS credential chain for SES. The sendmail bond uses `SENDMAIL_PATH`. Add `@molecule/api-smtp` to send through a configured relay with `connect_smtp`.

Add `@molecule/api-import-export-csv` with `--inject` to import CSV or JSON and export CSV, JSON, or XML spreadsheets through the generated app's database. Add `@molecule/api-upstream-balancer-default` to choose upstreams per hostname and report failures, recovery, or draining through `UpstreamBalancer(app.state.bonds)`.

Add `@molecule/api-uptime-fetch` with `--inject` to run verified-public GET or HEAD health checks through `Uptime(app.state.bonds)`. Swap to `@molecule/api-uptime-molecule` and set `MOLECULE_API_KEY` for hosted probes and monitor scheduling, history, and deletion.

Add `@molecule/api-web-search-brave` for ranked web results with `BRAVE_SEARCH_API_KEY` or swap to `@molecule/api-web-search-molecule` with `MOLECULE_API_KEY`. Add `@molecule/api-web-content-readability` for bounded HTML extraction and Markdown or plain text output. Swap to `@molecule/api-web-content-molecule` for hosted browser rendering and extraction.

Add `@molecule/api-calendar-google` or swap to `@molecule/api-calendar-microsoft` for calendar lists, event operations, and availability. Pass the user's OAuth token bundle to `Calendar(app.state.bonds)` and persist refreshed credentials from its response. Set the matching `OAUTH_GOOGLE_CLIENT_ID` and `OAUTH_GOOGLE_CLIENT_SECRET` or the equivalent Microsoft variables for token refresh.

Add `@molecule/api-ai-translation-deepl` with `--inject` or swap to one of the Google, Amazon, Molecule, or MADLAD translation providers. `AITranslation(app.state.bonds)` exposes batch translation, a language list, and usage. Pass template placeholders in `protect` to preserve their exact text. Configure the selected provider's key, the AWS credential chain, or `MADLAD_BASE_URL` for a sidecar.

Add `@molecule/api-ai-local` with `--inject` for an OpenAI-compatible model service at `LOCAL_AI_BASE_URL`, or install `@molecule/api-ai-openai` with `OPENAI_API_KEY`. With either model bonded, swap the translation provider to `@molecule/api-ai-translation-llm` to translate through the app's default AI provider. Set `LLM_TRANSLATION_MODEL` when the translator needs a different model identifier.

The named `@molecule/api-ai-xai`, `@molecule/api-ai-alibaba`, `@molecule/api-ai-minimax`, `@molecule/api-ai-zhipu`, `@molecule/api-ai-moonshot`, and `@molecule/api-ai-deepseek` bonds can be installed together. Use `AI(app.state.bonds).get_provider_by_name(...)` to select a model provider or set an explicit app default.

Add `@molecule/api-ai-google` for Gemini or `@molecule/api-ai-anthropic` for Anthropic Messages alongside the other named model bonds. Configure `GOOGLE_AI_API_KEY` or `ANTHROPIC_API_KEY` for the corresponding vendor.

Add `@molecule/api-ai-vector-store-memory` with `--inject` for local vector collections. Swap to `@molecule/api-ai-vector-store-pgvector` for persistent indexed collections. Set `PGVECTOR_DATABASE_URL` if the store uses a separate database. The PostgreSQL server must have pgvector installed and the app role must be able to create the collection tables.

The same vector-store role also supports `@molecule/api-ai-vector-store-chroma` with `CHROMA_BASE_URL` and optional tenant, database, and authentication settings, or `@molecule/api-ai-vector-store-pinecone` with `PINECONE_API_KEY`.

Add `@molecule/api-ai-embeddings-openai` with `--inject` to generate embeddings through `AIEmbeddings(app.state.bonds)`. Swap to the Gemini or Molecule provider to use `GOOGLE_AI_API_KEY` or `MOLECULE_API_KEY`. Gemini supports text, image, audio, and video inputs with task-aware prefixes.

Swap to `@molecule/api-ai-embeddings-local` or `@molecule/api-ai-embeddings-embeddinggemma` for local CPU text embeddings. Set `MOL_EMBEDDINGS_LOCAL_MODEL_PATH` or `MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH` to use bundled ONNX model files offline.

Add `@molecule/api-ai-rag-llm` and configure a chat model, an embedding model, and a vector store. Use `AIRag(app.state.bonds)` to ingest documents and generate answers with numbered sources. Add `@molecule/api-ai-rag-qa` for configurable overlapping chunks, source filtering, and grounded answers.

Set `MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODALITIES=text,image,audio` to load the local vision and WAV audio encoders alongside the text model.

Add `@molecule/api-ai-document-extraction`, `@molecule/api-ai-email-composer`, or `@molecule/api-ai-quiz-generation` to extract fields, draft email, or generate and grade quizzes through the app's default chat model. Adding `@molecule/api-ai-moderation-pipeline` also installs the audit table used to record moderation decisions.

Add `@molecule/api-ai-image-generation-openai` with `--inject` and use `AIImageGeneration(app.state.bonds)` to generate images. Swap to the Molecule, Stability, or MiniMax provider with its matching API key, or to vLLM-Omni with `VLLM_OMNI_BASE_URL` for a self-hosted GPU service. The image generation pipeline also supports prompt refinement through the app's chat model.

Add `@molecule/api-ai-workflow-engine` to run typed actions, conditions, delays, HTTP requests, and AI steps with an explicit trigger and action registry. Pass `app.state.bonds` to use the generated HTTP and chat providers.

Add `@molecule/api-resource-template`, `@molecule/api-resource-tag`, or `@molecule/api-resource-version-history` to mount their API routes. Register parent ownership resolvers on the generated app's `tag-ownership` or `version-history-ownership` bond before enabling associations or version access. Tag taxonomy edits require a signed admin claim or a `manage tag` permissions grant.

Add `@molecule/api-trash` and register restore callbacks with the `trash-restore` bond. Add `@molecule/api-resource-activity-feed` for authenticated timelines and seen markers. Use `@molecule/api-streak` to count activity and configure freeze allowances with the `streak-config` bond. Add `@molecule/api-reputation` for public score and badge reads. Award scores and badges through the app's `reputation` bond.

Add `@molecule/api-resource-status-page` for public services, incidents, and stored uptime measurements. Add `@molecule/api-resource-subscriber` for admin enrollment, public confirmation, and opt-out. Use a signed admin claim or the corresponding `manage status` or `manage subscriber` permission for administrative actions.

Add `@molecule/api-resource-workspace` for per-workspace roles, membership, and account-bound invitations. Add `@molecule/api-resource-thread` for private discussions with per-thread read markers. Add `@molecule/api-resource-share` for effective roles and revocable links. Register a parent policy on the `share-ownership` bond and mount `ShareRoutes.router(allow_mutations=True)` when the app needs HTTP endpoints for managing grants.

Add `@molecule/api-resource-message` for one-to-one conversations, author-only edits, and per-participant unread counts. With a supported realtime transport, authenticated participants can subscribe to `thread:<threadId>` for message and read events.

Add `@molecule/api-resource-ai-models` for authenticated discovery of models from the app's named AI providers. Add `@molecule/api-resource-ai-conversation` for owner-scoped project chat, server-sent events, and conversation history.

Add `@molecule/api-resource-forum-thread` for public topics, replies, and votes. Configure a callable `forum-moderation` bond on the app's registry before creating the API to enable moderator operations.

Add `@molecule/api-resource-wiki-page` for wiki page trees and breadcrumbs. Create spaces through the application's data store and use the configured search bond for indexing. Add `@molecule/api-resource-journal-entry` for private entries, daily mood tracking, writing streaks, and exports.

Add `@molecule/api-ai-classification-llm` or `@molecule/api-ai-summarization-llm` to use the app's chat provider for these tasks. Swap to `@molecule/api-ai-summarization-molecule` to use hosted summarization with its project API key.

Add `@molecule/api-content-moderation-openai` or `@molecule/api-content-moderation-molecule` to classify text and images through the `content-classifier` bond. Add `@molecule/api-document-text-pdfjs` to extract text locally with pypdf, or swap to `@molecule/api-document-text-molecule` for the hosted PDF service.

Add `@molecule/api-ocr-tesseract` and install Tesseract with the trained language files on the API host. `OCR(app.state.bonds)` recognizes an image and returns text with per-page results. Swap to Amazon Textract, the hosted Molecule OCR service, or one of the model-backed `@molecule/api-ocr-llm` and `@molecule/api-ocr-teleocr` providers. These last two use the generated application's default chat model.

Add `@molecule/api-ai-speech-openai` or `@molecule/api-ai-speech-molecule` and use `AISpeech(app.state.bonds).require_provider()` for synthesis and transcription. Swap to ElevenLabs for streamed synthesis and voice listings, or `@molecule/api-ai-speech-llm` for model-backed audio transcription with optional speaker labels. Speech capabilities vary by provider.

Swap to `@molecule/api-ai-speech-audio8`, `@molecule/api-ai-speech-confucius4`, or `@molecule/api-ai-speech-nemo-speech` to use a self-hosted transcription server. Set `AUDIO8_REALTIME_URL`, `CONFUCIUS4_WS_URL`, or `NEMO_SPEECH_URL`, respectively. Provide `CONFUCIUS4_SECRET_KEY` for Confucius4 and `NEMO_SPEECH_API_KEY` if the NeMo server requires authentication. These providers accept PCM16 audio streams. NeMo also offers batch diarization.

Swap to `@molecule/api-ai-speech-whistle` to transcribe WAV files and PCM16 streams locally using the Cactus CPU runtime. Cactus downloads the model on first use. Set `NEEDLE_WHISTLE_WEIGHTS` and `CACTUS_LIB_PATH` to use local weights and a local native runtime.

Add `@molecule/api-feed-rss-parser` to normalize RSS, Atom, RDF, or JSON Feed documents with `molecule_api.feed_parser.parse_feed`. Add `@molecule/api-feed-rss` or `@molecule/api-feed-podcast` to serve feeds from application data using `create_feed_handler` or `create_podcast_feed_handler`. Mount the handler on the FastAPI route you want to expose.

Add `@molecule/api-link-preview` or `@molecule/api-oembed` to fetch page metadata and embedded media details with `get_link_preview` or `oembed`. Both functions accept an optional cache and check the destination on each redirect.

Add `@molecule/api-resource-product` for public product and variant reads with admin-controlled catalog edits. Grant `manage product` through the permissions bond or through a signed admin claim. Add `@molecule/api-resource-inventory` for stock, low-stock alerts, and owner-bound reservations. Stock adjustments accept signed admin claims with `inventory:manage`.

Add `@molecule/api-resource-cart` for account carts, estimates, and configured coupons. Add `@molecule/api-resource-order` for order history and merchant transitions. Install the product resource in the same app to resolve line prices from the catalog. Register merchant authorization with `molecule_api.resources.orders.set_order_merchant_authorizer(app.state.bonds, callback)`. Refunds record an order event. Add `@molecule/api-resource-review` for public ratings and reviews with account-scoped changes or `@molecule/api-resource-invoice` for private invoices and payment records.

Add `@molecule/api-resource-property` for listings, units, photos, and amenities. Property owners can view and edit their drafts. Add `@molecule/api-resource-room-type` for public room-type listings and grant `manage roomType` to operators who set prices and capacity. Add `@molecule/api-resource-booking` for authenticated UTC availability and reservation changes.

Add `@molecule/api-quiz-grading` to validate questions with `molecule_api.quiz_grading.question_schema` and score answers with `grade_answer`. Pass explicit elapsed time to award a speed bonus.

Add `@molecule/api-resource-course` to migrate course, module, content, and enrollment tables and register the `course` bond for application-owned routes. Add `@molecule/api-resource-grade` for student-scoped reads, grade averages, GPA, and transcripts. Grant `manage grade` through the permissions bond or a signed claim for grade mutations and administrator reads.

Add or swap to `@molecule/api-shipping-easypost` or `@molecule/api-shipping-shippo`. Set `EASYPOST_API_KEY` or `SHIPPO_API_KEY` and use `Shipping(app.state.bonds)` to create a shipment, select a rate, purchase or refund a label, and track a package. EasyPost accepts a single parcel per shipment, and Shippo accepts multiple parcels.

Add `@molecule/api-flights-amadeus`, `@molecule/api-hotels-amadeus`, or `@molecule/api-travel-amadeus` for flight pricing, hotel availability, or combined trip search and activities. Configure `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET`. The providers use the Amadeus test endpoint by default. Set `AMADEUS_USE_PRODUCTION=true` for the production endpoint.

Add `@molecule/api-esign-hellosign` for Dropbox Sign requests and verified callbacks. Set `HELLOSIGN_API_KEY`. Add `@molecule/api-kyc-stripe-identity` for verification sessions using `STRIPE_SECRET_KEY`. Use `STRIPE_IDENTITY_WEBHOOK_SECRET` with the original request body to verify Stripe Identity callbacks.

Add `@molecule/api-drug-database-rxnorm` for RxNorm concept and NDC lookups. The retired NIH interactions endpoint can return an empty result. Add `@molecule/api-nutrition-database-open-food-facts` for barcode and nutrition lookups. Both use public APIs.

Add or swap to `@molecule/api-emails-inbound-mailgun`, `@molecule/api-emails-inbound-agentmail`, or `@molecule/api-emails-inbound-ses`. Verify the raw webhook with `InboundEmails(app.state.bonds).verify_signature()` before parsing its payload. Mailgun and SES use the outbound email bond for replies. For SES, set `AWS_SES_INBOUND_TOPIC_ARN` or `AWS_SES_INBOUND_ACCOUNT_ID` to pin the notification source. For AgentMail, set `AGENTMAIL_WEBHOOK_SECRET` and `AGENTMAIL_API_KEY`, and configure `AGENTMAIL_INBOX_ID` for replies after a restart.

Add `@molecule/api-imap` with `--inject` to install IMAP support. Use `molecule_api.imap.connect_imap` with the server and password or OAuth settings, and call `disconnect` when finished. Selective message deletion requires `UIDPLUS` on the IMAP server.

Add `@molecule/api-resource-readings` for owner-scoped sensor ingestion, bulk imports, and UTC aggregates at `/api/readings`. Add `@molecule/api-resource-medication` for private schedules, dose logs, and adherence at `/api/medications`.

Add `@molecule/api-leaderboard` to migrate event and rollup tables and access the `leaderboard` bond for scoped competition ranking. Add `@molecule/api-qr-code` for `molecule_api.qr_code.generate_qr_code` and the framework-neutral handler.

Add `@molecule/api-resource-meeting` for private meeting records, transcripts, and action items at `/api/meetings`. Add `@molecule/api-video-meetings-zoom` to manage hosted meetings through `VideoMeetings(app.state.bonds)`. Set `ZOOM_ACCOUNT_ID`, `ZOOM_CLIENT_ID`, and `ZOOM_CLIENT_SECRET` for server-to-server OAuth. Share the meeting's `joinUrl` with participants and reserve `startUrl` for the host.

Add `@molecule/api-video-rooms-daily-co` or swap to `@molecule/api-video-rooms-livekit`. The `VideoRooms` bond manages rooms, join tokens, and recordings. Configure `DAILY_CO_API_KEY` for Daily.co, or `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` for LiveKit. LiveKit rooms require tokens, and recording requires a configured egress output.

Add `@molecule/api-workflow-database` for definitions, explicit transitions, and history on the app's database. Register trusted Python guard, action, and hook functions on the generated workflow provider's `handlers` registry.

Select or swap to `@molecule/api-database-duckdb` for an embedded database, or to `@molecule/api-database-motherduck` with `MOTHERDUCK_DATABASE` and `MOTHERDUCK_TOKEN`. Both use the native DuckDB package. DuckDB rejects schema actions such as `ON DELETE CASCADE` that it cannot enforce.

Select `@molecule/api-database-d1` for a Cloudflare D1 connection. Configure `D1_ACCOUNT_ID`, `D1_DATABASE_ID`, and `D1_API_TOKEN` for ASGI. Apply the schema with Wrangler and set `D1_SCHEMA_PREPARED=1`. D1 supports single statements and lacks the interactive transactions required by some Molecule resource routes.

Select or swap to `@molecule/api-database-mysql` for a MySQL 8.4 database. Set `MYSQL_URL` or the individual MySQL environment settings. The Python bond supports the core session routes and rejects migrations containing unique partial indexes.

Select or swap to `@molecule/api-database-pglite` for an embedded PostgreSQL database. `mlcl` installs the pinned engine and socket adapter with npm under `.molecule-python-node/`. Commit its generated package manifest and lockfile with your project. `mlcl check` restores those dependencies on a fresh checkout. Set `PGLITE_DATA_DIR` to choose a storage directory. Its default is `./data/pglite`, and `memory://` selects an in-memory database. An existing runtime can be supplied through `PGLITE_NODE_PACKAGES`.

Add `@molecule/api-database-remote` for `connect_remote()` and database inspection. Configure approved SQLite roots and restrict private-network access to trusted deployment targets. Add `@molecule/api-openapi` to build OpenAPI 3.1 documents and validate requests against operation schemas. Add `@molecule/api-wallet-pass` to sign Apple Wallet archives and Google Wallet save links using your issuer credentials.

Add `@molecule/api-image-sharp` with `--inject` for native resize, crop, conversion, and metadata through `Image(app.state.bonds)`. Swap to `@molecule/api-image-jimp` for JPEG, PNG, GIF, and TIFF, or to `@molecule/api-image-molecule` with `MOLECULE_API_KEY` and an optional `MOLECULE_SERVICES_URL` to call the hosted transform service.

Add `@molecule/api-external-auth-supabase` with `--inject` to verify Supabase user tokens through `ExternalAuth(app.state.bonds)`. Set the Supabase project URL and public anon or publishable key. Add `@molecule/api-staging-state` to read and update the shared `.molecule/staging.json` file from Python.

Add `@molecule/api-wearable-fitbit` and `@molecule/api-wearable-oura` with `--inject` to register named providers through `Wearables(app.state.bonds)`. Configure each vendor's OAuth client and its registered redirect URI with `OAUTH_FITBIT_REDIRECT_URI` or `OAUTH_OURA_REDIRECT_URI`. Validate the OAuth `state` in your callback. The generated app uses its database and `ENCRYPTION_KEY` to store connection tokens and one-time Fitbit PKCE verifiers.

Add `@molecule/api-resource-firmware` with `--inject` for `/api/firmware` release and rollout routes. The default rollout service uses the existing `iot_devices`, `fleets`, `fleet_memberships`, and `device_commands` tables. An app can supply its own `firmware-devices` provider for those operations. The default device status authorizer requires a token with the `firmware:device-status` scope.

Swap to `@molecule/api-uploads-encrypted` to encrypt uploads before saving them to `FILE_UPLOAD_PATH`. The scaffold generates a development `ENCRYPTION_KEY` for this bond. Swap to `@molecule/api-uploads-mirror` to write a local replica under `UPLOAD_MIRROR_REPLICA_PATH`. For `@molecule/api-uploads-s3`, set `AWS_S3_BUCKET` and configure AWS credentials through the standard SDK chain. Set `AWS_S3_ENDPOINT` and `AWS_S3_FORCE_PATH_STYLE=true` for a compatible private service as needed.

Add `@molecule/api-templating-handlebars` with `--inject` to render strings and compiled templates using `Templates(app.state.bonds)`. Swap to `@molecule/api-templating-mjml` to interpolate data and produce responsive email HTML. Add `@molecule/api-image-compositor` to compose layers, gradients, and masks. Supply `PillowRasterCodec` for PNG, JPEG, and WebP input and output.

Add `@molecule/api-pdf-pdfkit` with `--inject` for local document rendering, merge, watermark, and metadata through `PDFs(app.state.bonds)`. Swap to `@molecule/api-pdf-puppeteer` for Chromium CSS layout and page rasterization. Add `@molecule/api-screenshots-puppeteer` for PNG and JPEG capture through `Screenshots(app.state.bonds)`. Set `CHROMIUM_EXECUTABLE_PATH` to use a specific Chromium binary. The `-molecule` PDF and screenshot providers use `MOLECULE_API_KEY` and an optional `MOLECULE_SERVICES_URL`.

Add `@molecule/api-media-streaming-hls` with `--inject` for local playlists and segmentation through `MediaStreaming(app.state.bonds)`. Install FFmpeg on the API host for encoding. Add `@molecule/api-compliance-gdpr` for consent and processing records through `Compliance(app.state.bonds)`. Connect your data sources with `DataCollector` callbacks to export and erase records.

Add `@molecule/api-git-provider-github`, `@molecule/api-git-provider-gitlab`, `@molecule/api-git-provider-gitea`, and `@molecule/api-git-provider-smolforge` with `--inject` to enable each named provider through `GitProviders(app.state.bonds)`. Pass the account's credential and trusted Git host when listing or looking up repositories.

Add `@molecule/api-project-archive-object-storage` with `--inject` and an uploads provider to archive projects through `ProjectArchives(app.state.bonds)`. The provider writes format-3 tarballs, reads them back, and validates the stored manifest and contents. Persist the returned storage ID and manifest digest with the project record. Add the SQLite, DuckDB, PostgreSQL, and MySQL external-state bonds to capture databases alongside the source. Each named provider reads its project-to-database declaration from `MOLECULE_ARCHIVE_SQLITE_DATABASES`, `MOLECULE_ARCHIVE_DUCKDB_DATABASES`, `MOLECULE_ARCHIVE_POSTGRESQL_DATABASES`, or `MOLECULE_ARCHIVE_MYSQL_DATABASES`. Use a JSON object keyed by project ID and store connection declarations with credentials outside source control. PostgreSQL needs `pg_dump` and `pg_restore`. MySQL needs `mysqldump` and `mysql`.

The D1, MotherDuck, and PGlite archive bonds use `MOLECULE_ARCHIVE_D1_DATABASES`, `MOLECULE_ARCHIVE_MOTHERDUCK_DATABASES`, and `MOLECULE_ARCHIVE_PGLITE_DATABASES`. Set `MOLECULE_ARCHIVE_D1_WRANGLER_CONFIG` for the local Wrangler configuration and `MOTHERDUCK_TOKEN` for hosted MotherDuck. The PGlite archive can use the generated project's PGlite engine when the PGlite database bond is installed.

Add `@molecule/api-reporting-database` with `--inject` to run aggregates, time series, exports, and report schedules through `Reporting(app.state.bonds)`. To test services, use the fixture factories in `molecule_api.testing` and start a loopback API for JSON fixtures with `molecule_api.mock_server.create_mock_server`.

Add `@molecule/api-formula-engine` to work with A1 cell references and spreadsheet formulas through `molecule_api.formula_engine.Sheet`.

Add `@molecule/api-deploy-target-s3` with `--inject` for immutable static releases through `DeployTargets(app.state.bonds)`. Configure `DEPLOY_TARGET_S3_BUCKET`, `DEPLOY_TARGET_S3_PUBLIC_URL`, and the credential chain or the target's access key settings. The payroll and GitHub Actions packages provide `molecule_api.payroll_tax_us` and `molecule_api.github_actions` for withholding estimates and workflow generation.

Add `@molecule/api-realtime-ws`, `@molecule/api-realtime-sse`, or `@molecule/api-realtime-socketio` to serve that transport on the API port. Use `Realtime(app.state.bonds).on_join_request(...)` to authorize room joins. Add `@molecule/api-realtime-rooms` to persist room membership and manage host and guest permissions through the `realtime-rooms` bond.

Add or swap to `@molecule/api-realtime-yjs` for shared Yjs documents and collaborator awareness. Supply a transport callback to `YjsRealtime` or drain `pending()` and forward its binary frames through your app's transport. Authenticate clients before calling `apply_inbound()`.
