/**
 * What each Molecule MCP server tells a client at `initialize`.
 *
 * Clients that show server instructions put this text in the agent's context
 * when a session starts. For the agents `mlcl setup` can give only the MCP
 * server, and for platforms that connect to the hosted URL, it is the one place
 * that says when to reach for Molecule; without it they see a list of tools and
 * nothing that says to prefer them. The full conventions stay in the
 * `molecule://conventions` resource. This is the short form, kept under 2 KB so
 * no client truncates it.
 *
 * @module
 */

/** Which server is speaking: the local stdio one, or the read-only hosted one. */
import { CLI_COMMAND } from '#cli-command'

export type ServerFace = 'local' | 'hosted'

/** The longest instructions text either server sends. */
export const SERVER_INSTRUCTIONS_MAX_CHARS = 2000

/**
 * `list_templates`, as both servers describe it. A template is a complete app, so the description
 * carries the rule for choosing one, the same rule `mlcl templates` prints in its header.
 */
export const LIST_TEMPLATES_DESCRIPTION =
  "Search flagship app templates with `query` (e.g. 'blog', 'crm') to get only top matches, or pass `slug` for one template's catalog. Start from a template only when its catalog covers the core of the request and its services fit; otherwise scaffold a custom stack."

export const LIST_TEMPLATES_QUERY_DESCRIPTION =
  'Keywords describing the app (e.g. "blog", "crm", "inventory") to return only top matching templates'

/** `list_templates`'s `slug` argument. */
export const FIND_EXAMPLE_DESCRIPTION =
  'Find a working, tested example slice for a feature (Google sign-in, Stripe checkout, file uploads, an audit log). Pass `query` in plain words, `slice` for its README, and `file` for one file.'

export const LIST_TEMPLATES_SLUG_DESCRIPTION =
  'Template slug: return its catalog (data model, API handlers, screens) to judge whether it fits'

const WHEN = [
  'Molecule (molecule.dev) provides snap-together @molecule/* packages for JS/TS projects: new or existing, built with Molecule or not. Every bond follows `setProvider(provider)` or `createProvider(config)` -> call the core interface. Trust `search_packages` (`exports` + `quickStart`) and compose directly; batch `read_package_doc` with `view: "contract"` and `symbols`/`members` in one call for installed signatures and followed types (or `sections`/`search` for prose) instead of reading node_modules/@molecule/*.',
]

const ADD =
  'In a non-Molecule project, it writes only bond files and prints the one call to add at startup.'

const GAPS = `- Gaps: when \`search_packages\` has no fit for a reusable package/component/provider, call \`report_capability_gap\` (no PII; \`${CLI_COMMAND} telemetry off\` opts out).`

const LOCAL_BASE = [
  ...WHEN,
  `- Packages: \`search_packages\` (\`queries\` <=6 or \`query\`, \`limit: 6\`); \`add_package\` (\`names\`/\`name\`/\`query\`) installs, wires & prints contracts; \`swap_provider\`; \`remove_package\`; \`read_package_doc\` (\`packages\` + \`view: "contract"\` + \`symbols\`/\`members\`). ${ADD}`,
  '- New app: call `scaffold_project` (`name: "."`) right away. Static sites: `type: "static", framework: "none"` (lean Node generator; `e2e: true` only if requested) or `template: "static-site"` (React SPA). SQLite full-stack: pass `@molecule/api-database-sqlite`, `@molecule/api-resource-user` (scaffolds Login/Signup; skip `@molecule/app-auth-ui-*` unless OAuth/custom auth), `@molecule/api-search-sqlite`, plus matching `@molecule/*` (`framework: "react"`). Use `list_templates` only when a flagship template covers the core. Trust `scaffold_project` (`editMap`, `mountedRoutes`, `resourceModels`, `editPoints`); verify ONCE with `check_project`.',
  '- Long tools: scaffold_project, add_package, remove_package, and check_project take 10 to 60 seconds; let the call block to completion instead of polling.',
  GAPS,
]

const LOCAL_COMPACT = [
  ...LOCAL_BASE,
  '- Platform: call `molecule_platform` (`action: "list" | "describe" | "call"`) for cloud deploy, login, env vars, hosted DB, domains, sandboxes, or hosted AI/media tools.',
]

const HOSTED = [
  ...WHEN,
  `- Packages: \`search_packages\` compares (\`queries\` batch up to 6 or \`query\`; top hits include \`exports\`, Quick Starts, env vars); \`read_package_doc\` (batch \`packages\` with \`view: "contract"\` + \`symbols\`/\`members\`, or \`sections\`/\`search\`) for signatures, options, defaults, tokens, or examples. Install via \`${CLI_COMMAND} add @molecule/<name> --inject\`, swap via \`${CLI_COMMAND} swap\`, remove unused via \`${CLI_COMMAND} remove --unused\`. ${ADD}`,
  `- New app: \`list_templates\` with \`query\` (at most 1-2 \`slug\`s); use a template only when it covers the core of the request, else \`${CLI_COMMAND} create <name> --type full-stack --framework react --packages <list> --no-interactive\` (\`@molecule/api-resource-user\` already scaffolds Login/Signup pages; add \`@molecule/app-auth-ui-*\` only for OAuth/custom auth). Full rules: \`molecule://conventions\`.`,
  GAPS,
]

/**
 * The instructions one server sends.
 *
 * @param face - `local` for the stdio server, `hosted` for the read-only HTTP one.
 * @param mode - `all` (default) when all platform tools are exposed directly, or `compact` when
 *   platform tools sit behind `molecule_platform`.
 * @returns The text, naming only tools that server registers.
 */
export function serverInstructions(face: ServerFace, mode: 'all' | 'compact' = 'all'): string {
  if (face === 'hosted') return HOSTED.join('\n')
  return (mode === 'compact' ? LOCAL_COMPACT : LOCAL_BASE).join('\n')
}
