# Native Molecule app

Open `Package.swift` in Xcode and run the NativeApp scheme on macOS 14 or newer. From this directory, `swift run` starts the same SwiftUI app on macOS. On Linux it checks session restoration without displaying a window. Both paths use `Sources/AppModel/Account.swift`.

Linux also needs the OpenSSL, SQLite and zlib development headers (`libssl-dev`, `libsqlite3-dev` and `zlib1g-dev` on Debian or Ubuntu).

The app defaults to `http://127.0.0.1:4000/api`. To connect to a different API, set `MOLECULE_API_URL` in the Xcode scheme or shell. Include the `/api` path. Remote endpoints require HTTPS. Apple builds store credentials in Keychain. Linux keeps credentials in memory unless you supply a base64-encoded random 32-byte key through `MOLECULE_STORAGE_KEY`. Supply the same key from a secret manager on every launch to restore encrypted sessions. Keep the key outside the project and the storage directory.

For a full-stack project, follow the database setup instructions in `../api/README.md`, configure `../api/.env`, then run `npm run dev` from the project root. With a standalone project, supply an existing Molecule API.

## Verify the app

Run `mlcl check` at the project root or `swift test` from this directory. The live tests run only when `MOLECULE_API_URL` is set. They **create accounts and change passwords**, so run them against a disposable test database.

```sh
MOLECULE_API_URL=http://127.0.0.1:4000/api swift test --filter AuthLiveTests
```

The pinned SDK lives in `Vendor/Molecule`. The root `package.json` records its revision. Change providers through the CLI to keep the generated Swift code in sync.

```sh
mlcl add @molecule/app-auth --inject
mlcl swap @molecule/app-state-redux --replace @molecule/app-state-zustand
mlcl check
```
