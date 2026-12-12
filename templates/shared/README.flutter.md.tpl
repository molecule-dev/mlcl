# {{PROJECT_NAME}}

The Flutter application lives in `app/`. Its pubspec pins Molecule packages to a Git commit. Update the refs together when upgrading.

## Development

Install the stable Flutter SDK with web support and a Node version accepted by the root `package.json`. From the project root, run these commands after cloning.

```bash
npm install
npm run pub:get
{{ENV_STEP}}npm run dev
```

Open the Flutter web server URL printed in your terminal. It proxies `/api/` to port 4000 through `app/web_dev_config.yaml`. {{FLUTTER_API}}

Use `mlcl check` to check formatting, analyze the Dart code, run tests and build for the web. Provider choices live in `app/lib/bonds.dart`.

Use `mlcl add @molecule/app-forms @molecule/app-query-memory --inject` to
enable forms and caching. You can also inject `@molecule/app-logger`,
`@molecule/app-notification-center-default`, `@molecule/app-realtime-socketio`,
`@molecule/app-local-database` and `@molecule/app-local-blob-store`.
The same command wires `@molecule/app-client-search`,
`@molecule/app-keyboard-shortcuts-hotkeys`, `@molecule/app-stepper-default`,
`@molecule/app-timeline-default`, `@molecule/app-color-picker-default` and
`@molecule/app-date-range-picker-default` when requested.
Use `mlcl swap` to switch state, storage or theme providers.

## Android and iOS

Generate platform shells once from `app/`. Flutter uses the existing pubspec and entry point. The empty template avoids adding a counter demo test.

```bash
cd app
flutter create --empty --platforms=android,ios --no-pub .
flutter run --dart-define=MOLECULE_API_URL=https://example.com/api/
```

Replace the example URL with an absolute HTTPS endpoint reachable from the device. If Flutter generates an `analysis_options.yaml` that imports `flutter_lints`, add that package as a dev dependency with `flutter pub add dev:flutter_lints`. For Android release builds, declare `android.permission.INTERNET` in `android/app/src/main/AndroidManifest.xml`.

## Web deployment

Run `npm run build` and serve `app/build/web/` over HTTPS. Route `/api/` on the same origin to the Molecule API and send other non-file routes to `index.html`. Keep private keys and server credentials outside the web root.
