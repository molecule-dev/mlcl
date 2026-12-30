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

Writes plain static files into `dist/` (`index.html`, post pages, tag archives, `404.html`, `rss.xml`, `atom.xml`, `sitemap.xml`, `llms.txt`, `posts.json`, and raw `.md` files).

## Scripts

- `npm run dev`: Build, watch, and serve locally
- `npm run build`: Atomic static build into `dist/`
- `npm run preview`: Serve `dist/` without watching
- `npm run typecheck`: TypeScript type check
- `npm run lint`: ESLint check (`--max-warnings 0`)
- `npm test`: Run Vitest tests
