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

/** `find_example`'s compatibility description. */
export const FIND_EXAMPLE_DESCRIPTION =
  'Compatibility entry point: use `search_packages` and `read_package_doc` for current package contracts and documentation.'

export const LIST_TEMPLATES_SLUG_DESCRIPTION =
  'Template slug: return its catalog (data model, API handlers, screens) to judge whether it fits'

const WHEN = [
  'Molecule (molecule.dev): @molecule/* JS/TS packages, new or existing, built with Molecule or not. Bonds: `setProvider`/`createProvider`->core. Check `src/resources/*.ts` & `src/bonds/` first; batch `search_packages` & `read_package_doc` (contract-first <=8 KB, <=20 KB detailed; `view: "types"`, `symbols`/`section`/`search`) over node_modules/@molecule/*.',
]

const ADD =
  'Non-Molecule projects: writes bond files only and prints the one call to add at startup.'

const GAPS = `- Gaps: if \`search_packages\` has no reusable fit, call \`report_capability_gap\` (no PII; \`${CLI_COMMAND} telemetry off\`).`

const LOCAL_BASE = [
  ...WHEN,
  `- Packages: \`search_packages\` by intent (\`queries\`<=6, \`limit: 6\`); \`add_package\` (batch \`names\`; peers under \`legacy-peer-deps=true\`); \`swap_provider\`; \`remove_package\`; \`read_package_doc\`. ${ADD}`,
  `- New app: \`scaffold_project\` (\`name:"."\`,\`packages\`;\`type:"static",framework:"none"\` static Node or \`static-site\` SPA). \`list_templates\` only if it covers the core of the request. Omit \`e2e\` for routine full-stack apps and general requests to add tests. Use HTTP integration tests and rendered route tests. Set \`e2e: true\` when browser verification is requested or behavior depends on layout, focus, touch, scrolling or other browser features. When \`e2e\` is omitted, HTTP integration and rendered route tests via \`check_project\` are complete; do not download ad-hoc headless browsers (Playwright or \`@sparticuz/chromium\`) for routine visual checks. Trust \`alreadyWired\`/\`contracts\` (\`editMap\` lists available extension seams, \`renderRoute\`/\`startTestApi\`); verify via \`check_project\`.`,
  `- Execution: \`read_package_doc\`/\`scaffold_project\`/\`add_package\`/\`remove_package\`/\`check_project\` run synchronously. Await finite doc, build, creation, test calls before reading generated files or installed contracts; allow 120 seconds (no short yield or wait polling loops); batch independent lookups. Browser fix: \`${CLI_COMMAND} doctor --fix\`.`,
  GAPS,
]

const LOCAL_COMPACT = [
  ...LOCAL_BASE,
  '- Platform: `molecule_platform` (`list|describe|call`) for deploy, login, env, DB, domains, sandboxes, AI/media.',
]

const HOSTED = [
  ...WHEN,
  `- Packages: \`search_packages\` compares (\`queries\`<=6 or \`query\`; top hits include \`exports\`, Quick Starts, env vars); \`read_package_doc\` (contract-first default; batch \`packages\` or \`name\`, optional \`symbols\`/\`members\`/\`section\`/\`search\`). Install: \`${CLI_COMMAND} add @molecule/<name> --inject\` (peers under \`legacy-peer-deps=true\`, incl. static), swap: \`${CLI_COMMAND} swap\`, prune: \`${CLI_COMMAND} remove --unused\`. ${ADD}`,
  `- New app: \`list_templates\` with \`query\` (<=1-2 \`slug\`s); use a template only if it covers the core of the request, else \`${CLI_COMMAND} create <name> --type full-stack --framework react --packages <list> --no-interactive\` (pass selected packages once; \`@molecule/api-resource-user\` adds Login/Signup). Omit \`e2e\` for routine full-stack apps and general requests to add tests. Use HTTP integration tests and rendered route tests. Set \`e2e: true\` when browser verification is requested or behavior depends on layout, focus, touch, scrolling or other browser features. When \`e2e\` is omitted, HTTP integration and rendered route tests via \`${CLI_COMMAND} check\` are complete; do not download ad-hoc headless browsers (Playwright or \`@sparticuz/chromium\`) for routine visual checks. Await finite doc, build, and test calls synchronously rather than short-yield wait polling. Full rules: \`molecule://conventions\`.`,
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
