# AGENTS.md

<!-- mlcl:scaffold -->

Static Node + TS (`--type static --framework none`, [mlcl](https://molecule.dev)): no server/DB/React/Vite. `npm run build` emits HTML, feeds, sitemap, `llms.txt`, `posts.json` to `dist/`.

## Molecule

- **Packages**: `setProvider`/`createProvider`. Batch `search_packages` + `add_package` (`{{CLI_COMMAND}} add ... --inject`); for UI, `search_packages({ query: "<interaction>", stack: "app", framework: "none" })`. Call `read_package_doc` / `{{CLI_COMMAND}} docs @molecule/<name>` for missing options, behavior, defaults, styling tokens, examples, or signatures.
- **Safety**: use `editMap`. Escape HTML/URLs, keep `.env` secrets out of `dist/`, log caught errors, `.js` imports.

## Layout

- `posts/`, `public/site.css`, `public/site.js` (strict CSP, no inline `<script>`), `src/site.ts` (`MOUNT_BASE_PATH`: `dist/` vs `dist/<BASE_PATH>/`), `src/content.ts` (`STRICT_CONTENT`/`strict`), `src/render.ts` (`headStyles` before `site.css`), `src/site-hooks.ts`, `src/build.ts`, `src/dev.ts` (`:4173`), `src/__tests__/build.test.ts`, `playwright.config.ts` + `e2e/`.

## Verify

- Replace placeholder `package.json` name / `README.md` title first.
- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` (0 warnings); `npm test`, `npm run build`, `npm run dev`.
- `npm run test:e2e` (`{{CLI_COMMAND}} check --steps e2e --fix`) if enabled; `{{CLI_COMMAND}} doctor --fix` for deps. With `--no-e2e`, skip E2E unless asked.
