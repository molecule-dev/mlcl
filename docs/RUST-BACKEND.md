# Rust backend

With Cargo and Clippy installed, create a standalone API or a React workspace.

```sh
mlcl create example-api --language rust --type api
mlcl create example-stack --language rust --type full-stack --framework react
```

A standalone project runs with `cargo run --locked`. In a full-stack project, run `npm run dev` from the root to start the API and React app. The API listens on `127.0.0.1:3000` by default and exposes `/health`, `/health/live`, and `/health/ready`. Set `MOLECULE_LISTEN_ADDR` to change the address.

The scaffold uses SQLite by default. To switch to PostgreSQL, run `mlcl swap @molecule/api-database-postgresql` and set `DATABASE_URL` in the API environment. The swap updates the project configuration and leaves data migration to the application. To load the standard CORS origin settings at startup, run `mlcl add @molecule/api-middleware-cors-express --inject`.

`mlcl check` runs Cargo type checking, Clippy, and the build. Add `--steps unit` to run the generated readiness test. From a mixed workspace, the CLI discovers both the Rust API and the React app. The generated `Cargo.toml` pins a Git revision of the Molecule Rust workspace while its crates are in preview. An initial build needs access to GitHub and crates.io.

## Verification

The scaffold matrix exercises `create`, `add --inject`, `swap`, `check`, and readiness in standalone and React projects. Set `MOLECULE_TEST_POSTGRESQL_URL` to include a disposable PostgreSQL database whose name begins with `rust-`.

```sh
node scripts/verify-rust-backend.mjs --scaffold
```

The separate client probe exercises registration, profile updates, login, devices, refresh, and logout revocation using the published `@molecule/app-auth` client pinned by the CLI lockfile. Run it against a local API with those routes implemented. It creates a unique `rust-` account in the backing database.

```sh
node scripts/verify-rust-backend.mjs http://127.0.0.1:3000/api
```
