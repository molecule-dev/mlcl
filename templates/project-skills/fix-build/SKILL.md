---
name: fix-build
description: Diagnose and fix type or lint errors from check, check_project, or `npx mlcl check`.
---

# Fix Build

Use this skill whenever type-check, lint, build, or test diagnostics are reported by `check` (molecule.dev IDE), `check_project` / `npx mlcl check` (local CLI or MCP), or the user.

## Step 1: Read the Reported Diagnostics

Inspect the exact error messages, file paths, and line numbers returned by the failing check or shared by the user. Common TypeScript patterns:

- **TS2305: Module has no exported member**: wrong import name. Read the package contract (`read_molecule_doc` in IDE, or `read_package_doc` / `npx mlcl docs @molecule/<pkg>` externally) for exact exports.
- **TS2345: Argument type not assignable**: wrong parameter type. Check the package contract (`view: "types"` or `symbols`) for the exact function signature.
- **TS2307: Cannot find module**: missing `.js` extension on a relative import, or package not installed.
- **TS2339: Property does not exist**: using the wrong API shape. Read the package contract for the exported interface or type.

## Step 2: Fix Root Causes

1. Read the failing file to see its current contents before editing.
2. For any `@molecule/*` API error, read its contract with `read_molecule_doc` (IDE) or `read_package_doc` / `npx mlcl docs @molecule/<package-name>` (local CLI/MCP), using `view: "types"` or `symbols: [...]` for exact signatures instead of inspecting `node_modules/@molecule/*`.
3. Fix the real cause, whether in application code or project config: for example, a test that cannot find `fs` or `process` needs `"node"` in `tsconfig.json` `types`, and a missing dependency needs installing. Project config files are yours to edit; never silence checks (`as any`, `@ts-ignore`, `eslint-disable`) to hide a real error.

## Step 3: Re-run Checks and Report Verified Results

Re-run the project's available verification command (`check` in molecule.dev IDE, or `check_project` / `npx mlcl check` in local projects) and fix any remaining errors. Report what you changed and only the check results you actually observed (never claim errors are fixed or checks pass without running them, and never tell the user "you may need to fix..." when you can fix it directly).

## Common Fixes

- **Wrong function name:** Check the package contract (`read_molecule_doc`, `read_package_doc`, or `npx mlcl docs`) for exact export names.
- **Wrong parameter types:** Check the package contract (`view: "types"`) for exact function signatures.
- **Missing `.js` extension:** Add `.js` to all relative ESM imports.
- **Bond file errors:** Read the provider package contract (`read_package_doc` / `npx mlcl docs @molecule/<provider>`) for the wiring and `setProvider` / `createProvider` call each provider expects, and keep provider wiring in `src/bonds/`.
- **ClassMap type errors:** Read `@molecule/app-ui` (`read_package_doc({ name: "@molecule/app-ui", symbols: ["UIClassMap", "getClassMap"] })`) for valid typed methods and tokens (for example, `cm.textSize` accepts `'xs'` through `'9xl'` or a `Measure`; border radius uses `cm.cornerRadius('sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | 'full' | Measure)` or `cm.roundedFull`, never raw Tailwind strings like `'rounded-md'` or `'rounded-lg'` in `cm.cn(...)`).
