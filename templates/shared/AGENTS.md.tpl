# AGENTS.md

<!-- mlcl:scaffold -->

Fresh (`contractDigest`): write `extensionPoints`. Open only edited files; skip `bonds/*`, `node_modules/@molecule/*`.

## Molecule

- **Provider wiring lives in `src/bonds/`**: one file per wired package, named after it (`database-sqlite.ts`, `app-ui-tailwind.ts`) or `<category>-default.ts` (`auth-default.ts`); `Wired bond:`.
- **Packages**: `{{CLI_COMMAND}} search|add --inject|swap|docs`/`read_package_doc` for missing options, behavior, defaults, styling tokens, examples, or signatures.

## Quick Reference

- **UI**: `getClassMap()`, `useQuery` `principal`+`keepPreviousData` (`'anonymous'`|`'public'`), `<RecordEditor key={record.id} record={record} />`, `<Form noValidate onFormSubmit={...}>`.
- **API**: `getUserId(res)`, `resource-options.ts`, `.agents/skills/database/SKILL.md`, `.js`.

## Verify

- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` (`check --steps serve --ready <url> --run`; `doctor --fix`).
- `startTestApi`+`signupAuthenticatedUser` (`../test-utils/testServer.js`: 400/403/restart); `renderRoute` (`../test-utils/renderApp.js`: load/err/delete/empty).
- Preserve shipped tests (do not edit, invert or delete); put new tests in separate files; exercise changed API routes over HTTP and changed screens.
