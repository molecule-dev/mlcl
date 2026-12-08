# Native Molecule API runtimes

Use `mlcl create --runtime node`, `--runtime bun`, `--runtime deno`, or `--runtime cloudflare`
with `--type api` or `--type full-stack --framework react`. The latter
creates an API workspace and a React app that talks to it through Vite's
`/api` proxy.

```sh
mlcl create catalog --type full-stack --framework react --runtime bun --no-interactive
cd catalog
npm run dev
mlcl check --runtime bun
```

The generated API records its runtime in `package.json`. Commands such as
`mlcl add @molecule/api-resource-address --inject`, `mlcl swap`, and
`mlcl check` use the recorded runtime. Pass `--runtime` to verify you are
working in the intended API.

Node, Bun, and Deno use the Hono Fetch server and default to SQLite. Creating
an API without `--runtime` continues to use the default Express scaffold. The standalone
API scripts accept `PORT`. Deno runs the TypeScript build output and needs
network, environment, filesystem, and FFI permissions for its SQLite driver.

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

A React full-stack Hono scaffold includes a Chromium test for signup, session
restoration after a reload, logout, and login. With the settings panel selected,
it also saves a profile change and confirms it survives a reload. Start the API
and frontend with `npm run dev`, install Chromium with
`npx --no-install playwright install chromium`, and run `npm run test:e2e`.
The [local browser receipt](./evidence/hono-browser.json) records the verified
source revisions and results for all four runtimes.
