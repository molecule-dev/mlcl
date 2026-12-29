# {{PROJECT_NAME}}

Built from [Molecule.dev](https://molecule.dev) packages: each capability (database, auth, email, …) is a `@molecule/*` package, and `api/src/bonds/` chooses the provider behind it, so a provider can change without touching the code that uses it.

Use a Node.js version accepted by `engines.node` in the root `package.json`.

## Quick start

```bash
npm install
{{ENV_STEP}}npm run dev
```

Starts the API on `http://localhost:4000` and the web app on `http://localhost:3000`. Run tests with `npm test`.

## Production

<!-- Keep this Production section when customizing README.md (npm run build, NODE_ENV=production npm start, and api/.env.example vars). -->

```bash
npm run build
NODE_ENV=production npm start
```

Serves the API and the built frontend (`app/dist`) on `PORT` (default `4000`), with `/health/live` and `/health/ready` probes. In production, {{JWT_PROD_NOTE}}set `TRUST_PROXY=1` when running behind a reverse proxy.

## Architecture

- **`api/`**: Express API (TypeScript, ESM)
- **`app/`**: {{FRAMEWORK}} frontend (Vite)
- **`api/src/bonds/`**: provider wiring (the swappable layer)
- **`api/src/handlers/`**: domain API endpoints, one `.ts` per feature
- **`api/migrations/`**: timestamped SQL migrations
- **`app/src/pages/`**: UI pages
- **`app/src/components/`**: UI components
