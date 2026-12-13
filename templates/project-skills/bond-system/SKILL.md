---
name: bond-system
description: How the bond system works. Core interfaces, provider wiring, when and how to modify bonds, retrieval API, testing with bonds.
---

# Bond System

Bonds decouple **core interfaces** (what handlers/components import) from **provider implementations** (wired once in `src/bonds/`).

- Add a provider: `npx mlcl add @molecule/<provider> --inject`
- Swap a provider: `npx mlcl swap @molecule/<new-provider>` (use `-r @molecule/<old>` for multi-provider categories)
- Never import provider packages outside `src/bonds/`; handlers and UI import only from core packages (`@molecule/api-database`, `@molecule/app-ui`, etc.).

## Wiring Patterns (`src/bonds/`)

- **Singleton bond**: `setPool(pool)`, `setTransport(provider)`, `setProvider(provider)` (categories with a single active provider such as database, email, cache, queue, logger). If a provider exports a factory (`createProvider`), call it: `setProvider(createProvider())` (never `setProvider(createProvider)`).
- **Multi-provider / named bond**: `setProvider('anthropic', provider)` or `bond('oauth', serverName, { serverName, verify, getAuthorizeUrl })` / `bond('payments', 'stripe', paymentProvider)`.
- **Order**: Call every `setup*()` in `src/bonds/index.ts`. If `setupBonds()` ends with `await setupActivityCapture()`, always keep `setupActivityCapture()` last.
- **Custom provider (rare)**: Type explicitly against the core interface (`export const provider: EmailTransport = { ... }`) and bond via `bond('category', provider)`.

## Retrieval API (`@molecule/api-bond` / `@molecule/app-bond`)

| Function    | Singleton             | Named                       | Description      |
| ----------- | --------------------- | --------------------------- | ---------------- |
| `bond`      | `bond(cat, provider)` | `bond(cat, name, provider)` | Register         |
| `get`       | `get<T>(cat)`         | `get<T>(cat, name)`         | Get or undefined |
| `require`   | `bondRequire<T>(cat)` | `bondRequire<T>(cat, name)` | Get or throw     |
| `isBonded`  | `isBonded(cat)`       | `isBonded(cat, name)`       | Check            |
| `unbond`    | `unbond(cat)`         | `unbond(cat, name)`         | Remove one       |
| `unbondAll` | `unbondAll(cat)`      | —                           | Remove all named |
| `getAll`    | `getAll<T>(cat)`      | —                           | Get all named    |

Alias `require` on import: `import { require as bondRequire } from '@molecule/api-bond'`. In tests, `bond(cat, mock)` in `beforeEach` and `unbond(cat)` / `unbondAll(cat)` in `afterEach`.
