# AGENTS.md

<!-- mlcl:scaffold -->

[mlcl](https://molecule.dev) TypeScript project.

## The Molecule way

- **Trust the scaffold**: server, bonds, migrations, auth, layout, ClassMap, i18n, and query cache are wired; skip `server.ts`, `router.ts`, `bonds/*`, and `node_modules/@molecule/*` unless a run fails.
- **Packages & docs**: `{{CLI_COMMAND}} search <topic>`, `{{CLI_COMMAND}} add @molecule/<name> --inject`, and `{{CLI_COMMAND}} docs @molecule/<name>` / MCP `read_package_doc` for missing options, behavior, defaults, styling tokens, examples, or signatures.
- **Provider wiring lives in `src/bonds/`** (`api/src/bonds/`, `app/src/bonds/`), one file per wired package, named after it (`database-sqlite.ts`, `app-ui-tailwind.ts`) or `<category>-default.ts` (`auth-default.ts`). Check `Wired bond:` in the map, swap via `{{CLI_COMMAND}} swap @molecule/<new>`, and keep vendor SDKs in bonds.
- **i18n**: use `t('key', vals, { defaultValue })`, add keys to each locale's `ui.ts` (`satisfies UiTranslations`, `as const` computed keys); `{{CLI_COMMAND}} locale add <lang>` / `{{CLI_COMMAND}} inject`.

## Quick Reference

- **UI**: call `getClassMap()` in components (`cm.*`, no raw Tailwind); compose `@molecule/app-ui-react`; `app/src/theme.css` is CSS vars only; no external photos/fonts.
- **Data & forms**: `useQuery` requires `principal` whenever `keepPreviousData` can be `true` and isolates viewer caches (`String(user.id)`, `'anonymous'`, or `'public'`; put viewer id in `key`). Use `useHttpClient()` (`baseURL: '/api'`), `useAuth<UserProfile>()`, `<RecordEditor key={record.id} record={record} />`, `<Form noValidate onFormSubmit={...}>`.
- **API & tests**: mount custom routers in `api/src/handlers/index.ts` (`/api`); edit mounted `api/src/handlers/` in place. Use `getUserId(res)`/`requireUser(res)`, `getPublicProfiles(ids)` (never expose `users.email`). Test via `startTestApi` (`../test-utils/testServer.js`, `assertLogoutRevokes` or `createClient({ headers: { Authorization: \`Bearer ${token}\` }, cookies: false })`).
- **Migrations & secrets**: timestamped `.sql` in `api/migrations/`, keep applied migrations, never write `@molecule/api-resource-*` tables directly (`.agents/skills/database/SKILL.md` on errors); keep secrets in `.env`.
- **Logs, health, ESM**: log errors (`logger.error`/`error`), use `/health/live` & `/health/ready`, `.js` relative imports.

## Verifying a change

- `npm run dev` (`:4000`/`:3000`); run `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` (`../test-utils/renderApp.js`; E2E only when asked).
- The tests that came with the template are the app's rules: fix failing code (do not edit, invert or delete the test). Preserve shipped behavior tests. Exercise changed API routes over HTTP and changed screens in their supported runtime; use `{{CLI_COMMAND}} check --steps serve --ready <url> --run "<cmd>"` only when asked.
