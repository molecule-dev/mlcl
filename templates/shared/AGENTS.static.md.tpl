# AGENTS.md

<!-- mlcl:scaffold -->

This static site project was scaffolded with [mlcl](https://molecule.dev) (`app/`, no API or DB). `npm run build` prerenders routes and static files into `app/dist/`.

## Molecule

- **Trust the scaffold**: Vite, Tailwind, ClassMap, i18n, theme, routing, prerendering, and tests are already wired; skip untouched boilerplate (`vite-static-site-plugin.ts`, `locales/`, `node_modules/@molecule/*`) unless a check fails.
- **Packages**: `{{CLI_COMMAND}} search <capability>` / `search_packages` (`limit: 6`), `{{CLI_COMMAND}} add @molecule/<name> --inject` / `add_package` (`names` batch); build-time `@molecule/api-*` packages go in `app/package.json` `devDependencies`. Batch `read_package_doc` / `{{CLI_COMMAND}} docs @molecule/<name>` for missing options, behavior, defaults, styling tokens, examples, or signatures.

## Key Edit Points

- **Content**: `app/src/content-loader.ts`, `app/vite-content-plugin.ts`, `app/src/content.ts`.
- **Prerender & URLs**: `app/src/entry-server.tsx` (`getStaticPaths`, `getStaticFiles`, `render`), `app/scripts/prerender.mjs`, `app/src/site.ts` (`BASE_PATH`, `ROUTER_BASENAME`, `SITE_URL`, `withBase`, `absoluteUrl`, `stripBasename`; never hardcode leading `/`).
- **Pages, Styling & i18n**: `app/src/pages/`, `app/src/theme.css` (CSS variables), `app/src/locales/en/ui.ts` (insert `t()` keys before `} satisfies UiTranslations`), `getClassMap()` + `cm.*`, `.js` relative imports.

## Verify

- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit` (0 errors, 0 warnings); `npm run dev`, `npm run build`, `npm test`.
- Preserve existing behavior tests unless requirements change that contract.
