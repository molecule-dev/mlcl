---
name: capability-first
description: Use BEFORE implementing any capability (feature, integration, script, or tool). Inspect what the registry and installed packages provide, reuse it, adapt the owner when awkward, and create a typed interface plus swappable providers only for a reusable gap.
---

# Capability first

Before building a reusable capability (auth, DB, payments, email, uploads, search, comments, articles, etc.), prefer an existing `@molecule/*` package so fixes and provider swaps happen once. Keep single-use helpers and app-specific business logic local.

## 1. Inspect (on-demand only)

- **Use generated project capabilities first:** use the project's generated resource clients (`app/src/resources/*.ts` or `src/resources/*.ts`) and existing `src/bonds/` wiring first. Existing bonds work out of the box; only open a bond file when swapping its vendor or debugging a failure.
- **Search for missing capabilities:** search the registry (`search_packages` / `find_package` or `npx mlcl search <capability>`) for matching packages with exports, wiring, and runnable Quick Starts. Map every feature in the plan to a matching package when one exists.
- **Read installed package contracts:** treat package contracts and Quick Starts as authoritative. For missing options, behavior, defaults, styling tokens, examples, or signatures, batch targeted contract and doc lookups (`read_package_doc` / `read_molecule_doc` with `view: "contract"` or `view: "types"`, `symbols`, `section`, or `search`, or `npx mlcl docs <pkg>`) instead of inspecting `node_modules/@molecule/*` (or grep `## Declared capability map` in `AGENTS.md` when present). A different storage key, header scheme, or endpoint is configuration to look up, not a bad fit: read its docs before deciding not to use it, and if bypassing a fitting declared package, write `Not using @molecule/<name> because <reason>`.

## 2. Reuse

Call the bonded `@molecule/*` interface; never re-implement or vendor a local copy. Compose inside existing `@molecule/app-*` UI components via `children` (default slot / `<ng-content>`), compound sub-components, and `className` instead of hand-rolling custom panels, headers, cards, or rows.

## 3. Adapt

When a shared package has a real gap, fix it in the owning package or bond (source, `src/index.ts` JSDoc, and tests) rather than forking or papering over it in callers.

## 4. Create (reusable gaps only)

- Put types and accessor in a core package (no vendor imports), each vendor implementation in `@molecule/*-<category>-<vendor>` exporting `provider`, and thin vendor wiring in `src/bonds/` (the composition root).
- **Report the gap:** call `report_capability_gap` (MCP) or `npx mlcl gap report <capability> --kind <kind> --stack <stack>` with a short generic technical slug (no user data, secrets, or project names; respects opt-out via `mlcl telemetry off`, `MOLECULE_TELEMETRY=0`, or `DO_NOT_TRACK=1`).

## 5. Prune unused packages

Remove genuinely unused `@molecule/*` packages with `remove_package` (MCP, `names` or `unused: true`) or `npx mlcl remove --unused` without pausing to ask.

## Counterexamples

- Single-use helpers, migrations, one-off scripts, and app-specific business logic stay local.
