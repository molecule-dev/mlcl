---
name: fix-build
description: Diagnose and fix type or lint errors, from the automated verification or `npx mlcl check`.
---

# Fix Build

The system type-checks and lints your changed files after you finish and hands you the errors. You can also run `tsc`, the linter, or the build yourself at any point to see them sooner.

This skill is for fixing type or lint errors, wherever they were reported.

## Step 1: Read the Errors the User Reported

The user will share error messages from the automated verification. TypeScript errors include the file path, line number, and error message. Common patterns:

- **TS2305: Module has no exported member**: wrong import name. Read the package contract (`read_package_doc` / `npx mlcl docs @molecule/<pkg>`) for exact exports.
- **TS2345: Argument type not assignable**: wrong parameter type. Check the package contract (`view: "types"` or `symbols`) for the exact function signature.
- **TS2307: Cannot find module**: missing `.js` extension or package not installed.
- **TS2339: Property does not exist**: using wrong API. Read the package contract for the exported interface or type.

## Step 2: Fix the Issues

1. Read the failing file to see current content.
2. If the error is about a `@molecule/*` API, read its contract with `read_package_doc` (or `npx mlcl docs @molecule/<package-name>`), using `view: "types"` or `symbols: [...]` for exact signatures.
3. Fix the cause, usually the code and sometimes config: a test that cannot find `fs` or `process` needs `"node"` in tsconfig `types`; a missing package needs installing. Config files are yours to change; just do not switch a check off to hide a real error.

## Step 3: Describe What You Fixed

Tell the user what you changed and why. **Do NOT claim the errors are fixed, that code is clean, or that linting passes.** The automated verification will run again after your response and show the actual status. Never tell the user "you may need to fix..." (do it yourself).

## Common Fixes

- **Wrong function name:** Check the package contract (`read_package_doc` / `npx mlcl docs`) for the exact export names.
- **Wrong parameter types:** Check the package contract (`view: "types"`) for exact function signatures.
- **Missing `.js` extension:** Add `.js` to all relative imports.
- **Bond file errors:** Read the provider package contract (`read_package_doc` / `npx mlcl docs @molecule/<provider>`) for the wiring and `setProvider` / `createProvider` call each provider expects, and keep provider wiring in `src/bonds/`.
- **ClassMap type errors:** Read `@molecule/app-ui` (`read_package_doc({ name: "@molecule/app-ui", symbols: ["UIClassMap", "getClassMap"] })`) for valid typed methods and tokens (for example, `cm.textSize` accepts `'xs'` through `'9xl'` or a `Measure`; border radius uses `cm.cornerRadius('sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | 'full' | Measure)` or `cm.roundedFull`, never raw Tailwind strings like `'rounded-md'` or `'rounded-lg'` in `cm.cn(...)`).
