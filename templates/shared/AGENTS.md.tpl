# AGENTS.md

<!-- mlcl:scaffold -->

This TypeScript project was scaffolded with [mlcl](https://molecule.dev).

## The Molecule way

- Before building a capability, read the `capability-first` skill under `.agents/skills/` and follow the declared capability map link when present. Discover other packages with `{{CLI_COMMAND}} search <capability>` and wire them with `{{CLI_COMMAND}} add @molecule/<name> --inject`.
- **Provider wiring lives in `src/bonds/`** (`api/src/bonds/` or `app/src/bonds/`), one file per wired package, named after it (`database-sqlite.ts`, `app-ui-tailwind.ts`). A core configured in place uses `<category>-default.ts` (e.g. `auth-default.ts`). Look for `Wired bond:` in the map. Swap with `{{CLI_COMMAND}} swap @molecule/<new-provider>` (use `-r @molecule/<old-provider-package>` for multi-provider categories). Keep vendor SDKs inside the bond.
- **Read package contracts** with `{{CLI_COMMAND}} docs @molecule/<name>`. Use `--section <name>` or `--search <term>` to find details.
- **User-facing text** uses `t('key', values, { defaultValue })` with translations in locale bonds. Use `{{CLI_COMMAND}} locale add fr` or MCP `add_locale` to add French. Add keys to each offered locale's `ui.ts` with `satisfies UiTranslations` and keep computed keys finite with `as const`. Run `{{CLI_COMMAND}} inject` after upgrading locale bonds.

## Quick Reference

- **Styling** uses `getClassMap()` from `@molecule/app-ui` inside the component body (`cm.sp('p'|'px'|'py'|'pt'|'pr'|'pb'|'pl'|'m'|'mx'|'my'|'mt'|'mr'|'mb'|'ml', n)` — no `cm.sp('gap', ...)`; use `cm.flex({ direction, align, justify, gap })` or raw classes inside `cm.cn(...)`). React UI components (`Button`, `Input`, `Select`, `Textarea`, `Card`, `Badge`, `Modal`, `Alert`, `Spinner`) come from `@molecule/app-ui-react`.
- **Frontend data & auth** use `useQuery` from `@molecule/app-query-react` (returns `{ data, status, isFetching, isPreviousData, error, refetch }`), `useHttpClient()` + `unwrapList`/`unwrapSingle` from `@molecule/app-http`, and `useAuth()` / `useTranslation()` from `@molecule/app-react`.
- **New API endpoints** live in `api/src/handlers/` and register in its `index.ts`. Mirror an existing handler. Use `getUserId(res)` or `requireUser(res)` from `@molecule/api-resource` and return 401 for anonymous requests to authenticated endpoints. See `api-patterns` for auth and datastore examples.
- **Schema changes** use new timestamped files in `api/migrations/`. Preserve applied migrations. For rolling deploys, use expand/contract: add a compatible schema, deploy code that works with both shapes, backfill, then drop or rename in a later migration. See the [database skill](.agents/skills/database/SKILL.md) for schema constraints and one-time state changes.
- **Health and shutdown** use the wired `/health/live` and `/health/ready` (`registerReadinessCheck`, `registerWarmupStep`, `registerShutdownHook` from `@molecule/api-process-lifecycle`).
- **Logging** binds every caught error. API handlers call `logger.error('handler.action', error)` from `@molecule/api-logger`. App code calls `error('context', error)` from `@molecule/app-logger` (alias the import if needed).
- **ESM imports** use `.js` extensions for relative modules.

## Dev loop

`npm run dev` starts the API on `http://localhost:4000` and the web app on `http://localhost:3000` (with `/api` proxied to `:4000`). Put credentials in `.env` files (see `.env.example`). The root `.npmrc` pins `legacy-peer-deps=true` for the reason recorded in that file.

## Verifying a change

- `{{CLI_COMMAND}} check` runs typecheck, lint and build and reports actionable errors. `{{CLI_COMMAND}} check --steps unit,e2e` runs the tests. Run both before hand-back. Install again only after dependencies change. In Codex, the stop hook requires trust via `/hooks`.
- Run Playwright specs from the app's workspace with `npx playwright test e2e/<file>.spec.ts`. `{{CLI_COMMAND}} check --steps e2e` installs Chromium when needed and starts the servers if they are down.
- For interactions and layout, drive the UI and assert the rendered result with `getComputedStyle` or `boundingBox`. For visual bugs, inspect before and after Playwright screenshots at the same viewport (390×844 for mobile) and keep assertions in the specs.
- The tests that came with the template are the app's rules. Fix failing code (do not edit, invert or delete the test to match what you built). Preserve shipped behavior tests. When a user changes a contract, update the corresponding test and say why.
- Exercise changed API routes over HTTP and changed screens in their supported runtime. `{{CLI_COMMAND}} check --steps serve --ready <url> --run "<command>"` starts the API, runs the command and stops the API.
