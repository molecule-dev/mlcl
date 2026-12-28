# AGENTS.md

<!-- mlcl:scaffold -->

This static site project was scaffolded with [mlcl](https://molecule.dev). It has no backend API or database: `npm run build` prerenders every route and static file into `app/dist/` (or whichever `outDir` `app/vite.config.ts` / `app/scripts/prerender.mjs` configure).

## The Molecule way

- **Trust the verified scaffold**: Vite, Tailwind, ClassMap, i18n, theme, routing, prerendering, and tests are already wired and passed `check`. Edit domain files directly without dumping untouched boilerplate (`vite-static-site-plugin.ts`, `locales/`, `node_modules/@molecule/*`) unless a check fails.
- **Snap-together packages**: every `@molecule/*` bond follows one pattern (`setProvider(provider)` or `createProvider(config)` -> call the core interface). Search with `{{CLI_COMMAND}} search <capability>` (or MCP `search_packages` with `limit: 6`) and install with `{{CLI_COMMAND}} add @molecule/<name> --inject` (or MCP `add_package` with `names` batch). Build-time `@molecule/api-*` packages land in `app/package.json` `devDependencies` and are imported directly in build scripts / Vite plugins (no Express `src/bonds/` server).
- **Read package contracts**: `add_package` prints Quick Starts and TypeScript declarations for added packages; batch targeted `read_package_doc` (`packages`/`sections`/`search`) or `{{CLI_COMMAND}} docs @molecule/<name>` lookups for missing options, behavior, defaults, styling tokens, examples, or signatures instead of inspecting `node_modules/@molecule/*`.

## Key edit points

- **Content pipeline**: `app/src/content-loader.ts` (Node build-time loader), `app/vite-content-plugin.ts` (virtual module + dev watch), `app/src/content.ts` (types, paths, helpers).
- **Prerender & static files**: `app/src/entry-server.tsx` (`getStaticPaths`, `getStaticFiles`, `render`), `app/scripts/prerender.mjs` (atomic staging build + secret/HTML verification).
- **URLs & sub-paths**: `app/src/site.ts` (`BASE_PATH`, `ROUTER_BASENAME`, `SITE_URL`, `withBase`, `absoluteUrl`, `stripBasename`). Never hardcode leading `/` paths.
- **Pages, styling & i18n**: `app/src/pages/` (`Home`, `Post`, `Tags`, `Tag`, `About`, `NotFound`), `app/src/theme.css` (CSS variables), `app/src/locales/en/ui.ts` (insert new `t()` keys right before `} satisfies UiTranslations`). Use `getClassMap()` + `cm.*` for UI styling.
- **ESM imports**: use `.js` extensions for relative imports.

## Verifying a change

- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit` runs typecheck, lint, build, and unit tests in one call (0 errors, 0 warnings).
- `npm run dev` serves every route prerendered with live reload; `npm run build` writes the static output; `npm test` runs Vitest.
- Preserve existing behavior tests unless the user's requirements change that contract.
