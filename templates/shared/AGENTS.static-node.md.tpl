# AGENTS.md

<!-- mlcl:scaffold -->

This static site generator was scaffolded with [mlcl](https://molecule.dev) (`--type static --framework none`). It is a single-workspace Node + TypeScript site with no backend server, database, React, or Vite: `npm run build` writes static HTML, feeds, sitemap, `llms.txt`, and `posts.json` directly into `dist/`.

## The Molecule way

- **Snap-together packages**: every `@molecule/*` bond follows one pattern (`setProvider(provider)` or `createProvider(config)` -> call the core interface). Content parsing uses `@molecule/api-content` + `@molecule/api-content-markdown`, Markdown rendering uses `@molecule/app-markdown` + `@molecule/app-markdown-marked`, and feeds/sitemap use `@molecule/api-sitemap` + `@molecule/api-sitemap-xml`.
- **Adding capabilities**: search with `{{CLI_COMMAND}} search <capability>` (or MCP `search_packages` with `limit: 6`) and install with `{{CLI_COMMAND}} add @molecule/<name> --inject` (or MCP `add_package` with `names` batch). `add_package` installs peers and prints Quick Starts/types directly; call `read_package_doc` only if `tsc` or tests hit a missing signature.

## Project layout

- `posts/`: Markdown posts with YAML front matter (`title`, `date`, `description`, `tags`, optional `draft: true`).
- `public/site.css`: Stylesheet copied directly into `dist/` (CSS custom properties for light/dark themes).
- `src/site.ts`: Site config, `.env` loader, `BASE_PATH`, `SITE_URL`, `withBase`, `absoluteUrl`.
- `src/content.ts`: Bond wiring + post loading, Markdown rendering, tag grouping, pagination.
- `src/render.ts`: Semantic HTML5 templates (`renderLayout`, home, post, tags, about, 404).
- `src/build.ts`: Atomic staging build into `dist/` with secret/empty-HTML verification + RSS/Atom/sitemap/`llms.txt`/`posts.json`.
- `src/dev.ts`: Local HTTP preview server (`127.0.0.1:4173`) with `BASE_PATH` support and live rebuild on edits.
- `src/__tests__/build.test.ts`: Fast Vitest build suite.
- Use `.js` extensions on relative ESM imports.

## Verifying a change

- `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit` runs typecheck, lint, build, and unit tests in one call (0 errors, 0 warnings).
- `npm run dev` builds and serves `dist/` with live rebuild; `npm run build` writes `dist/`; `npm test` runs Vitest.
