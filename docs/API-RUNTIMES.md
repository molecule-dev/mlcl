# Native Molecule API runtimes

Use `mlcl create --runtime fastify`, `--runtime nestjs`, `--runtime node`, `--runtime bun`,
`--runtime deno`, or `--runtime cloudflare` with `--type api` or `--type full-stack --framework react`.
The latter creates an API workspace and an unchanged React app that talks to it through Vite's `/api` proxy.

```sh
mlcl create catalog --type full-stack --framework react --runtime fastify --no-interactive
cd catalog
npm run dev
mlcl check --runtime fastify
```

The generated API records its runtime in `package.json`. Commands such as
`mlcl add @molecule/api-resource-address --inject`, `mlcl swap`, and
`mlcl check` use the recorded runtime. Pass `--runtime` to verify you are
working in the intended API.

`--runtime fastify` runs the native Fastify 5 server (`@molecule/api-server-default-fastify`
and `@molecule/api-bonds-default-fastify`) on Node.js with JSON, URL-encoded, raw, and multipart
body parsing, HttpOnly and HMAC-signed cookies, credentialed CORS, error classification and
tracking, realtime HTTP server attachment (Socket.IO / WebSocket / SSE), `/health`,
`/health/live`, `/health/ready`, and graceful SIGTERM/SIGINT shutdown. It defaults to SQLite
and supports swapping to PostgreSQL, MySQL, or PGlite.

`--runtime nestjs` runs the native NestJS server (`@molecule/api-server-default-nestjs`
and `@molecule/api-bonds-default-nestjs`) on Node.js with `MoleculeModule` bridging
`@molecule/api-bond` into NestJS dependency injection, JSON/URL-encoded/raw/multipart body
parsing, HttpOnly and HMAC-signed cookies, credentialed CORS, error classification and
tracking, realtime HTTP server attachment (Socket.IO / WebSocket / SSE), `/health`,
`/health/live`, `/health/ready`, and graceful SIGTERM/SIGINT shutdown. It defaults to SQLite
and supports swapping to PostgreSQL, MySQL, or PGlite.

`--runtime node`, `--runtime bun`, and `--runtime deno` use the Hono Fetch server and default to
SQLite. Creating an API without `--runtime` continues to use the default Express scaffold. The
standalone API scripts accept `PORT`. Deno runs the TypeScript build output and needs network,
environment, filesystem, and FFI permissions for its SQLite driver.

Workers use Wrangler, local D1, and the Cloudflare scheduler. `npm run dev`
applies local D1 migrations before starting the API. Before deployment, run
`wrangler d1 create`, enter the returned database ID in `wrangler.jsonc`,
and apply migrations remotely. Set `JWT_HMAC_SECRET` with Wrangler secrets
and configure `APP_ORIGIN` for the deployed app if it uses a different origin.
Keep the same JWT secret across API instances.

The scaffold generates a random development JWT key in `.env.local` or
`.dev.vars`, both ignored by Git. Supply the production key through your
deployment's secret manager. Configure the email provider for account recovery
and choose a shared rate limiter when running multiple instances or isolates.

A React full-stack runtime scaffold includes a Chromium test for signup, HttpOnly session cookie
restoration after a reload, logout, private route redirect, and login. With the settings panel
selected, it also saves a profile change (verified after reload) and changes the user's password
(verifying the old password is rejected and the new password signs back in). Start the API and
frontend with `npm run dev`, install Chromium with `npx --no-install playwright install chromium`,
and run `npm run test:e2e`.
The [local browser receipt](./evidence/hono-browser.json) records the verified
source revisions and results for the Hono runtimes, `bash scripts/test-fastify-browser.sh`
verifies the Fastify 5 runtime end-to-end in live Chromium, and `bash scripts/test-nestjs-browser.sh`
verifies the NestJS runtime end-to-end in live Chromium.
