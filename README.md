# mlcl: the Molecule.dev CLI

Find, add, wire, and swap `@molecule/*` packages across TypeScript, Python, Go, Rust, Ruby, Java, Elixir, PHP, C#, Swift, Flutter, Kotlin, and Tauri projects, new or existing, from your terminal or your coding agent.

[Molecule](https://www.molecule.dev) is a library of 2,143+ composable, swappable
packages: auth, database, payments, email, uploads, AI, search, PDFs, push and
more. Each capability sits behind an interface, and a **bond** (a provider
package) connects that interface to a vendor. Your code calls `sendMail()` from
`@molecule/api-emails`, never the Mailgun SDK, so moving to SES means changing
one wiring file, not the code that sends email. Agents work around the clock to
ensure exact parity across every stack for instant swappability. The packages
work in projects Molecule did not create.

With `mlcl` (and the `molecule-mcp` server, which gives AI agents the same
commands as tools) you can:

- **Find a package by what it does**: `mlcl search "send emails"`.
- **Read its docs**, generated from its source: `mlcl docs @molecule/<name>`.
- **Add and wire it**: `mlcl add @molecule/<name> --inject` installs the package
  and writes its provider wiring.
- **Swap its provider** for another vendor: `mlcl swap @molecule/<provider>`.
- **Copy a working example** of a feature: `mlcl examples "Stripe checkout"`.
- **Check the project**: `mlcl check` runs its typecheck, lint, build and tests.
- **Operate it**: environment variables, databases, staging, and deploys on
  molecule.dev.
- **Start a new app**, from the packages you choose or from a template:
  `mlcl create`.

The CLI is Apache-2.0. You can read and edit the generated source in your project.

## Install

```bash
npm install -g mlcl   # or just use npx mlcl … everywhere
```

Node.js ≥ 22.

**Using a coding agent?** Run this once, so every agent on your machine
(Claude Code, Codex, Cursor, Gemini CLI, Copilot, …) reaches for Molecule
packages before writing a capability by hand:

```bash
npx mlcl setup   # asks where (every project, or this one) and which agents
```

It registers the `molecule` MCP server and writes the Molecule conventions for
each agent (an agent with no rules file gets the Molecule skills instead). Details: [Using it with AI agents](#using-it-with-ai-agents).

> `mlcl` and `molecule-mcp` are on npm. Every `npx mlcl …` and
> `npx -y molecule-mcp` below runs as written, as do the `@molecule/*` packages.

## Quickstart

In a project you already have (any directory with a `package.json`):

```bash
npx mlcl search "send emails"                        # find a package by capability
npx mlcl docs @molecule/api-emails-mailgun           # read it
npx mlcl add @molecule/api-emails-mailgun --inject   # install it and wire it
```

`add --inject` prints what it wrote and, in a project Molecule did not create,
the setup call to add once at startup. Your code then sends mail with
`sendMail()` from `@molecule/api-emails`, and moving to another vendor is one
command:

```bash
npx mlcl swap @molecule/api-emails-ses
```

No project yet? See [Start a new app](#start-a-new-app).

## Add, wire and swap packages

These commands work in any project with a `package.json`, whether or not
Molecule created it:

```bash
# Find packages by capability, not by guessing names:
npx mlcl search payments
npx mlcl search "send emails" --stack api
npx mlcl search "social login" --json

# Read a package's docs (the installed copy, else the published one):
npx mlcl docs @molecule/api-payments-stripe
npx mlcl docs @molecule/api-payments-stripe --search webhook

# Add a capability: installs the package AND generates its bond wiring,
# peer deps, migrations, and routes in one step:
npx mlcl add @molecule/api-emails-mailgun --inject

# Add without wiring (just the dependency):
npx mlcl add @molecule/api-logger

# Swap a provider (same interface, different vendor, no rewrite):
npx mlcl swap @molecule/api-database-mysql            # PostgreSQL → MySQL
npx mlcl swap @molecule/api-emails-ses -r @molecule/api-emails-mailgun   # several wired? name the one to replace

# Preview what injection would do, change nothing:
npx mlcl inject --dry-run

# A working, tested example of a feature, with a map of where each file goes:
npx mlcl examples "Stripe checkout"

# Run the project's own checks and print one short report:
npx mlcl check
```

In a project Molecule did not create, `add --inject` writes only the provider
files under `src/bonds/` and a setup function (`setupBonds()` for an API,
`setupProviders()` for an app), in the project's own language, and prints the
lines that call it from your entry file. Your entry point, router, tests and
formatting stay as they are. The full flow, and the conventions each command
looks for: [docs/INTEGRATE-EXISTING-APP.md](docs/INTEGRATE-EXISTING-APP.md).

## Using it with AI agents

Most people build through an agent (Claude Code, Codex, Cursor, Gemini CLI,
OpenCode, Windsurf, Cline, Zed, …). `npx mlcl setup` wires every one of them in
one command; the other ways below cover one agent, or a chat with no install:

| Method               | What to run / paste                                                                                                                         | Get                                                                                                                                                                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Recommended**      | `npx mlcl setup`                                                                                                                            | for every agent on the machine (or `--scope project` for this project): the `molecule` MCP server and the conventions (or the Molecule skills, for an agent with no rules file), each in the place that agent reads them                                                          |
| **Zero setup**       | paste the block below into any agent chat                                                                                                   | the agent finds, adds and wires packages (or starts a new app) through the CLI and follows the conventions                                                                                                                                                                        |
| **Conventions only** | `npx mlcl agent init`                                                                                                                       | the conventions written into the files your agent reads (AGENTS.md, plus CLAUDE.md or GEMINI.md where that agent reads them)                                                                                                                                                      |
| **MCP tools only**   | `npx mlcl mcp install`                                                                                                                      | the `molecule` MCP server (package search, docs, add, swap, examples, checks, env, deploys, scaffolding and the hosted tasks) registered with one agent (Claude Code, Codex, Cursor, Gemini CLI, Copilot, OpenCode, Devin/Windsurf, Kiro, Amp, Zed, Crush, Trae, Cline, Junie, …) |
| **Hosted URL**       | `claude mcp add --transport http molecule https://mcp.molecule.dev/mcp` (or paste the URL into Lovable / v0 / bolt.new / Base44 connectors) | the read tools (search/docs/templates/conventions) with no local install                                                                                                                                                                                                          |

The full guide with every harness, config path, and example workflow:
[docs/AGENTS-AND-HARNESSES.md](docs/AGENTS-AND-HARNESSES.md).

The paste-anywhere block:

```text
Build this app with molecule.dev: for each capability it needs (auth,
payments, email, uploads, AI, search, …), find a package with
`npx mlcl search <capability>`, read it with `npx mlcl docs @molecule/<name>`,
and install and wire it with `npx mlcl add @molecule/<name> --inject` (swap
its provider later with `npx mlcl swap`); prefer @molecule/* packages over
hand-rolled code. With no project yet, run `npx mlcl templates`: start from a
flagship template only when its catalog (`npx mlcl templates <slug>`) covers
the core of the app, otherwise from a custom stack of the packages you found;
scaffold with `npx mlcl create <name> --template <slug> --no-interactive --json`
(or `--packages <list>` for a custom stack). In a project Molecule created,
follow its AGENTS.md conventions: provider wiring only in src/bonds/, ClassMap
styling, i18n for all user-facing text.
```

`npx mlcl agent init` writes the conventions into a project's own agent files,
and every project `mlcl create` makes ships them in its `AGENTS.md`, so
whichever agent opens the project (even one that has never heard of molecule)
gets them in context immediately.

## Start a new app

`mlcl create` scaffolds a full project from the packages you choose across 12
backend runtimes, Tauri v2 desktop, and 13 web, SSR, and native frontend stacks,
complete with tests, `.env` templates, CI security workflows, and an `AGENTS.md`
that teaches any AI coding agent the project's conventions. Agents work around
the clock to ensure exact parity across every stack for instant swappability.

**From the packages you choose.** Name the capabilities; mlcl resolves the
default providers, transitive companions, locale bonds and template-required
packages, and closes the dependency set:

```bash
npx mlcl create my-api \
  --type api \
  --packages @molecule/api-database-postgresql,@molecule/api-resource-user \
  --no-interactive

npx mlcl create my-app \
  --type full-stack --framework react \
  --packages @molecule/api-database-postgresql,@molecule/app-auth \
  --no-interactive
```

Types: `api` · `app` · `full-stack` · `desktop` · `static` · `status-page` · `status-page-edge`.

### Supported stacks

**Backends and desktop**

| Stack                | Runtime / Framework                    | CLI flags                                      |
| -------------------- | -------------------------------------- | ---------------------------------------------- |
| TypeScript (Express) | Node.js (default)                      | `--backend node`                               |
| TypeScript (Hono)    | Node.js, Bun, Deno, Cloudflare Workers | `--runtime node`, `bun`, `deno`, `cloudflare`  |
| TypeScript (Fastify) | Fastify 5                              | `--runtime fastify`                            |
| TypeScript (NestJS)  | NestJS 12                              | `--runtime nestjs`                             |
| Python               | FastAPI                                | `--backend python`                             |
| Go                   | `net/http`                             | `--backend go`                                 |
| Rust                 | Axum                                   | `--backend rust`                               |
| Ruby                 | Ruby on Rails                          | `--backend ruby`                               |
| Java                 | Spring Boot (JVM 21+)                  | `--backend java`                               |
| Elixir               | Phoenix / OTP                          | `--backend elixir`                             |
| PHP                  | Laravel                                | `--backend php` ([guide](docs/PHP-BACKEND.md)) |
| C#                   | ASP.NET Core (.NET 10)                 | `--backend csharp`                             |
| Desktop              | Tauri v2 (embedded Rust Axum + web)    | `--type desktop`                               |

**Web, SSR, and native frontends**

| Stack                              | Target                                 | CLI flags                                                |
| ---------------------------------- | -------------------------------------- | -------------------------------------------------------- |
| React, Vue, Svelte, Solid, Angular | Web SPAs (`UIClassMap`)                | `--framework react`, `vue`, `svelte`, `solid`, `angular` |
| React Native                       | iOS, Android, Web (`react-native-web`) | `--framework react-native`                               |
| Next.js (App Router)               | SSR / Full-stack React                 | `--framework nextjs`                                     |
| Astro                              | Content / Islands                      | `--framework astro`                                      |
| SvelteKit                          | SSR / Full-stack Svelte                | `--framework sveltekit`                                  |
| Nuxt                               | SSR / Full-stack Vue                   | `--framework nuxt`                                       |
| Swift (SwiftUI)                    | Native Apple (iOS, macOS via SwiftPM)  | `--framework swift` ([guide](templates/swift/README.md)) |
| Flutter (Dart)                     | Web, iOS, Android, Desktop             | `--framework flutter`                                    |
| Kotlin (Compose Multiplatform)     | Android, iOS, Desktop, Web (Wasm)      | `--framework kotlin`                                     |

```bash
# Any backend standalone or paired with a React frontend:
npx mlcl create my-go-api --type api --backend go --no-interactive
npx mlcl create my-rails-app --type full-stack --backend ruby --no-interactive
npx mlcl create my-spring-app --type full-stack --backend java --no-interactive
npx mlcl create my-phoenix-app --type full-stack --backend elixir --no-interactive
npx mlcl create my-laravel-app --type full-stack --backend php --no-interactive
npx mlcl create my-dotnet-app --type full-stack --backend csharp --no-interactive
npx mlcl create my-desktop-app --type desktop --no-interactive

# Any SSR or native frontend:
npx mlcl create my-next-app --type full-stack --framework nextjs --no-interactive
npx mlcl create my-swift-app --type full-stack --framework swift --no-interactive
npx mlcl create my-flutter-app --type full-stack --framework flutter --no-interactive
npx mlcl create my-kotlin-app --type full-stack --framework kotlin --no-interactive
```

Native projects support the same `mlcl add @molecule/... --inject`, `mlcl swap @molecule/... --replace ...`, and `mlcl check` workflow across every backend and frontend stack.

**Kotlin** uses Compose Multiplatform and JDK 21. The CLI uses Git to fetch the
Gradle project under `app/` from the exact Molecule revision recorded in
`package.json`. Full-stack projects also include the standard Molecule API in
`api/`, using SQLite by default.

```bash
npx mlcl create mobile-client --type app --framework kotlin
npx mlcl create mobile-stack --type full-stack --framework kotlin
cd mobile-stack
npx mlcl add @molecule/app-state-compose --inject
npx mlcl swap @molecule/app-state-flow --replace @molecule/app-state-compose
npx mlcl check
npm run dev
```

The Kotlin workspace bundles the providers listed below. Adding a core checks
that its provider is wired and preserves your current selection. Include one
explicit provider per core with `--inject` to change the selection in
`app/src/commonMain/kotlin/Bonds.kt`. The core and provider can appear in
either order. A swap takes provider names. Use `--replace` to verify the
active selection before changing it.

```bash
npx mlcl add @molecule/app-gallery --inject
npx mlcl add @molecule/app-stepper @molecule/app-stepper-linear --inject
npx mlcl swap @molecule/app-stepper-default --replace @molecule/app-stepper-linear
```

| Core                                | Default provider                                 | Alternative                                            |
| ----------------------------------- | ------------------------------------------------ | ------------------------------------------------------ |
| `@molecule/app-fonts`               | `@molecule/app-fonts-system`                     | `@molecule/app-fonts-inter` and 24 other bundled fonts |
| `@molecule/app-charts`              | `@molecule/app-charts-compose`                   | —                                                      |
| `@molecule/app-calendar`            | `@molecule/app-calendar-compose`                 | —                                                      |
| `@molecule/app-forms`               | `@molecule/app-forms-compose`                    | —                                                      |
| `@molecule/app-file-upload`         | `@molecule/app-file-upload-ktor`                 | —                                                      |
| `@molecule/app-drag-drop`           | `@molecule/app-drag-drop-compose`                | —                                                      |
| `@molecule/app-status-dashboard`    | `@molecule/app-status-dashboard-http`            | —                                                      |
| `@molecule/app-query`               | `@molecule/app-query-memory`                     | —                                                      |
| `@molecule/app-logger`              | `@molecule/app-logger-compose`                   | —                                                      |
| `@molecule/app-markdown`            | `@molecule/app-markdown-compose`                 | —                                                      |
| `@molecule/app-routing`             | `@molecule/app-routing-compose`                  | —                                                      |
| `@molecule/app-maps`                | `@molecule/app-maps-compose`                     | —                                                      |
| `@molecule/app-http`                | `@molecule/app-http-ktor`                        | —                                                      |
| `@molecule/app-auth`                | `@molecule/app-auth-ktor`                        | —                                                      |
| `@molecule/app-realtime`            | `@molecule/app-realtime-ktor`                    | —                                                      |
| `@molecule/app-virtual-scroll`      | `@molecule/app-virtual-scroll-compose`           | —                                                      |
| `@molecule/app-kanban`              | `@molecule/app-kanban-default`                   | —                                                      |
| `@molecule/app-state`               | `@molecule/app-state-flow`                       | `@molecule/app-state-compose`                          |
| `@molecule/app-storage`             | `@molecule/app-storage-preferences`              | `@molecule/app-storage-memory`                         |
| `@molecule/app-theme`               | `@molecule/app-theme-material`                   | `@molecule/app-theme-glass`                            |
| `@molecule/app-timeline`            | `@molecule/app-timeline-default`                 | `@molecule/app-timeline-insertion-order`               |
| `@molecule/app-color-picker`        | `@molecule/app-color-picker-default`             | `@molecule/app-color-picker-rgb`                       |
| `@molecule/app-date-range-picker`   | `@molecule/app-date-range-picker-default`        | `@molecule/app-date-range-picker-single`               |
| `@molecule/app-tree-view`           | `@molecule/app-tree-view-default`                | `@molecule/app-tree-view-expanded`                     |
| `@molecule/app-stepper`             | `@molecule/app-stepper-default`                  | `@molecule/app-stepper-linear`                         |
| `@molecule/app-notification-center` | `@molecule/app-notification-center-default`      | `@molecule/app-notification-center-compact`            |
| `@molecule/app-country-flags`       | `@molecule/app-country-flags-country-flag-icons` | —                                                      |
| `@molecule/app-client-search`       | `@molecule/app-client-search-local`              | —                                                      |
| `@molecule/app-gallery`             | `@molecule/app-gallery-compose`                  | —                                                      |
| `@molecule/app-keyboard-shortcuts`  | `@molecule/app-keyboard-shortcuts-compose`       | —                                                      |
| `@molecule/app-command-palette`     | `@molecule/app-command-palette-compose`          | —                                                      |
| `@molecule/app-tour`                | `@molecule/app-tour-compose`                     | —                                                      |
| `@molecule/app-data-table`          | `@molecule/app-data-table-compose`               | —                                                      |

Use `npm run desktop` for the JVM app. The web development server forwards
`/api` to `http://localhost:4000` by default. Set `MOLECULE_API_URL` to change
that target. Deploy `app/build/dist/wasmJs/productionExecutable/` with
`/api/` routed to the API on the same origin. The Gradle wrapper downloads the
build tools during the first check.

**Flutter** uses the stable Flutter SDK with web support. Both project types
put Dart sources and a pinned pubspec in `app/`. The full-stack command adds
the standard Molecule Express API in `api/` with SQLite by default.

```bash
npx mlcl create mobile-client --type app --framework flutter --no-interactive
npx mlcl create mobile-stack --type full-stack --framework flutter --no-interactive
cd mobile-stack
npx mlcl add @molecule/app-state-riverpod --inject
npx mlcl swap @molecule/app-state-value-notifier --replace @molecule/app-state-riverpod
npx mlcl check
npm run dev
```

Use `mlcl add @molecule/app-forms @molecule/app-query-memory --inject` to
enable forms and caching. You can also inject `@molecule/app-logger`,
`@molecule/app-notification-center-default`, `@molecule/app-realtime-socketio`,
`@molecule/app-local-database` and `@molecule/app-local-blob-store`.
The same command wires `@molecule/app-client-search`,
`@molecule/app-keyboard-shortcuts-hotkeys`, `@molecule/app-stepper-default`,
`@molecule/app-timeline-default`, `@molecule/app-color-picker-default` and
`@molecule/app-date-range-picker-default` when requested.
To enable icons, country flags and the command palette together, run

```bash
npx mlcl add @molecule/app-icons-molecule @molecule/app-country-flags-country-flag-icons @molecule/app-command-palette-cmdk --inject
```

For playback, WAV recording and video, run

```bash
npx mlcl add @molecule/app-audio @molecule/app-audio-recording @molecule/app-video --inject
```

Add `@molecule/app-battery`, `@molecule/app-network`, `@molecule/app-share`
or `@molecule/app-haptics` the same way. The recording provider requests
microphone access when recording starts. Configure the target platform's
microphone permissions before using it. Browsers require a secure context
such as HTTPS or localhost.

For app badges, display brightness, biometric prompts and motion sensors, run

```bash
npx mlcl add @molecule/app-badge @molecule/app-brightness @molecule/app-biometrics @molecule/app-motion --inject
```

Check device support before prompting. On Android, biometric prompts require
a Flutter fragment activity and the biometric permission. On iOS, describe
Face ID use in `NSFaceIDUsageDescription`. Brightness changes apply to the
current app by default. Badge counts track successful writes in this process.

For calendars, charts and maps, run

```bash
npx mlcl add @molecule/app-calendar @molecule/app-charts @molecule/app-maps --inject
```

The calendar supports editable events. Read the chart provider’s `supportedTypes`
before choosing a renderer. Map tiles require a style, attribution and the
app package name. Without tiles the map can still display local overlays.

For data tables, drag and drop, Kanban boards, tree views and virtual scrolling, run

```bash
npx mlcl add @molecule/app-data-table @molecule/app-drag-drop @molecule/app-kanban \
  @molecule/app-tree-view @molecule/app-virtual-scroll --inject
```

For galleries, Markdown, rich text, code editing and file selection, run

```bash
npx mlcl add @molecule/app-gallery @molecule/app-markdown @molecule/app-rich-text \
  @molecule/app-code-editor @molecule/app-file-picker --inject
```

Use `mlcl swap` to switch state, storage or theme providers.

For app-only development, point the proxy in `app/web_dev_config.yaml` at a
running Molecule API. Deploy `app/build/web/` with `/api/` routed to the API
on the same origin.

### Native Swift apps

Use Swift 6 with SwiftPM. The app runs SwiftUI on macOS 14 or newer. Linux
builds the same account model, providers and HTTP client without the window.
The full-stack option adds the standard Node API with PostgreSQL.

```bash
mlcl create native-client --type app --framework swift --no-interactive
mlcl create native-service --type full-stack --framework swift --no-interactive
cd native-service
mlcl add @molecule/app-auth --inject
mlcl swap @molecule/app-state-redux --replace @molecule/app-state-zustand
mlcl check
```

Open `app/Package.swift` in Xcode. The CLI records the SDK revision in
`package.json` and copies the Swift package into `app/Vendor/Molecule`.
See [the native app guide](templates/swift/README.md) for API setup and live tests.

**From a template**, when one covers the core of what you are building.
There are 152+ flagship templates (blog, CRM, team chat, online store, …),
each with its own data model, API handlers, screens, framework and package
list:

```bash
npx mlcl templates                       # the list
npx mlcl templates online-store          # one template's data model, API and screens
npx mlcl create store --template online-store --no-interactive
cd store
# put credentials in api/.env and app/.env (local defaults work for Postgres/SQLite)
npm run dev                              # api on :4000-ish, app on :3000
```

The full gallery with screenshots: <https://www.molecule.dev/templates>.

## Operate the project (env, database, deploy)

The IDE's operational surface, on your machine:

```bash
# Environment variables (which ones the code and installed packages need):
npx mlcl env check                     # --fix writes the fixable ones

# Local .env (format-preserving, values masked on list):
npx mlcl env list --raw
npx mlcl env set STRIPE_SECRET_KEY=sk_test_…
npx mlcl env get DATABASE_URL          # for scripts: $(mlcl env get DATABASE_URL)
npx mlcl env unset STRIPE_SECRET_KEY   # comments out, value preserved

# Database:
npx mlcl db migrate                    # runs the scaffolded migrate.ts
npx mlcl db reset --force              # drop/recreate + migrate (DESTRUCTIVE)
npx mlcl db console                    # psql on the project DB
npx mlcl db url                        # print DATABASE_URL (resolves .env)

# Local staging environment (per-branch, Docker Compose):
npx mlcl stage up && npx mlcl stage logs --service api

# molecule.dev platform operations (log in once):
npx mlcl login                         # opens your browser → click Approve → done
npx mlcl login --no-browser            # SSH/remote: prints the URL instead of opening it
npx mlcl project list                  # your projects + roles
npx mlcl env push --project <id>       # local .env → the project's env (IDE editor route)
npx mlcl env pull --project <id>       # project env → local (secrets skipped, write-only)
npx mlcl deploy --project <id> --follow  # production deploy, same pipeline as the IDE button
MOLECULE_TOKEN=<token> npx mlcl …         # CI/scripts: a token from `mlcl token create` (below)

# Platform operations against a project (mlcl project open <id> first for URLs):
npx mlcl sandbox status|start|stop|restart --project <id>
npx mlcl sandbox exec --project <id> -- npm test
npx mlcl snapshot create|list|restore|rm --project <id>
npx mlcl git push|pull --project <id>
npx mlcl deploy list|status|cancel --project <id>
npx mlcl deploy workflow-github --project <id> [--apply]
npx mlcl domain list|add|verify|rm --project <id>
npx mlcl apikey list|create|rm --project <id>
npx mlcl team list|invite|revoke|set-role|rm --project <id>
npx mlcl share list|create|rm --project <id>
npx mlcl build mobile|desktop|list|status --project <id>
npx mlcl usage [--project <id>] && npx mlcl usage tiers
npx mlcl db backup|backup-list|restore --project <id>
npx mlcl db info|tables|query --project <id>  # cloud DB inspection
npx mlcl project open <id>                    # prints workspace + preview URLs
npx mlcl project get|settings|delete --project <id>
npx mlcl logs --project <id> [--stream]       # runtime logs (live tail)
npx mlcl egress get/approve/revoke --project <id>
npx mlcl vault list/set/rm --project <id>     # managed secrets
npx mlcl vault token --project <id>           # mint/revoke mvt_ runtime tokens
npx mlcl vault broker --project <id>          # enable/disable credential broker
npx mlcl import repos/source/upload --project <id>
npx mlcl git ssh-key --project <id> <key-path>
npx mlcl invitations list/accept/decline
npx mlcl profile get/update
npx mlcl status                               # molecule.dev status feed
npx mlcl activities list --project <id>
npx mlcl tasks list/cancel --project <id>
npx mlcl models                               # AI model catalog
npx mlcl account delete/export

# Devices/sessions (kill-switch for a stolen login; each CLI token is a device):
npx mlcl device list                   # all logged-in browsers + CLIs, current marked
npx mlcl device current                # this machine's device id (offline)
npx mlcl device rename <id> "laptop"   # label it in the IDE session list
npx mlcl device revoke <id>            # kills that token (~10s)
npx mlcl device revoke --all-but-current   # sign out everywhere except here

# Personal API tokens (CI and scripts: named, revocable, expiring):
npx mlcl token create ci               # prints the token once, alone on stdout
npx mlcl token list                    # name, created, expires, last used (never the value)
npx mlcl token revoke ci               # by name or id; it stops working
```

### Programmatic access (CI and scripts)

`mlcl login` is for a person at a keyboard. For CI and scripts, create a
personal API token: it has a name, expires, and can be revoked on its own
without signing anything else out.

```bash
mlcl token create ci --expires-in-days 30   # shown once; store it as a CI secret
export MOLECULE_TOKEN=<token>                # every mlcl command then uses it
mlcl deploy --project <id> --follow

TOKEN=$(mlcl token create nightly --json | jq -r .token)   # scripted

mlcl token list
mlcl token revoke ci
```

The token goes to stdout by itself; the expiry date and how to use it go to
stderr, so `$(mlcl token create ci)` captures only the token. Any HTTP
client can send it as `Authorization: Bearer <token>`.

- **Expiry:** 1 to 365 days (`--expires-in-days`), 90 by default.
- **Limits:** 25 active tokens per account; 10 created per day. Names are 1 to 60
  characters and unique among your tokens.
- **What a token cannot do:** change your password or email, set up two-factor
  sign-in, create, list or revoke tokens, manage devices, invite teammates or
  change their role, add model providers or project hooks, change billing or
  top up the balance, push to or import from a repository with your stored
  GitHub or GitLab credential, or delete your account. Those need a signed-in
  session (`mlcl login`).
- **If one leaks:** `mlcl token revoke <name>`.

**Machine-readable results** (for scripts, CI, and agents):

```bash
npx mlcl search auth --json
npx mlcl env check --json
npx mlcl create app --type api --packages @molecule/api-database-sqlite \
  --no-interactive --json
```

`create --json` prints a single result object (path, type, packages,
secrets to fill in `.env`) and no step-by-step output. While a slow step runs
(`npm install`, which takes a few minutes the first time, and the code
generation after it) a line on stderr says it is still running, every 30 s.

## Package authors

```bash
npx mlcl init --name api-my-feature --type core --description "Interface for …"
npx mlcl init --name api-my-feature-redis --type provider --category my-feature
npx mlcl validate ./packages/api-my-feature
```

## Telemetry & privacy

`mlcl` (and `molecule-mcp`) collect **anonymous, opt-out usage telemetry** so
development is data-driven: which commands run, whether they succeed, and how
long they take. The pipeline is molecule dogfooding itself: the CLI bonds the
same `@molecule/api-analytics` interface apps built on the packages use.

- **What's collected:** command/tool name, outcome (ok/failed), duration,
  CLI/server version, Node major version, platform/arch, and (for the
  commands that take them) the template name and the names of public
  `@molecule/*` packages. No paths, no project names, no search text, no
  private package names, no user identity, no code.
- **The only identifier** is a random per-install id (a UUID at
  `~/.mlcl/telemetry-id`). Delete the file to rotate it.
- **Opt out:** `MOLECULE_TELEMETRY=0` or `DO_NOT_TRACK=1` (env vars, checked per run). Point it
  elsewhere with `MOLECULE_TELEMETRY_URL`, or inspect traffic yourself with
  `MLCL_DEBUG=1` (emit failures are logged).
- **Never breaks anything:** emission is fire-and-forget with a 5s timeout;
  failures are swallowed. With no reachable endpoint the CLI is silent.

## FAQ

**Where are the docs for package X?** `npx mlcl docs @molecule/<name>` prints
them: the whole README when it is short, its overview and an index of its
sections and exported names when it is long, one with `--section <name>`, or
the lines matching `--search <term>`. The README itself is
`node_modules/@molecule/<name>/README.md`, generated from source and always
current. Online: <https://www.molecule.dev/packages>. Everything concatenated
for LLM consumption: <https://www.molecule.dev/llms-full.txt>.

**Where do secrets go?** `.env` files, never code. `npx mlcl env check` lists
every variable the code and the installed packages need and which are missing;
`mlcl create` also prints the keys a new project expects.

**Why does my scaffolded project have a `.npmrc` with `legacy-peer-deps=true`?**
One pinned dev dependency (`eslint-plugin-jsx-a11y`) still declares eslint ^9
peers while the toolchain pins eslint 10. The file explains itself and tells
you when to delete it.

<!-- usage -->

```sh-session
$ npm install -g mlcl
$ mlcl COMMAND
running command...
$ mlcl (--version)
mlcl/2.5.37 linux-arm64 node-v26.12.1
$ mlcl --help [COMMAND]
USAGE
  $ mlcl COMMAND
...
```

<!-- usagestop -->

<!-- commands -->

- [`mlcl account delete`](#mlcl-account-delete)
- [`mlcl account export`](#mlcl-account-export)
- [`mlcl activities list`](#mlcl-activities-list)
- [`mlcl add [MOLECULE]`](#mlcl-add-molecule)
- [`mlcl agent init`](#mlcl-agent-init)
- [`mlcl api request PATH`](#mlcl-api-request-path)
- [`mlcl api routes`](#mlcl-api-routes)
- [`mlcl apikey create`](#mlcl-apikey-create)
- [`mlcl apikey list`](#mlcl-apikey-list)
- [`mlcl apikey rm KEYID`](#mlcl-apikey-rm-keyid)
- [`mlcl auth login`](#mlcl-auth-login)
- [`mlcl auth logout`](#mlcl-auth-logout)
- [`mlcl auth whoami`](#mlcl-auth-whoami)
- [`mlcl build desktop`](#mlcl-build-desktop)
- [`mlcl build list`](#mlcl-build-list)
- [`mlcl build mobile`](#mlcl-build-mobile)
- [`mlcl build status`](#mlcl-build-status)
- [`mlcl check`](#mlcl-check)
- [`mlcl create [NAME]`](#mlcl-create-name)
- [`mlcl db backup`](#mlcl-db-backup)
- [`mlcl db backup-list`](#mlcl-db-backup-list)
- [`mlcl db console`](#mlcl-db-console)
- [`mlcl db import FILE`](#mlcl-db-import-file)
- [`mlcl db info`](#mlcl-db-info)
- [`mlcl db migrate`](#mlcl-db-migrate)
- [`mlcl db query SQL`](#mlcl-db-query-sql)
- [`mlcl db reset`](#mlcl-db-reset)
- [`mlcl db restore BACKUPID`](#mlcl-db-restore-backupid)
- [`mlcl db tables`](#mlcl-db-tables)
- [`mlcl db url`](#mlcl-db-url)
- [`mlcl deploy`](#mlcl-deploy)
- [`mlcl deploy cancel`](#mlcl-deploy-cancel)
- [`mlcl deploy list`](#mlcl-deploy-list)
- [`mlcl deploy status`](#mlcl-deploy-status)
- [`mlcl deploy workflow-github`](#mlcl-deploy-workflow-github)
- [`mlcl deploy workflow-gitlab`](#mlcl-deploy-workflow-gitlab)
- [`mlcl device current`](#mlcl-device-current)
- [`mlcl device list`](#mlcl-device-list)
- [`mlcl device rename ID NAME`](#mlcl-device-rename-id-name)
- [`mlcl device revoke [ID]`](#mlcl-device-revoke-id)
- [`mlcl docs PACKAGES`](#mlcl-docs-packages)
- [`mlcl domain add DOMAIN`](#mlcl-domain-add-domain)
- [`mlcl domain list`](#mlcl-domain-list)
- [`mlcl domain rm DOMAINID`](#mlcl-domain-rm-domainid)
- [`mlcl domain verify DOMAINID`](#mlcl-domain-verify-domainid)
- [`mlcl egress approve HOST`](#mlcl-egress-approve-host)
- [`mlcl egress get`](#mlcl-egress-get)
- [`mlcl egress revoke HOST`](#mlcl-egress-revoke-host)
- [`mlcl env check`](#mlcl-env-check)
- [`mlcl env detected`](#mlcl-env-detected)
- [`mlcl env get KEY`](#mlcl-env-get-key)
- [`mlcl env import`](#mlcl-env-import)
- [`mlcl env list`](#mlcl-env-list)
- [`mlcl env pull`](#mlcl-env-pull)
- [`mlcl env push`](#mlcl-env-push)
- [`mlcl env set PAIR [VALUE]`](#mlcl-env-set-pair-value)
- [`mlcl env unset KEY`](#mlcl-env-unset-key)
- [`mlcl examples [QUERY]`](#mlcl-examples-query)
- [`mlcl gap report CAPABILITY`](#mlcl-gap-report-capability)
- [`mlcl git pull`](#mlcl-git-pull)
- [`mlcl git push`](#mlcl-git-push)
- [`mlcl git ssh-key PATH`](#mlcl-git-ssh-key-path)
- [`mlcl help [COMMAND]`](#mlcl-help-command)
- [`mlcl import repos`](#mlcl-import-repos)
- [`mlcl import source`](#mlcl-import-source)
- [`mlcl import upload PATH`](#mlcl-import-upload-path)
- [`mlcl init`](#mlcl-init)
- [`mlcl inject`](#mlcl-inject)
- [`mlcl invitations accept INVITEID`](#mlcl-invitations-accept-inviteid)
- [`mlcl invitations decline INVITEID`](#mlcl-invitations-decline-inviteid)
- [`mlcl invitations list`](#mlcl-invitations-list)
- [`mlcl locale add CODE`](#mlcl-locale-add-code)
- [`mlcl login`](#mlcl-login)
- [`mlcl logout`](#mlcl-logout)
- [`mlcl logs`](#mlcl-logs)
- [`mlcl mcp install`](#mlcl-mcp-install)
- [`mlcl mobile check`](#mlcl-mobile-check)
- [`mlcl mobile init`](#mlcl-mobile-init)
- [`mlcl mobile sync`](#mlcl-mobile-sync)
- [`mlcl models`](#mlcl-models)
- [`mlcl profile get`](#mlcl-profile-get)
- [`mlcl profile update`](#mlcl-profile-update)
- [`mlcl project create NAME`](#mlcl-project-create-name)
- [`mlcl project delete`](#mlcl-project-delete)
- [`mlcl project export ID`](#mlcl-project-export-id)
- [`mlcl project get ID`](#mlcl-project-get-id)
- [`mlcl project list`](#mlcl-project-list)
- [`mlcl project open NAMEORID`](#mlcl-project-open-nameorid)
- [`mlcl project protect`](#mlcl-project-protect)
- [`mlcl project routing-canary`](#mlcl-project-routing-canary)
- [`mlcl project settings`](#mlcl-project-settings)
- [`mlcl proxy list`](#mlcl-proxy-list)
- [`mlcl proxy rm`](#mlcl-proxy-rm)
- [`mlcl proxy set`](#mlcl-proxy-set)
- [`mlcl remove [MOLECULE]`](#mlcl-remove-molecule)
- [`mlcl resources`](#mlcl-resources)
- [`mlcl run`](#mlcl-run)
- [`mlcl sandbox exec`](#mlcl-sandbox-exec)
- [`mlcl sandbox restart`](#mlcl-sandbox-restart)
- [`mlcl sandbox start`](#mlcl-sandbox-start)
- [`mlcl sandbox status`](#mlcl-sandbox-status)
- [`mlcl sandbox stop`](#mlcl-sandbox-stop)
- [`mlcl search QUERY`](#mlcl-search-query)
- [`mlcl setup`](#mlcl-setup)
- [`mlcl share clone SLUG`](#mlcl-share-clone-slug)
- [`mlcl share create`](#mlcl-share-create)
- [`mlcl share list`](#mlcl-share-list)
- [`mlcl share rm SHAREID`](#mlcl-share-rm-shareid)
- [`mlcl share visibility`](#mlcl-share-visibility)
- [`mlcl snapshot create`](#mlcl-snapshot-create)
- [`mlcl snapshot list`](#mlcl-snapshot-list)
- [`mlcl snapshot restore SNAPID`](#mlcl-snapshot-restore-snapid)
- [`mlcl snapshot rm SNAPID`](#mlcl-snapshot-rm-snapid)
- [`mlcl stage down`](#mlcl-stage-down)
- [`mlcl stage list`](#mlcl-stage-list)
- [`mlcl stage logs`](#mlcl-stage-logs)
- [`mlcl stage status [SLUG]`](#mlcl-stage-status-slug)
- [`mlcl stage up`](#mlcl-stage-up)
- [`mlcl status`](#mlcl-status)
- [`mlcl swap MOLECULE`](#mlcl-swap-molecule)
- [`mlcl sync [DIR]`](#mlcl-sync-dir)
- [`mlcl tasks cancel TASKID`](#mlcl-tasks-cancel-taskid)
- [`mlcl tasks list`](#mlcl-tasks-list)
- [`mlcl team invite`](#mlcl-team-invite)
- [`mlcl team list`](#mlcl-team-list)
- [`mlcl team revoke INVITEID`](#mlcl-team-revoke-inviteid)
- [`mlcl team rm MEMBERID`](#mlcl-team-rm-memberid)
- [`mlcl team set-role MEMBERID ROLE`](#mlcl-team-set-role-memberid-role)
- [`mlcl telemetry [ACTION]`](#mlcl-telemetry-action)
- [`mlcl templates [SLUG]`](#mlcl-templates-slug)
- [`mlcl test-feedback`](#mlcl-test-feedback)
- [`mlcl token create NAME`](#mlcl-token-create-name)
- [`mlcl token list`](#mlcl-token-list)
- [`mlcl token revoke REF`](#mlcl-token-revoke-ref)
- [`mlcl transcripts import [FILES]`](#mlcl-transcripts-import-files)
- [`mlcl transcripts list`](#mlcl-transcripts-list)
- [`mlcl transcripts rm TRANSCRIPTID`](#mlcl-transcripts-rm-transcriptid)
- [`mlcl upgrade`](#mlcl-upgrade)
- [`mlcl usage`](#mlcl-usage)
- [`mlcl usage chat`](#mlcl-usage-chat)
- [`mlcl usage tiers`](#mlcl-usage-tiers)
- [`mlcl validate`](#mlcl-validate)
- [`mlcl vault broker`](#mlcl-vault-broker)
- [`mlcl vault list`](#mlcl-vault-list)
- [`mlcl vault rm KEY`](#mlcl-vault-rm-key)
- [`mlcl vault set KEY VALUE`](#mlcl-vault-set-key-value)
- [`mlcl vault token`](#mlcl-vault-token)
- [`mlcl whoami`](#mlcl-whoami)

## `mlcl account delete`

Delete your molecule.dev account (DESTRUCTIVE — all projects, sandboxes, data)

```
USAGE
  $ npx mlcl account delete -p <value> [--force]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --force            skip confirmation

DESCRIPTION
  Delete your molecule.dev account (DESTRUCTIVE — all projects, sandboxes, data)

EXAMPLES
  $ npx mlcl account delete --force
```

_See code: [src/commands/account/delete.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/account/delete.ts)_

## `mlcl account export`

GDPR data export (all your data as JSON)

```
USAGE
  $ npx mlcl account export [--out <value>]

FLAGS
  --out=<value>  write the JSON to this file instead of stdout

DESCRIPTION
  GDPR data export (all your data as JSON)

EXAMPLES
  $ npx mlcl account export

  $ npx mlcl account export --out my-data.json
```

_See code: [src/commands/account/export.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/account/export.ts)_

## `mlcl activities list`

List captured side effects (emails, webhooks, etc.) for a project

```
USAGE
  $ npx mlcl activities list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List captured side effects (emails, webhooks, etc.) for a project

EXAMPLES
  $ npx mlcl activities list --project <id>
```

_See code: [src/commands/activities/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/activities/list.ts)_

## `mlcl add [MOLECULE]`

Add a molecule package to your project

```
USAGE
  $ npx mlcl add [MOLECULE...] [--runtime <value>] [--no-install] [-D] [--inject] [--capability <value>]
    [--max-chars <value>]

ARGUMENTS
  [MOLECULE...]  Molecule package name

FLAGS
  -D, --dev                 Add as dev dependency
      --capability=<value>  Add the package for a capability described in words ("file uploads", "send emails with
                            Resend"): the provider of a vendor the words name, else the interface they name with the
                            project's provider for it or its default provider. When the words do not decide, lists the
                            candidates and adds nothing
      --inject              Run npx mlcl inject immediately after adding (installs + wires the package)
      --max-chars=<value>   Maximum characters for post-add guidance output
      --no-install          Skip npm install
      --runtime=<value>     Native API runtime. Existing projects use their saved runtime by default.

DESCRIPTION
  Add a molecule package to your project

EXAMPLES
  $ npx mlcl add @molecule/api-resource-user

  $ npx mlcl add @molecule/api-oauth-github --no-install

  $ npx mlcl add @molecule/api-emails-mailgun --inject

  $ npx mlcl add @molecule/api-uploads-filesystem @molecule/api-emails-resend --inject

  $ npx mlcl add --capability "file uploads" --inject
```

_See code: [src/commands/add.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/add.ts)_

## `mlcl agent init`

Write the Molecule conventions + mlcl quickstart into the instruction files your coding agent reads (AGENTS.md, plus CLAUDE.md or GEMINI.md where the agent reads those). `npx mlcl setup` also installs the MCP server

```
USAGE
  $ npx mlcl agent init [--agent
    auto|claude-code|codex|cursor|gemini|windsurf|opencode|amp|copilot|kiro|zed|crush|trae|cline|junie|continue|goose|an
    tigravity|dsh|qwen-code|roo-code|kilo-code|kimi-code|pi|cursor-project|devin|vscode|agy|deepseek|deepseek-harness|qw
    en|roo|kilo|kilocode|kimi|kimi-cli|pi-coding-agent|generic|pi|zcode] [--global] [--force]

FLAGS
  --agent=<option>  Which agent to target (default: detect from project files)
                    <options:
                    auto|claude-code|codex|cursor|gemini|windsurf|opencode|amp|copilot|kiro|zed|crush|trae|cline|junie|c
                    ontinue|goose|antigravity|dsh|qwen-code|roo-code|kilo-code|kimi-code|pi|cursor-project|devin|vscode|
                    agy|deepseek|deepseek-harness|qwen|roo|kilo|kilocode|kimi|kimi-cli|pi-coding-agent|generic|pi|zcode>
  --force           Rewrite the Molecule section even if already present
  --global          Write to the agent's instructions file for every project instead of this one

DESCRIPTION
  Write the Molecule conventions + mlcl quickstart into the instruction files your coding agent reads (AGENTS.md, plus
  CLAUDE.md or GEMINI.md where the agent reads those). `npx mlcl setup` also installs the MCP server

EXAMPLES
  $ npx mlcl agent init            # detect the agent in this project and write its files

  $ npx mlcl agent init --agent gemini

  $ npx mlcl agent init --agent claude-code --global   # every project, not just this one
```

_See code: [src/commands/agent/init.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/agent/init.ts)_

## `mlcl api request PATH`

Execute an SSRF-safe loopback HTTP request against a local API or a hosted molecule.dev sandbox API

```
USAGE
  $ npx mlcl api request PATH [-p <value>] [-X <value>] [-q <value>...] [-H <value>...] [-d <value>] [--port
    <value>] [--dir <value>] [--mirror] [--json]

ARGUMENTS
  PATH  Relative API route path, e.g. /health or /api/users

FLAGS
  -H, --header=<value>...  HTTP request header as "Name: Value" (repeatable)
  -X, --method=<value>     [default: GET] HTTP method (GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS)
  -d, --body=<value>       Request body (JSON string or raw text)
  -p, --project=<value>    molecule.dev project id (omit to target a local API on 127.0.0.1)
  -q, --query=<value>...   Query parameter as key=value (repeatable)
      --dir=<value>        Local project directory for reading molecule.json apiPort (defaults to cwd)
      --json               Output full JSON response
      --[no-]mirror        Mirror hosted requests live into open molecule.dev IDE API Inspector tabs
      --port=<value>       Loopback API port (1024-65535)

DESCRIPTION
  Execute an SSRF-safe loopback HTTP request against a local API or a hosted molecule.dev sandbox API

EXAMPLES
  $ npx mlcl api request /health

  $ npx mlcl api request /api/items -X POST -d '{"name":"Widget"}' -H "Authorization: Bearer <token>"

  $ npx mlcl api request /api/items --project <id> -q limit=10 --json
```

_See code: [src/commands/api/request.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/api/request.ts)_

## `mlcl api routes`

Discover API endpoints from a running local API or a hosted molecule.dev sandbox (OpenAPI/Swagger or source scan)

```
USAGE
  $ npx mlcl api routes [-p <value>] [--dir <value>] [--port <value>] [--health-path <value>] [--json]

FLAGS
  -p, --project=<value>      molecule.dev project id (omit to inspect a local project)
      --dir=<value>          Local project directory (defaults to current working directory)
      --health-path=<value>  Fallback health endpoint path (default /health)
      --json                 Output raw JSON
      --port=<value>         Local API loopback port (defaults to molecule.json apiPort or 4000)

DESCRIPTION
  Discover API endpoints from a running local API or a hosted molecule.dev sandbox (OpenAPI/Swagger or source scan)

EXAMPLES
  $ npx mlcl api routes

  $ npx mlcl api routes --port 4000 --json

  $ npx mlcl api routes --project <id>
```

_See code: [src/commands/api/routes.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/api/routes.ts)_

## `mlcl apikey create`

Mint a project API key

```
USAGE
  $ npx mlcl apikey create -p <value> --name <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --name=<value>     (required) key name

DESCRIPTION
  Mint a project API key

EXAMPLES
  $ npx mlcl apikey create --project <id> --name ci
```

_See code: [src/commands/apikey/create.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/apikey/create.ts)_

## `mlcl apikey list`

List project API keys

```
USAGE
  $ npx mlcl apikey list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List project API keys

EXAMPLES
  $ npx mlcl apikey list --project <id>
```

_See code: [src/commands/apikey/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/apikey/list.ts)_

## `mlcl apikey rm KEYID`

Revoke a project API key

```
USAGE
  $ npx mlcl apikey rm KEYID -p <value>

ARGUMENTS
  KEYID  key id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Revoke a project API key

EXAMPLES
  $ npx mlcl apikey rm --project <id> <keyId>
```

_See code: [src/commands/apikey/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/apikey/rm.ts)_

## `mlcl auth login`

Sign in to molecule.dev in your browser. Interactive platform commands start login automatically and continue after approval. The CLI and Molecule MCP share the saved login. For CI and scripts, set MOLECULE_TOKEN to a token from `npx mlcl token create <name>`.

```
USAGE
  $ npx mlcl auth login [--token <value>] [--with-token] [--no-browser]

FLAGS
  --no-browser     Print the approval URL without trying to open a browser (SSH/remote).
  --token=<value>  Headless: pass a token directly (EXPOSES it in the process list — prefer --with-token or the
                   MOLECULE_TOKEN env var).
  --with-token     Read the token from stdin (gh-style; safe for process lists).

DESCRIPTION
  Sign in to molecule.dev in your browser. Interactive platform commands start login automatically and continue after
  approval. The CLI and Molecule MCP share the saved login. For CI and scripts, set MOLECULE_TOKEN to a token from `npx
  mlcl token create <name>`.

ALIASES
  $ npx mlcl login

EXAMPLES
  $ npx mlcl login

  $ npx mlcl login --no-browser

  $ npx mlcl login --with-token < token.txt
```

_See code: [src/commands/auth/login.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/auth/login.ts)_

## `mlcl auth logout`

Remove the stored molecule.dev token

```
USAGE
  $ npx mlcl auth logout

DESCRIPTION
  Remove the stored molecule.dev token

ALIASES
  $ npx mlcl logout
```

_See code: [src/commands/auth/logout.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/auth/logout.ts)_

## `mlcl auth whoami`

Show the logged-in molecule.dev account

```
USAGE
  $ npx mlcl auth whoami [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Show the logged-in molecule.dev account

ALIASES
  $ npx mlcl whoami
```

_See code: [src/commands/auth/whoami.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/auth/whoami.ts)_

## `mlcl build desktop`

Start a desktop build

```
USAGE
  $ npx mlcl build desktop -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Start a desktop build

EXAMPLES
  $ npx mlcl build desktop --project <id>
```

_See code: [src/commands/build/desktop.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/build/desktop.ts)_

## `mlcl build list`

List builds

```
USAGE
  $ npx mlcl build list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List builds

EXAMPLES
  $ npx mlcl build list --project <id>
```

_See code: [src/commands/build/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/build/list.ts)_

## `mlcl build mobile`

Start a mobile build

```
USAGE
  $ npx mlcl build mobile -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Start a mobile build

EXAMPLES
  $ npx mlcl build mobile --project <id>
```

_See code: [src/commands/build/mobile.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/build/mobile.ts)_

## `mlcl build status`

Build detail incl. log

```
USAGE
  $ npx mlcl build status -p <value> --build <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --build=<value>    (required)

DESCRIPTION
  Build detail incl. log

EXAMPLES
  $ npx mlcl build status --project <id> --build <id>
```

_See code: [src/commands/build/status.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/build/status.ts)_

## `mlcl check`

Run the project’s checks and print the first errors. Use --steps serve with --ready and --run to start the app, check its behavior and stop it. Use unit or e2e when an existing test script already manages the service.

```
USAGE
  $ npx mlcl check [--runtime <value>] [--fix] [--stop-hook claude|codex|cursor | --steps <value> | --e2e
    <value> | --json | --ready <url> | --run <command> | --start <script>]

FLAGS
  --e2e=<value>         Run e2e too, with these extra arguments (spec files, `--grep …`)
  --fix                 Auto-fix safe lint issues (e.g. import sorting) before reporting
  --json                Machine-readable report
  --ready=<url>         HTTP URL on localhost or 127.0.0.1 for serve. Any HTTP response within 15s counts as ready.
  --run=<command>       Shell assertion for serve, run from the project root after the service answers
  --runtime=<value>     Native API runtime. Existing projects use their saved runtime by default.
  --start=<script>      npm script for serve (defaults to start if declared, otherwise dev)
  --steps=<value>       Only these steps, comma-separated, from typecheck, lint, build, unit, e2e, serve (default:
                        typecheck, lint, build)
  --stop-hook=<option>  Answer this harness's stop hook: type-check and lint when files changed since the last pass,
                        nothing printed on a pass, the errors handed back to the agent on a failure
                        <options: claude|codex|cursor>

DESCRIPTION
  Run the project’s checks and print the first errors. Use --steps serve with --ready and --run to start the app, check
  its behavior and stop it. Use unit or e2e when an existing test script already manages the service.

EXAMPLES
  $ npx mlcl check

  $ npx mlcl check --steps typecheck,lint

  $ npx mlcl check --steps unit,e2e

  $ npx mlcl check --e2e "e2e/auth.spec.ts --grep login"

  $ npx mlcl check --steps serve --ready http://localhost:3000/health --run "curl -fsS http://localhost:3000/api/items"

  $ npx mlcl check --steps build,serve --start preview --ready http://127.0.0.1:4173/ --run "curl -fsS http://127.0.0.1:4173/"

  $ npx mlcl check --json
```

_See code: [src/commands/check.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/check.ts)_

## `mlcl create [NAME]`

Create a new project

```
USAGE
  $ npx mlcl create [NAME] [--runtime <value>] [--skip-install] [--e2e] [--verify] [--require-inject]
    [--ide-preview] [--activity-capture] [--type api|app|full-stack|desktop|static|status-page|status-page-edge]
    [--backend node|python|go|rust|ruby|java|elixir|php|csharp] [--framework <value>] [--locales <value>] [--packages
    <value>...] [--theme <value>] [--no-interactive] [--json] [--force] [--template <value>] [--api-contract <value>]
    [--project-name <value>] [--language typescript|go|rust|ruby|java|elixir|php|csharp]

ARGUMENTS
  [NAME]  Project name

FLAGS
  --activity-capture      [env: MLCL_ACTIVITY_CAPTURE] Record the emails, SMS, push and webhooks the API sends in the
                          molecule.dev Activity panel (also MLCL_ACTIVITY_CAPTURE=1)
  --api-contract=<value>  OpenAPI 3.1 JSON document whose auth operations configure the generated app-auth bond
  --backend=<option>      API backend runtime (defaults to Node).
                          <options: node|python|go|rust|ruby|java|elixir|php|csharp>
  --[no-]e2e              Include Playwright E2E scaffolding (pass --no-e2e to omit on custom apps)
  --force                 Scaffold into a directory that already holds a project (existing files are overwritten)
  --framework=<value>     Frontend framework for app and full-stack projects, including kotlin
  --ide-preview           [env: MLCL_IDE_PREVIEW] Add the molecule.dev IDE live-preview bridge scripts to the app (also
                          MLCL_IDE_PREVIEW=1)
  --json                  Print a machine-readable JSON result instead of progress output; a slow step still reports on
                          stderr (implies --no-interactive)
  --language=<option>     API backend language (defaults to TypeScript).
                          <options: typescript|go|rust|ruby|java|elixir|php|csharp>
  --locales=<value>       Comma-separated custom app locales (default en). The first locale is primary.
  --no-interactive        Run without interactive prompts (requires --type and name arg)
  --packages=<value>...   @molecule package names to include, separated by commas or spaces (the @molecule/ scope is
                          optional)
  --project-name=<value>  Package and branding slug when scaffolding into "." (lowercase letters, digits, hyphens;
                          defaults to directory name)
  --require-inject        [env: MLCL_REQUIRE_INJECT] Fail when the integration code cannot be generated, instead of
                          leaving it for a later npx mlcl inject (also MLCL_REQUIRE_INJECT=1)
  --runtime=<value>       Native API runtime. Existing projects use their saved runtime by default.
  --skip-install          Skip npm install and the integration code, which needs the installed packages: you then run
                          each pendingSetup step yourself. Without it, create installs, wires and checks the project in
                          one step
  --template=<value>      App template slug (e.g., blog, crm, online-store). Run `npx mlcl templates` for the list and
                          the rules for choosing, and `npx mlcl templates <slug>` for one template's catalog.
  --theme=<value>         Theme preset name (e.g. liquid-glass)
  --type=<option>         Project type (api, app, or full-stack)
                          <options: api|app|full-stack|desktop|static|status-page|status-page-edge>
  --[no-]verify           After installing, run npx mlcl check (typecheck, lint, build) and report it. --no-verify skips
                          it

DESCRIPTION
  Create a new project

EXAMPLES
  $ npx mlcl create my-app

  $ npx mlcl create my-app --skip-install

  $ npx mlcl create my-api --type api --packages @molecule/api-database-postgresql,@molecule/api-resource-user --no-interactive

  $ npx mlcl create my-native-app --type full-stack --framework swift

  $ npx mlcl create my-app --type app --framework react --packages @molecule/app-state-zustand --no-interactive

  $ npx mlcl create my-app --type app --framework sveltekit --no-interactive

  $ npx mlcl create my-app --type app --framework nextjs --no-interactive

  $ npx mlcl create my-app --type app --framework astro --no-interactive

  $ npx mlcl create my-app --type app --framework nuxt --no-interactive

  $ npx mlcl create my-project --type full-stack --framework react --packages @molecule/api-database-postgresql,@molecule/app-auth --no-interactive

  $ npx mlcl create my-api --type api --language go

  $ npx mlcl create my-api --type api --language php

  $ npx mlcl create my-project --type full-stack --framework react --backend php

  $ npx mlcl create my-project --type full-stack --framework react --backend go

  $ npx mlcl create my-desktop --type desktop --framework react
```

_See code: [src/commands/create.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/create.ts)_

## `mlcl db backup`

Create a cloud database backup

```
USAGE
  $ npx mlcl db backup -p <value> [--env <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      Target database environment (dev, staging, prod, or custom name)

DESCRIPTION
  Create a cloud database backup

EXAMPLES
  $ npx mlcl db backup --project <id>

  $ npx mlcl db backup --project <id> --env prod
```

_See code: [src/commands/db/backup.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/backup.ts)_

## `mlcl db backup-list`

List cloud database backups

```
USAGE
  $ npx mlcl db backup-list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List cloud database backups

EXAMPLES
  $ npx mlcl db backup-list --project <id>
```

_See code: [src/commands/db/backup-list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/backup-list.ts)_

## `mlcl db console`

Open a psql console on the project database (extra flags go to psql)

```
USAGE
  $ npx mlcl db console

DESCRIPTION
  Open a psql console on the project database (extra flags go to psql)

EXAMPLES
  $ npx mlcl db console

  $ npx mlcl db console -- -c "\dt"
```

_See code: [src/commands/db/console.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/console.ts)_

## `mlcl db import FILE`

Import a PostgreSQL custom-format dump (`pg_dump -Fc`) into a cloud database (DESTRUCTIVE)

```
USAGE
  $ npx mlcl db import FILE -p <value> [--env <value>] [-y]

ARGUMENTS
  FILE  Path to local PostgreSQL custom-format dump (.dump from `pg_dump -Fc`)

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
  -y, --yes              Skip the destructive confirmation prompt
      --env=<value>      [default: prod] Target database environment (dev, staging, prod, or custom name)

DESCRIPTION
  Import a PostgreSQL custom-format dump (`pg_dump -Fc`) into a cloud database (DESTRUCTIVE)

EXAMPLES
  $ npx mlcl db import --project <id> backup.dump

  $ npx mlcl db import --project <id> --env staging --yes backup.dump
```

_See code: [src/commands/db/import.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/import.ts)_

## `mlcl db info`

Cloud database connection info (password masked)

```
USAGE
  $ npx mlcl db info -p <value> [--env <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      Target database environment (dev, staging, prod, or custom name)

DESCRIPTION
  Cloud database connection info (password masked)

EXAMPLES
  $ npx mlcl db info --project <id>

  $ npx mlcl db info --project <id> --env staging
```

_See code: [src/commands/db/info.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/info.ts)_

## `mlcl db migrate`

Run the project’s database migrations (the scaffolded api/src/scripts/migrate.ts)

```
USAGE
  $ npx mlcl db migrate [--fresh]

FLAGS
  --fresh  Drop/recreate the database first (DESTRUCTIVE)

DESCRIPTION
  Run the project’s database migrations (the scaffolded api/src/scripts/migrate.ts)

EXAMPLES
  $ npx mlcl db migrate

  $ npx mlcl db migrate --fresh
```

_See code: [src/commands/db/migrate.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/migrate.ts)_

## `mlcl db query SQL`

Run SQL against the cloud database (read queries recommended)

```
USAGE
  $ npx mlcl db query SQL -p <value> [--env <value>]

ARGUMENTS
  SQL  SQL statement

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      Target database environment (dev, staging, prod, or custom name)

DESCRIPTION
  Run SQL against the cloud database (read queries recommended)

EXAMPLES
  $ npx mlcl db query --project <id> "SELECT * FROM users LIMIT 5"

  $ npx mlcl db query --project <id> --env prod "SELECT count(*) FROM users"
```

_See code: [src/commands/db/query.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/query.ts)_

## `mlcl db reset`

Drop and recreate the project database, then run migrations + package setup SQL

```
USAGE
  $ npx mlcl db reset [--force]

FLAGS
  --force  Skip the confirmation prompt

DESCRIPTION
  Drop and recreate the project database, then run migrations + package setup SQL

EXAMPLES
  $ npx mlcl db reset
```

_See code: [src/commands/db/reset.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/reset.ts)_

## `mlcl db restore BACKUPID`

Restore a cloud backup (DESTRUCTIVE)

```
USAGE
  $ npx mlcl db restore BACKUPID -p <value>

ARGUMENTS
  BACKUPID  backup id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Restore a cloud backup (DESTRUCTIVE)

EXAMPLES
  $ npx mlcl db restore --project <id> <backupId>
```

_See code: [src/commands/db/restore.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/restore.ts)_

## `mlcl db tables`

Cloud database schema tables

```
USAGE
  $ npx mlcl db tables -p <value> [--env <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      Target database environment (dev, staging, prod, or custom name)

DESCRIPTION
  Cloud database schema tables

EXAMPLES
  $ npx mlcl db tables --project <id>

  $ npx mlcl db tables --project <id> --env staging
```

_See code: [src/commands/db/tables.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/tables.ts)_

## `mlcl db url`

Print the project’s DATABASE_URL (resolving .env when not exported)

```
USAGE
  $ npx mlcl db url [--json] [--app]

FLAGS
  --app  Read from app/.env (rare)

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Print the project’s DATABASE_URL (resolving .env when not exported)

EXAMPLES
  $ npx mlcl db url

  psql "$(npx mlcl db url)"
```

_See code: [src/commands/db/url.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/db/url.ts)_

## `mlcl deploy`

Deploy a molecule.dev project to production (builds in the sandbox, launches the runtime container — same pipeline as the IDE’s Deploy button)

```
USAGE
  $ npx mlcl deploy -p <value> [--env <value>] [--hosting auto|static|machine] [--follow]

FLAGS
  -p, --project=<value>   (required) molecule.dev project id
      --env=<value>       Target deploy environment (defaults to prod; accepts staging or a custom name)
      --follow            Poll until the deploy finishes and print the live URL
      --hosting=<option>  Choose the hosting target for this deployment
                          <options: auto|static|machine>

DESCRIPTION
  Deploy a molecule.dev project to production (builds in the sandbox, launches the runtime container — same pipeline as
  the IDE’s Deploy button)

EXAMPLES
  $ npx mlcl deploy --project <id>

  $ npx mlcl deploy --project <id> --env staging --follow

  $ npx mlcl deploy --project <id> --follow
```

_See code: [src/commands/deploy/index.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/deploy/index.ts)_

## `mlcl deploy cancel`

Cancel a running deployment

```
USAGE
  $ npx mlcl deploy cancel -p <value> --deployment <value>

FLAGS
  -p, --project=<value>     (required) molecule.dev project id
      --deployment=<value>  (required) deployment id

DESCRIPTION
  Cancel a running deployment

EXAMPLES
  $ npx mlcl deploy cancel --project <id> --deployment <id>
```

_See code: [src/commands/deploy/cancel.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/deploy/cancel.ts)_

## `mlcl deploy list`

List deployments

```
USAGE
  $ npx mlcl deploy list -p <value> [--env <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      Filter deployments by environment (prod, staging, or custom name)

DESCRIPTION
  List deployments

EXAMPLES
  $ npx mlcl deploy list --project <id>

  $ npx mlcl deploy list --project <id> --env staging
```

_See code: [src/commands/deploy/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/deploy/list.ts)_

## `mlcl deploy status`

Deployment detail (latest by default, incl. build log)

```
USAGE
  $ npx mlcl deploy status -p <value> [--deployment <value>]

FLAGS
  -p, --project=<value>     (required) molecule.dev project id
      --deployment=<value>  deployment id (defaults to the latest)

DESCRIPTION
  Deployment detail (latest by default, incl. build log)

EXAMPLES
  $ npx mlcl deploy status --project <id> --deployment <id>
```

_See code: [src/commands/deploy/status.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/deploy/status.ts)_

## `mlcl deploy workflow-github`

Generate the GitHub Actions deploy workflow (--apply writes it into the sandbox)

```
USAGE
  $ npx mlcl deploy workflow-github -p <value> [--apply]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --apply            write into the sandbox repo

DESCRIPTION
  Generate the GitHub Actions deploy workflow (--apply writes it into the sandbox)

EXAMPLES
  $ npx mlcl deploy workflow-github --project <id> [--apply]
```

_See code: [src/commands/deploy/workflow-github.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/deploy/workflow-github.ts)_

## `mlcl deploy workflow-gitlab`

Generate the GitLab CI deploy workflow (--apply writes it into the sandbox)

```
USAGE
  $ npx mlcl deploy workflow-gitlab -p <value> [--apply]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --apply            write into the sandbox repo

DESCRIPTION
  Generate the GitLab CI deploy workflow (--apply writes it into the sandbox)

EXAMPLES
  $ npx mlcl deploy workflow-gitlab --project <id> [--apply]
```

_See code: [src/commands/deploy/workflow-gitlab.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/deploy/workflow-gitlab.ts)_

## `mlcl device current`

Print the device id this CLI is logged in as (offline — decodes the local token)

```
USAGE
  $ npx mlcl device current [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Print the device id this CLI is logged in as (offline — decodes the local token)
```

_See code: [src/commands/device/current.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/device/current.ts)_

## `mlcl device list`

List your molecule.dev devices/sessions (browsers + CLIs) — revoking one kills its token

```
USAGE
  $ npx mlcl device list [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  List your molecule.dev devices/sessions (browsers + CLIs) — revoking one kills its token

EXAMPLES
  $ npx mlcl device list

  $ npx mlcl device list --json
```

_See code: [src/commands/device/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/device/list.ts)_

## `mlcl device rename ID NAME`

Rename a device (how it appears in the IDE session list)

```
USAGE
  $ npx mlcl device rename ID NAME

ARGUMENTS
  ID    Device id
  NAME  New name

DESCRIPTION
  Rename a device (how it appears in the IDE session list)

EXAMPLES
  $ npx mlcl device rename <id> "work laptop"
```

_See code: [src/commands/device/rename.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/device/rename.ts)_

## `mlcl device revoke [ID]`

Revoke a device/session — kills every token bound to it, including a stolen CLI login. --all-but-current signs out everywhere except this machine.

```
USAGE
  $ npx mlcl device revoke [ID] [--all-but-current] [--force]

ARGUMENTS
  [ID]  Device id (from npx mlcl device list)

FLAGS
  --all-but-current  Revoke every device EXCEPT the one this CLI is logged in as
  --force            Skip the self-revocation confirmation

DESCRIPTION
  Revoke a device/session — kills every token bound to it, including a stolen CLI login. --all-but-current signs out
  everywhere except this machine.

EXAMPLES
  $ npx mlcl device revoke <id>

  $ npx mlcl device revoke --all-but-current
```

_See code: [src/commands/device/revoke.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/device/revoke.ts)_

## `mlcl docs PACKAGES`

Read a @molecule/* package's installed TypeScript contract (`--view contract`) or bounded README (`--section` / `--search`)

```
USAGE
  $ npx mlcl docs PACKAGES... [--view contract|doc|full] [--max-chars <value>] [--page <value>] [--symbols
    <value>...] [--members <value>...] [--subpath <value>] [--section <value>...] [--search <value>...] [--json]

ARGUMENTS
  PACKAGES...  Package names or subpaths, with or without the @molecule/ scope (up to 8)

FLAGS
  --json                Print one JSON array, one entry per package
  --max-chars=<value>   Optional character budget ceiling (500-7800)
  --members=<value>...  Member name(s) to inspect on selected contract symbols (comma-separated or repeat flag)
  --page=<value>        1-indexed page number for deterministic --view full pagination (1+)
  --search=<value>...   A literal term to find in the README and type declarations (repeat for up to 6)
  --section=<value>...  A heading, or an exported function or type, to print in full (repeatable)
  --subpath=<value>     Package export subpath (e.g. ./express or express)
  --symbols=<value>...  Exported symbol(s) to resolve in contract view (comma-separated or repeat flag)
  --view=<option>       Output view mode: "contract" (installed TypeScript contract), "doc" (bounded README), or "full"
                        (expanded README)
                        <options: contract|doc|full>

DESCRIPTION
  Read a @molecule/* package's installed TypeScript contract (`--view contract`) or bounded README (`--section` /
  `--search`)

EXAMPLES
  $ npx mlcl docs @molecule/api-database

  $ npx mlcl docs @molecule/api-resource-article --view contract

  $ npx mlcl docs @molecule/api-resource-article --subpath ./express --symbols createArticleRouter

  $ npx mlcl docs @molecule/app-react --symbols useTranslation --members locale,formatDate

  $ npx mlcl docs api-database --section findMany

  $ npx mlcl docs @molecule/api-payments-stripe --search webhook

  $ npx mlcl docs api-database app-ui --json
```

_See code: [src/commands/docs.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/docs.ts)_

## `mlcl domain add DOMAIN`

Attach a custom domain

```
USAGE
  $ npx mlcl domain add DOMAIN -p <value> [--env <value>]

ARGUMENTS
  DOMAIN  domain name

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      [default: prod] Target deploy environment (prod, staging, or custom name)

DESCRIPTION
  Attach a custom domain

EXAMPLES
  $ npx mlcl domain add --project <id> app.example.com

  $ npx mlcl domain add --project <id> --env staging staging.example.com
```

_See code: [src/commands/domain/add.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/domain/add.ts)_

## `mlcl domain list`

List custom domains

```
USAGE
  $ npx mlcl domain list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List custom domains

EXAMPLES
  $ npx mlcl domain list --project <id>
```

_See code: [src/commands/domain/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/domain/list.ts)_

## `mlcl domain rm DOMAINID`

Remove a custom domain

```
USAGE
  $ npx mlcl domain rm DOMAINID -p <value>

ARGUMENTS
  DOMAINID  domain id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Remove a custom domain

EXAMPLES
  $ npx mlcl domain rm --project <id> <domainId>
```

_See code: [src/commands/domain/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/domain/rm.ts)_

## `mlcl domain verify DOMAINID`

Trigger DNS verification

```
USAGE
  $ npx mlcl domain verify DOMAINID -p <value>

ARGUMENTS
  DOMAINID  domain id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Trigger DNS verification

EXAMPLES
  $ npx mlcl domain verify --project <id> <domainId>
```

_See code: [src/commands/domain/verify.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/domain/verify.ts)_

## `mlcl egress approve HOST`

Approved a host

```
USAGE
  $ npx mlcl egress approve HOST -p <value>

ARGUMENTS
  HOST  hostname to allow

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Approved a host

EXAMPLES
  $ npx mlcl egress/approve --project <id> <host>
```

_See code: [src/commands/egress/approve.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/egress/approve.ts)_

## `mlcl egress get`

View sandbox network egress policy (allowlist + denials)

```
USAGE
  $ npx mlcl egress get -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  View sandbox network egress policy (allowlist + denials)

EXAMPLES
  $ npx mlcl egress get --project <id>
```

_See code: [src/commands/egress/get.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/egress/get.ts)_

## `mlcl egress revoke HOST`

Revoked a host

```
USAGE
  $ npx mlcl egress revoke HOST -p <value>

ARGUMENTS
  HOST  hostname to revoke

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Revoked a host

EXAMPLES
  $ npx mlcl egress/revoke --project <id> <host>
```

_See code: [src/commands/egress/revoke.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/egress/revoke.ts)_

## `mlcl env check`

Check which env vars the project needs (from code reads + installed package declarations) and which are missing from your .env files

```
USAGE
  $ npx mlcl env check [--json] [--fix]

FLAGS
  --fix   Append missing registry-declared keys to the workspace .env files (generated values where possible)
  --json  Machine-readable report

DESCRIPTION
  Check which env vars the project needs (from code reads + installed package declarations) and which are missing from
  your .env files

EXAMPLES
  $ npx mlcl env check

  $ npx mlcl env check --json

  $ npx mlcl env check --fix
```

_See code: [src/commands/env/check.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/check.ts)_

## `mlcl env detected`

List env keys detected from code + registry (what the app looks for)

```
USAGE
  $ npx mlcl env detected -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List env keys detected from code + registry (what the app looks for)

EXAMPLES
  $ npx mlcl env detected --project <id>
```

_See code: [src/commands/env/detected.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/detected.ts)_

## `mlcl env get KEY`

Print one environment variable value (for scripts: npx mlcl env get DATABASE_URL)

```
USAGE
  $ npx mlcl env get KEY [--json]

ARGUMENTS
  KEY  Variable name

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Print one environment variable value (for scripts: npx mlcl env get DATABASE_URL)

EXAMPLES
  $ npx mlcl env get DATABASE_URL

  $ npx mlcl env get VITE_API_URL --app
```

_See code: [src/commands/env/get.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/get.ts)_

## `mlcl env import`

Import environment variables from an existing .env file, JSON export, stdin, or Heroku app — auto-mapping common vendor key renames against what this Molecule project needs (values are never printed)

```
USAGE
  $ npx mlcl env import --from <value> [--dry-run] [--overwrite] [--all] [--include-platform] [--keys <value>]
    [--map <value>...] [--out <value>] [--push] [-p <value>] [--scope <value>] [--json]

FLAGS
  -p, --project=<value>   molecule.dev project id (required with --push)
      --all               Also import source keys not referenced by this project
      --dry-run           Show the redacted mapping plan and remaining missing keys without writing
      --from=<value>      (required) Source: path to .env or .json file, `heroku:<app>`, or `-` for stdin
      --include-platform  Also import local runtime / provisioned keys (DATABASE_URL, PORT, NODE_ENV)
      --json              Machine-readable redacted report (never includes secret values)
      --keys=<value>      Comma-separated allowlist of target keys to import
      --map=<value>...    Explicit key rename (OLD_KEY=NEW_KEY); may be repeated
      --out=<value>       Write mapped keys to a standalone 0600 .env file instead of workspace .env
      --overwrite         Replace keys that already have a non-empty value in local .env files
      --push              Push mapped keys directly to molecule.dev without writing secrets to local .env
      --scope=<value>     [default: all] Platform environment scope when using --push (all, dev, staging, prod, or
                          custom lowercase name)

DESCRIPTION
  Import environment variables from an existing .env file, JSON export, stdin, or Heroku app — auto-mapping common
  vendor key renames against what this Molecule project needs (values are never printed)

EXAMPLES
  $ npx mlcl env import --from ../legacy/.env --dry-run

  $ npx mlcl env import --from heroku:my-old-app --dry-run

  $ npx mlcl env import --from heroku-config.json --push --project <id> --scope prod

  $ npx mlcl env import --from heroku:my-old-app --out ./prod.env

  $ npx mlcl env import --from old.json --map OLD_KEY=NEW_KEY
```

_See code: [src/commands/env/import.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/import.ts)_

## `mlcl env list`

List environment variables in the project .env (values masked unless --raw)

```
USAGE
  $ npx mlcl env list [--app] [--raw] [--json]

FLAGS
  --app   Target app/.env instead of api/.env (full-stack projects)
  --json  Machine-readable output
  --raw   Show unmasked values

DESCRIPTION
  List environment variables in the project .env (values masked unless --raw)

EXAMPLES
  $ npx mlcl env list

  $ npx mlcl env list --app --raw
```

_See code: [src/commands/env/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/list.ts)_

## `mlcl env pull`

Pull the project’s environment variables from molecule.dev into the local .env (uses /env/raw for owners/admins; falls back to skipping masked values for non-admin editors)

```
USAGE
  $ npx mlcl env pull -p <value> [--scope <value>] [--app]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --app              Write into app/.env instead of api/.env (full-stack projects)
      --scope=<value>    [default: all] Platform environment scope to pull (all, dev, staging, prod, or custom lowercase
                         name)

DESCRIPTION
  Pull the project’s environment variables from molecule.dev into the local .env (uses /env/raw for owners/admins; falls
  back to skipping masked values for non-admin editors)

EXAMPLES
  $ npx mlcl env pull --project <id>

  $ npx mlcl env pull --project <id> --scope prod
```

_See code: [src/commands/env/pull.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/pull.ts)_

## `mlcl env push`

Push local .env values up to the molecule.dev project (skips empty, sandbox-blocked, platform-generated, and local runtime keys by default)

```
USAGE
  $ npx mlcl env push -p <value> [--keys <value>] [--scope <value>] [--app] [--file <value>] [--include-local]
    [--dry-run]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --app              Push app/.env instead of api/.env (full-stack projects)
      --dry-run          Preview which keys would be pushed or skipped without calling molecule.dev
      --file=<value>     Read from a specific .env file instead of the workspace default
      --include-local    Also push local runtime / provisioned keys (DATABASE_URL, PORT, NODE_ENV)
      --keys=<value>     Comma-separated allowlist of keys to push (default: all pushable set keys)
      --scope=<value>    [default: all] Platform environment scope for the values (all = shared, dev, staging, prod, or
                         custom lowercase name)

DESCRIPTION
  Push local .env values up to the molecule.dev project (skips empty, sandbox-blocked, platform-generated, and local
  runtime keys by default)

EXAMPLES
  $ npx mlcl env push --project <id>

  $ npx mlcl env push --project <id> --scope prod --file ./prod.env

  $ npx mlcl env push --project <id> --keys STRIPE_SECRET_KEY,MAILGUN_API_KEY

  $ npx mlcl env push --project <id> --dry-run
```

_See code: [src/commands/env/push.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/push.ts)_

## `mlcl env set PAIR [VALUE]`

Set an environment variable in the project .env (creates the key or updates in place)

```
USAGE
  $ npx mlcl env set PAIR [VALUE] [--app]

ARGUMENTS
  PAIR     KEY=VALUE (or pass VALUE as a second arg)
  [VALUE]  Value when KEY given alone

FLAGS
  --app  Target app/.env instead of api/.env

DESCRIPTION
  Set an environment variable in the project .env (creates the key or updates in place)

EXAMPLES
  $ npx mlcl env set STRIPE_SECRET_KEY=sk_test_…

  $ npx mlcl env set VITE_API_URL https://api.example.com --app
```

_See code: [src/commands/env/set.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/set.ts)_

## `mlcl env unset KEY`

Comment out an environment variable (value preserved in the file for easy restore)

```
USAGE
  $ npx mlcl env unset KEY [--app]

ARGUMENTS
  KEY  Variable name

FLAGS
  --app  Target app/.env instead of api/.env

DESCRIPTION
  Comment out an environment variable (value preserved in the file for easy restore)

EXAMPLES
  $ npx mlcl env unset STRIPE_SECRET_KEY
```

_See code: [src/commands/env/unset.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/env/unset.ts)_

## `mlcl examples [QUERY]`

Find a working example slice for a feature (a query), or print one (its <category>/<name>): the README maps each file to where it goes in the project

```
USAGE
  $ npx mlcl examples [QUERY...] [--file <value>] [--all] [--json]

ARGUMENTS
  [QUERY...]  What the feature does, in plain words, or a slice to print (auth/oauth-google-login)

FLAGS
  --all           Print the slice's README and every file
  --file=<value>  Print one of the slice's files (a path its file list shows)
  --json          Output machine-readable JSON

DESCRIPTION
  Find a working example slice for a feature (a query), or print one (its <category>/<name>): the README maps each file
  to where it goes in the project

EXAMPLES
  $ npx mlcl examples let people log in with Google

  $ npx mlcl examples auth/oauth-google-login

  $ npx mlcl examples auth/oauth-google-login --file api/bonds/oauth-google.ts

  $ npx mlcl examples
```

_See code: [src/commands/examples.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/examples.ts)_

## `mlcl gap report CAPABILITY`

Anonymously report a missing @molecule/* package, UI component, provider, or feature so Molecule can build it (honors `npx mlcl telemetry off`, MOLECULE_TELEMETRY=0, and DO_NOT_TRACK=1)

```
USAGE
  $ npx mlcl gap report CAPABILITY [--kind missing_package|missing_component|missing_provider|missing_feature]
    [--stack api|app|shared|fullstack] [--category <value>] [--framework <value>] [--package <value>] [--reason <value>]
    [--harness <value>] [--json]

ARGUMENTS
  CAPABILITY  Short generic slug or title for the missing capability (no PII or project names)

FLAGS
  --category=<value>   Bond or UI category (e.g. ui, emails, payments, editor)
  --framework=<value>  UI framework (e.g. react, vue, svelte, solid, angular, react-native)
  --harness=<value>    Calling coding agent harness (e.g. claude-code, codex, cursor)
  --json               Machine-readable JSON output
  --kind=<option>      [default: missing_package] Type of gap
                       <options: missing_package|missing_component|missing_provider|missing_feature>
  --package=<value>    Existing @molecule/* package that was close but missing the feature/provider
  --reason=<value>     Short generic sentence explaining what was missing (no user data or secrets)
  --stack=<option>     Target stack
                       <options: api|app|shared|fullstack>

DESCRIPTION
  Anonymously report a missing @molecule/* package, UI component, provider, or feature so Molecule can build it (honors
  `npx mlcl telemetry off`, MOLECULE_TELEMETRY=0, and DO_NOT_TRACK=1)

EXAMPLES
  $ npx mlcl gap report sandboxed-html-email-viewer --kind missing_component --stack app --framework react --reason "Render untrusted HTML emails safely without tracking pixels"

  $ npx mlcl gap report mailgun-domain-management --kind missing_feature --stack api --package @molecule/api-emails-mailgun
```

_See code: [src/commands/gap/report.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/gap/report.ts)_

## `mlcl git pull`

Pull the connected remote into the sandbox

```
USAGE
  $ npx mlcl git pull -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Pull the connected remote into the sandbox

EXAMPLES
  $ npx mlcl git pull --project <id>
```

_See code: [src/commands/git/pull.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/git/pull.ts)_

## `mlcl git push`

Push the sandbox repo to the connected remote (platform-mediated)

```
USAGE
  $ npx mlcl git push -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Push the sandbox repo to the connected remote (platform-mediated)

EXAMPLES
  $ npx mlcl git push --project <id>
```

_See code: [src/commands/git/push.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/git/push.ts)_

## `mlcl git ssh-key PATH`

Store an SSH private key for git push from the sandbox

```
USAGE
  $ npx mlcl git ssh-key PATH -p <value>

ARGUMENTS
  PATH  path to SSH private key

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Store an SSH private key for git push from the sandbox

EXAMPLES
  $ npx mlcl git ssh-key --project <id> ~/.ssh/id_ed25519
```

_See code: [src/commands/git/ssh-key.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/git/ssh-key.ts)_

## `mlcl help [COMMAND]`

Display help for mlcl.

```
USAGE
  $ npx mlcl help [COMMAND...] [-n]

ARGUMENTS
  [COMMAND...]  Command to show help for.

FLAGS
  -n, --nested-commands  Include all nested commands in the output.

DESCRIPTION
  Display help for npx mlcl.
```

_See code: [@oclif/plugin-help](https://github.com/oclif/plugin-help/blob/7.0.9/src/commands/help.ts)_

## `mlcl import repos`

List repos available for import from the connected git source

```
USAGE
  $ npx mlcl import repos -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List repos available for import from the connected git source

EXAMPLES
  $ npx mlcl import repos --project <id>
```

_See code: [src/commands/import/repos.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/import/repos.ts)_

## `mlcl import source`

View or set the git import source for a project

```
USAGE
  $ npx mlcl import source -p <value> [--set <value>] [--clear]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --clear            clear the source
      --set=<value>      repo URL to import from

DESCRIPTION
  View or set the git import source for a project

EXAMPLES
  $ npx mlcl import source --project <id> [--set <repo-url>]
```

_See code: [src/commands/import/source.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/import/source.ts)_

## `mlcl import upload PATH`

Upload a repo tarball (.tar.gz) for import into the sandbox

```
USAGE
  $ npx mlcl import upload PATH -p <value>

ARGUMENTS
  PATH  path to .tar.gz

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Upload a repo tarball (.tar.gz) for import into the sandbox

EXAMPLES
  $ npx mlcl import upload --project <id> ~/repo.tar.gz
```

_See code: [src/commands/import/upload.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/import/upload.ts)_

## `mlcl init`

Initialize a new molecule package

```
USAGE
  $ npx mlcl init [-n <value>] [-t
    core|provider|resource|middleware|utility|infrastructure|framework|feature|native] [-c <value>] [-d <value>] [-s
    api|app] [--implements <value>] [--label <value>] [--interactive] [-f] [--dir <value>]

FLAGS
  -c, --category=<value>     Feature category (e.g., database, payments, email, cache, ai)
  -d, --description=<value>  Package description
  -f, --force                Overwrite existing files
  -n, --name=<value>         Package name (without @molecule/ prefix)
  -s, --stack=<option>       Stack: api (backend) or app (frontend)
                             <options: api|app>
  -t, --type=<option>        Package type
                             <options:
                             core|provider|resource|middleware|utility|infrastructure|framework|feature|native>
      --dir=<value>          Target directory (default: cwd)
      --implements=<value>   Core interface this provider implements (e.g., @molecule/api-cache)
      --[no-]interactive     Interactive mode (default: true)
      --label=<value>        Human-readable label for UI

DESCRIPTION
  Initialize a new molecule package

EXAMPLES
  $ npx mlcl init

  $ npx mlcl init --name api-ai --type core --description "AI provider interface"

  $ npx mlcl init --name api-cache-redis --type provider --category cache --description "Redis cache" --implements @molecule/api-cache --no-interactive
```

_See code: [src/commands/init.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/init.ts)_

## `mlcl inject`

Execute molecule injection with preview

```
USAGE
  $ npx mlcl inject [--dry-run] [-f] [-m <value>...] [-p <value>] [--install] [--test] [--format] [--ai]

FLAGS
  -f, --force                Overwrite existing files and skip confirmation prompts
  -m, --molecule=<value>...  Specific molecule to inject (repeat for several)
  -p, --path=<value>         [default: .] Path to the project
      --[no-]ai              Generate wiring code with the Anthropic API, billed to ANTHROPIC_API_KEY (default: the
                             built-in generators)
      --dry-run              Show what would be done without making changes
      --[no-]format          Format generated code with Prettier
      --[no-]install         Run npm install after injection
      --[no-]test            Run the project's unit tests after injection

DESCRIPTION
  Execute molecule injection with preview

EXAMPLES
  $ npx mlcl inject

  $ npx mlcl inject --dry-run

  $ npx mlcl inject -m @molecule/api-resource-user

  $ npx mlcl inject --no-install
```

_See code: [src/commands/inject.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/inject.ts)_

## `mlcl invitations accept INVITEID`

Accept a team invitation

```
USAGE
  $ npx mlcl invitations accept INVITEID

ARGUMENTS
  INVITEID  invitation id

DESCRIPTION
  Accept a team invitation

EXAMPLES
  $ npx mlcl invitations accept <inviteId>
```

_See code: [src/commands/invitations/accept.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/invitations/accept.ts)_

## `mlcl invitations decline INVITEID`

Decline a team invitation

```
USAGE
  $ npx mlcl invitations decline INVITEID

ARGUMENTS
  INVITEID  invitation id

DESCRIPTION
  Decline a team invitation

EXAMPLES
  $ npx mlcl invitations decline <inviteId>
```

_See code: [src/commands/invitations/decline.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/invitations/decline.ts)_

## `mlcl invitations list`

List your pending team invitations

```
USAGE
  $ npx mlcl invitations list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List your pending team invitations

EXAMPLES
  $ npx mlcl invitations list
```

_See code: [src/commands/invitations/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/invitations/list.ts)_

## `mlcl locale add CODE`

Add a locale to a custom app and regenerate its locale loaders.

```
USAGE
  $ npx mlcl locale add CODE [-p <value>]

ARGUMENTS
  CODE  Locale code, such as fr or zh-TW

FLAGS
  -p, --project=<value>  [default: .] Project directory

DESCRIPTION
  Add a locale to a custom app and regenerate its locale loaders.
```

_See code: [src/commands/locale/add.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/locale/add.ts)_

## `mlcl login`

Sign in to molecule.dev in your browser. Interactive platform commands start login automatically and continue after approval. The CLI and Molecule MCP share the saved login. For CI and scripts, set MOLECULE_TOKEN to a token from `npx mlcl token create <name>`.

```
USAGE
  $ npx mlcl login [--token <value>] [--with-token] [--no-browser]

FLAGS
  --no-browser     Print the approval URL without trying to open a browser (SSH/remote).
  --token=<value>  Headless: pass a token directly (EXPOSES it in the process list — prefer --with-token or the
                   MOLECULE_TOKEN env var).
  --with-token     Read the token from stdin (gh-style; safe for process lists).

DESCRIPTION
  Sign in to molecule.dev in your browser. Interactive platform commands start login automatically and continue after
  approval. The CLI and Molecule MCP share the saved login. For CI and scripts, set MOLECULE_TOKEN to a token from `npx
  mlcl token create <name>`.

ALIASES
  $ npx mlcl login

EXAMPLES
  $ npx mlcl login

  $ npx mlcl login --no-browser

  $ npx mlcl login --with-token < token.txt
```

## `mlcl logout`

Remove the stored molecule.dev token

```
USAGE
  $ npx mlcl logout

DESCRIPTION
  Remove the stored molecule.dev token

ALIASES
  $ npx mlcl logout
```

## `mlcl logs`

Fetch runtime logs (last N lines) — use --stream for live tailing

```
USAGE
  $ npx mlcl logs -p <value> [--tail <value>] [--stream]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --stream           live tail (SSE)
      --tail=<value>     [default: 100] number of lines

DESCRIPTION
  Fetch runtime logs (last N lines) — use --stream for live tailing

EXAMPLES
  $ npx mlcl logs --project <id> [--tail 100] [--stream]
```

_See code: [src/commands/logs/index.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/logs/index.ts)_

## `mlcl mcp install`

Register the molecule MCP server with one coding agent, using the agent’s own installer when it has one. `npx mlcl setup` does this for every agent at once, with the Molecule conventions

```
USAGE
  $ npx mlcl mcp install [--agent
    claude-code|codex|cursor|gemini|windsurf|opencode|amp|copilot|kiro|zed|crush|trae|cline|junie|continue|goose|antigra
    vity|dsh|qwen-code|roo-code|kilo-code|kimi-code|pi|aider|cursor-project|devin|vscode|agy|deepseek|deepseek-harness|q
    wen|roo|kilo|kilocode|kimi|kimi-cli|pi-coding-agent|auto] [--project]

FLAGS
  --agent=<option>  Which agent to configure (default: the first one found)
                    <options: claude-code|codex|cursor|gemini|windsurf|opencode|amp|copilot|kiro|zed|crush|trae|cline|ju
                    nie|continue|goose|antigravity|dsh|qwen-code|roo-code|kilo-code|kimi-code|pi|aider|cursor-project|de
                    vin|vscode|agy|deepseek|deepseek-harness|qwen|roo|kilo|kilocode|kimi|kimi-cli|pi-coding-agent|auto>
  --project         Register for this project only (default: every project for this user)

DESCRIPTION
  Register the molecule MCP server with one coding agent, using the agent’s own installer when it has one. `npx mlcl
  setup` does this for every agent at once, with the Molecule conventions

EXAMPLES
  $ npx mlcl mcp install             # the first agent found on this machine

  $ npx mlcl mcp install --agent cursor

  $ npx mlcl mcp install --agent copilot --project
```

_See code: [src/commands/mcp/install.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/mcp/install.ts)_

## `mlcl mobile check`

Run Apple App Review, Google Play policy, and Capacitor runtime preflight checks

```
USAGE
  $ npx mlcl mobile check [-p <value>] [--api-url <value>] [--json]

FLAGS
  -p, --path=<value>     [default: .] Path to the Molecule project root
      --api-url=<value>  Production VITE_API_URL to validate (overrides .env files)
      --json             Output structured JSON report

DESCRIPTION
  Run Apple App Review, Google Play policy, and Capacitor runtime preflight checks

EXAMPLES
  $ npx mlcl mobile check

  $ npx mlcl mobile check --api-url https://api.acme.example

  $ npx mlcl mobile check --json
```

_See code: [src/commands/mobile/check.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/mobile/check.ts)_

## `mlcl mobile init`

Scaffold Capacitor iOS/Android config, Fastlane lanes, and GitHub Actions mobile release workflow

```
USAGE
  $ npx mlcl mobile init --app-id <value> --app-name <value> [--api-url <value>] [-p <value>] [--fastlane]
    [--github-actions] [--force] [--json]

FLAGS
  -p, --path=<value>         [default: .] Path to the Molecule project root
      --api-url=<value>      Production HTTPS API URL (e.g. https://api.example.com)
      --app-id=<value>       (required) Reverse-DNS iOS Bundle ID / Android Application ID (e.g. com.company.app)
      --app-name=<value>     (required) Display name shown on the device home screen
      --[no-]fastlane        Generate fastlane/Appfile and fastlane/Fastfile
      --force                Overwrite existing generated files
      --[no-]github-actions  Generate .github/workflows/mobile-release.yml
      --json                 Output result as JSON

DESCRIPTION
  Scaffold Capacitor iOS/Android config, Fastlane lanes, and GitHub Actions mobile release workflow

EXAMPLES
  $ npx mlcl mobile init --app-id com.acme.app --app-name "Acme App" --api-url https://api.acme.example

  $ npx mlcl mobile init --app-id com.acme.app --app-name "Acme App" --no-fastlane
```

_See code: [src/commands/mobile/init.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/mobile/init.ts)_

## `mlcl mobile sync`

Build the frontend with an absolute HTTPS VITE_API_URL, generate native icons if present, and run cap sync

```
USAGE
  $ npx mlcl mobile sync [--api-url <value>] [--platform ios|android] [-p <value>] [--allow-http] [--skip-build]
    [--assets]

FLAGS
  -p, --path=<value>       [default: .] Path to the Molecule project root
      --allow-http         Allow http:// API URLs for local LAN device testing (never for store builds)
      --api-url=<value>    Absolute HTTPS API origin injected as VITE_API_URL during the build
      --[no-]assets        Run @capacitor/assets generate when assets/icon.png is present
      --platform=<option>  Sync a single platform instead of all added platforms
                           <options: ios|android>
      --skip-build         Skip `npm run build` and only run asset generation + `cap sync`

DESCRIPTION
  Build the frontend with an absolute HTTPS VITE_API_URL, generate native icons if present, and run cap sync

EXAMPLES
  $ npx mlcl mobile sync --api-url https://api.acme.example

  $ npx mlcl mobile sync --api-url https://api.acme.example --platform ios
```

_See code: [src/commands/mobile/sync.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/mobile/sync.ts)_

## `mlcl models`

AI model catalog (all models, defaults marked)

```
USAGE
  $ npx mlcl models -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  AI model catalog (all models, defaults marked)

EXAMPLES
  $ npx mlcl models [--json]
```

_See code: [src/commands/models.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/models.ts)_

## `mlcl profile get`

Show your molecule.dev profile

```
USAGE
  $ npx mlcl profile get -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Show your molecule.dev profile

EXAMPLES
  $ npx mlcl profile get
```

_See code: [src/commands/profile/get.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/profile/get.ts)_

## `mlcl profile update`

Update your profile

```
USAGE
  $ npx mlcl profile update -p <value> [--name <value>] [--username <value>] [--bio <value>]

FLAGS
  -p, --project=<value>   (required) molecule.dev project id
      --bio=<value>       bio
      --name=<value>      display name
      --username=<value>  username

DESCRIPTION
  Update your profile

EXAMPLES
  $ npx mlcl profile update --name "Your Name" --bio "..."
```

_See code: [src/commands/profile/update.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/profile/update.ts)_

## `mlcl project create NAME`

Create a molecule.dev project (no sandbox yet — `sandbox start` boots one, `sync` pushes local files into it)

```
USAGE
  $ npx mlcl project create NAME [--json] [--type api|app|full-stack|static] [--framework <value>] [--packages
    <value>]

ARGUMENTS
  NAME  project name (the deploy slug is derived from it)

FLAGS
  --framework=<value>  app framework (react, vue, svelte, solid, angular, react-native)
  --packages=<value>   comma-separated @molecule/* packages to scaffold with
  --type=<option>      [default: full-stack] project type
                       <options: api|app|full-stack|static>

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Create a molecule.dev project (no sandbox yet — `sandbox start` boots one, `sync` pushes local files into it)

EXAMPLES
  $ npx mlcl project create "How Molecule works" --type static --framework react

  $ npx mlcl project create my-api --type api --packages @molecule/api-database-postgresql
```

_See code: [src/commands/project/create.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/create.ts)_

## `mlcl project delete`

Delete a project (DESTRUCTIVE — tears down sandbox, prod, DB)

```
USAGE
  $ npx mlcl project delete -p <value> [--force]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --force            skip confirmation

DESCRIPTION
  Delete a project (DESTRUCTIVE — tears down sandbox, prod, DB)

EXAMPLES
  $ npx mlcl project delete --project <id> --force
```

_See code: [src/commands/project/delete.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/delete.ts)_

## `mlcl project export ID`

Download the project eject bundle (.tar.gz: code + database dump + .env + manifest) — take the project anywhere

```
USAGE
  $ npx mlcl project export ID [-o <value>]

ARGUMENTS
  ID  project id

FLAGS
  -o, --out=<value>  Output path (default: the file name the platform sends, written in the current directory)

DESCRIPTION
  Download the project eject bundle (.tar.gz: code + database dump + .env + manifest) — take the project anywhere

EXAMPLES
  $ npx mlcl project export <id>

  $ npx mlcl project export <id> -o ./eject.tar.gz
```

_See code: [src/commands/project/export.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/export.ts)_

## `mlcl project get ID`

Project detail (settings, URLs, role)

```
USAGE
  $ npx mlcl project get ID

ARGUMENTS
  ID  project id

DESCRIPTION
  Project detail (settings, URLs, role)

EXAMPLES
  $ npx mlcl project get <id>
```

_See code: [src/commands/project/get.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/get.ts)_

## `mlcl project list`

List your molecule.dev projects (owned + team, with roles)

```
USAGE
  $ npx mlcl project list [--json] [--open]

FLAGS
  --open  Print only projects with a live preview

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  List your molecule.dev projects (owned + team, with roles)

EXAMPLES
  $ npx mlcl project list
```

_See code: [src/commands/project/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/list.ts)_

## `mlcl project open NAMEORID`

Print the IDE workspace + preview URLs for a project (or open them)

```
USAGE
  $ npx mlcl project open NAMEORID

ARGUMENTS
  NAMEORID  Project id or name

DESCRIPTION
  Print the IDE workspace + preview URLs for a project (or open them)

EXAMPLES
  $ npx mlcl project open <id>

  $ npx mlcl project open blog --browser
```

_See code: [src/commands/project/open.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/open.ts)_

## `mlcl project protect`

Protect a project from deletion (DELETE answers 409 until --off) — for named, irreplaceable projects

```
USAGE
  $ npx mlcl project protect -p <value> [--json] [--off]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --off              remove deletion protection

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Protect a project from deletion (DELETE answers 409 until --off) — for named, irreplaceable projects

EXAMPLES
  $ npx mlcl project protect --project <id>

  $ npx mlcl project protect --project <id> --off
```

_See code: [src/commands/project/protect.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/protect.ts)_

## `mlcl project routing-canary`

Select a protected project with a live Fly Machine deployment as the platform routing canary (platform admins only)

```
USAGE
  $ npx mlcl project routing-canary -p <value> [--json]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Select a protected project with a live Fly Machine deployment as the platform routing canary (platform admins only)

EXAMPLES
  $ npx mlcl project routing-canary --project <id>
```

_See code: [src/commands/project/routing-canary.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/routing-canary.ts)_

## `mlcl project settings`

Update project settings

```
USAGE
  $ npx mlcl project settings -p <value> [--name <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --name=<value>     new project name

DESCRIPTION
  Update project settings

EXAMPLES
  $ npx mlcl project settings --project <id> --name "New Name"
```

_See code: [src/commands/project/settings.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/project/settings.ts)_

## `mlcl proxy list`

List per-environment HTTP/WebSocket proxy routes

```
USAGE
  $ npx mlcl proxy list -p <value> [--env <value>] [--json]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      [default: all] Environment scope to list (all, dev, staging, prod, or custom name)
      --json             Output raw JSON response

DESCRIPTION
  List per-environment HTTP/WebSocket proxy routes

EXAMPLES
  $ npx mlcl proxy list --project <id>

  $ npx mlcl proxy list --project <id> --env staging

  $ npx mlcl proxy list --project <id> --env prod --json
```

_See code: [src/commands/proxy/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/proxy/list.ts)_

## `mlcl proxy rm`

Remove a per-environment HTTP/WebSocket proxy route

```
USAGE
  $ npx mlcl proxy rm -p <value> --prefix <value> [--env <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --env=<value>      [default: all] Environment scope (all, dev, staging, prod, or custom name)
      --prefix=<value>   (required) Path prefix to remove (e.g. /api)

DESCRIPTION
  Remove a per-environment HTTP/WebSocket proxy route

EXAMPLES
  $ npx mlcl proxy rm --project <id> --prefix /api

  $ npx mlcl proxy rm --project <id> --env staging --prefix /api
```

_See code: [src/commands/proxy/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/proxy/rm.ts)_

## `mlcl proxy set`

Create or update a per-environment HTTP/WebSocket proxy route

```
USAGE
  $ npx mlcl proxy set -p <value> --prefix <value> [--env <value>] [--target <value>] [--target-project
    <value>] [--target-env <value>] [--strip-prefix] [--rewrite-cookies]

FLAGS
  -p, --project=<value>         (required) molecule.dev project id
      --env=<value>             [default: all] Environment scope (all, dev, staging, prod, or custom name)
      --prefix=<value>          (required) Path prefix on the frontend origin (must start with "/", e.g. /api)
      --[no-]rewrite-cookies    Rewrite Set-Cookie Domain to host-only (pass --no-rewrite-cookies to disable)
      --strip-prefix            Strip --prefix from the request path before forwarding
      --target=<value>          External target origin URL (e.g. https://api.example.com)
      --target-env=<value>      [default: prod] Target environment of --target-project (prod, staging, or custom name)
      --target-project=<value>  Linked Molecule backend project id (alternative to --target)

DESCRIPTION
  Create or update a per-environment HTTP/WebSocket proxy route

EXAMPLES
  $ npx mlcl proxy set --project <id> --env prod --prefix /api --target https://api.example.com

  $ npx mlcl proxy set --project <id> --env staging --prefix /api --target-project <backendId> --target-env staging

  $ npx mlcl proxy set --project <id> --prefix /api --target https://api.example.com --strip-prefix --no-rewrite-cookies
```

_See code: [src/commands/proxy/set.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/proxy/set.ts)_

## `mlcl remove [MOLECULE]`

Remove one or more @molecule/* packages along with their generated bond wiring, companion locales, and lockfile entries

```
USAGE
  $ npx mlcl remove [MOLECULE...] [-p <value>] [--unused] [--dry-run] [-f] [--install] [--format] [--json]

ARGUMENTS
  [MOLECULE...]  One or more @molecule/* package names to remove

FLAGS
  -f, --force         Remove even if another package requires it or source files still import it
  -p, --path=<value>  [default: .] Project or workspace directory (default: current directory)
      --dry-run       Preview what would be removed without modifying any files
      --[no-]format   Format modified wiring files with Prettier (pass --no-format to skip)
      --[no-]install  Run npm install after updating package.json (pass --no-install to skip)
      --json          Machine-readable JSON output
      --unused        Remove all installed @molecule/* packages that are never imported in the workspace

DESCRIPTION
  Remove one or more @molecule/* packages along with their generated bond wiring, companion locales, and lockfile
  entries

EXAMPLES
  $ npx mlcl remove @molecule/app-virtual-scroll

  $ npx mlcl remove --unused

  $ npx mlcl remove @molecule/api-realtime @molecule/api-realtime-sse --dry-run

  $ npx mlcl remove @molecule/app-file-upload @molecule/app-file-upload-filepond --no-install
```

_See code: [src/commands/remove.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/remove.ts)_

## `mlcl resources`

Generate typed app resource clients from a declared API package or an OpenAPI contract

```
USAGE
  $ npx mlcl resources [-c <value>] [--package <value>] [-p <value>] [--json]

FLAGS
  -c, --contract=<value>  The OpenAPI 3 file (YAML or JSON), relative to the project
  -p, --project=<value>   [default: .] The project root (default: the current directory)
      --json              Output machine-readable JSON
      --package=<value>   The declared API resource package the app needs a client for

DESCRIPTION
  Generate typed app resource clients from a declared API package or an OpenAPI contract

EXAMPLES
  $ npx mlcl resources --package @molecule/api-resource-project

  $ npx mlcl resources --contract specs/openapi.yml

  $ npx mlcl resources --contract api/openapi.json --project ./my-app --json
```

_See code: [src/commands/resources.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/resources.ts)_

## `mlcl run`

Run a one-off command inside a deployed environment (with Vault secrets and DATABASE_URL)

```
USAGE
  $ npx mlcl run -p <value> [--env <value>] [--cwd <value>] [--timeout <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --cwd=<value>      Working directory relative to the app root (e.g. api or .)
      --env=<value>      [default: prod] Target deploy environment (prod, staging, or custom name)
      --timeout=<value>  Job timeout in seconds (optional; server default 600s, max 900s)

DESCRIPTION
  Run a one-off command inside a deployed environment (with Vault secrets and DATABASE_URL)

EXAMPLES
  $ npx mlcl run --project <id> -- npx tsx scripts/migrate.ts

  $ npx mlcl run --project <id> --env staging --cwd api -- npm run seed

  $ npx mlcl run --project <id> --env prod -- "npm run search:backfill"
```

_See code: [src/commands/run/index.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/run/index.ts)_

## `mlcl sandbox exec`

Run a command in the project sandbox (exits with the command’s exit code)

```
USAGE
  $ npx mlcl sandbox exec -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Run a command in the project sandbox (exits with the command’s exit code)

EXAMPLES
  $ npx mlcl sandbox exec --project <id> -- npm test

  $ npx mlcl sandbox exec --project <id> -- "cd my-app && npm run build"

  $ npx mlcl sandbox exec --project <id> -- sh -c 'cd my-app && npm test'
```

_See code: [src/commands/sandbox/exec.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/sandbox/exec.ts)_

## `mlcl sandbox restart`

Restart a project sandbox

```
USAGE
  $ npx mlcl sandbox restart -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Restart a project sandbox

EXAMPLES
  $ npx mlcl sandbox restart --project <id>
```

_See code: [src/commands/sandbox/restart.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/sandbox/restart.ts)_

## `mlcl sandbox start`

Boot a project sandbox

```
USAGE
  $ npx mlcl sandbox start -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Boot a project sandbox

EXAMPLES
  $ npx mlcl sandbox start --project <id>
```

_See code: [src/commands/sandbox/start.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/sandbox/start.ts)_

## `mlcl sandbox status`

Sandbox status for a project

```
USAGE
  $ npx mlcl sandbox status -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Sandbox status for a project

EXAMPLES
  $ npx mlcl sandbox status --project <id>
```

_See code: [src/commands/sandbox/status.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/sandbox/status.ts)_

## `mlcl sandbox stop`

Hibernate a project sandbox

```
USAGE
  $ npx mlcl sandbox stop -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Hibernate a project sandbox

EXAMPLES
  $ npx mlcl sandbox stop --project <id>
```

_See code: [src/commands/sandbox/stop.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/sandbox/stop.ts)_

## `mlcl search QUERY`

Search @molecule/* packages by name or capability (e.g. "payments", "social login", "file uploads")

```
USAGE
  $ npx mlcl search QUERY... [--stack api|app] [--framework <value>] [--limit <value>] [--json]

ARGUMENTS
  QUERY...  Search query; several words need no quotes (npx mlcl search send emails)

FLAGS
  --framework=<value>  Only this UI framework's packages plus framework-neutral ones (default: the molecule.framework
                       the current project declares)
  --json               Output machine-readable JSON (one array of hits)
  --limit=<value>      [default: 20] Maximum number of results
  --stack=<option>     Restrict to one stack
                       <options: api|app>

DESCRIPTION
  Search @molecule/* packages by name or capability (e.g. "payments", "social login", "file uploads")

EXAMPLES
  $ npx mlcl search payments

  $ npx mlcl search "send emails" --stack api

  $ npx mlcl search database --json
```

_See code: [src/commands/search.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/search.ts)_

## `mlcl setup`

Set up your coding agents to build the Molecule way: registers the molecule MCP server and writes the Molecule conventions (or installs the Molecule skills for an agent with no rules file), for every project on this machine or for this project only

```
USAGE
  $ npx mlcl setup [--scope machine|project] [--agent
    claude-code|codex|cursor|gemini|windsurf|opencode|amp|copilot|kiro|zed|crush|trae|cline|junie|continue|goose|antigra
    vity|dsh|qwen-code|roo-code|kilo-code|kimi-code|pi|cursor-project|devin|vscode|agy|deepseek|deepseek-harness|qwen|ro
    o|kilo|kilocode|kimi|kimi-cli|pi-coding-agent...] [--skip mcp|skills|instructions...] [--force] [--dry-run] [-y]

FLAGS
  -y, --yes                Do not ask; use the flags and defaults
      --agent=<option>...  Agents to set up, comma-separated (default: every agent found on this machine)
                           <options:
                           claude-code|codex|cursor|gemini|windsurf|opencode|amp|copilot|kiro|zed|crush|trae|cline|junie
                           |continue|goose|antigravity|dsh|qwen-code|roo-code|kilo-code|kimi-code|pi|cursor-project|devi
                           n|vscode|agy|deepseek|deepseek-harness|qwen|roo|kilo|kilocode|kimi|kimi-cli|pi-coding-agent>
      --dry-run            Print what would be written, change nothing
      --force              Replace Molecule skills and sections you edited with this version
      --scope=<option>     machine: every project for this user (default). project: only the current directory
                           <options: machine|project>
      --skip=<option>...   Leave something out, comma-separated
                           <options: mcp|skills|instructions>

DESCRIPTION
  Set up your coding agents to build the Molecule way: registers the molecule MCP server and writes the Molecule
  conventions (or installs the Molecule skills for an agent with no rules file), for every project on this machine or
  for this project only

EXAMPLES
  $ npx mlcl setup                                   # choose where and which agents

  $ npx mlcl setup --yes                             # every agent found, whole machine

  $ npx mlcl setup --scope project --agent claude-code,cursor --yes

  $ npx mlcl setup --dry-run                         # show what it would write
```

_See code: [src/commands/setup.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/setup.ts)_

## `mlcl share clone SLUG`

Clone a shared project into your account

```
USAGE
  $ npx mlcl share clone SLUG

ARGUMENTS
  SLUG  share slug (from the share URL)

DESCRIPTION
  Clone a shared project into your account

EXAMPLES
  $ npx mlcl share clone <slug>
```

_See code: [src/commands/share/clone.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/share/clone.ts)_

## `mlcl share create`

Mint a public share link

```
USAGE
  $ npx mlcl share create -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Mint a public share link

EXAMPLES
  $ npx mlcl share create --project <id>
```

_See code: [src/commands/share/create.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/share/create.ts)_

## `mlcl share list`

List public share links

```
USAGE
  $ npx mlcl share list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List public share links

EXAMPLES
  $ npx mlcl share list --project <id>
```

_See code: [src/commands/share/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/share/list.ts)_

## `mlcl share rm SHAREID`

Revoke a share link

```
USAGE
  $ npx mlcl share rm SHAREID -p <value>

ARGUMENTS
  SHAREID  share id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Revoke a share link

EXAMPLES
  $ npx mlcl share rm --project <id> <shareId>
```

_See code: [src/commands/share/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/share/rm.ts)_

## `mlcl share visibility`

Show or set what a project's share links show: its session transcripts and a read-only view of its workspace. Turning the workspace on copies the files from the running sandbox at that moment; run it again with --workspace on to copy them again after changes.

```
USAGE
  $ npx mlcl share visibility -p <value> [--transcripts on|off] [--workspace on|off] [--json]

FLAGS
  -p, --project=<value>       (required) molecule.dev project id
      --json                  Output machine-readable JSON
      --transcripts=<option>  publish the session transcripts behind the share links
                              <options: on|off>
      --workspace=<option>    publish a read-only copy of the workspace files behind the share links (on copies them
                              now; on again re-copies)
                              <options: on|off>

DESCRIPTION
  Show or set what a project's share links show: its session transcripts and a read-only view of its workspace. Turning
  the workspace on copies the files from the running sandbox at that moment; run it again with --workspace on to copy
  them again after changes.

EXAMPLES
  $ npx mlcl share visibility --project <id>

  $ npx mlcl share visibility --project <id> --transcripts on --workspace on
```

_See code: [src/commands/share/visibility.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/share/visibility.ts)_

## `mlcl snapshot create`

Create a sandbox snapshot

```
USAGE
  $ npx mlcl snapshot create -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Create a sandbox snapshot

EXAMPLES
  $ npx mlcl snapshot create --project <id>
```

_See code: [src/commands/snapshot/create.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/snapshot/create.ts)_

## `mlcl snapshot list`

List sandbox snapshots

```
USAGE
  $ npx mlcl snapshot list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List sandbox snapshots

EXAMPLES
  $ npx mlcl snapshot list --project <id>
```

_See code: [src/commands/snapshot/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/snapshot/list.ts)_

## `mlcl snapshot restore SNAPID`

Restore a sandbox snapshot (destructive)

```
USAGE
  $ npx mlcl snapshot restore SNAPID -p <value>

ARGUMENTS
  SNAPID  snapshot id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Restore a sandbox snapshot (destructive)

EXAMPLES
  $ npx mlcl snapshot restore --project <id> <snapId>
```

_See code: [src/commands/snapshot/restore.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/snapshot/restore.ts)_

## `mlcl snapshot rm SNAPID`

Delete a sandbox snapshot

```
USAGE
  $ npx mlcl snapshot rm SNAPID -p <value>

ARGUMENTS
  SNAPID  snapshot id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Delete a sandbox snapshot

EXAMPLES
  $ npx mlcl snapshot rm --project <id> <snapId>
```

_See code: [src/commands/snapshot/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/snapshot/rm.ts)_

## `mlcl stage down`

Tear down a staging environment

```
USAGE
  $ npx mlcl stage down [-b <value>] [--all] [-f] [-p <value>]

FLAGS
  -b, --branch=<value>        Branch name or slug to tear down (defaults to current branch)
  -f, --force                 Skip confirmation prompt
  -p, --project-path=<value>  [default: .] Path to the project root
      --all                   Tear down all staging environments

DESCRIPTION
  Tear down a staging environment

EXAMPLES
  $ npx mlcl stage down

  $ npx mlcl stage down --branch feature/login

  $ npx mlcl stage down --all
```

_See code: [src/commands/stage/down.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/stage/down.ts)_

## `mlcl stage list`

List all active staging environments

```
USAGE
  $ npx mlcl stage list [--json] [-p <value>]

FLAGS
  -p, --project-path=<value>  [default: .] Path to the project root
      --json                  Output as JSON

DESCRIPTION
  List all active staging environments

EXAMPLES
  $ npx mlcl stage list

  $ npx mlcl stage list --json
```

_See code: [src/commands/stage/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/stage/list.ts)_

## `mlcl stage logs`

View logs from a staging environment

```
USAGE
  $ npx mlcl stage logs [-s api|app|db|all] [-n <value>] [-b <value>] [-p <value>]

FLAGS
  -b, --branch=<value>        Branch name or slug (defaults to current branch)
  -n, --tail=<value>          [default: 100] Number of lines to show
  -p, --project-path=<value>  [default: .] Path to the project root
  -s, --service=<option>      [default: all] Service to view logs for
                              <options: api|app|db|all>

DESCRIPTION
  View logs from a staging environment

EXAMPLES
  $ npx mlcl stage logs

  $ npx mlcl stage logs --service api --tail 50

  $ npx mlcl stage logs -b feature/login
```

_See code: [src/commands/stage/logs.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/stage/logs.ts)_

## `mlcl stage status [SLUG]`

Show detailed status of a staging environment

```
USAGE
  $ npx mlcl stage status [SLUG] [-p <value>]

ARGUMENTS
  [SLUG]  Branch name or slug (defaults to current branch)

FLAGS
  -p, --project-path=<value>  [default: .] Path to the project root

DESCRIPTION
  Show detailed status of a staging environment

EXAMPLES
  $ npx mlcl stage status

  $ npx mlcl stage status feat-login
```

_See code: [src/commands/stage/status.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/stage/status.ts)_

## `mlcl stage up`

Deploy a staging environment for the current branch

```
USAGE
  $ npx mlcl stage up [-b <value>] [-d <value>] [--skip-build] [--check] [-p <value>]

FLAGS
  -b, --branch=<value>        Branch name (defaults to current git branch)
  -d, --driver=<value>        Staging driver to use (defaults to first available)
  -p, --project-path=<value>  [default: .] Path to the project root
      --check                 Validate Go Docker Compose configuration without deploying
      --skip-build            Skip building before deploying

DESCRIPTION
  Deploy a staging environment for the current branch

EXAMPLES
  $ npx mlcl stage up

  $ npx mlcl stage up --branch feature/login

  $ npx mlcl stage up --skip-build

  $ npx mlcl stage up --check
```

_See code: [src/commands/stage/up.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/stage/up.ts)_

## `mlcl status`

molecule.dev status history (30 days)

```
USAGE
  $ npx mlcl status -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  molecule.dev status history (30 days)

EXAMPLES
  $ npx mlcl status
```

_See code: [src/commands/status.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/status.ts)_

## `mlcl swap MOLECULE`

Swap a molecule provider for another implementing the same interface

```
USAGE
  $ npx mlcl swap MOLECULE [--runtime <value>] [-r <value>] [--no-interactive] [--install] [--format]

ARGUMENTS
  MOLECULE  New molecule provider to swap in

FLAGS
  -r, --replace=<value>  Specific provider to replace (for multi-provider categories)
      --[no-]format      Run prettier after swap
      --[no-]install     Run npm install after swap
      --no-interactive   Skip confirmation prompt
      --runtime=<value>  Native API runtime. Existing projects use their saved runtime by default.

DESCRIPTION
  Swap a molecule provider for another implementing the same interface

EXAMPLES
  $ npx mlcl swap @molecule/app-icons-lucide

  $ npx mlcl swap @molecule/api-database-mysql --no-interactive

  $ npx mlcl swap @molecule/api-oauth-apple --replace @molecule/api-oauth-github
```

_See code: [src/commands/swap.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/swap.ts)_

## `mlcl sync [DIR]`

Push a local project tree into a molecule.dev project sandbox (text files only; never deletes)

```
USAGE
  $ npx mlcl sync [DIR] -p <value> [--dry-run] [--only <value>...] [--concurrency <value>] [--dest <value>]

ARGUMENTS
  [DIR]  [default: .] local project root (default: current directory)

FLAGS
  -p, --project=<value>      (required) molecule.dev project id
      --concurrency=<value>  [default: 6] Parallel writes
      --dest=<value>         Workspace-relative directory to write under. Default: the project's app directory the
                             sandbox records (e.g. `my-app`); `.` writes at the workspace root
      --dry-run              List what would be sent; send nothing
      --only=<value>...      Only send files under this project-relative path (repeatable)

DESCRIPTION
  Push a local project tree into a molecule.dev project sandbox (text files only; never deletes)

EXAMPLES
  $ npx mlcl sync --project <id>

  $ npx mlcl sync ./my-app --project <id> --dry-run

  $ npx mlcl sync --project <id> --only app/src

  $ npx mlcl sync --project <id> --dest my-app
```

_See code: [src/commands/sync.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/sync.ts)_

## `mlcl tasks cancel TASKID`

Cancelled a taskId

```
USAGE
  $ npx mlcl tasks cancel TASKID -p <value>

ARGUMENTS
  TASKID  task id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Cancelled a taskId

EXAMPLES
  $ npx mlcl tasks/cancel --project <id> <taskId>
```

_See code: [src/commands/tasks/cancel.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/tasks/cancel.ts)_

## `mlcl tasks list`

List scheduled/idle AI tasks for a project

```
USAGE
  $ npx mlcl tasks list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List scheduled/idle AI tasks for a project

EXAMPLES
  $ npx mlcl tasks list --project <id>
```

_See code: [src/commands/tasks/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/tasks/list.ts)_

## `mlcl team invite`

Invite a member by email

```
USAGE
  $ npx mlcl team invite -p <value> --email <value> [--role <value>]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --email=<value>    (required)
      --role=<value>     [default: editor] viewer|editor|admin

DESCRIPTION
  Invite a member by email

EXAMPLES
  $ npx mlcl team invite --project <id> --email x@y.com --role editor
```

_See code: [src/commands/team/invite.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/team/invite.ts)_

## `mlcl team list`

List project team + pending invites

```
USAGE
  $ npx mlcl team list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List project team + pending invites

EXAMPLES
  $ npx mlcl team list --project <id>
```

_See code: [src/commands/team/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/team/list.ts)_

## `mlcl team revoke INVITEID`

Revoke a pending invite

```
USAGE
  $ npx mlcl team revoke INVITEID -p <value>

ARGUMENTS
  INVITEID  invite id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Revoke a pending invite

EXAMPLES
  $ npx mlcl team revoke --project <id> <inviteId>
```

_See code: [src/commands/team/revoke.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/team/revoke.ts)_

## `mlcl team rm MEMBERID`

Remove a member

```
USAGE
  $ npx mlcl team rm MEMBERID -p <value>

ARGUMENTS
  MEMBERID  member id

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Remove a member

EXAMPLES
  $ npx mlcl team rm --project <id> <memberId>
```

_See code: [src/commands/team/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/team/rm.ts)_

## `mlcl team set-role MEMBERID ROLE`

Change a member role

```
USAGE
  $ npx mlcl team set-role MEMBERID ROLE -p <value>

ARGUMENTS
  MEMBERID  member id
  ROLE      viewer|editor|admin

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Change a member role

EXAMPLES
  $ npx mlcl team set-role --project <id> <memberId> <role>
```

_See code: [src/commands/team/set-role.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/team/set-role.ts)_

## `mlcl telemetry [ACTION]`

Manage anonymous usage & capability-gap telemetry for mlcl and molecule-mcp (on by default; opt out anytime)

```
USAGE
  $ npx mlcl telemetry [ACTION] [--json]

ARGUMENTS
  [ACTION]  (status|on|off) [default: status] Action: status, on, or off

FLAGS
  --json  Machine-readable status

DESCRIPTION
  Manage anonymous usage & capability-gap telemetry for mlcl and molecule-mcp (on by default; opt out anytime)

EXAMPLES
  $ npx mlcl telemetry status

  $ npx mlcl telemetry off

  $ npx mlcl telemetry on
```

_See code: [src/commands/telemetry.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/telemetry.ts)_

## `mlcl templates [SLUG]`

List flagship app templates for npx mlcl create --template <slug> (blog, crm, team-chat, …), or show one template's catalog

```
USAGE
  $ npx mlcl templates [SLUG] [-q <value>] [--json]

ARGUMENTS
  [SLUG]  A template's slug: show its catalog (data model, API handlers, screens)

FLAGS
  -q, --query=<value>  Filter templates by keywords (returns the top matches instead of the full list)
      --json           Output machine-readable JSON

DESCRIPTION
  List flagship app templates for npx mlcl create --template <slug> (blog, crm, team-chat, …), or show one template's
  catalog

EXAMPLES
  $ npx mlcl templates

  $ npx mlcl templates online-store

  $ npx mlcl templates --json
```

_See code: [src/commands/templates.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/templates.ts)_

## `mlcl test-feedback`

Watch app sources and run supplied Playwright specs in the background; print only native locator failures, rendered-page context and triggering source paths

```
USAGE
  $ npx mlcl test-feedback --suite <value> --command <value> [--sources <value>] [--watch] [--json]

FLAGS
  --command=<value>  (required) The suite’s native Playwright command targeting the local app (including config and
                     environment)
  --json             Emit one JSON object per native failure result
  --sources=<value>  [default: src] App source roots, comma-separated
  --suite=<value>    (required) Supplied or scaffolded Playwright suite directory
  --watch            Keep watching while the agent builds; run this command as a background task

DESCRIPTION
  Watch app sources and run supplied Playwright specs in the background; print only native locator failures,
  rendered-page context and triggering source paths

EXAMPLES
  $ npx mlcl test-feedback --suite specs/e2e --sources app/src --command "BASE_URL=http://localhost:5173 npx --no-install playwright test --config playwright.config.ts" --watch

  $ npx mlcl test-feedback --suite e2e --sources src --command "npx --no-install playwright test" --json
```

_See code: [src/commands/test-feedback.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/test-feedback.ts)_

## `mlcl token create NAME`

Create a personal API token for CI and scripts. The token is printed once, by itself, on stdout.

```
USAGE
  $ npx mlcl token create NAME [--json] [--expires-in-days <days>]

ARGUMENTS
  NAME  A name for the token, 1 to 60 characters (e.g. ci)

FLAGS
  --expires-in-days=<days>  [default: 90] Days until the token expires, 1 to 365

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Create a personal API token for CI and scripts. The token is printed once, by itself, on stdout.

EXAMPLES
  $ npx mlcl token create ci

  $ npx mlcl token create nightly-backup --expires-in-days 30

  TOKEN=$(npx mlcl token create ci --json | jq -r .token)
```

_See code: [src/commands/token/create.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/token/create.ts)_

## `mlcl token list`

List your personal API tokens. Token values are never shown again after creation.

```
USAGE
  $ npx mlcl token list [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  List your personal API tokens. Token values are never shown again after creation.

EXAMPLES
  $ npx mlcl token list

  $ npx mlcl token list --json
```

_See code: [src/commands/token/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/token/list.ts)_

## `mlcl token revoke REF`

Revoke a personal API token by id or by name. It stops working.

```
USAGE
  $ npx mlcl token revoke REF [--json]

ARGUMENTS
  REF  The token id, or its name (from npx mlcl token list)

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Revoke a personal API token by id or by name. It stops working.

EXAMPLES
  $ npx mlcl token revoke ci

  $ npx mlcl token revoke <id>

  $ npx mlcl token revoke ci --json
```

_See code: [src/commands/token/revoke.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/token/revoke.ts)_

## `mlcl transcripts import [FILES]`

Import agent session transcripts (Claude Code, Codex and other harnesses) into a project

```
USAGE
  $ npx mlcl transcripts import [FILES...] -p <value> [--from claude-code|codex] [--cwd <value>] [--dry-run] [--json]

ARGUMENTS
  [FILES...]  transcript files to import

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --cwd=<value>      the project directory whose sessions --from looks for (default: current directory)
      --dry-run          list what would be sent; send nothing
      --from=<option>    import this harness's local sessions for --cwd instead of named files (reads this machine's
                         session store)
                         <options: claude-code|codex>
      --json             Output machine-readable JSON

DESCRIPTION
  Import agent session transcripts (Claude Code, Codex and other harnesses) into a project

EXAMPLES
  $ npx mlcl transcripts import --project <id> ./session.jsonl

  $ npx mlcl transcripts import --project <id> --from claude-code

  $ npx mlcl transcripts import --project <id> --from codex --cwd ./my-app --dry-run
```

_See code: [src/commands/transcripts/import.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/transcripts/import.ts)_

## `mlcl transcripts list`

List a project's session transcripts: its own chat in the molecule.dev IDE (source ide) and every imported session (source imported)

```
USAGE
  $ npx mlcl transcripts list -p <value> [--json]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --json             Output machine-readable JSON

DESCRIPTION
  List a project's session transcripts: its own chat in the molecule.dev IDE (source ide) and every imported session
  (source imported)

EXAMPLES
  $ npx mlcl transcripts list --project <id>
```

_See code: [src/commands/transcripts/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/transcripts/list.ts)_

## `mlcl transcripts rm TRANSCRIPTID`

Remove an imported session transcript from a project (the project's own IDE conversations cannot be removed here)

```
USAGE
  $ npx mlcl transcripts rm TRANSCRIPTID -p <value>

ARGUMENTS
  TRANSCRIPTID  transcript id (from `transcripts list`)

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  Remove an imported session transcript from a project (the project's own IDE conversations cannot be removed here)

EXAMPLES
  $ npx mlcl transcripts rm --project <id> <transcriptId>
```

_See code: [src/commands/transcripts/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/transcripts/rm.ts)_

## `mlcl upgrade`

Upgrade installed @molecule/* packages to newer exact pins with changelog summaries, then run npm install and npx mlcl check

```
USAGE
  $ npx mlcl upgrade [--dry-run] [--patch | --minor | --all] [--filter <value>] [--install] [--check]
    [--self] [--offline] [--json]

FLAGS
  --all             Apply patch, minor, and major upgrades
  --[no-]check      Run npx mlcl check after installing upgraded packages (pass --no-check to skip)
  --dry-run         Preview available upgrades and changelogs without modifying files
  --filter=<value>  Only include @molecule/* packages whose name contains this substring
  --[no-]install    Run npm install after updating package.json pins (pass --no-install to skip)
  --json            Machine-readable JSON output
  --minor           Apply patch and minor upgrades (default when no scope flag is passed)
  --offline         Skip live npm lookups and use cached/bundled release metadata only
  --patch           Only apply patch upgrades (bug and security fixes)
  --[no-]self       Upgrade the mlcl CLI itself when a newer version is published (pass --no-self to skip)

DESCRIPTION
  Upgrade installed @molecule/* packages to newer exact pins with changelog summaries, then run npm install and npx mlcl
  check

EXAMPLES
  $ npx mlcl upgrade

  $ npx mlcl upgrade --dry-run

  $ npx mlcl upgrade --patch

  $ npx mlcl upgrade --all

  $ npx mlcl upgrade --filter two-factor

  $ npx mlcl upgrade --dry-run --json
```

_See code: [src/commands/upgrade.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/upgrade.ts)_

## `mlcl usage`

Usage rollup (account, or --project)

```
USAGE
  $ npx mlcl usage [-p <value>]

FLAGS
  -p, --project=<value>  project id (default: account)

DESCRIPTION
  Usage rollup (account, or --project)

EXAMPLES
  $ npx mlcl usage [--project <id>]
```

_See code: [src/commands/usage/index.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/usage/index.ts)_

## `mlcl usage chat`

AI chat usage for a project (turns, tokens, cost)

```
USAGE
  $ npx mlcl usage chat -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  AI chat usage for a project (turns, tokens, cost)

EXAMPLES
  $ npx mlcl usage chat --project <id>
```

_See code: [src/commands/usage/chat.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/usage/chat.ts)_

## `mlcl usage tiers`

Public pricing tiers

```
USAGE
  $ npx mlcl usage tiers

DESCRIPTION
  Public pricing tiers

EXAMPLES
  $ npx mlcl usage tiers
```

_See code: [src/commands/usage/tiers.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/usage/tiers.ts)_

## `mlcl validate`

Validate a molecule package structure and conventions

```
USAGE
  $ npx mlcl validate [-p <value>] [--json]

FLAGS
  -p, --path=<value>  [default: .] Path to the molecule package
      --json          Output results as JSON

DESCRIPTION
  Validate a molecule package structure and conventions

EXAMPLES
  $ npx mlcl validate

  $ npx mlcl validate --path /path/to/molecule

  $ npx mlcl validate --json
```

_See code: [src/commands/validate.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/validate.ts)_

## `mlcl vault broker`

Enable/disable the credential broker (metered AI/API proxy for your app)

```
USAGE
  $ npx mlcl vault broker -p <value> [--disable]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --disable          disable instead of enable

DESCRIPTION
  Enable/disable the credential broker (metered AI/API proxy for your app)

EXAMPLES
  $ npx mlcl vault broker --project <id> [--disable]
```

_See code: [src/commands/vault/broker.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/vault/broker.ts)_

## `mlcl vault list`

List vault secrets for a project

```
USAGE
  $ npx mlcl vault list -p <value>

FLAGS
  -p, --project=<value>  (required) molecule.dev project id

DESCRIPTION
  List vault secrets for a project

EXAMPLES
  $ npx mlcl vault list --project <id>
```

_See code: [src/commands/vault/list.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/vault/list.ts)_

## `mlcl vault rm KEY`

Delete a vault secret

```
USAGE
  $ npx mlcl vault rm KEY -p <value> [--scope <value>]

ARGUMENTS
  KEY  secret key

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --scope=<value>    Environment scope to remove from (all, dev, staging, prod, or custom name)

DESCRIPTION
  Delete a vault secret

EXAMPLES
  $ npx mlcl vault rm --project <id> <key>

  $ npx mlcl vault rm --project <id> --scope staging <key>
```

_See code: [src/commands/vault/rm.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/vault/rm.ts)_

## `mlcl vault set KEY VALUE`

Write a vault secret

```
USAGE
  $ npx mlcl vault set KEY VALUE -p <value> [--scope <value>]

ARGUMENTS
  KEY    secret key
  VALUE  secret value

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --scope=<value>    Environment scope (all, dev, staging, prod, or custom lowercase name)

DESCRIPTION
  Write a vault secret

EXAMPLES
  $ npx mlcl vault set --project <id> <key> <value>

  $ npx mlcl vault set --project <id> --scope staging <key> <value>
```

_See code: [src/commands/vault/set.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/vault/set.ts)_

## `mlcl vault token`

Mint a runtime vault token (mvt_…)

```
USAGE
  $ npx mlcl vault token -p <value> [--revoke]

FLAGS
  -p, --project=<value>  (required) molecule.dev project id
      --revoke           revoke instead of mint

DESCRIPTION
  Mint a runtime vault token (mvt_…)

EXAMPLES
  $ npx mlcl vault token --project <id>
```

_See code: [src/commands/vault/token.ts](https://github.com/molecule-dev/mlcl/blob/v2.5.37/src/commands/vault/token.ts)_

## `mlcl whoami`

Show the logged-in molecule.dev account

```
USAGE
  $ npx mlcl whoami [--json]

GLOBAL FLAGS
  --json  Format output as json.

DESCRIPTION
  Show the logged-in molecule.dev account

ALIASES
  $ npx mlcl whoami
```

<!-- commandsstop -->

## Documentation

- [Molecule.dev](https://www.molecule.dev) — the platform
- [Package catalog](https://www.molecule.dev/packages) — every `@molecule/*` package
- [Templates gallery](https://www.molecule.dev/templates)
- [AI agents guide](docs/AGENTS-AND-HARNESSES.md) — every harness, every method
- [Integrating into an existing app](docs/INTEGRATE-EXISTING-APP.md)
- [Scaffolding APIs for Bun, Deno, and Cloudflare Workers](docs/API-RUNTIMES.md)
- [Creating a standalone Rust API or a React app with a Rust backend](docs/RUST-BACKEND.md)
- [Creating a Laravel API or a React app with a PHP backend](docs/PHP-BACKEND.md)
- [Graduating from a vibe-coded prototype](docs/FROM-VIBECODING.md) — Lovable / v0 / bolt.new / Replit → production

## License

Apache-2.0 © [Molecule Dev, Inc.](https://molecule.dev)
