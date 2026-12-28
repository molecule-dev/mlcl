# AGENTS.md

<!-- mlcl:scaffold -->

This static site generator was scaffolded with [mlcl](https://molecule.dev) (`--type static --framework none`). It is a single-workspace Node + TypeScript site with no backend server, database, React, or Vite: `npm run build` writes static HTML, feeds, sitemap, `llms.txt`, and `posts.json` directly into `dist/`.

## The Molecule way

- **Snap-together packages**: every `@molecule/*` bond follows one pattern (`setProvider(provider)` or `createProvider(config)` -> call the core interface). Content parsing uses `@molecule/api-content` + `@molecule/api-content-markdown`, Markdown rendering uses `@molecule/app-markdown` + `@molecule/app-markdown-marked`, and feeds/sitemap use `@molecule/api-sitemap` + `@molecule/api-sitemap-xml`.
- **Adding capabilities**: batch up to 6 capability queries in ONE `search_packages({ queries: [...] })` call, then batch all needed packages in ONE `add_package({ names })` (or `{{CLI_COMMAND}} add ... --inject`) call. `add_package` auto-declares each provider's core interface + peers and prints Quick Starts and TypeScript declarations; batch targeted `read_package_doc` (`packages`/`sections`/`search`) or `{{CLI_COMMAND}} docs @molecule/<name>` lookups for missing options, behavior, defaults, styling tokens, examples, or signatures instead of inspecting `node_modules/@molecule/*`.

## Project layout

- `posts/`: Markdown posts with YAML front matter (`title`, `date`, `description`, `tags`, optional `draft: true`).
- `public/site.css`: Stylesheet copied directly into `dist/` (CSS custom properties for light/dark themes).
- `src/site.ts`: Site config, `.env` loader, `BASE_PATH`, `SITE_URL`, `withBase`, `absoluteUrl`.
- `src/content.ts`: Bond wiring + post loading, Markdown rendering, tag grouping, pagination.
- `src/render.ts`: Semantic HTML5 templates (`renderLayout` with `headStyles` before `site.css` and `headExtra` after, home, post, tags, about, 404).
- `src/site-hooks.ts`: Typed customization hooks (`routes?: { postPath, postMarkdownPath, tagPath }`, `enrichPosts`, `renderPost`, `extraFiles`, `watchDirs`, `validateDist`) consumed by both `src/build.ts` and `src/dev.ts`.
- `src/build.ts`: Atomic staging build into `dist/` (with rollback on swap failure) + secret/empty-HTML verification + RSS/Atom/sitemap/`llms.txt`/`posts.json`.
- `src/dev.ts`: Local HTTP preview server (`127.0.0.1:4173`) with `BASE_PATH` support and serialized live rebuilds on edits.
- `src/__tests__/build.test.ts`: Fast Vitest build suite.
- `playwright.config.ts` & `e2e/` (present when E2E is enabled): Playwright browser E2E config (reading `BASE_PATH` / `PORT` / `APP_BASE`) and smoke specs (`npm run test:e2e`).
- Use `.js` extensions on relative ESM imports.

## Verifying a change

- Run `{{CLI_COMMAND}} check --steps typecheck,lint,build,unit --fix` ONCE before hand-back (0 errors, 0 warnings).
- Test build outputs, HTML/CSS/feeds/sitemap, and edge cases with fast Node Vitest unit tests (`npm test`).
- When E2E is enabled (`playwright.config.ts` and `e2e/` exist), run `npm run test:e2e` (or `{{CLI_COMMAND}} check --steps e2e`) when browser E2E verification is requested. When E2E is disabled (`--no-e2e`), do not install Playwright/Chromium (`npx playwright install`), write browser E2E specs, or take screenshots unless explicitly requested.
- `npm run dev` builds and serves `dist/` with live rebuild; `npm run build` writes `dist/`; `npm test` runs Vitest.
