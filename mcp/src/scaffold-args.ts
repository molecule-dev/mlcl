import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Arguments accepted by the MCP scaffold_project tool. */
export interface ScaffoldProjectOptions {
  name: string
  project_name?: string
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
  if (options.project_name) args.push('--project-name', options.project_name)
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
      'id, resourceType, resourceId, userId:string|null, authorName?:string|null, author?:{id,username,name,bio,avatar}|null, body, parentId:string|null, editedAt:string|null, createdAt, updatedAt'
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
      ? ' Articles: GET /api/articles?q=&tag=&author=&authorId=&status=draft|published|all&limit=&offset= -> {data:Article[],total,limit,offset}; GET /api/articles/tags -> Array<{tag,count}> (TagCount); POST /api/articles {title,description?,body,tagList?,status?:"draft"|"published",metadata?} (CreateArticleInput; status defaults "published", pass status:"draft" for drafts; blank body->400) -> 201 Article; GET/PUT/DELETE /api/articles/:slug (UpdateArticleInput, ALWAYS pass preserveSlug:true on published edits; DELETE->204 cascades comments). Statuses: unauth->401, non-owner PUT/DELETE->403, draft GET/PUT/DELETE/comment(incl. author)->404, unauth/other ?status=draft|all->401/403. UI: hide comment form on drafts; expose edit+publish+unpublish+delete(confirm+pending+error) on drafts & published; Enter preserves current status (Save draft & Publish both type="submit" via SubmitEvent.submitter).'
      : ''
    const commentContract = hasComment
      ? ' Comments (IMPORTANT: if unauthenticated/guest readers may comment, EDIT api/src/handlers/comments.ts to set ALLOW_GUEST_COMMENTS=true and render form without login!): GET /api/:resourceType/:resourceId/comments?limit=&offset=&order=asc|desc -> {data:Comment[],total,limit,offset}; POST (CreateCommentInput) -> 201 Comment (singular /api/article/:id/comments; rate-limited; fail-closed; display c.author?.name||c.author?.username||c.authorName, timestamp & total).'
      : ''
    const trust = isTemplate
      ? 'Complete template app (typecheck+lint+build passed). Trust server, bonds, auth, migrations, and pages — edit only what needs adapting, then run check_project({ steps: "typecheck,lint,build,unit" }).'
      : 'Verified scaffold (typecheck+lint+build ok). Scripts: npm run dev (:3000/:4000), npm test, npm run build, npm start (serves app/dist). Ready: server (CSP/HSTS/TRUST_PROXY/logs/browser-only CSRF/no-store), auto JWT (prod requires JWT_PRIVATE_KEY), migrations (SQLITE_PATH api/data/app.db; users(id,email,username,name,bio,avatar,createdAt,updatedAt)), auth (POST /users, POST /users/log-in->{user,accessToken}, GET /users/me, POST /users/logout, dup->403, Bearer+cookie), mountedRoutes, Login/Signup/Account, Header/UserMenu/AuthGuard, ClassMap, i18n, query, vitest. Edit in parallel; do NOT read handlers/ui.ts/AuthGuard/node_modules/.agents/skills/* or read_package_doc unless failing. Never auto-seed demo rows on boot, fetch remote images/fonts, add theme.css classes, or hardcode slugs.'
    const editPoints: Record<string, string> = {
      ...(hasApi
        ? {
            migrations:
              'api/migrations/$(node -p \'Date.now()\')_<name>.sql (schema only; never ALTER pkg tables; REFERENCES "users"("id") ON DELETE CASCADE, CHECK, indexes)',
            api: `Types: api/src/types/contracts.ts (re-exported in app/src/types/api.ts; no any). Handlers: thin api/src/handlers/<name>.ts default Router() + services/<name>.ts ({error} JSON; atomic SQL), mount in handlers/index.ts.${articleContract}${commentContract} Auth (@molecule/api-resource): getUserId(res)->string|null, requireUser(res)->string|null (helper, NOT middleware — sends 401 & returns null); @molecule/api-resource-user: getPublicProfiles(ids)->Promise<Map<string,{id,username,name,bio,avatar}>>; Signup {email,password,name} (COALESCE(NULLIF(u."name",''),NULLIF(u."username",''),'Member'); no email leak). DB (@molecule/api-database, zod): portable $1,$2 (ISO strings — SQLite rejects NOW(); no instr()/?); query<T>(sql,p)->{rows:T[],rowCount:number|null}, findMany/findById/findOne/create/updateById/deleteMany. API tests: SQLITE_PATH=tmp; srv=await create(0) (../server.js; returns http.Server; port=(srv.address() as AddressInfo).port); isolated it(); no any/eslint-disable; exact single status (no [401,403] arrays): bad-login, dup 403, logout, blank 400, draft+?status=draft(401/403/own)+comment 404(incl. author), non-owner 403/404, DELETE 204, search/tags/paging, guest+anti-spoof; srv.close()+rmSync(tmpDir).`,
          }
        : {}),
      ...(hasApp
        ? {
            app: "Pages: app/src/pages/<Page>.tsx + App.tsx (keep AppRoot, '*' 404, App(); routes: AppRoute[] [{path,access:'public'|'private',element}]) + Header.tsx (<AppHeader>+<UserMenu />; link member/author pages when signed in). Update branding.ts+index.html; import '../types/api.js' (no any); encodeURIComponent(param). Hooks (@molecule/app-react): useAuth<UserProfile>()->{user,isAuthenticated,logout}, useLogin(), useSignup(), useHttpClient() (baseURL='/api', get/post/put/patch/delete<T>->{data:T}, HttpError:{status,message,response} — show HttpError.message in forms), useTranslation() (add keys before '} satisfies UiTranslations' in app/src/locales/en/ui.ts; NEVER pass t(`k.${x}`) — literal/Record). Query (@molecule/app-query-react): useQuery({key:[path,viewer,...],principal:viewer?String(viewer):'public',enabled,fetch:(signal)=>Promise<T>})->{data,status,isFetching,error,refetch} (null skips; NEVER 'owner'/'editor' principal; owner check; handle status==='loading', status==='error', empty ONLY if total===0; query.refetch(); <Form key={id} initial={row}>; controlled search, no <form key={q}>). Routing (@molecule/app-routing-react-router): MemoryRouter, useListRoute; Link (not Button navigate); state={{from:location}} to /login. Style: ALWAYS use @molecule/app-ui-react + getClassMap() + tokens ONLY (no theme.css classes/hex bg-[#...]/cm.sp('gap',...)/div aria-label/<Link><Button>; <Link className={cm.button({variant,color,size})}>, type='submit', disable pending, <label>; Button, Input/Textarea/Select(onValueChange), Card, Badge(color,variant:'solid'|'outline'|'subtle'), Alert(status)).",
          }
        : {}),
      verify:
        'Write API+UI+tests+README (npm run build && npm start; JWT_PRIVATE_KEY/JWT_PUBLIC_KEY/TRUST_PROXY=1) BEFORE check_project({ steps: "typecheck,lint,build,unit" }) ONCE (0 err/warn). UI tests: // @vitest-environment jsdom; mount page/App via createRoot()+act()+click/submit (no typeof smoke, no @testing-library/react, no setTimeout, no any); setupProviders() ("../bonds/index.js") once; MemoryRouter (@molecule/app-routing-react-router); ...(await importOriginal<object>()) if mocking @molecule/*. No Playwright/dev-server curls.',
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
