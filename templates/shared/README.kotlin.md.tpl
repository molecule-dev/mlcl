# {{PROJECT_NAME}}

This Compose Multiplatform project uses JDK 21, the included Gradle wrapper and Node.js. The root `package.json` records the source Molecule commit as `molecule.revision`.

Run `npm install` if you skipped installation. Launch the WebAssembly development server with the following command.

```bash
{{ENV_STEP}}npm run dev
```

{{KOTLIN_API}} The development server forwards `/api` to `http://localhost:4000`. Set `MOLECULE_API_URL` to change the proxy target. For the desktop application, run `npm run desktop`.

The Gradle project is under `app/`. Run `mlcl check` at the project root to compile the desktop and web targets, run JVM and Compose tests, and build the desktop JAR and web distribution. Serve `app/build/dist/wasmJs/productionExecutable/` with `/api/` forwarded to the Molecule API on the same origin.

{{KOTLIN_ANDROID}}Provider selections live in `app/src/commonMain/kotlin/Bonds.kt`. Adding a core checks that the current binding is available. To switch implementations, add one concrete provider for that core with `--inject`. A swap takes concrete provider names and checks the active selection against `--replace`.

Run these examples from the project root.

```bash
mlcl add @molecule/app-gallery --inject
mlcl add @molecule/app-state @molecule/app-state-compose --inject
mlcl swap @molecule/app-state-flow --replace @molecule/app-state-compose
```
