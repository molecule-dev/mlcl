import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Arguments accepted by the MCP scaffold_project tool. */
export interface ScaffoldProjectOptions {
  name: string
  template?: string
  type?: string
  framework?: string
  locales?: string[]
  packages?: string
  api_contract?: string
  skip_install?: boolean
}

/** Build the real CLI call; auth derivation stays in mlcl's shared scaffold. */
export function scaffoldProjectCliArgs(options: ScaffoldProjectOptions): string[] {
  const args = ['create', options.name, '--no-interactive', '--json']
  if (options.template) args.push('--template', options.template)
  if (options.type) args.push('--type', options.type)
  const framework =
    options.framework ??
    (!options.template && (!options.type || options.type === 'full-stack' || options.type === 'app')
      ? 'react'
      : undefined)
  if (framework) args.push('--framework', framework)
  if (options.locales) args.push('--locales', options.locales.join(','))
  if (options.packages) args.push('--packages', options.packages)
  if (options.api_contract) args.push('--api-contract', options.api_contract)
  if (options.skip_install) args.push('--skip-install')
  return args
}

/** List filenames with a given suffix inside a project subdirectory, or undefined when absent. */
function listFiles(dir: string, suffix: string): string[] | undefined {
  if (!existsSync(dir)) return undefined
  try {
    const names = readdirSync(dir)
      .filter((name) => name.endsWith(suffix))
      .sort()
    return names.length > 0 ? names : undefined
  } catch (_error) {
    // Non-fatal orientation helper: omit listing if unreadable.
    return undefined
  }
}

/** Extract mounted `METHOD /api/...` routes from generated resource routers so callers don't have to read them. */
function extractMountedRoutes(
  handlersDir: string,
  files: string[] | undefined,
): Record<string, string[]> | undefined {
  if (!files || files.length === 0) return undefined
  const mounted: Record<string, string[]> = {}
  const routePattern = /\brouter\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g
  for (const file of files) {
    if (file === 'index.ts') continue
    try {
      const src = readFileSync(join(handlersDir, file), 'utf8')
      const routes: string[] = []
      let match: RegExpExecArray | null
      while ((match = routePattern.exec(src)) !== null) {
        const method = match[1].toUpperCase()
        const path = match[2].startsWith('/') ? `/api${match[2]}` : `/api/${match[2]}`
        const entry = `${method} ${path}`
        if (!routes.includes(entry)) routes.push(entry)
      }
      if (routes.length > 0) mounted[file] = routes
    } catch (_error) {
      // Skip unreadable handler files cleanly.
    }
  }
  return Object.keys(mounted).length > 0 ? mounted : undefined
}

/**
 * Strip the multi-kilobyte `capabilityMap` prose and large `packages` list from
 * `mlcl create --json` so an MCP caller does not replay 18–37 KB on every turn,
 * and include a compact 1-turn trust & edit-points brief derived from the scaffold.
 */
export function compactScaffoldResult(out: string): string {
  const start = out.indexOf('{')
  if (start === -1) return out
  const raw = out.slice(start)
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const pkgs = Array.isArray(parsed.packages) ? parsed.packages : []
    const map = Array.isArray(parsed.capabilityMap)
      ? (parsed.capabilityMap as Array<{ name?: string }>)
      : []
    const type = String(parsed.type ?? 'full-stack')
    const hasApi =
      type === 'full-stack' ||
      type === 'api' ||
      type === 'status-page' ||
      type === 'status-page-edge'
    const hasApp =
      type === 'full-stack' || type === 'app' || type === 'static' || type === 'status-page'
    const ports =
      hasApi && hasApp ? { api: 4000, app: 3000 } : hasApi ? { api: 4000 } : { app: 3000 }
    const projectPath = typeof parsed.path === 'string' ? parsed.path : undefined
    const handlersDir =
      projectPath && hasApi ? join(projectPath, 'api', 'src', 'handlers') : undefined
    const apiHandlers = handlersDir ? listFiles(handlersDir, '.ts') : undefined
    const mountedRoutes = handlersDir ? extractMountedRoutes(handlersDir, apiHandlers) : undefined
    const appPages =
      projectPath && hasApp
        ? listFiles(join(projectPath, 'app', 'src', 'pages'), '.tsx')
        : undefined
    const migrations =
      projectPath && hasApi ? listFiles(join(projectPath, 'api', 'migrations'), '.sql') : undefined
    const existingFiles =
      apiHandlers || appPages || migrations
        ? {
            ...(apiHandlers ? { apiHandlers } : {}),
            ...(appPages ? { appPages } : {}),
            ...(migrations ? { migrations } : {}),
          }
        : undefined
    const isTemplate = Boolean(parsed.template)
    const trust = isTemplate
      ? 'Complete template app already wired and verified (typecheck+lint+build). Trust the existing server, bonds, auth, migrations, and pages — inspect ONLY the specific files you need to adapt, then run check_project({ steps: "typecheck,lint,build,unit" }).'
      : 'Verified scaffold (typecheck+lint+build passed). Server lifecycle, DB migrations, JWT/bcrypt auth (POST /users, POST /users/log-in -> { user, accessToken }, GET /users/me, Authorization: Bearer), all endpoints in mountedRoutes, Login/Signup/Account pages, AppLayout/Header/AuthGuard, ClassMap, i18n, and query cache are ALREADY live and wired — TRUST them and do NOT read handlers/*.ts, server.ts, router.ts, bonds/*, Login.tsx, Signup.tsx, AuthGuard.tsx, or node_modules/@molecule/* unless editing a specific route or a run fails.'
    const editPoints: Record<string, string> = {
      ...(hasApi
        ? {
            migrations:
              "api/migrations/$(node -p 'Date.now()')_<name>.sql (never ALTER/write package tables like users/articles/comments)",
            api: 'Add custom api/src/handlers/<feature>.ts exporting default Router(), mount via router.use("/<prefix>", featureRouter) in api/src/handlers/index.ts (auto-mounted under /api after JWT middleware). Scaffolded resource routers (articles.ts, comments.ts, auth.ts) are ALREADY mounted in App/router.ts — edit in place, never re-mount in handlers/index.ts. Auth: getUserId(res)/requireUser(res) from @molecule/api-resource; public display names: getPublicProfiles(ids). API tests: set SQLITE_PATH, call runMigrations() (../scripts/migrate.js) and create(0) (../server.js).',
          }
        : {}),
      ...(hasApp
        ? {
            app: "Add app/src/pages/<Page>.tsx, add <Route> in app/src/App.tsx and nav links in app/src/components/Header.tsx (<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{ label, links: { '/path': { children } } }} userMenu={<UserMenu />} />). Data: useQuery({ key: [path, viewerId, ...], principal: viewerId || 'public', enabled: ready, fetch }) -> { data, status, isFetching, isPreviousData, error, refetch } (or null to skip; principal must be String(user.id) for private data, never a constant like 'editor'; invalidate via getQueryClient().invalidate([prefix]) from @molecule/app-query) + useHttpClient() (baseURL is already '/api' — pass '/posts', not '/api/posts'; HttpError has { status, message, response }) + useAuth/useLogin/useSignup<UserProfile>() + useListRoute({ pageSize, filters }) -> { filters, setFilters, page, pageSize, offset, href } from @molecule/app-routing-react-router; Copy: t(key, values, { defaultValue }) works without editing src/locales/; Edit forms: key child by record.id instead of syncing state in useEffect; Styling: const cm = getClassMap() (no cm.sp('gap', ...)); UI: Button, Input, Select (options), Textarea, Card, Badge, Alert (status='error').",
          }
        : {}),
      verify:
        'Frontend unit tests have vitest + jsdom pre-installed (// @vitest-environment jsdom + react-dom/client — no extra npm install). Run check_project({ steps: "typecheck,lint,build,unit" }) when done. Do NOT install Chromium, run Playwright e2e, or spawn background `npm run dev` + `sleep` curls unless the user explicitly requested browser E2E tests.',
    }
    const { packages: _p, capabilityMap: _c, ...rest } = parsed
    const compact = {
      ...rest,
      ports,
      packageCount: pkgs.length,
      ...(pkgs.length <= 12 ? { packages: pkgs } : {}),
      ...(map.length > 0 ? { configuredCapabilities: map.map((e) => e.name).filter(Boolean) } : {}),
      ...(existingFiles ? { existingFiles } : {}),
      ...(mountedRoutes ? { mountedRoutes } : {}),
      trust,
      editPoints,
    }
    return JSON.stringify(compact, null, 2)
  } catch (_error) {
    // Non-JSON CLI output (e.g. unexpected banner or error text): pass through unchanged.
    return raw
  }
}
