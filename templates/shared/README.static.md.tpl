# {{PROJECT_NAME}}

Built from [Molecule.dev](https://molecule.dev) packages: each build-time and UI capability (markdown, feeds, sitemap, theme, i18n, and more) is a `@molecule/*` package wired in `app/src/bonds/`, so any provider can change without rewriting the site.

Use a Node.js version accepted by `engines.node` in the root `package.json`.

## Quick start

```bash
npm install
{{ENV_STEP}}npm run dev
```

Starts the local dev server on `http://localhost:3000` with live reload. Run tests with `npm test`.

## Production build

```bash
BASE_PATH=/ SITE_URL=https://example.com npm run build
```

Writes plain static files into `app/dist/` (`index.html`, per-route HTML, feeds, sitemap, `llms.txt`, and assets) that any static host can serve.

## Architecture

- **`app/content/`**: Markdown posts and site content
- **`app/src/bonds/`**: `@molecule/*` provider wiring (the swappable layer)
- **`app/src/pages/`**: Prerendered {{FRAMEWORK}} pages
- **`app/src/components/`**: UI components
- **`app/scripts/`**: Build-time prerender and asset helpers
