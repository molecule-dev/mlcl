# Go backend support

This document tracks the proposed Go backend on `go-backend`. The branch currently defines the acceptance criteria. The commands below become supported when the scaffold and its end-to-end checks land. Runtime package coverage is tracked in the [Molecule Go scorecard](https://github.com/molecule-dev/molecule/blob/go-backend/go/PARITY.md).

## Command contract

`mlcl create go-demo --type api --language go`

Generate a standalone Go API with an application-scoped registry and a working SQLite configuration. Respect the existing install, verification, and JSON output options.

`mlcl create go-demo --type full-stack --framework react --language go`

Compose the standard React generator under `app/` with the Go API under `api/`. The frontend reaches the API through its usual Vite proxy.

`mlcl add @molecule/api-resource-user --inject`

Resolve the resource and its required packages from the active registry. Wire dependencies into the app. A second invocation must leave the generated app buildable with one registration per provider.

`mlcl swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite`

Change the active database and reconcile its dependent providers. Detect incompatible choices before changing the project. Preserve the previous working configuration on failure.

`mlcl check --steps typecheck,lint,build,unit --json`

Discover the Go API from the project or full-stack root. Report each requested check and propagate failures, including a compilation failure in generated wiring.

`mlcl check --steps serve`

Start the generated project, wait for readiness, exercise it, and stop its processes. Run the full-stack probe through the frontend proxy.

A provider swap changes application wiring. Existing database contents require a separate migration. Keep user-owned source and environment settings intact when regenerating wiring. Backend package choices, default providers and runtime source revisions belong in the registry so a scaffold can reproduce them.

## Verification

Run the same published `@molecule/app-auth` client against these four configurations. The standalone probe uses the direct API URL. The full-stack probe fetches the React page, checks readiness through Vite and calls the API through that same origin.

| Project          | Initial database | Database after swap |
| ---------------- | ---------------- | ------------------- |
| Standalone API   | SQLite           | PostgreSQL          |
| React full-stack | SQLite           | PostgreSQL          |

For each configuration, register a unique `go-` user, read and update the authenticated profile, sign out, sign in, list devices, and exercise the client refresh path. Check that the signed-out bearer credential is rejected. Test cookie attributes, credentialed CORS, session revocation, API-key ownership, and TOTP enrollment and verification against their server contracts. A successful client refresh alone does not establish server-side token rotation.

Use `go-` test database names and provision independent ports for simultaneous runs. Keep credential values out of assertions, command output and generated project source. The verification script must report which database and project type it exercised.

The [reference client verifier](https://github.com/molecule-dev/mlcl/blob/3e4474190b2cc42c3c39fcf4bb0e12c459eb3ba5/scripts/verify-python-backend.mjs) and [full-stack generator](https://github.com/molecule-dev/mlcl/blob/3e4474190b2cc42c3c39fcf4bb0e12c459eb3ba5/src/lib/python-full-stack.ts) show how the existing backend uses the published client and standard frontend scaffold.
