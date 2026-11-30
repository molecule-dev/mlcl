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

/** Shape of a registry responseRecord entry. */
interface RegistryResponseRecord {
  name: string
  fields: Array<{ name: string; type: string; optional?: boolean }>
}

/** Format a responseRecord field compactly (default type is string). */
function formatRecordField(field: { name: string; type: string; optional?: boolean }): string {
  const opt = field.optional ? '?' : ''
  const compactType = field.type.replace(/\s+/g, ' ').replace(/;\s*/g, ';').trim()
  if (compactType === 'string') return `${field.name}${opt}`
  return `${field.name}${opt}:${compactType}`
}

/** Extract compact response model summaries for installed @molecule/api-resource-* packages. */
function extractResourceModels(
  packages: unknown[],
  mountedRoutes: Record<string, string[]> | undefined,
  registryFile: string | undefined,
): Record<string, string> | undefined {
  const names = packages.filter(
    (pkg): pkg is string => typeof pkg === 'string' && pkg.startsWith('@molecule/api-resource-'),
  )
  const models: Record<string, string> = {}
  if (registryFile && existsSync(registryFile) && names.length > 0) {
    try {
      const parsed = JSON.parse(readFileSync(registryFile, 'utf8')) as {
        packages?: Record<string, { responseRecord?: RegistryResponseRecord }>
      }
      const catalog = parsed.packages ?? {}
      for (const pkg of names) {
        const record = catalog[pkg]?.responseRecord
        if (!record || !Array.isArray(record.fields) || record.fields.length === 0) continue
        models[record.name] = record.fields.map(formatRecordField).join(', ')
      }
    } catch (_error) {
      // Non-fatal orientation helper: omit registry-derived models if unreadable.
    }
  }
  if (
    !models.Comment &&
    (names.includes('@molecule/api-resource-comment') || Boolean(mountedRoutes?.['comments.ts']))
  ) {
    models.Comment =
      'id, resourceType, resourceId, userId, author?:{id,username,name,bio,avatar}|null, body, parentId:string|null, editedAt:string|null, createdAt, updatedAt'
  }
  return Object.keys(models).length > 0 ? models : undefined
}

/**
 * Strip the multi-kilobyte `capabilityMap` prose and large `packages` list from
 * `mlcl create --json` so an MCP caller does not replay 18–37 KB on every turn,
 * and include a compact 1-turn trust & edit-points brief derived from the scaffold.
 */
export function compactScaffoldResult(out: string, registryFile?: string): string {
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
    const resourceModels = hasApi
      ? extractResourceModels(pkgs, mountedRoutes, registryFile)
      : undefined
    const appPages =
      projectPath && hasApp
        ? listFiles(join(projectPath, 'app', 'src', 'pages'), '.tsx')
        : undefined
    const migrations =
      projectPath && hasApi ? listFiles(join(projectPath, 'api', 'migrations'), '.sql') : undefined
    const existingFiles =
      apiHandlers || appPages
        ? {
            ...(apiHandlers ? { apiHandlers } : {}),
            ...(appPages ? { appPages } : {}),
            ...(migrations ? { migrationCount: migrations.length } : {}),
          }
        : undefined
    const isTemplate = Boolean(parsed.template)
    const hasArticle =
      pkgs.includes('@molecule/api-resource-article') || Boolean(mountedRoutes?.['articles.ts'])
    const hasComment =
      pkgs.includes('@molecule/api-resource-comment') || Boolean(mountedRoutes?.['comments.ts'])
    const articleContract = hasArticle
      ? ' Articles: GET /api/articles?q=&tag=&author=&authorId=&status=draft|published|all&limit=&offset= -> {data:Article[],total,limit,offset}; GET /api/articles/tags -> Array<{tag,count}> (NOT string[]); POST /api/articles {title,description?,body,tagList?,status?:"draft"|"published"(default "published"),metadata?} -> 201 Article; GET /api/articles/:slug -> Article; PUT /api/articles/:slug {title?,description?,body?,tagList?,status?,preserveSlug?,metadata?} -> Article (pass preserveSlug:true on published edits); DELETE /api/articles/:slug -> 204. Draft comments are already blocked server-side (incl. author); hide comment form on drafts & test it + non-owner PUT/DELETE.'
      : ''
    const commentContract = hasComment
      ? ' Comments: GET /api/:resourceType/:resourceId/comments?limit=&offset= -> {data:Comment[],total,limit,offset}; POST /api/:resourceType/:resourceId/comments {body,parentId?} -> 201 Comment (singular resourceType, e.g. /api/article/:id/comments; auto-hydrates author; fail-closed on unregistered resourceTypes).'
      : ''
    const trust = isTemplate
      ? 'Complete template app (typecheck+lint+build passed). Trust server, bonds, auth, migrations, and pages — edit only what needs adapting, then run check_project({ steps: "typecheck,lint,build,unit" }).'
      : 'Verified scaffold (typecheck+lint+build passed). Scripts: npm run dev (app :3000, api :4000, Vite /api->:4000), npm test, npm run build, npm start (serves app/dist). Server (CSP/headers, access logs, browser-only CSRF [fetch() needs no header], private no-store), auto JWT (prod needs JWT_PRIVATE_KEY), migrations (SQLITE_PATH default api/data/app.db; users(id,email,username,name,bio,avatar,createdAt,updatedAt)), auth (POST /users, POST /users/log-in->{user,accessToken}, GET /users/me, POST /users/logout, Bearer+cookie), mountedRoutes, Login/Signup/Account, Header/UserMenu/AuthGuard, ClassMap, i18n, query cache, vitest configs are live. Write/Edit in parallel. Skip reading AGENTS.md, package.json, vitest.config.*, migrations/*, handlers/*, server.ts, router.ts, bonds/*, locales/en/ui.ts, Login/Signup/AuthGuard.tsx, node_modules/@molecule/*, or read_package_doc unless a run fails.'
    const editPoints: Record<string, string> = {
      ...(hasApi
        ? {
            migrations:
              'api/migrations/$(node -p \'Date.now()\')_<name>.sql (never ALTER package tables; add REFERENCES "users"("id") ON DELETE CASCADE, CHECK, partial UNIQUE/lookup indexes)',
            api: `Handlers: thin api/src/handlers/<name>.ts default Router() + api/src/services/<name>.ts for custom DB/logic ({error} JSON; atomic SQL e.g. WHERE status='pending'), mount in api/src/handlers/index.ts (at /api after JWT).${articleContract}${commentContract} Auth (@molecule/api-resource): getUserId(res)->string|null, requireUser(res)->string|null (helper, NOT middleware — sends 401 & returns null); @molecule/api-resource-user: getPublicProfiles(ids)->Promise<Map<string,{id,username,name,bio,avatar}>>; Signup {email,password,name} (display COALESCE(NULLIF(u."name",''),NULLIF(u."username",''),'Member'); never expose email). DB (@molecule/api-database, zod installed): portable $1,$2 (pass ISO strings — SQLite rejects NOW(); no instr()/?); query<T>(sql,p)->{rows:T[],rowCount:number|null}, findMany<T>(t,{where:[{field,operator:"=",value}],orderBy,limit,offset})->T[], findById/findOne/create/updateById/deleteMany. API tests: SQLITE_PATH=tmp; srv=await create(0) (../server.js; returns http.Server, runs bonds+migrations+JWT; port=(srv.address() as AddressInfo).port); test error/conflict/non-owner paths; srv.close()+rmSync(tmpDir).`,
          }
        : {}),
      ...(hasApp
        ? {
            app: "Pages: app/src/pages/<Page>.tsx + App.tsx (keep AppRoot, update routes: AppRoute[] [{path,access:'public'|'private',element}] incl. '*' 404, keep App()) + Header.tsx (<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{label,links:{'/p':{children}}}} userMenu={<UserMenu />} />). Update branding.ts APP_NAME + index.html <title>. Hooks (@molecule/app-react): useAuth<UserProfile>()->{user,isAuthenticated,logout}, useLogin(), useSignup(), useHttpClient() (baseURL='/api', get/post/put/patch/delete<T>->Promise<{data:T}>, HttpError:{status,message,response}), useTranslation() (add ALL new t() keys before '} satisfies UiTranslations' in app/src/locales/en/ui.ts; NEVER pass t(`k.${x}`) — literals or Record<K,'k1'|'k2'>). Query (@molecule/app-query-react): useQuery({key:[path,viewer,...],principal:viewer?String(viewer):'public',enabled,fetch:(signal)=>Promise<T>})->{data,status,isFetching,isPreviousData,error,refetch} (null skips; handle status==='loading', status==='error', empty separately; query.refetch() after mutating; edit forms: <Form key={id} initial={row}>, no useEffect setState). Routing (@molecule/app-routing-react-router): MemoryRouter (NOT react-router), useListRoute. Style: ALWAYS use @molecule/app-ui-react + getClassMap() (no cm.sp('gap',...), no unstyled HTML/huge .css; disable submit while pending; pair inputs with <label>; color:'primary'|'secondary'|'success'|'warning'|'error'|'info'; Button, Input/Textarea(onChange:(e)=>set((e.target as HTMLInputElement).value)), Select(options:[{value,label}],onValueChange), Card, Badge(color,variant:'solid'|'outline'|'subtle'), Alert(status)).",
          }
        : {}),
      verify:
        'Write API + UI + API tests + UI page test + README.md FIRST, then run check_project({ steps: "typecheck,lint,build,unit" }) ONCE (no intermediate loops). UI tests: // @vitest-environment jsdom; render a real page (no @testing-library/react; react-dom/client + act()); call setupProviders() ("../bonds/index.js") once; MemoryRouter (@molecule/app-routing-react-router); spread ...(await importOriginal<object>()) if mocking @molecule/*. No Playwright/dev-server curls.',
    }
    const {
      packages: _p,
      capabilityMap: _c,
      next: _next,
      secrets: _secrets,
      envToSet,
      installSkipped,
      injectSkipped,
      pendingSetup,
      ...rest
    } = parsed
    const hasEnvToSet =
      envToSet !== null &&
      typeof envToSet === 'object' &&
      Object.keys(envToSet as Record<string, unknown>).length > 0
    const compact = {
      ...rest,
      ...(hasEnvToSet ? { envToSet } : {}),
      ...(installSkipped === true ? { installSkipped } : {}),
      ...(Array.isArray(injectSkipped) && injectSkipped.length > 0 ? { injectSkipped } : {}),
      ...(Array.isArray(pendingSetup) && pendingSetup.length > 0 ? { pendingSetup } : {}),
      ports,
      packageCount: pkgs.length,
      ...(pkgs.length <= 12 ? { packages: pkgs } : {}),
      ...(map.length > 0 ? { configuredCapabilities: map.map((e) => e.name).filter(Boolean) } : {}),
      ...(existingFiles ? { existingFiles } : {}),
      ...(mountedRoutes ? { mountedRoutes } : {}),
      ...(resourceModels ? { resourceModels } : {}),
      trust,
      editPoints,
    }
    return JSON.stringify(compact)
  } catch (_error) {
    // Non-JSON CLI output (e.g. unexpected banner or error text): pass through unchanged.
    return raw
  }
}
