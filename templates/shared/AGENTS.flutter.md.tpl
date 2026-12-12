# AGENTS.md

<!-- mlcl:scaffold -->

The Flutter project lives under `app/`. Run `mlcl check` at the project root and review each check result before reporting success.

- Keep provider selection in `app/lib/bonds.dart`. Use `mlcl add <provider> --inject` or `mlcl swap <new> --replace <current>` for supported Flutter providers.
- Use Molecule theme tokens and translated strings for UI. Write widget tests in `app/test/`.
- Keep all Molecule Git refs in `app/pubspec.yaml` on one revision. Resolve them with `npm run pub:get`.
- When `api/` is present, it is the standard Molecule API. Register providers in `api/src/bonds/` and custom routes in `api/src/handlers/`. Keep server credentials in API environment variables. Never embed credentials in Dart code or web assets.
