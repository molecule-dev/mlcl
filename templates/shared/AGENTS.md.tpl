# AGENTS.md

<!-- mlcl:scaffold -->

[mlcl](https://molecule.dev) TS project.

## The Molecule way

- **Trust already-wired scaffold files and `editMap` contracts; only open files you are about to edit (never bulk-`cat` boilerplate files).** Never skip `editMap` targets; skip infra: `router.ts`, `bonds/*`, `node_modules/@molecule/*`, `server.ts` (`create(port?)`; dev seed `src/devSeed.ts`), `AuthGuard.tsx`, `AppLayout.tsx` (`layout:'none'`), `UserMenu.tsx`/`Login.tsx`/`Signup.tsx`, `e2e/global-setup.ts`, `e2e/smoke.spec.ts`.
  - `testServer.ts`: `import { startTestApi } from '../test-utils/testServer.js'` (`startTestApi()`, `signupUser`, `assertLogoutRevokes`, `createClient({ headers: { Authorization: \`Bearer ${token}\` }, cookies: false })`).
  - `renderApp.tsx`: `import { renderApp, renderRoute, waitForCondition } from '../test-utils/renderApp.js'` (`renderRoute('/path', { session })` mounts `<App />`, clears query cache).
- **Packages & docs**: `{{CLI_COMMAND}} search <topic>`, `add @molecule/<name> --inject`, `docs @molecule/<name>` / MCP `read_package_doc` for missing options, behavior, defaults, styling tokens, examples, or signatures.
- **Provider wiring lives in `src/bonds/`** (`api/`, `app/`), one file per wired package, named after it (`database-sqlite.ts`, `app-ui-tailwind.ts`) or `<category>-default.ts` (`auth-default.ts`). See `Wired bond:`; `{{CLI_COMMAND}} swap @molecule/<new>`; SDKs in bonds.
- **i18n**: `t('key', vals, { defaultValue })`; update each `ui.ts` (`satisfies UiTranslations`, `as const`); `{{CLI_COMMAND}} locale add <lang>`.

## Quick Reference

- **UI**: `getClassMap()` (`cm.*`, no raw Tailwind); `@molecule/app-ui-react`; `theme.css` vars only; no external photos/fonts.
- **Data & forms**: `useQuery` needs `principal` if `keepPreviousData` can be `true` (`String(user.id)`/`'anonymous'`/`'public'`; viewer id in `key`). `useHttpClient()` (`/api`), `useAuth<UserProfile>()`, `<RecordEditor key={record.id} record={record} />`, `<Form noValidate onFormSubmit={...}>`.
- **API**: mount in `api/src/handlers/index.ts` (`/api`), edit handlers in place; `getUserId(res)`/`requireUser(res)`, `getPublicProfiles(ids)` (no `users.email`).
- **DB/logs/ESM**: timestamped `.sql` in `api/migrations/` (keep applied); no direct `@molecule/api-resource-*` writes (`.agents/skills/database/SKILL.md`); `.env` secrets; `logger.error`, `/health/live`, `/health/ready`, `.js` imports.

## Verifying a change

- `npm run dev` (`:4000`/`:3000`); `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` (E2E if asked; `{{CLI_COMMAND}} doctor --fix` for missing host runtimes/libs/browsers; keep `README.md` Production).
- The tests that came with the template are the app's rules: fix failing code (do not edit, invert or delete the test). Preserve shipped behavior tests. Exercise changed API routes over HTTP and changed screens in runtime; `{{CLI_COMMAND}} check --steps serve --ready <url> --run "<cmd>"` only if asked.
