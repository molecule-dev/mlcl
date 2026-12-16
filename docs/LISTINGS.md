# Distribution listings — runbook + canonical copy

Execute AFTER the GitHub Release workflow publishes (see below — never `npm publish` from a laptop). Every directory below is
staged with exact copy so submission is paste-and-click.

## Canonical listing copy

- **Name:** `molecule` (server `molecule-mcp`) · **Display:** Molecule.dev
- **Tagline:** 1989+ composable, swappable building blocks across TypeScript, Python, Go, Rust, Flutter, Swift, and Kotlin — your agent finds, adds, wires and swaps them.
- **Short description (≤100 chars):** Find, add, wire and swap composable Molecule packages across TS, Python, Go, Rust, and mobile apps.
- **Long description:**
  > Molecule.dev is a library of 1989+ composable building blocks across TypeScript, Python, Go, Rust, Flutter, Swift, and Kotlin (auth, database, payments, email, storage, AI, search, PDFs, push and more), each behind a typed interface with swappable providers. This server gives your agent structured tools to search packages by capability, read each one's generated docs, add and wire one into any project (including one Molecule did not create), swap providers without rewrites, find working examples and run the project's checks. It also runs hosted tasks with no vendor account (web search, page fetching, PDF rendering, image generation and more), billed to a molecule.dev project key, and starts new apps from a custom stack or one of 152+ flagship templates — plus the molecule conventions as a resource (`molecule://conventions`) and a self-install tool for your project's agent files.
- **Tags/categories:** developer-tools, typescript, python, golang, rust, flutter, packages, ai-agents, mcp, fullstack
- **Links:** repo `github.com/molecule-dev/mlcl` · npm `npmjs.com/package/molecule-mcp` · site `molecule.dev` · docs `…/blob/main/docs/AGENTS-AND-HARNESSES.md`
- **Install line:** `npx mlcl setup` (every agent on the machine, with the Molecule conventions), `npx mlcl mcp install` (one agent), or the standard entry `npx -y molecule-mcp`

## The directories, in priority order

| #   | Hub                                                  | How                                                                                                                                                                                    | Requirements                                                                                                                                                      |
| --- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **[Smithery](https://smithery.ai)**                  | `npx @smithery/cli init` in `mcp/` (config staged at `mcp/smithery.yaml`), then submit — Smithery builds/host-runs the server and gives one-click install + an install-command snippet | published repo; `smithery.yaml` at the indexed repo root (move `mcp/smithery.yaml` there when molecule-mcp gets its own repo, or point Smithery at the mlcl repo) |
| 2   | **[Glama](https://glama.ai/mcp/servers)**            | submit form at glama.ai/mcp/servers                                                                                                                                                    | auto-crawls GitHub too — a public repo with an MCP server often gets picked up; submit explicitly to control the copy                                             |
| 3   | **[PulseMCP](https://www.pulsemcp.com)**             | submission page (22k+ servers indexed, daily crawl + newsletter)                                                                                                                       | URL of the repo/server                                                                                                                                            |
| 4   | **[mcp.so](https://mcp.so)**                         | submission form or GitHub PR                                                                                                                                                           | repo URL                                                                                                                                                          |
| 5   | **[Cursor Directory](https://cursor.com/directory)** | MCP listing submission                                                                                                                                                                 | one-click "Add to Cursor" comes free once listed                                                                                                                  |

## Lists worth PRs

- **awesome-mcp-servers** (punkpeye/awesome-mcp-servers) — the training-data heavyweight; PR one line under the right category
- **awesome-mcp-devtools** — dev-tools subset
- **awesome-claude-code** — the plugin entry (`molecule@molecule`), not just the MCP server
- Hugging Face smolagents / community skill lists if the Agent-Skills format takes off — our SKILL.md files already conform

## Vibecoding platforms (hosted remote MCP — built, deploys with launch)

Lovable (chat connectors), v0 (MCP integrations), bolt.new (Connectors),
and Base44 all accept MCP servers — but REMOTE (HTTP URL) ones. molecule-mcp's hosted
read-only face is built (`mcp/src/http.ts` + `remote.ts`; deploy runbook in
`mcp/DEPLOY.md`): `https://mcp.molecule.dev/mcp` serving the read tools
(search/docs/templates + the conventions resource). Deploying it unlocks all
three builders as additional surfaces AND gives every CLI harness the short
one-URL install. The graduation-path story for their exported apps is
meanwhile covered by [FROM-VIBECODING.md](FROM-VIBECODING.md).

## Publish flow (CI-only, never laptop)

**Never `npm publish` from a local machine.** The Release workflow
(`mlcl/.github/workflows/release.yml`) is the ONLY publish path:

1. Bump `package.json` version + commit + push
2. GitHub → Actions → Release → Run workflow
3. CI runs all gates (build → tests → prepublish → parity)
4. CI publishes with `NPM_TOKEN` or OIDC provenance
5. molecule-mcp publishes in the same dispatch when `mcp_publish` is checked

The `MLCL_ALLOW_PUBLISH=1` env var is a CI-ONLY concept — the workflow sets
it because CI IS the authorized publish path. Never set it locally.

## Post-publish reminder

- Remove any local test alias (`alias mlcl="node bin/run.js"`) — after
  publishing, the real command is `mlcl` (global install) or `npx mlcl`.
  For continued LOCAL development against the checkout, use a distinct name
  with the one-switch local profile:
  `alias mlcl-dev="MOLECULE_ENV=local node ~/Repos/molecule-workspace/mlcl/bin/run.js"`
  (local API/site URLs, telemetry off — explicit MOLECULE_* vars still win).

## Claude Code plugin (separate track)

Already staged at `integrations/claude-code/` — at launch: move contents to the
public `molecule-dev/molecule-claude-code` repo, then the install is
`/plugin marketplace add molecule-dev/molecule-claude-code` +
`/plugin install molecule@molecule`. Also eligible for Anthropic's official
marketplace submission if it opens to third parties.

## Quality-score notes (Smithery et al.)

Directories score servers on tool descriptions, naming, and annotations —
`mcp/src/server.ts` already carries per-tool `title`/`description` with
usage guidance and explicit input schemas; keep that discipline when adding
tools, it is literally the ranking input.
