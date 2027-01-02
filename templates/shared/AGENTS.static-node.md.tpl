# AGENTS.md

<!-- mlcl:scaffold -->

Static Node + TS (`--type static --framework none`, [mlcl](https://molecule.dev)): no server/DB/React/Vite. `npm run build` emits HTML, feeds, sitemap, `llms.txt`, `posts.json` to `dist/`.

## Molecule

- **Packages**: batch `search_packages` + `add_package` (`{{CLI_COMMAND}} add ... --inject`; resolves required peers); HTML/CSS UI: `search_packages({ query: "<interaction>", stack: "app", framework: "none" })`. Call `read_package_doc` / `{{CLI_COMMAND}} docs <pkg>` for missing options, behavior, defaults, styling tokens, examples, or signatures.
- **Seams**: `src/{site,content,render,site-hooks,build,dev}.ts`, `public/site.{css,js}`, `posts/`. Escape HTML/URLs, keep `.env` secrets out of `dist/`, `.js` imports.
- **Caches**: keep persistent `cacheFilePath` (`.cache/summaries.json`) across online/keyless builds (keys control only `summarizers`); verify via `assertAnnotatedSummaryCacheRoundtrip`.

## Verify

- Replace placeholder `package.json` name / `README.md` title.
- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` (0 warnings); `{{CLI_COMMAND}} doctor --fix` for deps. Add `preflight-browser,e2e` only when real-browser verification is enabled.
