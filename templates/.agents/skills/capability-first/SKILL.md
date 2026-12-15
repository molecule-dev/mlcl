---
name: capability-first
description: Use BEFORE implementing any capability — a feature, an integration, a script or a tool. Inspect what the registry and the installed packages already provide, reuse it, adapt the owning package/bond when it is genuinely awkward, and create a typed interface plus swappable providers only for a reusable gap.
---

# Capability first

Before building a reusable capability (auth, DB, payments, email, uploads, search, comments, articles, etc.), prefer an existing `@molecule/*` package so fixes and provider swaps happen once. Keep single-use helpers and app-specific business logic local.

## 1. Inspect (on-demand — do not dump large maps or unrelated docs)

- **Search first:** `search_packages` (MCP) / `npx mlcl search <capability>` finds matching packages with Quick Starts and env vars. Map every feature in the plan to a matching package when one exists.
- **Targeted lookup only:** grep `## Declared capability map` in `AGENTS.md` (or its linked file) and call `read_package_doc` (`section`/`search`) only for a package you are configuring, adapting, or before deciding not to use it — never read the entire map or unrelated package docs up front. A different storage key, header scheme, or endpoint is configuration to look up, not a bad fit; if bypassing a fitting declared package, write `Not using @molecule/<name> because <reason>`.
- **Trust the scaffold:** existing `src/bonds/` wiring works out of the box; only inspect a bond file if swapping its vendor or debugging a failure.

## 2. Reuse — call the interface

Call the bonded `@molecule/*` interface; never re-implement or vendor a local copy of a capability a bond already exposes. Every non-void `@molecule/app-*` UI kit and feature component is composable via `children` (default slot / `<ng-content>`), compound sub-components, and `className` — customize and extend existing components by composing inside them instead of hand-rolling custom panels, headers, cards, or rows. Every non-void `@molecule/app-*` UI kit and feature component is composable via `children` (default slot / `<ng-content>`), compound sub-components, and `className` — customize and extend existing components by composing inside them instead of hand-rolling custom panels, headers, cards, or rows.

## 3. Adapt — fix at the owner

When a shared package has a real gap, fix it in the owning package/bond (source, `src/index.ts` JSDoc, and tests) rather than forking or papering over it in callers.

## 4. Create — only for a reusable gap

- Put types + accessor in a core package (no vendor imports).
- Put each vendor implementation in `@molecule/*-<category>-<vendor>` exporting `provider`.
- Keep vendor wiring in `src/bonds/` (thin composition root).
- **Report the gap:** call `report_capability_gap` (MCP / IDE) or `npx mlcl gap report <capability> --kind <kind> --stack <stack>` with a short generic technical slug so Molecule can package it for future users (never include user data, secrets, or project names; respects opt-out via `mlcl telemetry off`, `MOLECULE_TELEMETRY=0`, `DO_NOT_TRACK=1`, or Settings → Privacy).

## 5. Prune unused packages

- When an installed `@molecule/*` package is genuinely unused (not needed by the app or replaced by another implementation), remove it directly with `remove_package` (MCP, `names` or `unused: true`) or `npx mlcl remove --unused` without pausing to ask — do not leave unused dependencies installed.

## Counterexamples — do not package these

- Single-use helpers, migrations, one-off scripts, and app-specific business logic stay local.
