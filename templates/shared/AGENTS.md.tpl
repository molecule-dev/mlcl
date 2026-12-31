# AGENTS.md

<!-- mlcl:scaffold -->

[mlcl](https://molecule.dev) TS project.

## The Molecule way

- **Trust already-wired scaffold files and `editMap` contracts; only open files you are about to edit (never bulk-`cat` boilerplate files).** Use scaffold `alreadyWired`/`contracts`; `editMap` lists available extension points (open only files you edit); skip: `router.ts`, `bonds/*`, `node_modules/@molecule/*`, `server.ts`(`create()`,`src/devSeed.ts`), `AuthGuard.tsx`, `AppLayout.tsx`, `UserMenu.tsx`, `Login.tsx`, `Signup.tsx`, `e2e/global-setup.ts`, `e2e/smoke.spec.ts`.
  - `testServer.ts`: `import { startTestApi } from '../test-utils/testServer.js'` (`TestResponse`, `signupUser`, `assertLogoutRevokes`, `createClient({ headers: { Authorization: ... }, cookies: false })`, `restart`, `cleanup`).
  - `renderApp.tsx`: `import { renderApp, renderRoute, waitForCondition } from '../test-utils/renderApp.js'` (`renderRoute('/p',{session,fetch})`).
- **Packages & docs**: `{{CLI_COMMAND}} search <topic>`, `add @molecule/<name> --inject`, `docs`/`read_package_doc` for missing options, behavior, defaults, styling tokens, examples, or signatures.
- **Provider wiring lives in `src/bonds/`** (`api/`, `app/`), one file per wired package, named after it (`database-sqlite.ts`, `app-ui-tailwind.ts`) or `<category>-default.ts` (`auth-default.ts`); `Wired bond:`; `{{CLI_COMMAND}} swap @molecule/<new>`; SDKs in bonds.
- **i18n**: `t('k',vals,{defaultValue})`; `ui.ts`(`satisfies UiTranslations`/`as const`); `{{CLI_COMMAND}} locale add <lang>`.

## Quick Reference

- **UI**: `getClassMap()` (`borderWidth(1,'top')`,`when().flexDirection('col')`,`wrap:'wrap'`,no raw Tailwind); `@molecule/app-ui-react`; `theme.css`; `themeToggle={null}` if no dark CSS; no external photos/fonts.
- **Data**: `useQuery` `principal`+`keepPreviousData`(`String(user.id)`/`'anonymous'`/`'public'`,viewer key), `useHttpClient()` `/api`, `useAuth<UserProfile>()`, `<RecordEditor key={record.id} record={record} />`, `<Form noValidate onFormSubmit={...}>`.
- **API**: `api/src/handlers/index.ts`(`/api`); DTOs `api/src/types/contracts.ts`(`app/src/types/api.d.ts`); `getUserId(res)`/`requireUser(res)`,`getPublicProfiles(ids)`(no `users.email`).
- **DB/ESM**: `.sql` `api/migrations/`; no direct `@molecule/api-resource-*` writes (`.agents/skills/database/SKILL.md`); `.env`; `logger.error`, `/health/ready`(poll 503->200), `.js` imports.

## Verifying a change

- `npm run dev` (`:3000`/`:4000`,`/api`; `VITE_API_URL` keeps `/api`; no `:5173`); `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` (`preflight-browser,e2e`,no `/tmp` Playwright;`doctor --fix`;`README.md` Production).
- The tests that came with the template are the app's rules: fix failing code (do not edit, invert or delete the test). Preserve shipped behavior tests. Exercise changed API routes over HTTP and changed screens; `{{CLI_COMMAND}} check --steps serve --ready <url> --run "<cmd>"` if asked.
