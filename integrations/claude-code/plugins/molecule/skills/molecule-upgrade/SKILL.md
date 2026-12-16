---
name: molecule-upgrade
description: Explicitly invoked workflow to upgrade a Molecule project's mlcl CLI and @molecule/* packages, resolve breaking changes, adopt newly composable or default package APIs, refresh project agent config, and verify with mlcl check.
disable-model-invocation: true
argument-hint: '[--patch | --minor | --all] [--filter <substring>]'
---

# Upgrade a Molecule project

Use this workflow when the user explicitly asks to upgrade a Molecule project (or invokes `/molecule-upgrade`). Keep every fix at root cause and preserve intentional app-specific behavior and design.

## 1. Upgrade the CLI and `@molecule/*` packages

Run the upgrade command from the project root (pass `--patch`, `--minor`, or `--filter <substring>` instead of `--all` if the user scoped the request):

```bash
npx mlcl upgrade --all
```

This checks for a newer `mlcl` CLI (upgrading it automatically when installed), displays one-line changelogs for every upgraded `@molecule/*` package across all workspaces (`api/`, `app/`, root), writes exact pins, runs `npm install`, and runs `npx mlcl check`.

To preview changes before modifying files, run `npx mlcl upgrade --all --dry-run` (or MCP `check_package_upgrades`).

## 2. Review changelogs and upgraded APIs

For every minor or major upgrade — and any security or bugfix release — read the package documentation for changed APIs before editing app code:

```bash
npx mlcl docs @molecule/<name> --section <heading>
```

(Or call MCP `read_package_doc` with `section` or `search`.)

Pay particular attention to:

- Newly composable UI components (`children`, default slots, `<ng-content>`, compound sub-components, `className` forwarding) and default feature panels (e.g., settings/user panels, dialogs, headers).
- New provider options, security defaults, or migration changes.

## 3. Fix type, lint, build, and test fallout at root cause

Fix every compiler, lint, build, or test error introduced by the upgrade directly at its source. Never silence errors with `as any`, `@ts-ignore`, `eslint-disable`, or weakened/skipped tests.

## 4. Simplify outdated workarounds and prune unused packages

- Check whether upgraded packages or newly published `@molecule/*` packages (`npx mlcl search <topic>` or MCP `search_packages`) cleanly replace hand-rolled wrappers or custom UI/bond workarounds written before the upgrade. Adopt the package defaults where they simplify the code without breaking the app's intentional behavior.
- Remove any `@molecule/*` package that is now unused directly without pausing to ask:
  ```bash
  npx mlcl remove --unused
  ```
  (Or call MCP `remove_package` with `unused: true`.)

## 5. Refresh project agent setup and check env vars

- If upgraded packages added or changed required environment variables, check them with `npx mlcl env check` (or MCP `check_env_vars`) and flag any missing values for the user.
- If the project's agent instructions or skills are from an older `mlcl`, refresh them non-destructively (keeps user edits):
  ```bash
  npx mlcl setup --scope project --yes
  ```

## 6. Verify end-to-end

Run the full project check until it exits with 0 errors and 0 warnings:

```bash
npx mlcl check
```

(Or call MCP `check_project` with `steps: "typecheck,lint,build,unit"`.)

Summarize: upgraded packages and key changelog highlights, any breaking changes fixed, custom code simplified onto upgraded packages, removed unused packages, and any new env vars needed.
