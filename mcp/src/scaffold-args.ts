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
      ? ' Articles: GET /api/articles?q=&tag=&author=&authorId=&status=draft|published|all&limit=&offset= -> {data:Article[],total,limit,offset}; GET /api/articles/tags -> Array<{tag,count}> (NOT string[]); POST /api/articles {title,description?,body,tagList?,status?:"draft"|"published"(default "published")} -> 201 Article; GET /api/articles/:slug -> Article; PUT /api/articles/:slug {title?,description?,body?,tagList?,status?,preserveSlug?} -> Article; DELETE /api/articles/:slug -> 204.'
      : ''
    const commentContract = hasComment
      ? ' Comments: GET /api/:resourceType/:resourceId/comments?limit=&offset= -> {data:Comment[],total,limit,offset}; POST /api/:resourceType/:resourceId/comments {body,parentId?} -> 201 Comment (singular resourceType, e.g. /api/article/:id/comments; auto-hydrates author; fail-closed on unregistered resourceTypes).'
      : ''
    const trust = isTemplate
      ? 'Complete template app (typecheck+lint+build passed). Trust server, bonds, auth, migrations, and pages — edit only what needs adapting, then run check_project({ steps: "typecheck,lint,build,unit" }).'
      : 'Verified scaffold (typecheck+lint+build passed). Server (security headers/CSP + cross-site/Origin CSRF + private no-store), migrations (SQLITE_PATH default api/data/app.db), JWT/bcrypt auth (POST /users, POST /users/log-in -> {user,accessToken}, GET /users/me, POST /users/logout, Bearer+httpOnly cookie), mountedRoutes, Login/Signup/Account, AppLayout/Header/UserMenu/AuthGuard, ClassMap, i18n, and query cache are live. Build directly from mountedRoutes, resourceModels, and editPoints — do NOT cat AGENTS.md, package.json, handlers/*.ts, server.ts, router.ts, bonds/*, Login/Signup/AuthGuard.tsx, or call read_package_doc for wired packages unless editing a specific route or a run fails.'
    const editPoints: Record<string, string> = {
      ...(hasApi
        ? {
            migrations:
              "api/migrations/$(node -p 'Date.now()')_<name>.sql (never ALTER package tables like users/articles/comments)",
            api: `Custom handlers: api/src/handlers/<name>.ts default Router(), mount via router.use("/<p>", r) in api/src/handlers/index.ts (at /api after JWT). Mounted resource routers in mountedRoutes are already wired in App/router.ts — edit in place, never re-mount.${articleContract}${commentContract} Auth: POST /api/users {email,password,name?,username?}, getUserId(res)/requireUser(res) (@molecule/api-resource), getPublicProfiles(ids) (@molecule/api-resource-user). DB (@molecule/api-database, zod installed): query<T>(sql,params)->{rows:T[]}, findMany<T>(t,{where:[{field,operator:"=",value}],orderBy,limit,offset})->T[], findById<T>(t,id)->T|null, findOne<T>(t,where)->T|null, create<T>(t,data)->{data:T}, updateById<T>(t,id,data)->{data:T}, deleteMany(t,where), withTransaction(fn). Tests: set process.env.SQLITE_PATH=tmp; await runMigrations() (../scripts/migrate.js); const srv=await create(0) (../server.js); const {port}=srv.address() as AddressInfo; await new Promise<void>(r=>srv.close(()=>r())) + rmSync(tmpDir,{recursive:true,force:true}).`,
          }
        : {}),
      ...(hasApp
        ? {
            app: "Pages: app/src/pages/<Page>.tsx + entries in `export const routes: AppRoute[]` ({path,access:'public'|'private',element}) in App.tsx (include '*' 404 fallback) + Header.tsx (<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{label,links:{'/p':{children}}}} userMenu={<UserMenu />} />; UserMenu shows Log in/Sign up when signed out). Update APP_NAME in app/src/branding.ts and <title> in app/index.html. Hooks (@molecule/app-react): useAuth<UserProfile>()->{user,isAuthenticated,logout}, useLogin(), useSignup(), useHttpClient() (baseURL='/api', get/post/put/patch/delete<T>(url)->Promise<{data:T}>, HttpError:{status,message,response}), useTranslation() (add EVERY new t() key to app/src/locales/en/ui.ts — compile-time checked!). Query (@molecule/app-query-react): useQuery({key:[path,viewer,...],principal:viewer?String(viewer):'public',enabled,fetch})->{data,status,isFetching,isPreviousData,error,refetch} (null skips; private principal=String(user.id), never constant; handle loading/error/empty; getQueryClient().invalidate([prefix]) from @molecule/app-query). Routing (@molecule/app-routing-react-router): useListRoute({pageSize,filters:{q:{defaultValue:''}}})->{filters,setFilters,page,pageSize,offset,href}. Edit forms: key child by record.id; hide comments on drafts; confirm/handle deletes. Style with getClassMap() (no cm.sp('gap',...)) + @molecule/app-ui-react: ColorVariant='primary'|'secondary'|'success'|'warning'|'error'|'info'; Button(variant,color,size,loading), Input(label,error), Select(label,options:[{value,label}],value,onValueChange,error), Textarea(label,error), Card, Badge(color,variant), Alert(status,title).",
          }
        : {}),
      verify:
        'Write independent API HTTP tests (signup/duplicate/login/logout, draft privacy for anon+other user+draft comment 404, author-only PUT/DELETE 403) and jsdom React UI tests (// @vitest-environment jsdom + react-dom/client; call setupAppQueryMemory() from "../bonds/app-query-memory.js" before rendering useQuery components; if mocking @molecule/* in vitest, spread ...(await importOriginal<object>()) because react-router aliases @molecule/app-routing-react-router). Update README.md with run/DB instructions. Always verify with check_project({ steps: "typecheck,lint,build,unit" }) rather than raw tsc/eslint/vitest (keeps errors compact). Do NOT install Chromium, write/run Playwright e2e, or spawn `npm run dev` + `sleep` curls unless browser E2E was explicitly requested.',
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
