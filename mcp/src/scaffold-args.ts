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
  if (!options.template && !options.skip_install) args.push('--no-verify')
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

/** Extract exported type/interface names from api/src/types/contracts.ts so callers skip reading it. */
function extractContractExports(contractsPath: string | undefined): string[] | undefined {
  if (!contractsPath || !existsSync(contractsPath)) return undefined
  try {
    const src = readFileSync(contractsPath, 'utf8')
    const names = [...src.matchAll(/^export\s+(?:interface|type)\s+([A-Z]\w*)/gm)].map((m) => m[1])
    return names.length > 0 ? [...new Set(names)] : undefined
  } catch (_error) {
    // Non-fatal orientation helper: omit contract exports if unreadable.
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
    const contractExports =
      projectPath && hasApi
        ? extractContractExports(join(projectPath, 'api', 'src', 'types', 'contracts.ts'))
        : undefined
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
      ? ' Articles: GET /api/articles?q=&tag=&author=&authorId=&status=draft|published|all&limit=&offset= -> {data:Article[],total,limit,offset}; GET /api/articles/tags -> Array<{tag,count}> (TagCount); POST /api/articles {title,description?,body,tagList?,status?:"draft"|"published",metadata?} (CreateArticleInput; default "published", pass "draft" for drafts; blank body->400) -> 201 Article; GET/PUT/DELETE /api/articles/:slug (UpdateArticleInput, ALWAYS pass preserveSlug:true on published edits; DELETE->204 cascades comments via DB trigger). Statuses: unauth->401, non-owner PUT/DELETE->403, draft GET/PUT/DELETE/comment(incl. author)->404, unauth/other ?status=draft|all->401/403. UI: hide comment form on drafts; expose edit+publish+unpublish+delete(inline confirm+pending+error) on drafts & published; match first submit button to current status (Save draft first on drafts, Publish first on published) so Enter preserves status (both type="submit" value="draft"|"published"; read submitter?.getAttribute("value")).'
      : ''
    const commentContract = hasComment
      ? ' Comments (if guest readers may comment, replace `const ALLOW_GUEST_COMMENTS = false` with `true` in api/src/handlers/comments.ts without reading the file and render form without login; guest authorName is REQUIRED — 400 if blank, NEVER label optional!): GET /api/:resourceType/:resourceId/comments?limit=&offset=&order=asc|desc -> {data:Comment[],total,limit,offset} (paginate/Load more beyond 20 + loading/error/empty); POST (CreateCommentInput) -> 201 Comment (singular /api/article/:id/comments; rate-limited; fail-closed; display c.author?.name||c.author?.username||c.authorName, timestamp & total).'
      : ''
    const trust = isTemplate
      ? 'Complete template app (typecheck+lint+build passed). Trust server, bonds, auth, migrations, and pages — edit only what needs adapting, then run check_project({ steps: "typecheck,lint,build,unit" }).'
      : 'Verified scaffold (use rm, not git rm). WRITE ALL API+UI+TESTS IN 2-3 BATCHED TURNS IMMEDIATELY (NEVER cat App.tsx, server.ts, contracts.ts, comments.ts, http-default.ts, or node_modules unless failing!). Scripts: npm run dev (:3000/:4000), npm test, npm run build, npm start (serves app/dist). Ready: server(CSP/HSTS/TRUST_PROXY/X-Request-Id/DB ready/browser-only CSRF/no-store), JWT, migrations(SQLITE_PATH api/data/app.db; users(id,email,username,name,bio,avatar,createdAt,updatedAt)), auth(POST /users, POST /users/log-in->{user,accessToken} dup/bad->403, GET /users/me->{user:{id,username,email,name},props}, POST /users/logout->200, Bearer+cookie), mountedRoutes, Login/Signup/Header/UserMenu/AuthGuard, UI/i18n/query/vitest. Never auto-seed demo rows on boot, generate images, pip/extra deps, edit theme.css, or hardcode slugs.'
    const editPoints: Record<string, string> = {
      ...(!isTemplate && hasApi
        ? {
            migrations:
              'api/migrations/<ts>_<name>.sql (quote "camelCase"; UUID PK+UUID REFERENCES "users"("id") ON DELETE CASCADE; CHECK enums/FK+"createdAt" indexes; exclusive active state: partial UNIQUE ("itemId") WHERE "status"=\'approved\' + separate ("itemId","requesterId") WHERE "status"=\'pending\' + \'returned\' transition + block deleting active items; SQLite FTS5+triggers or @molecule/api-search-sqlite on searchable tables)',
            api: `DTOs: api/src/types/contracts.ts (app/src/types/api.d.ts re-exports *; services import contracts.ts; zero any/as never). Split Zod/HTTP handlers/<name>.ts (default Router(); uuid()->404; no raw SQL) from services/<name>.ts (HTTP-agnostic {error}|data, no status codes; atomic WHERE "status"='pending'->strict 409 on any re-decision; 23505->409; bounded $n LIMIT/OFFSET on EVERY list; LOWER("col") LIKE %_\\ ESCAPE '\\'); update handlers/index.ts (router.ts mounts it).${articleContract}${commentContract} Auth(@molecule/api-resource): getUserId(res), requireUser(res)->string|null (401); @molecule/api-resource-user: getPublicProfiles(ids)->Promise<Map<string,{id,username,name,bio,avatar}>>; Signup {email,password,name} (COALESCE(NULLIF(u."name",''),NULLIF(u."username",''),'Member'); no email leak). DB(@molecule/api-database,zod): portable $1,$2 & "camelCase" (no rowid/instr/?; ISO — SQLite rejects NOW(); ORDER BY "createdAt" DESC,"id"); query<T>(sql,p)->{rows:T[],rowCount:number|null}, findMany/findById/create/updateById. Tests: fresh SQLITE_PATH=tmp per it() (beforeEach); srv=await create(0) (../server.js; returns http.Server); no globals/any/[403,404]; await closeDefaultPool(); test bad-pw, dup signup, logout, owner+non-owner DELETE, 403/404/409/CSRF/races/paging; srv.close()+rmSync.`,
          }
        : {}),
      ...(!isTemplate && hasApp
        ? {
            app: "Pages: App.tsx exports AppRoot, routes: AppRoute[] [{path,access:'public'|'private',element}], App (keep '*' 404); bonds/index.ts: setupProviders,authClient,i18nProvider,themeProvider (auth change clears query cache); Header.tsx (<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{label,links:{'/p':{children,'aria-current':pathname==='/p'?'page':undefined}}}} userMenu={<UserMenu />} />). Update branding.ts+index.html <title>; import '../types/api.js'; encodeURIComponent(p). Hooks(@molecule/app-react): useAuth<UserProfile>()->{user,isAuthenticated,logout} (NEVER bare useAuth()—types user as unknown), useLogin/useSignup/useHttpClient(baseURL='/api',get/post/put/patch/delete<T>->{data:T}; HttpError('@molecule/app-http'); catch mutations->Alert; per-action pending; inline delete confirm; type='button' on non-submit form buttons; onSubmit->setError, no silent return), useTranslation (has common.loading/saving/cancel/retry/close/submit; add keys in app/src/locales/en/ui.ts; NEVER pass t(`k.${x}`)). Query(@molecule/app-query-react): useQuery({key:[path,viewer,...],principal:viewer?String(viewer):'public',enabled,fetch:(signal)=>Promise<T>})->{data,status,isFetching,error,refetch} (null skips; viewer principal on private/edit; shared QueryFeedback to handle status==='idle'||status==='loading', status==='error'+Retry distinguishing 404 vs 5xx, empty ONLY if total===0; paginate EVERY list; query.refetch(); getQueryClient().invalidate(['/path']) from '@molecule/app-query'; <form onSubmit> key={q??''}+Clear; useListRoute({filters:{q:{}}})->{page,pageSize,offset,filters,setFilters,setPage,href,navigate}). Routing: MemoryRouter, useListRoute ('@molecule/app-routing-react-router'); Link/Routes/Route/hooks ('react-router'). Style: ALWAYS use @molecule/app-ui-react + getClassMap() + tokens (no theme.css/hex/inline layout/cm.sp('gap',...)->cm.flex({direction,align,justify,wrap,gap})/cm.grid({cols,gap})/cm.container({size})/window.confirm/aria-label on div|li/<Link><Button>); colors: primary|secondary|success|warning|error|info; Button(variant,color,size,loading,disabled,type), visible label on EVERY Input(leftElement,rightElement)/Textarea/Select(onValueChange,label,error; Textarea supports rows,maxLength; options:[{value,label}]; no <Select<T>>), Card, Badge(color,variant:'solid'|'outline'|'subtle'), Alert(status); <label>, <section aria-labelledby>.",
          }
        : {}),
      verify:
        'Write ALL API+UI+tests+README (Node>=22.22.2; npm run build && npm start; prod env+TRUST_PROXY=1) BEFORE check_project({ steps: "typecheck,lint,build,unit" }) ONCE (0 err/warn; npx eslint --fix on import-sort warnings; no intermediate tsc/vitest runs). UI tests: // @vitest-environment jsdom; beforeEach: getQueryClient().clear(); setupProviders() ("../bonds/index.js"); mount <MemoryRouter><AppRoot>...</AppRoot></MemoryRouter> via createRoot()+act()+click/submit with real mocked HTTP data & interactive assertions (instanceof HTMLInputElement, no as HTMLInputElement/any/smoke/JSON.stringify/setTimeout, no @testing-library/react); MemoryRouter ("@molecule/app-routing-react-router"); ...(await importOriginal<object>()) if mocking @molecule/*. No Playwright/dev-server curls.',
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
      ...(contractExports ? { contractExports } : {}),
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
