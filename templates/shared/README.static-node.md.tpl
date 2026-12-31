# {{PROJECT_NAME}}

A lean static site generator built with [Molecule.dev](https://molecule.dev) packages (`@molecule/api-static-site`, `@molecule/api-content`, and `@molecule/app-markdown`).

## Quick start

```bash
npm install
npm run dev
```

Serves `dist/` at `http://127.0.0.1:4173` and rebuilds automatically when `posts/` or `public/` changes.

## Production build

```bash
BASE_PATH=/ SITE_URL=https://example.com npm run build
```

Writes plain static files into `dist/` (`index.html`, post pages, tag archives, `404.html`, `rss.xml`, `atom.xml`, `sitemap.xml`, `llms.txt`, `posts.json`, and raw `.md` files). All client scripts are external (`public/site.js`) with zero inline `<script>` tags for strict CSP (`script-src 'self'`).

## Subpath hosting (`BASE_PATH` and `MOUNT_BASE_PATH`)

- Root layout (`MOUNT_BASE_PATH=false`, default): writes files directly under `dist/` (`dist/index.html`, `dist/site.css`) while prefixing links and assets with `BASE_PATH`. Use when the static host maps `dist/` directly to the `BASE_PATH` URL prefix.
- Mounted subpath layout (`MOUNT_BASE_PATH=true`): writes files under `dist/<BASE_PATH>/` (for example `BASE_PATH=/blog/ MOUNT_BASE_PATH=true npm run build` emits `dist/blog/index.html`). Use when serving `dist/` from a host root that mounts multiple apps.

## Strict content metadata

Set `STRICT_CONTENT=true` (or pass `{ strict: true }` to `loadPosts()`) to require explicit `description` and non-empty `tags` front matter instead of deriving fallback excerpts. Impossible calendar dates (such as `2026-02-31`) always fail the build.

## Scripts

- `npm run dev`: Build, watch, and serve locally
- `npm run build`: Atomic static build into `dist/`
- `npm run preview`: Serve `dist/` without watching
- `npm run typecheck`: TypeScript type check
- `npm run lint`: ESLint check (`--max-warnings 0`)
- `npm test`: Run Vitest tests
