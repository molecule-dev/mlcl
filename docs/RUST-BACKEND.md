# Rust backend

## Client compatibility check

The Rust backend targets the published Molecule client. The compatibility check in this branch uses the version of `@molecule/app-auth` pinned by the CLI lockfile. It creates a unique `rust-` user, updates its profile, logs out, signs in again, reads the current device, refreshes the session and checks that logout revokes the active token.

Run the following command from the CLI checkout with dependencies installed and a local test API listening. Supply the API base path used by the scaffold. Each run creates a user in the backing database. Use a disposable SQLite file or PostgreSQL database whose name begins with `rust-`.

```sh
node scripts/verify-rust-backend.mjs http://127.0.0.1:3000/api
```

A passing run covers one server and one database configuration. Rust scaffold creation, dependency injection, swapping and project checks are still under development. The verification matrix for generated projects covers standalone and React full-stack scaffolds on both SQLite and PostgreSQL.
