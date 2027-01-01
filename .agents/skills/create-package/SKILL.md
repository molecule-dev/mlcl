---
name: create-package
description: Create new @molecule/* packages. Naming rules, directory placement, module layout, registry entry, exact dependency pinning, code skeletons, and first-publish trust workflow.
---

# Creating Molecule Packages

General architecture rules, `registry.json` schema, and `sync-docs` / `sync-registry` details live in `mlcl/AGENTS.md`. Use this workflow when scaffolding or authoring a new `@molecule/*` package.

## 1. Naming and Placement

Apply the specificity test: if a name without context could refer to multiple domains, add a qualifier (`@molecule/app-ai-chat`, `@molecule/app-code-editor`, `@molecule/api-code-sandbox`, `@molecule/app-live-preview`). Backend packages always use `api-`, frontend packages always use `app-` (dev tooling uses its tool convention under `packages/tooling/`).

| Type                | Package Name Pattern              | Directory (`molecule/`)                     |
| ------------------- | --------------------------------- | ------------------------------------------- |
| API Core Interface  | `@molecule/api-[category]`        | `packages/api/core/[name]/`                 |
| API Provider (Bond) | `@molecule/api-[category]-[impl]` | `packages/api/bonds/[category]/[provider]/` |
| API Infrastructure  | `@molecule/api-[name]`            | `packages/api/infrastructure/[name]/`       |
| API Resource        | `@molecule/api-resource-[name]`   | `packages/api/resources/[name]/`            |
| API Middleware      | `@molecule/api-middleware-[name]` | `packages/api/middleware/[name]/`           |
| API Utility         | `@molecule/api-utilities-[name]`  | `packages/api/utilities/[name]/`            |
| API Staging Driver  | `@molecule/api-staging-[driver]`  | `packages/api/staging/[driver]/`            |
| API Locale Bond     | `@molecule/api-locales-[feature]` | `packages/api/locales/[name]/`              |
| App Core Interface  | `@molecule/app-[category]`        | `packages/app/core/[name]/`                 |
| App Provider (Bond) | `@molecule/app-[category]-[impl]` | `packages/app/bonds/[category]/[provider]/` |
| App Native Provider | `@molecule/app-[cat]-[platform]`  | `packages/app/bonds/native/[cat]/[plat]/`   |
| App Feature         | `@molecule/app-[name]`            | `packages/app/features/[name]/`             |
| App Native Core     | `@molecule/app-[name]`            | `packages/app/native/[name]/`               |
| App Framework / UI  | `@molecule/app-[ui-][framework]`  | `packages/app/frameworks/[name]/`           |
| App Locale Bond     | `@molecule/app-locales-[feature]` | `packages/app/locales/[name]/`              |

## 2. Scaffold with `mlcl init`

Prefer `mlcl init` to create the skeleton and `mlcl/registry.json` entry together:

```bash
cd mlcl
node bin/run.js init --name api-cache-redis --type provider --category cache \
  --description "Redis cache provider" --implements @molecule/api-cache --stack api --no-interactive
```

Individual `package.json` files do NOT carry molecule metadata. Every package entry lives in `mlcl/registry.json` (locale bonds infer their target package from the package name via `inferTranslatedPackage`, with no separate field).

- **Starting version is always `"1.0.0"`**: never copy a higher version from the fleet. npm refuses versions below latest, so starting higher permanently burns `1.0.0`.
- **`egressHosts`**: required in `registry.json` for any bond dialing an external API host (verified from source URLs, hostnames only, `*.apex` only wildcard; see `mlcl/AGENTS.md` and `src/lib/__tests__/egress-hosts.test.ts`).

## 3. Mandatory Module Organization

```text
src/
├── types.ts        # Types, interfaces, enums only (no runtime code)
├── provider.ts     # Core: setProvider/getProvider/hasProvider; Bond: typed provider export
├── [feature].ts    # Feature logic (resources also have schema.ts, routes.ts, requestHandlerMap.ts, handlers/, authorizers/, __setup__/)
├── __tests__/      # Vitest unit tests (*.test.ts)
└── index.ts        # ONLY `export * from './module.js'` (no named re-exports, no logic)
```

All relative imports must use `.js` extensions (ESM / NodeNext).

## 4. Code Skeletons

### Core Interface

```typescript
// src/types.ts
export interface ExampleProvider {
  run(input: string): Promise<string>
}

// src/provider.ts
import type { ExampleProvider } from './types.js'

let currentProvider: ExampleProvider | null = null

export const setProvider = (provider: ExampleProvider): void => {
  currentProvider = provider
}
export const getProvider = (): ExampleProvider => {
  if (!currentProvider) throw new Error('Example provider not configured.')
  return currentProvider
}
export const hasProvider = (): boolean => currentProvider !== null

// src/index.ts
export * from './types.js'
export * from './provider.js'
```

### Provider (Bond)

Export a typed `provider` constant conforming to the core interface. For providers needing configuration or async initialization, expose `createProvider(options?)` and a synchronous lazy-initialized `provider`:

```typescript
// src/provider.ts
import type { ExampleProvider } from '@molecule/api-example'
import type { ProviderOptions } from './types.js'

export const createProvider = (options?: ProviderOptions): ExampleProvider => ({
  async run(input) {
    return `${options?.prefix ?? ''}${input}`
  },
})

let _provider: ExampleProvider | null = null
export const provider: ExampleProvider = new Proxy({} as ExampleProvider, {
  get(_, prop, receiver) {
    if (!_provider) _provider = createProvider()
    return Reflect.get(_provider, prop, receiver)
  },
})
```

### Locale Bond and API Locale Registration

Feature packages with user-visible text use `t(key, values, { defaultValue })` and ship translations in a companion `@molecule/{stack}-locales-{name}` package (never embedded `translations.ts`):

```typescript
// Locale bond src/types.ts + src/en.ts
export type ExampleTranslationKey = 'example.required'
export type ExampleTranslations = Record<ExampleTranslationKey, string>
export const en: ExampleTranslations = { 'example.required': 'This field is required' }

// API resource src/i18n.ts (re-export from src/index.ts)
import { registerLocaleModule } from '@molecule/api-i18n'
import * as locales from '@molecule/api-locales-example'
registerLocaleModule(locales)
export const i18nRegistered = true
```

### `package.json` (Exact Pins Only)

All `dependencies`, `devDependencies`, and `optionalDependencies` MUST use **exact pinned versions** (no `^`, `~`, `*`, or ranges), matching `mlcl/registry.json` `toolchain.moleculePackage`. Ranges (`^1.0.0`) are allowed ONLY in `peerDependencies`.

```json
{
  "name": "@molecule/api-example-impl",
  "version": "1.0.0",
  "description": "Example provider for molecule.dev.",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" } },
  "files": ["dist", "README.md"],
  "license": "Apache-2.0",
  "scripts": { "build": "tsc", "test": "vitest run" },
  "devDependencies": {
    "@types/node": "26.6.5",
    "typescript": "6.0.3",
    "vitest": "4.1.12"
  },
  "peerDependencies": {
    "@molecule/api-example": "^1.0.0"
  },
  "publishConfig": { "access": "public" }
}
```

## 5. First Publish and OIDC Trust

CI cannot publish a brand-new package name over OIDC until the package exists on npm and has a trusted-publisher config (otherwise CI fails with `404 OIDC token exchange error - package not found` / `ENEEDAUTH`).

After building the new package in `molecule/`, trigger `npm run trust:new` (in `molecule/`) yourself; it runs the initial publish and registers OIDC trust via the owner's phone approval bridge (never ask the owner to run `trust:new` manually). Every subsequent version publishes automatically via CI OIDC.

## 6. Creation Checklist

- [ ] Name passes the specificity test and uses `api-` or `app-` prefix
- [ ] `"version": "1.0.0"` and Apache-2.0 `LICENSE` file copied into package dir
- [ ] Exact pins in `dependencies` / `devDependencies` (ranges only in `peerDependencies`)
- [ ] Core interface in `peerDependencies`; `provider` export has explicit type annotation
- [ ] `src/index.ts` uses `export * from './...js'` only; module-level JSDoc in `src/index.ts` documents `@example`, `@remarks` (executor gotchas), and `@e2e` (for core/resource/feature packages)
- [ ] Companion locale bond created if package has user-visible text (see `mlcl/AGENTS.md` Rule 12)
- [ ] `registry.json` entry added (including `egressHosts` if dialing external APIs)
- [ ] Workspace link synced (`npm run sync:molecule-links` from workspace root)
- [ ] TypeScript compiles (`npx tsc --noEmit`) and Vitest tests pass (`vitest run`)
- [ ] Run `cd mlcl && node bin/run.js sync-registry --scan-exports <pkg-dir>` and `node bin/run.js sync-docs --generate -p @molecule/<name>`
- [ ] Run `npm run trust:new` in `molecule/` for brand-new package names before releasing
