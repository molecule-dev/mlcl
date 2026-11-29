# AGENTS.md

<!-- mlcl:scaffold -->

This TypeScript project was scaffolded with [mlcl](https://molecule.dev).

## The Molecule way

- **Trust the verified scaffold**: server lifecycle, bonds, migrations, JWT/bcrypt auth, Login/Signup/Account, layout, ClassMap, i18n, and query cache are already wired and passed `check`. Go straight to your domain migrations, handlers, pages, and tests — do not inspect `server.ts`, `router.ts`, `bonds/*`, `Login.tsx`, `Signup.tsx`, `AuthGuard.tsx`, or `node_modules/@molecule/*` unless a run fails.
- Before building a capability, read the `capability-first` skill under `.agents/skills/` and follow the declared capability map link when present. Discover other packages with `{{CLI_COMMAND}} search <capability>` and wire them with `{{CLI_COMMAND}} add @molecule/<name> --inject`.
- **Provider wiring lives in `src/bonds/`** (`api/src/bonds/` or `app/src/bonds/`), one file per wired package, named after it (`database-sqlite.ts`, `app-ui-tailwind.ts`). A core configured in place uses `<category>-default.ts` (e.g. `auth-default.ts`). Look for `Wired bond:` in the map. Swap with `{{CLI_COMMAND}} swap @molecule/<new-provider>` (use `-r @molecule/<old-provider-package>` for multi-provider categories). Keep vendor SDKs inside the bond.
- **Read package contracts** with `{{CLI_COMMAND}} docs @molecule/<name>`. Use `--section <name>` or `--search <term>` to find details.
- **User-facing text** uses `t('key', values, { defaultValue })` with translations in locale bonds. Use `{{CLI_COMMAND}} locale add fr` or MCP `add_locale` to add French. Add keys to each offered locale's `ui.ts` with `satisfies UiTranslations` and keep computed keys finite with `as const`. Run `{{CLI_COMMAND}} inject` after upgrading locale bonds.

## Quick Reference

- **Styling** uses `getClassMap()` from `@molecule/app-ui` inside the component body (`cm.sp('p'|'px'|'py'|'pt'|'pr'|'pb'|'pl'|'m'|'mx'|'my'|'mt'|'mr'|'mb'|'ml', n)` — no `cm.sp('gap', ...)`; use `cm.flex({ direction, align, justify, gap })` or raw classes inside `cm.cn(...)`). React UI components (`Button`, `Input`, `Select` with `options`, `Textarea`, `Card`, `Badge`, `Modal`, `Alert` with `status="error"|"success"|"info"|"warning"`, `Spinner`) come from `@molecule/app-ui-react`.
- **Frontend data & auth** use `useQuery` from `@molecule/app-query-react` (returns `{ data, status, isFetching, isPreviousData, error, refetch }`; always pass `principal: viewerId` and include `viewerId` in `key` on personalized queries so cached data never leaks across account switches, and render loading/error/empty states), `useHttpClient()` + `unwrapList`/`unwrapSingle` from `@molecule/app-http` (`baseURL` is already `'/api'` — pass base-relative paths like `'/posts'`, not `'/api/posts'`), and `useAuth<UserProfile>()` (type from `@molecule/app-auth`) / `useTranslation()` from `@molecule/app-react`.
- **New API endpoints** live in `api/src/handlers/` and register in its `index.ts`. Mirror an existing handler. When enforcing custom parent visibility/ownership on a mounted resource (e.g. comments on published posts), edit or replace that resource's handler in `api/src/handlers/` rather than mounting a second guarded router beside the generic one. Use `getUserId(res)` or `requireUser(res)` from `@molecule/api-resource` and return 401 for anonymous requests to authenticated endpoints. Mounted auth endpoints (`@molecule/api-resource-user`): `POST /users/signup` (`{ username, email, password, name? }`) and `POST /users/log-in` (`{ username, password }`) return `{ user, accessToken }` (send `Authorization: Bearer <accessToken>`). Resolve public display names with `getPublicProfiles(ids)` from `@molecule/api-resource-user` — never select or fall back to `users.email` in public/shared projections. See `api-patterns` for auth and datastore examples.
- **Schema changes** use new timestamped files in `api/migrations/` (quote `node -p 'Date.now()'` in bash). Preserve applied migrations. Never `ALTER`, write, or delete directly on `@molecule/api-resource-*` package tables (`users`, `articles`, `comments`, `tags` — ESLint rejects writes to package tables): use the package's exported functions or your own sidecar table keyed by `<entity>Id`. For rolling deploys, use expand/contract: add a compatible schema, deploy code that works with both shapes, backfill, then drop or rename in a later migration. See the [database skill](.agents/skills/database/SKILL.md) for schema constraints and one-time state changes.
- **Health and shutdown** use the wired `/health/live` and `/health/ready` (`registerReadinessCheck`, `registerWarmupStep`, `registerShutdownHook` from `@molecule/api-process-lifecycle`).
- **Logging** binds every caught error. API handlers call `logger.error('handler.action', error)` from `@molecule/api-logger`. App code calls `error('context', error)` from `@molecule/app-logger` (alias the import if needed).
- **ESM imports** use `.js` extensions for relative modules.

## Dev loop

`npm run dev` starts the API on `http://localhost:4000` and the web app on `http://localhost:3000` (with `/api` proxied to `:4000`). Put credentials in `.env` files (see `.env.example`). The root `.npmrc` pins `legacy-peer-deps=true` for the reason recorded in that file.

## Verifying a change

- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit` runs typecheck, lint, build and unit/integration tests in one call — run it before hand-back. Frontend unit tests have `vitest` + `jsdom` already installed (`// @vitest-environment jsdom` with `react-dom/client` `createRoot` + `act` — no extra test library `npm install` needed). Install again only after dependencies change. In Codex, the stop hook requires trust via `/hooks`.
- Only when browser E2E specs are requested or already cover a changed flow, run `npx playwright test e2e/<file>.spec.ts` (or `{{CLI_COMMAND}} check --steps e2e`); do not download Chromium or take screenshots for routine unit/integration work. For visual/layout bugs, assert the rendered result with `getComputedStyle`/`boundingBox` or compare Playwright screenshots at the same viewport (390×844 for mobile).
- The tests that came with the template are the app's rules. Fix failing code (do not edit, invert or delete the test to match what you built). Preserve shipped behavior tests. When a user changes a contract, update the corresponding test and say why.
- Exercise changed API routes over HTTP and changed screens in their supported runtime. `{{CLI_COMMAND}} check --steps serve --ready <url> --run "<command>"` starts the API, runs the command and stops the API.
