# AGENTS.md

<!-- mlcl:scaffold -->

The Compose Multiplatform project lives under `app/`. Run `mlcl check` at the project root and review each check result before reporting success.

- Keep provider selection in `app/src/commonMain/kotlin/Bonds.kt`. Use `mlcl add <provider> --inject` or `mlcl swap <new> --replace <current>` for supported Kotlin providers.
- Use Molecule theme tokens and translated strings for UI. Write shared tests in `app/src/commonTest/` and desktop Compose tests in `app/src/jvmTest/`.
- The root package manifest records the Molecule revision that supplied the sources. Keep the Gradle wrapper in version control.
- When `api/` is present, it is the standard Molecule API. Register providers in `api/src/bonds/` and custom routes in `api/src/handlers/`. Keep server credentials in API environment variables. Never embed credentials in Kotlin code or web assets.
