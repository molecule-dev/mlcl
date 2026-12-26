/**
 * Which of this server's tools a harness puts in the model's prompt before its first turn.
 *
 * Claude Code defers MCP tools behind its ToolSearch tool: the model sees only their names until
 * it asks for a schema, so its first Molecule step costs a turn of its own. A tool whose `_meta`
 * carries `anthropic/alwaysLoad: true` is loaded up front instead. In the 2026-11-23 find eval,
 * Claude Code spent a ToolSearch turn on `search_packages` and `read_package_doc` before calling
 * either. Codex reads no such field and defers every MCP tool behind its own tool search, so
 * `mlcl setup` registers this server twice for Codex: one entry exposing these tools up front and
 * one the rest (`CODEX_UP_FRONT_TOOLS` in mlcl's src/lib/agent-harnesses.ts, kept equal to this list
 * by a test).
 *
 * The up-front tools are the ones a coding agent calls first for any task: finding a package and
 * reading its doc, then starting an app, adding a package or checking the project. Their schemas
 * come to about 7 KB; the other tools stay deferred.
 *
 * @module
 */

/** The tools loaded up front, by name. */
export const UP_FRONT_TOOLS: readonly string[] = [
  'search_packages',
  'read_package_doc',
  'list_templates',
  'scaffold_project',
  'add_package',
  'check_project',
]

/**
 * The core local coding tools registered directly in compact default stdio mode.
 * Cloud/deploy/sandbox/DB/domain/env/hosted-AI tools stay behind {@link PLATFORM_GATEWAY_TOOL}
 * unless `--all-tools` or `MOLECULE_MCP_TOOLS=all` is requested.
 */
export const CORE_LOCAL_TOOLS: ReadonlySet<string> = new Set([
  ...UP_FRONT_TOOLS,
  'swap_provider',
  'remove_package',
  'find_example',
  'add_locale',
  'report_capability_gap',
])

/** Single progressive-disclosure tool exposing all platform/cloud/hosted-AI tools on demand. */
export const PLATFORM_GATEWAY_TOOL = 'molecule_platform'

/** The `_meta` a tool in {@link UP_FRONT_TOOLS} registers with. */
export const LOAD_UP_FRONT = { 'anthropic/alwaysLoad': true } as const
