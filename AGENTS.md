# AGENTS.md: mlcl CLI & Registry Guidelines

> **Parallel-agent machine:** Claude Code, Codex, and Antigravity hooks auto-register sessions in `../docs/agent-presence.md` (run `node ../scripts/agent-presence.mjs register --repo mlcl --work "<what>"` only if no hook supplied `MOL_AGENT_ID`). Package-level TypeScript/bond architecture lives in `../molecule/AGENTS.md`; workspace operational rules live in `../AGENTS.md`.

## The Decoupling Principle

Before writing any import, literal value, or CLI behavior, ask: **"If we swapped out the provider, framework, styling library, or database behind this, would this line need to change?"**

- Never hardcode stack-specific knowledge, secret lists, feature maps, or SQL mappings in CLI code: read `mlcl/registry.json` at runtime.
- Never write raw Tailwind utility classes outside `@molecule/app-ui-tailwind`: use `getClassMap()` from `@molecule/app-ui`.
- Use abstract core interfaces, injectable adapters, `DataStore` methods, and `t()` i18n everywhere.

## Project Overview

`mlcl` scaffolds, wires, and validates `@molecule/*` packages from `mlcl/registry.json`.

Additional agent-facing surfaces in this repo (keep in sync):

- `mcp/`: `molecule-mcp` package (own `package.json`, not a workspace member). stdio wraps `mlcl`; `remote.ts`/`http.ts` power `https://mcp.molecule.dev/mcp` (Fly app `molecule-mcp`, deploy: `mcp/DEPLOY.md`). **Invariant:** `mcp/assets/conventions.md` is a synced copy of `templates/shared/agent-init-section.md.tpl` (run `node scripts/sync-shared-skills.mjs`).
- `integrations/claude-code/`: plugin + marketplace skeleton (`build-with-molecule`, `extend-with-packages`, `molecule-upgrade` are synced from `templates/{host,command}-skills/` via `node scripts/sync-shared-skills.mjs`).
- `docs/`: public user guides shipped on GitHub and in the npm tarball (`files` includes `docs/`): keep free of internal narrative.

## Always-Follow Rules

Full package rules live in `../molecule/AGENTS.md`. The rules that directly govern `mlcl`, scaffolds, and templates:

1. **Centralized registry (`mlcl/registry.json`):** Single source of truth for package metadata (`type`, `category`, `stack`, `label`, `description`, `language`, `runtime`, `path`, plus `implements` and `secrets` for providers) and framework configs. Individual `package.json` files do NOT carry molecule metadata. Use `requirePackageByRole()` (never `findPackageByRole() ?? '...'`) so lookup failures surface immediately.
2. **Module layout & ESM:** Pure barrel `src/index.ts` (`export * from './module.js'` only, no named re-exports or logic), `.js` import extensions (`NodeNext`), typed `export const provider: InterfaceType` with core interface in `peerDependencies`, zero concrete deps in core packages.
3. **Zero Tailwind outside ClassMap bonds (`molecule-local/no-raw-class-names`):**
   - Use `getClassMap()` / `cm.*` everywhere outside `@molecule/app-ui-tailwind`.
   - Bespoke CSS effects: declare `@utility` in `src/index.css`, add the name to `src/app-styles.d.ts` (`interface AppStyles`), and call `cm.appStyle('name')`. Use inline `style` only for runtime-computed values (dynamic dimensions or coordinates).
   - Build-time class discovery (`@molecule/app-vite-config-default` `classesUsedIn`): pass literals or finite unions/enums to `cm.*`, never interpolated strings or open-ended runtime numbers.
   - Module-scope safety: never call `getClassMap()` at module load (before `bootstrapApp()` bonds the ClassMap); use getters or functions in module-level lookup maps.
4. **Data, storage, i18n, and naming:** Abstract `DataStore` methods in handlers, `StorageAdapter` (in-memory default) instead of direct `localStorage`, all UI strings via `t('key', values, { defaultValue })` with companion `@molecule/{stack}-locales-{name}` bonds (target package inferred by `inferTranslatedPackage`), exact pinned versions (`^`/`~` only in `peerDependencies`) across manifests and CLI generators, and unambiguous `@molecule/{api,app}-*` names (`stack: "tooling"` under `packages/tooling/` for dev tooling).
5. **Composable `children`-first components:** Exported non-void UI components across all frameworks accept `children` (or framework default slot) and merge `className` via `cm.cn(...)`. Use compound sub-components instead of rigid named component-slot props (`npm run check:component-composability` in `molecule/`).
6. **Resource handlers, native packages, and tests:**
   - Handlers log via `getLogger()` from `@molecule/api-bond` (never import `@molecule/api-logger`), return `{ error: t(key), errorKey: key }`, register locale bonds in `src/i18n.ts` via `registerLocaleModule(locales)`, use `authSelf` only on `/users/:id`, and return `404` (not `403`, avoiding id enumeration) on ownership mismatch.
   - Native packages expose `isSupported()` / `getCapabilities()`; RN providers live in `packages/app/bonds/native/{category}/react-native/`.
   - Tests (`src/__tests__/*.test.ts`) pair `bond()` with `unbond()`/`unbondAll()` in `afterEach`, reset mocks, and use `vi.resetModules()` + dynamic `import()` when testing module-scope env reads.
7. **Injector `projectPath` gotcha:** In `src/lib/injector.ts`, `projectPath` is the workspace directory (e.g. `blog/app`), NOT the project root (`blog`). Use `join(projectPath, '..')` for project-root files such as `theme.css`.

## Sync Requirement

Never hand-edit `registry.json` derived fields (`exports`, `routes`, `tables`, `bondSetter`, `moleculePeers`, `toolchain`) or package `README.md` files.

### Scoped workflow (default for normal package work)

- **Package docs:** `molecule/.husky/pre-commit` automatically regenerates and stages `README.md` (and cross-doc dependents) via `mlcl/scripts/regen-molecule-docs.mjs` (tsx, no build needed). Run `cd mlcl && npm run sync-docs:changed` only when you want uncommitted edits reflected immediately.
- **Registry exports/routes/setters for uncommitted edits:** Unscoped `sync-registry` reads `molecule` at `HEAD` (never the shared working tree) and drops entries absent from `HEAD`. To sync your uncommitted working-tree package edits before committing `molecule/`, name your package directories explicitly:
  ```bash
  cd mlcl && npm run build
  node bin/run.js sync-registry --scan-exports packages/app/features/<name>
  ```
- **Full syncs (only after generator edits, registry metadata edits, or toolchain bumps):**
  ```bash
  node bin/run.js sync-registry                 # exports, routes, tables, toolchain, frameworks (reads molecule HEAD)
  node bin/run.js sync-docs --check             # validate all READMEs (bare `sync-docs` validates; `--generate` rewrites all ~5 min)
  node bin/run.js sync-docs --generate -p @molecule/<name>   # single package regen
  ```

### Drift guards (why both repos stay aligned)

`registry.json` lives in `mlcl/`, while package source lives in `molecule/`. For published packages, `registry.json` `routes` is load-bearing (npm packages ship only `dist/`, not `src/routes.ts`). Guards:

- **`molecule/.husky/pre-commit`:** runs scoped export, route, bond-setter, and required-peer drift checks (`mlcl/scripts/check-registry-exports.mjs` via tsx) on staged packages.
- **`mlcl/.husky/pre-commit`:** runs `scripts/check-registry-docs.mjs` when a registry entry changes, verifying that affected `molecule` READMEs, exports, peers, and deps match `molecule` `HEAD` (commit `molecule` READMEs first, then `registry.json`).
- **Manual & CI gates:** `npm run verify:registry-exports` (fast, build-free), `npm test` (`registry.test.ts` checks routes/tables), `npm run registry:check` / root `npm run verify:registry` (full `sync-registry --check`), and mlcl CI's `registry-sync` job (enabled when repo var `REGISTRY_SYNC_CHECK=true`).

## README.md Generation

`README.md` files are 100% auto-generated by `mlcl/src/lib/docs-generator.ts` + `api-extractor.ts` + `docs-sync.ts`:

| Source                                                    | Generates                                                                                                             |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Module-level JSDoc in `src/index.ts` (`@module` required) | Description, Usage (`@example`), Injection Notes (`@remarks`), E2E Tests (`@e2e`)                                     |
| Export-level JSDoc                                        | API section (`description`, `@param`, `@returns`, `@deprecated`)                                                      |
| `registry.json` + `package.json`                          | Title, Type, Category, Stack, Installation, Requirements, Env Vars, Available Providers, Core Interface, Translations |
| `en.ts` + language files                                  | Translation keys + language list (locale bonds)                                                                       |

- **Per-export JSDoc gotcha:** `@example` and `@remarks` on individual exports are **silently dropped**. Put per-export warnings in the export's description text, and put package-level `@example` / `@remarks` / `@e2e` in the `@module` JSDoc in `src/index.ts`.
- **Truncation placement for Synthase (`read_molecule_doc` ~16 KB cap):** `@remarks` renders last (inside `## Injection Notes`), so it is cut off on truncated whole-doc reads. Put critical must-not-miss facts (extra tables, join columns, key ids, nonexistent columns) in the module **description** before the first `@tag` so they appear right under the title. Keep `@remarks` for secondary gotchas.
- **`@e2e` checklists:** Author behavioral `- [ ]` checkpoints on the **core** package (provider bonds inherit automatically; resources/features write their own). Include the counterparty recipe when verification needs an out-of-band artifact (exact CLI command for computable artifacts like TOTP via `otplib`; `read_activity` for sandbox-captured email/SMS/push/webhooks).

## Centralized Registry (`registry.json`)

Read via `src/lib/registry.ts` (`loadRegistry()`, `requirePackageByRole()`, `loadApiFrameworks()`, `loadAppFrameworks()`, `getAppFrameworkDeps()`, `loadToolchain()`). `path` values are relative to the `molecule` repo root (e.g. `packages/app/core/ui`).

Key non-obvious fields:

- **Required:** `type`, `category`, `stack` (`"api" | "app" | "tooling"`), `label`, `description` (plus `implements` for providers). Defaulted: `language`, `runtime`, `exports`, `secrets`.
- **`selection: "scaffold-only"`:** Marks scaffold/bundle packages (`@molecule/api-bonds-default-express`, `@molecule/api-server-default-express`, `@molecule/app-bonds-default*`) excluded from search/catalogs/`mlcl add` (`isOfferedPackage`) while still usable by templates/scaffolds. Set by purpose, never by suffix.
- **`defaultBondSetup`:** Drives generated `<defaultBond>.ts` (`factory`, `setter`, `configImport`, `configImports`, `extraImports`, `configExtend`, `setupAfter` topological order). Same-package `extraImports` merge into one sorted import. App adapters belong as package exports, not ad-hoc app files.
- **`bondSetter`:** Auto-scanned by `sync-registry --scan-exports` (`scanBondSetter`) to pick the provider-interface setter (`setClient`, `setLogger`, `setTransport`), avoiding function-typed or primitive setters. Never hand-write or reintroduce export-order heuristics.
- **`appFrameworks`:** Supports `uiFramework`, `templateRequires`, `excludePeerDependencies`, `viteExtraConfig`, and `tailwindCssImports`.
- **`toolchain` & pin sync:** Updated by `sync-registry --sync-toolchain` and `--sync-frameworks`, honoring `src/lib/registry-pin-exceptions.ts` (shared with `toolchain.test.ts`, which also checks `packages.*.buildTooling.devDependencies` against template pins).
- **`egressHosts`:** Outbound API hostnames dialed at runtime (merged into sandbox egress allowlists; gated by `src/lib/__tests__/egress-hosts.test.ts`):
  - Verify from bond `src/` (`DEFAULT_BASE_URL`) or SDK default endpoint, never doc/help URLs.
  - Normalized hostnames only (no scheme, path, port, or uppercase).
  - Leading `*.apex` is the ONLY supported wildcard (middle wildcards like `email.*.amazonaws.com` silently fail to match).
  - Exclude dashboards/consoles/docs (`helpUrl` domains) and omit entirely when destination is user-supplied or localhost.

## AI-Driven Code Generation & Parallelism

- `mlcl inject --ai` (`src/lib/ai.ts`, `ai-context.ts`) is strictly opt-in via `--ai` + `ANTHROPIC_API_KEY`; default scaffolds always run deterministic `*Heuristic()` generators.
- **Parallelism:** Use scripts for bulk mechanical sweeps (workspace Rule 26) and parallel subagents only for independent judgment work across packages/frameworks, respecting machine concurrency caps.

## Skills: On-Demand Context

Internal maintainer skills live in `.agents/skills/` (`.claude` symlinks to `.agents`):

| Skill               | When to Use                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `/capability-first` | Before implementing any capability: inspect registry/packages, reuse, adapt, or create cleanly |
| `/cli-development`  | CLI internals: scanner, injector, templates, registry I/O, oclif build/validation workflow     |
| `/create-package`   | Creating any new `@molecule/*` package: naming, layout, exact pins, `mlcl init`, `trust:new`   |

For CLI commands and flags, run `node bin/run.js --help` (or `node bin/run.js <command> --help`).
