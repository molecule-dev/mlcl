---
name: cli-development
description: Guidelines for developing mlcl CLI commands and internals. Registry-driven architecture, scanner and injector behavior, template substitution, and build/validation workflow.
---

# CLI Development Guidelines

`mlcl` is an oclif TypeScript CLI. General package architecture rules and registry schema live in `mlcl/AGENTS.md`; this skill covers CLI-specific internals and development workflows.

## Build and Validation Workflow

Always rebuild `dist/` before running `mlcl` commands:

```bash
cd mlcl
npm run build                    # Compile TypeScript to dist/
node bin/run.js <command>        # Run local CLI build
npx oclif manifest               # Required after adding/renaming commands or flags
npm test                         # Full vitest suite
npm run lint                     # ESLint (--max-warnings 0) on src/, scripts/, bin/
npm run format:check             # Prettier check
npm run registry:check           # sync-registry --check (exports, routes, tables, toolchain, frameworks)
npm run verify:registry-exports  # Fast build-free registry export/route/setter drift check
```

If you edit templates (`templates/`), `src/lib/injector.ts`, or `src/lib/scaffold.ts`, also run the template checks (`npm run verify:template-types`, `npm run verify:template-lint`, `npm run verify:template-locales`).

## Registry-Driven CLI Rules

All package metadata and framework configs live in `mlcl/registry.json` and are read via `src/lib/registry.ts` (`loadRegistry()`, `getRawRegistry()`, `updateRegistryEntry()`, `removeRegistryEntry()`, `requirePackageByRole()`, `loadApiFrameworks()`, `loadAppFrameworks()`, `loadToolchain()`). Individual `package.json` files do not carry molecule metadata.

- Never hardcode feature maps, secret defaults, base package lists, SQL mappings, or inline project templates in CLI source.
- Use `requirePackageByRole(stack, type, category)` instead of `findPackageByRole(...) ?? '...'` so missing registry entries fail immediately.
- Group named-bond providers by `bondWiring.bondCategory` (when `bondWiring.type === 'named'`), not hardcoded category checks.
- Put scaffolded files in `templates/*.tpl`, not template literals in TypeScript.

## AI-First CLI UX and Opt-In Codegen

- Every interactive option must have a `--flag` equivalent; support `--no-interactive` for programmatic and AI callers.
- Derive defaults from the registry and description rather than asking multi-step questions.
- AI codegen (`src/lib/ai.ts`, `src/lib/ai-context.ts`) is **opt-in only** (`mlcl inject --ai` with `ANTHROPIC_API_KEY`). Every generator checks `isAIAvailable()` and falls back to its deterministic `*Heuristic()` implementation.

## Scanner and Injector (`src/lib/scanner.ts`, `src/lib/injector.ts`)

The scanner emits `InferredPackage` records combining `registry.json` metadata (`molecule`, `exports`, `routes`, `tables`) with package manifests (`dependencies`, `peerDependencies`). `planInjection()` builds a `plan` and `executeInjection()` writes files with rollback safety (`rollbackFiles` are removed if an operation throws).

### Critical Injector Gotchas

- **`projectPath` is the workspace directory** (e.g. `myapp/api` or `myapp/app`), NOT the project root (`myapp`). Use `join(projectPath, '..')` for project-root files.
- **`--force` requires conflict entries in BOTH arrays**: `planBondInjection` and `planMiddlewareInjection` must push files to `plan.files` even when also recording them in `plan.conflicts`, otherwise `--force` skips them.
- **`FileTransformation` (`src/lib/injector.ts`)**: `replace-import`, `replace-path`, and `replace-string` apply escaped global replacements during `copy`/`transform` file operations.
- **Scanner export filtering**: `scanExports()` can match `interface`/`type` declarations; filter PascalCase type-only names in resource wrapper fallbacks.
- **TypeScript portability**: generated middleware wrappers must include explicit `: RequestHandler` annotations to avoid TS2742 errors; service worker handlers need typed destructuring (`({ url }: { url: URL })`).

### Bond Auto-Wiring (`findSetterExport`, `findProviderExport`)

- **Named bonds** (`bondWiring.type === 'named'`, e.g. oauth, payments): wired with `bond(category, name, provider)` from `@molecule/api-bond` or `@molecule/app-bond`.
- **Singleton bonds**: wired with the core interface's setter (`setProvider`, `setPool`, `setTransport`, `setClassMap`, etc.):
  1. `findSetterExport(coreName, interfaceExports, bondExports, declaredSetter?, providerSetter?)` filters `/^(set|register)[A-Z]/` exports, honors a valid `providerSetter`, prefers `setProvider` when the bond exports `provider`/`createProvider`, uses `bondSetter` from `registry.json` (`declaredSetter`) to disambiguate multiple simple setters (such as `@molecule/app-ui` or `@molecule/app-http`), and falls back to derived-name matching against `bondExports`.
  2. `findProviderExport(exports, setterName?, registryProviderExportName?)` prioritizes: `provider` > setter-derived export name > `providerExportName` from registry > bare `create*` factory name (the caller appends `()`).
- Never reintroduce export-order setter picks; `bondSetter` is scanned by `sync-registry --scan-exports` and checked by `verify:registry-exports`.

### Middleware Injection (`planMiddlewareInjection`)

- Strips `@molecule/api-middleware-` to create `src/middleware/{name}.ts`.
- Exports pre-built `{name}` / `{name}Middleware` instances directly or invokes `create*()` factories, always typed as `RequestHandler`.
- Server wiring (`generateServerContent`) orders middleware as: CORS -> cookie parser -> body parser (falling back to `express.json()` if no body parser package is installed).

## Template Substitution (`src/lib/scaffold.ts`)

Templates live under `templates/` (`api/`, `app/{framework}/`, `app/shared/`, `package/`, `shared/`, `static/`, `apps/`).

- Placeholders use double braces (`{{KEY}}`), replaced via `processTemplate(content, vars)`.
- Use `loadTemplate(relativePath, vars?)` for single files and `copyTemplateDir(srcDir, destDir, vars)` for recursive directory copies (strips `.tpl` suffixes).
- Keep scaffold-time placeholders `UPPER_SNAKE` (`{{PROJECT_NAME}}`, `{{FRAMEWORK}}`, `{{VITE_PLUGINS}}`, `{{OAUTH_PROVIDERS}}`, `{{NM_PREFIX}}`, `{{BRANDING_IMPORT}}`) distinct from runtime i18n interpolation (`{{appName}}` in locale templates).
- App branding templates live in `templates/app/shared/` (`branding.ts.tpl`, `logo.svg.tpl`, `generate-icons.mjs.tpl`, icon/splash SVGs).
