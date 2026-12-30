# AGENTS.md

<!-- mlcl:scaffold -->

Static Node + TS site (`--type static --framework none`, [mlcl](https://molecule.dev)): no server, DB, React, or Vite. `npm run build` emits HTML, feeds, sitemap, `llms.txt`, and `posts.json` to `dist/`.

## The Molecule way

- **Packages & docs**: bonds use `setProvider`/`createProvider`. Batch `search_packages` + `add_package` (`{{CLI_COMMAND}} add ... --inject`), and use `read_package_doc` / `{{CLI_COMMAND}} docs @molecule/<name>` for missing options, behavior, defaults, styling tokens, examples, or signatures.
- **Safety & ESM**: escape HTML/URLs, keep `.env` secrets out of `dist/`, log caught errors, and use `.js` relative imports.

## Layout

- `posts/`, `public/site.css`, `src/site.ts`, `src/content.ts`, `src/render.ts` (`headStyles` before `site.css`), `src/site-hooks.ts`, `src/build.ts` (atomic staging + secret/HTML checks), `src/dev.ts` (`:4173`), `src/__tests__/build.test.ts`, `playwright.config.ts` + `e2e/` (when enabled).

## Verifying a change

- Replace any placeholder `package.json` `'project'` name or `README.md` `# project` title before running checks.
- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` (0 errors, 0 warnings); `npm test`, `npm run build`, `npm run dev`.
- Run `npm run test:e2e` (`{{CLI_COMMAND}} check --steps e2e --fix`) only when enabled and requested; for missing host runtimes/libraries/browsers run `{{CLI_COMMAND}} doctor --fix` (quiet one-shot setup) instead of raw OS installers. With `--no-e2e`, do not install Chromium or write E2E specs unless requested.
