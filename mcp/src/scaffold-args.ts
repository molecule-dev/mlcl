import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

/** Arguments accepted by the MCP scaffold_project tool. */
export interface ScaffoldProjectOptions {
  name: string
  project_name?: string
  template?: string
  type?: string
  backend?: 'node' | 'python'
  framework?: string
  locales?: string[]
  packages?: string
  api_contract?: string
  skip_install?: boolean
  e2e?: boolean
}

/** Build the real CLI call; auth derivation stays in mlcl's shared scaffold. */
export function scaffoldProjectCliArgs(options: ScaffoldProjectOptions): string[] {
  const args = ['create', options.name, '--no-interactive', '--json']
  if (!options.template && !options.skip_install) args.push('--no-verify')
  if (!options.template && options.e2e !== true) args.push('--no-e2e')
  if (options.project_name) args.push('--project-name', options.project_name)
  if (options.template) args.push('--template', options.template)
  if (options.type) args.push('--type', options.type)
  if (options.backend) args.push('--backend', options.backend)
  const framework =
    options.framework ??
    (options.backend !== 'python' &&
    !options.template &&
    (!options.type || options.type === 'full-stack' || options.type === 'app')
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

/** Extract actual exported value/function/interface names from a TypeScript source file. */
function extractExportedSymbols(filePath: string): string[] {
  if (!existsSync(filePath)) return []
  try {
    const src = readFileSync(filePath, 'utf8')
    const names: string[] = []
    for (const m of src.matchAll(
      /^export\s+(?:async\s+)?(?:function|const|let|class|interface|type)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm,
    )) {
      if (m[1] && !names.includes(m[1])) names.push(m[1])
    }
    return names
  } catch (_error) {
    return []
  }
}

/** Extract field names declared directly inside `export interface Post { ... }`. */
function extractInterfaceFields(filePath: string, interfaceName: string): string[] {
  if (!existsSync(filePath)) return []
  try {
    const src = readFileSync(filePath, 'utf8')
    const match = new RegExp(
      `export\\s+interface\\s+${interfaceName}\\s*\\{([\\s\\S]*?)\\n\\}`,
    ).exec(src)
    if (!match?.[1]) return []
    const fields: string[] = []
    for (const line of match[1].split('\n')) {
      const f = /^\s*([A-Za-z_$][A-Za-z0-9_$]*)\??\s*:/.exec(line)
      if (f?.[1] && !fields.includes(f[1])) fields.push(f[1])
    }
    return fields
  } catch (_error) {
    return []
  }
}

/**
 * Derive truthful exported contracts directly from generated static/node TypeScript sources,
 * falling back to the canonical template exports only when `projectPath` is absent.
 */
function buildStaticNodeContractsNote(projectPath: string | undefined): string {
  const siteExports = projectPath
    ? extractExportedSymbols(join(projectPath, 'src', 'site.ts')).filter((s) => /^[a-z]/.test(s))
    : []
  const contentExports = projectPath
    ? extractExportedSymbols(join(projectPath, 'src', 'content.ts')).filter((s) => /^[a-z]/.test(s))
    : []
  const postFields = projectPath
    ? extractInterfaceFields(join(projectPath, 'src', 'content.ts'), 'Post')
    : []
  const renderExports = projectPath
    ? extractExportedSymbols(join(projectPath, 'src', 'render.ts')).filter((s) => /^[a-z]/.test(s))
    : []
  const hooksExports = projectPath
    ? extractExportedSymbols(join(projectPath, 'src', 'site-hooks.ts')).filter((s) =>
        /^[a-z]/.test(s),
      )
    : []
  const buildExports = projectPath
    ? extractExportedSymbols(join(projectPath, 'src', 'build.ts')).filter((s) => /^[a-z]/.test(s))
    : []

  const siteList =
    siteExports.length > 0
      ? siteExports.join(', ')
      : 'loadEnvFile, normalizeBasePath, resolveMountedDir, resolveSiteConfig, withBase, absoluteUrl'
  const contentList =
    contentExports.length > 0
      ? contentExports.join(', ')
      : 'initContentBonds, loadPosts, collectTags, paginate'
  const postList =
    postFields.length > 0
      ? postFields.join(', ')
      : 'slug, title, date, description, tags, body, html, toc, blocks, readingMinutes, sourcePath, rawMarkdown, frontMatter'
  const renderList =
    renderExports.length > 0
      ? renderExports.join(', ')
      : 'renderLayout, renderHomePage, renderPostPage, renderTagsPage, renderTagPage, renderAboutPage, renderNotFoundPage'
  const hooksList = hooksExports.length > 0 ? hooksExports.join(', ') : 'siteHooks'
  const buildList = buildExports.length > 0 ? buildExports.join(', ') : 'buildSite'

  return (
    `Exported contracts (verified from src/): ` +
    `src/site.ts exports ${siteList}; ` +
    `src/content.ts exports ${contentList} (Post fields: ${postList}; uses @molecule/api-content-markdown [slugFrom: 'frontMatter'|'filename' default 'frontMatter', includeDrafts: false, deterministic date-desc then slug-asc sort] + @molecule/app-markdown-marked); ` +
    `src/render.ts exports ${renderList}; ` +
    `src/site-hooks.ts exports ${hooksList} (BuildSiteHooks: routes, enrichPosts, renderPost, extraFiles, watchDirs, validateDist); ` +
    `src/build.ts exports ${buildList} (atomic dist/ staging + @molecule/api-sitemap-xml RSS/Atom/sitemap + llms.txt + posts.json + secret/empty-HTML validation); ` +
    `src/dev.ts runs local HTTP server + serialized watch; public/site.css, posts/*.md, vitest.config.ts (excludes dist/ and e2e/), src/__tests__/build.test.ts. ` +
    `For margin-note or side-column HTML layouts, @molecule/app-margin-notes-html is available via search_packages. ` +
    `Batch discovery in ONE search_packages({ queries: [...] }) call, then batch installs in ONE add_package({ names }) call.`
  )
}

/** Extract exported type/interface names (including `export type { ... }`) from api/src/types/contracts.ts. */
function extractContractExports(contractsPath: string | undefined): string[] | undefined {
  if (!contractsPath || !existsSync(contractsPath)) return undefined
  try {
    const src = readFileSync(contractsPath, 'utf8')
    const direct = [...src.matchAll(/^export\s+(?:interface|type)\s+([A-Z]\w*)/gm)].map((m) => m[1])
    const reExported: string[] = []
    for (const block of src.matchAll(/^export\s+type\s*\{([^}]+)\}/gm)) {
      for (const raw of block[1].split(',')) {
        const cleaned = raw.trim().replace(/^type\s+/, '')
        if (!cleaned) continue
        const alias = /\bas\s+([A-Z]\w*)$/.exec(cleaned)
        const name = alias ? alias[1] : /^([A-Z]\w*)$/.exec(cleaned)?.[1]
        if (name) reExported.push(name)
      }
    }
    const names = [...new Set([...reExported, ...direct])]
    return names.length > 0 ? names : undefined
  } catch (_error) {
    // Non-fatal orientation helper: omit contract exports if unreadable.
    return undefined
  }
}

/** Extract return type text up to the function body `{` without cutting object/generic return types. */
function trimReturnType(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  let angle = 0
  let paren = 0
  let brace = 0
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '<') angle++
    else if (ch === '>') angle = Math.max(0, angle - 1)
    else if (ch === '(') paren++
    else if (ch === ')') paren = Math.max(0, paren - 1)
    else if (ch === '{') {
      // A `{` at top-level after a non-empty type prefix starts the function body,
      // unless it immediately follows `=>` or `|` or `&` or starts the return type itself.
      const before = raw.slice(0, i).trimEnd()
      if (
        angle === 0 &&
        paren === 0 &&
        brace === 0 &&
        before.length > 0 &&
        !/(?:=>|\||&)$/.test(before)
      ) {
        return before.replace(/\s+/g, ' ').trim()
      }
      brace++
    } else if (ch === '}') {
      brace = Math.max(0, brace - 1)
    }
  }
  return raw.replace(/\s+/g, ' ').trim() || undefined
}

/** Extract exported hooks, mutations (with compact signatures when annotated), and record types from generated app/src/resources/*.ts clients. */
function extractAppResources(
  resourcesDir: string | undefined,
): Record<string, string[]> | undefined {
  if (!resourcesDir || !existsSync(resourcesDir)) return undefined
  const files = listFiles(resourcesDir, '.ts')
  if (!files) return undefined
  const out: Record<string, string[]> = {}
  for (const file of files) {
    try {
      const src = readFileSync(join(resourcesDir, file), 'utf8')
      const items: string[] = []
      for (const m of src.matchAll(/^export\s+type\s*\{([^}]+)\}/gm)) {
        for (const raw of m[1].split(',')) {
          const cleaned = raw.trim().replace(/^type\s+/, '')
          if (!cleaned) continue
          const alias = /\bas\s+(\w+)$/.exec(cleaned)
          items.push(alias ? alias[1] : cleaned.split(/\s+/)[0]!)
        }
      }
      for (const m of src.matchAll(
        /^export\s+(?:(?:interface|type)\s+(\w+)|const\s+(\w+)|(?:async\s+)?function\s+(\w+)(?:<[^>\n]+>)?\s*\(([^)]*)\)(?:\s*:\s*([^\n]+))?)/gm,
      )) {
        if (m[1]) items.push(m[1])
        else if (m[2]) items.push(m[2])
        else if (m[3]) {
          const params = m[4].replace(/\s+/g, ' ').trim()
          const rawRet = trimReturnType(m[5])
          items.push(params || rawRet ? `${m[3]}(${params})${rawRet ? `: ${rawRet}` : ''}` : m[3])
        }
      }
      if (items.length > 0) out[file] = [...new Set(items)]
    } catch (_error) {
      // Non-fatal orientation helper: skip unreadable resource file.
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/** Extract mounted `METHOD /api/...` routes from generated resource routers so callers don't have to read them. */
function extractMountedRoutes(
  handlersDir: string,
  files: string[] | undefined,
): Record<string, string[]> | undefined {
  if (!files || files.length === 0) return undefined
  const mountPrefixes = new Map<string, string>()
  try {
    const indexSrc = readFileSync(join(handlersDir, 'index.ts'), 'utf8')
    const importToFile = new Map<string, string>()
    const importRe =
      /import\s+([A-Za-z_$][A-Za-z0-9_$]*)\s+from\s+['"]\.\/([^'"/]+?)(?:\.[cm]?[jt]s)?['"]/g
    let im: RegExpExecArray | null
    while ((im = importRe.exec(indexSrc)) !== null) {
      importToFile.set(im[1], `${im[2]}.ts`)
    }
    const useRe = /\brouter\.use\(\s*['"]([^'"]+)['"]\s*,\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\)/g
    let um: RegExpExecArray | null
    while ((um = useRe.exec(indexSrc)) !== null) {
      const targetFile = importToFile.get(um[2])
      if (targetFile) mountPrefixes.set(targetFile, um[1].replace(/\/+$/, ''))
    }
  } catch (_error) {
    // No readable handlers/index.ts; fall back to /api prefix.
  }
  const mounted: Record<string, string[]> = {}
  const routePattern = /\brouter\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/g
  for (const file of files) {
    if (file === 'index.ts') continue
    try {
      const src = readFileSync(join(handlersDir, file), 'utf8')
      const mountPrefix = mountPrefixes.get(file) ?? ''
      const routes: string[] = []
      let match: RegExpExecArray | null
      while ((match = routePattern.exec(src)) !== null) {
        const method = match[1].toUpperCase()
        const rawSub = match[2].startsWith('/') ? match[2] : `/${match[2]}`
        const joined =
          mountPrefix && rawSub === '/'
            ? `/api${mountPrefix}`
            : `/api${mountPrefix}${rawSub}`.replace(/\/{2,}/g, '/')
        const entry = `${method} ${joined}`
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
 * True when `mlcl create --json`'s `verified` payload reports every executed step passed.
 * Supports both the live step-status map emitted by `create-next.ts`
 * (`{ typecheck: 'passed', lint: 'passed', build: 'passed' }`) and `{ ok: true }`.
 */
function isScaffoldVerified(verified: unknown): boolean {
  if (!verified || typeof verified !== 'object') return false
  const record = verified as Record<string, unknown>
  if ('ok' in record) return record.ok === true
  const ran = Object.values(record).filter((status) => status !== 'skipped')
  return ran.length > 0 && ran.every((status) => status === 'passed')
}

/** Read declared dependency names from a package.json manifest when present. */
function readManifestDependencyNames(filePath: string): string[] | undefined {
  if (!existsSync(filePath)) return undefined
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as {
      dependencies?: Record<string, unknown>
      devDependencies?: Record<string, unknown>
    }
    return [...Object.keys(parsed.dependencies ?? {}), ...Object.keys(parsed.devDependencies ?? {})]
  } catch (_error) {
    return undefined
  }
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
    if (parsed.backend === 'python') {
      const fullStack = parsed.type === 'full-stack'
      return JSON.stringify({
        ok: parsed.ok,
        path: parsed.path,
        type: fullStack ? 'full-stack' : 'api',
        ...(fullStack ? { framework: parsed.framework } : {}),
        backend: 'python',
        ports: fullStack ? { api: 4000, app: 3000 } : { api: 4000 },
        packages: parsed.packages,
        pendingSetup: parsed.pendingSetup,
        verification: parsed.verification,
        editPoints: {
          api: fullStack ? 'api/app.py' : 'app.py',
          ...(fullStack ? { app: 'app/src' } : {}),
          packageSelection: fullStack ? 'api/molecule.python.json' : 'molecule.python.json',
          serve: fullStack
            ? 'npm run dev'
            : 'uv run --env-file .env uvicorn app:app --no-access-log --port 4000',
          verify: `${CLI_COMMAND} check --steps typecheck,lint,build,unit`,
        },
      })
    }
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
    const appResources =
      projectPath && hasApp
        ? extractAppResources(join(projectPath, 'app', 'src', 'resources'))
        : undefined
    const migrations =
      projectPath && hasApi ? listFiles(join(projectPath, 'api', 'migrations'), '.sql') : undefined
    const maxMigrationTs = (migrations ?? []).reduce((max, file) => {
      const m = /^(\d+)_/.exec(file)
      if (!m) return max
      const n = Number(m[1])
      return Number.isSafeInteger(n) && n > max ? n : max
    }, 0)
    const nextMigrationPrefix = maxMigrationTs > 0 ? String(maxMigrationTs + 1000) : '<epochMs>'
    const existingFiles =
      apiHandlers || appPages
        ? {
            ...(apiHandlers ? { apiHandlers } : {}),
            ...(appPages ? { appPages } : {}),
            ...(migrations ? { migrationCount: migrations.length, nextMigrationPrefix } : {}),
          }
        : undefined
    const isTemplate = Boolean(parsed.template)
    const hasAuth =
      pkgs.includes('@molecule/api-resource-user') ||
      pkgs.includes('@molecule/app-auth') ||
      Boolean(mountedRoutes?.['auth.ts'])
    const hasArticle =
      pkgs.includes('@molecule/api-resource-article') || Boolean(mountedRoutes?.['articles.ts'])
    const hasComment =
      pkgs.includes('@molecule/api-resource-comment') || Boolean(mountedRoutes?.['comments.ts'])
    const hasSearch =
      pkgs.includes('@molecule/api-search-sqlite') || pkgs.includes('@molecule/api-search')
    const searchContract = hasSearch
      ? ' Search(@molecule/api-search: bonded,persistent;NEVER import @molecule/api-search-sqlite/boot re-index/process.env/module indexReady or resetSearchIndexCache): call await createIndex(idx,{fields:{name:"text",...}}) directly(memoized per DB pool,auto-resets on pool swap;NOT searchableFields);index/deleteDocument AFTER commit;search(idx,{text:q,page,perPage})->{hits:[{id}],total}(NO 1000 cap)+1 IN query in hit order(NO LIKE);skip if !q.'
      : ' Search: skip WHERE if !q; LOWER("col") LIKE %_\\ ESCAPE \'\\\'.'
    const articleContract = hasArticle
      ? ' Articles: GET /api/articles?q=&tag=&author=&authorId=&status=draft|published|all&limit=&offset= -> {data:Article[],total,limit,offset}; GET /api/articles/tags -> Array<{tag,count}>; POST /api/articles {title,description?,body,tagList?,status?:"draft"|"published"} (default "published", blank body->400; publicCreateArticleSchema/publicUpdateArticleSchema in api/src/handlers/articles.ts omit metadata by default, extend them to allowlist keys)->201 Article; GET/PUT/DELETE /api/articles/:slug (preserveSlug:true preserves slug on title edit; DELETE->204 cascades comments).'
      : ''
    const commentContract = hasComment
      ? ' Comments(guest: flip ALLOW_GUEST_COMMENTS=true in api/src/handlers/comments.ts; guest authorName REQUIRED->400): GET /api/:resourceType/:resourceId/comments?limit=&offset=&order=asc|desc -> {data:Comment[],total,limit,offset}; POST->201(/api/article/:id/comments; c.author?.name||c.author?.username||c.authorName); DELETE allows comment OR parent resource author.'
      : ''
    const isStatic = type === 'static'
    const isStaticNode = isStatic && parsed.framework === 'none'
    const effectivePorts = isStaticNode ? { app: 4173 } : ports
    const manifestSets = projectPath
      ? [
          readManifestDependencyNames(join(projectPath, 'package.json')),
          readManifestDependencyNames(join(projectPath, 'api', 'package.json')),
          readManifestDependencyNames(join(projectPath, 'app', 'package.json')),
        ].filter((deps): deps is string[] => deps !== undefined)
      : []
    const effectivePkgs = new Set<string>([
      ...pkgs.filter((p): p is string => typeof p === 'string'),
      ...manifestSets.flat(),
    ])
    const isSqlite =
      effectivePkgs.has('@molecule/api-database-sqlite') ||
      ![...effectivePkgs].some((p) => p.startsWith('@molecule/api-database-'))
    const scaffoldState =
      parsed.ok === false
        ? 'Scaffold failed'
        : isScaffoldVerified(parsed.verified)
          ? 'Verified scaffold'
          : parsed.installSkipped === true
            ? 'Scaffolded'
            : 'Installed scaffold'
    const templateVerifiedSuffix =
      parsed.ok === false
        ? ' (scaffold failed)'
        : isScaffoldVerified(parsed.verified)
          ? ' (typecheck+lint+build passed)'
          : parsed.installSkipped === true
            ? ' (dependencies not installed yet)'
            : ''
    const dbMigrationsReady = isSqlite ? 'SQLITE_PATH api/data/app.db' : 'DATABASE_URL'
    const hasTestServer =
      isSqlite &&
      (!projectPath ||
        !existsSync(join(projectPath, 'api', 'src', 'server.ts')) ||
        existsSync(join(projectPath, 'api', 'src', 'test-utils', 'testServer.ts')))
    const dbApiRule = isSqlite
      ? 'DB(@molecule/api-database,zod): portable $1,$2 & "camelCase"(no rowid/instr/?;ISO: SQLite rejects NOW();ORDER BY "createdAt" DESC,"id");query<T>(sql,p)->{rows:T[],rowCount:number|null},withTransaction.'
      : 'DB(@molecule/api-database,zod): portable $1,$2 & "camelCase"(no rowid/instr/?;ISO timestamps;ORDER BY "createdAt" DESC,"id");query<T>(sql,p)->{rows:T[],rowCount:number|null},withTransaction.'
    const apiTestRule = hasTestServer
      ? hasAuth
        ? " Tests: import { startTestApi } from '../test-utils/testServer.js'(per-it() isolated SQLite+ephemeral JWT;get/post/put/patch/delete<T>->TestResponse<T>{status,ok,body,headers,text,setCookies};signupUser(input,client?)->{response,user,accessToken};createClient({headers?,cookies?});restart();cleanup() in afterEach);>=4 tests,exact status codes(0 .ok===false/>=400/any/as): signup/log-in/logout->401/CSRF/CRUD/DELETE+403/404/conflicts/paging/restart."
        : " Tests: import { startTestApi } from '../test-utils/testServer.js'(per-it() isolated SQLite;get/post/put/patch/delete<T>->TestResponse<T>{status,ok,body,headers,text,setCookies};createClient({headers?,cookies?});restart();cleanup() in afterEach);>=4 tests,exact status codes(0 .ok===false/>=400/any/as): CRUD/400/404/DELETE/conflicts/paging/restart."
      : isSqlite
        ? hasAuth
          ? " Tests: per-it() tmpdir SQLITE_PATH(reset env;arr[0]?.id);srv=await create(0)(../server.js;returns http.Server);closeDefaultPool() '@molecule/api-database-sqlite';>=4 tests,exact status codes(0 .ok===false/>=400/any/as): signup/log-in/logout->401/CSRF/CRUD/DELETE+403/404/conflicts/paging/restart."
          : " Tests: per-it() tmpdir SQLITE_PATH(reset env;arr[0]?.id);srv=await create(0)(../server.js;returns http.Server);closeDefaultPool() '@molecule/api-database-sqlite';>=4 tests,exact status codes(0 .ok===false/>=400/any/as): CRUD/400/404/DELETE/conflicts/paging/restart."
        : hasAuth
          ? ' Tests: isolated test schema/DB via DATABASE_URL;srv=await create(0)(../server.js;returns http.Server);>=4 tests,exact status codes(0 .ok===false/>=400/any/as): signup/log-in/logout->401/CSRF/CRUD/DELETE+403/404/conflicts/paging/restart.'
          : ' Tests: isolated test schema/DB via DATABASE_URL;srv=await create(0)(../server.js;returns http.Server);>=4 tests,exact status codes(0 .ok===false/>=400/any/as): CRUD/400/404/DELETE/conflicts/paging/restart.'
    const dbReadmeEnv = isSqlite ? 'SQLITE_PATH' : 'DATABASE_URL'
    const hasPlaywrightConfig = Boolean(
      projectPath &&
      (existsSync(join(projectPath, 'app', 'playwright.config.ts')) ||
        existsSync(join(projectPath, 'playwright.config.ts'))),
    )
    const hasPlaywrightDep =
      manifestSets.length === 0 ||
      effectivePkgs.has('@playwright/test') ||
      effectivePkgs.has('playwright')
    const hasE2E = hasPlaywrightConfig && hasPlaywrightDep
    const verifySteps = hasE2E ? 'typecheck,lint,build,unit,e2e' : 'typecheck,lint,build,unit'
    const trust = isStaticNode
      ? `Lean 1-workspace Node + TypeScript static-site generator (no React/Vite/API). Built on @molecule/api-content, @molecule/app-markdown, and @molecule/api-sitemap. Trust the editMap + editPoints below and edit src/ files directly (skip reading untouched scaffold files), then run check_project({ steps: "${verifySteps}", fix: true }).`
      : isStatic
        ? 'Complete static-site app (Vite + React prerendered to dist/, no API server). Only read files you plan to edit; trust untouched Vite/shell/locale files, then run check_project({ steps: "typecheck,lint,build,unit", fix: true }).'
        : isTemplate
          ? `Complete template app${templateVerifiedSuffix}. Trust server, bonds, auth, migrations, and pages: edit only what needs adapting, then run check_project({ steps: "typecheck,lint,build,unit", fix: true }).`
          : hasAuth
            ? `${scaffoldState}(use rm). 2 write batches(1:API+migrations+tests;2:app+ui.ts+tests+README;0 ls/cat/sed/grep/read_package_doc). Scripts: npm run dev (:3000/:4000),test,build,npm start (serves app/dist). Ready: server(CSP/HSTS/TRUST_PROXY/DB/browser-only CSRF/no-store),JWT,migrations(${dbMigrationsReady};users(id,email,username,name,bio,avatar,createdAt,updatedAt)),auth(POST /users, POST /users/log-in flat {email,password,username?,name?}->{user,accessToken} dup/bad->403, GET /users/me->{user:{id,username,email,name},props}, POST /users/logout->200,Bearer+cookie),Login/Signup/Header/UserMenu/AuthGuard,UI/i18n/query/vitest. Never auto-seed demo rows on boot.`
            : `${scaffoldState}(use rm). 2 write batches(1:API+migrations+tests;2:app+ui.ts+tests+README;0 ls/cat/sed/grep/read_package_doc). Scripts: npm run dev (:3000/:4000),test,build,npm start (serves app/dist). Ready: server(CSP/HSTS/TRUST_PROXY/DB/browser-only CSRF/no-store),migrations(${dbMigrationsReady}),Header/AppLayout,UI/i18n/query/vitest(no auth/login scaffolded). Never auto-seed demo rows on boot.`
    const uiApiCheatSheet =
      "cm.flex({direction:'row'|'col',align,justify,wrap},NOT 'column')/grid/cm.container({size})/sp/w/h/textSize/fontWeight/textColor/bgColor/borderColor/cornerRadius/when; Icon('pencil'|'trash'|'plus'|'search'|'x-mark'|'check'|'filter'|'user',NOT 'edit'); Button(variant,color,size,loading)/Input(leftElement,rightElement)/Textarea/Select(onValueChange,options;Textarea supports rows,maxLength)/Card(variant:'elevated'|'outlined'|'filled',padding)/Badge(color,variant:'solid'|'outline'|'subtle')/Alert(status)/Modal(open,onClose,title)/Pagination(page,totalPages,onChange)/FormField(label,error)."
    const e2ePolicyNote = hasE2E
      ? 'Playwright E2E is configured: run browser specs via check_project({ steps: "e2e" }) when browser E2E verification was requested.'
      : 'No Playwright/dev-server curls.'
    const editPoints: Record<string, string> = isStaticNode
      ? {
          static: buildStaticNodeContractsNote(projectPath),
          verify: hasE2E
            ? `Edit code + Vitest unit tests (src/__tests__/) + Playwright browser specs (e2e/*.spec.ts) + README.md, then run check_project({ steps: "${verifySteps}", fix: true }) (0 errors/warnings). Playwright is already configured against built dist/.`
            : `Edit code + fast Vitest unit tests + README.md, then run check_project({ steps: "${verifySteps}", fix: true }) ONCE (0 errors/warnings). Do NOT install Playwright/Chromium, launch browsers, or take screenshots unless explicitly requested.`,
        }
      : isStatic
        ? {
            static:
              'Content & build seams: app/src/content-loader.ts (createSiteBuilder({ enrichPosts }), toClientContent strips server-only text from client bundle), app/vite-content-plugin.ts (passes mode:"build"|"dev" + merged .env), app/src/entry-server.tsx (SSR + staticFiles map for RSS/Atom/sitemap/JSON/raw files), app/scripts/prerender.mjs (atomic dist/ staging + verifyStagedOutput secret/output scan), app/src/pages/*, app/src/index.css. Build-time @molecule/api-* packages belong in app/package.json devDependencies (use add_package with `names` batch; batch doc lookups with read_package_doc `packages`/`sections`). Do not cat untouched config/shell/locale files.',
            verify:
              'Edit code + tests + README.md, then run check_project({ steps: "typecheck,lint,build,unit", fix: true }) (0 errors/warnings; rerun only affected steps after fixes).',
          }
        : {
            ...(!isTemplate && hasApi
              ? {
                  migrations: hasAuth
                    ? `api/migrations/${nextMigrationPrefix}_<name>.sql(>users;portable,no FTS5;"camelCase";uuid PK/FK NOT TEXT+REFERENCES "users"("id") ON DELETE CASCADE;ISO+updatedAt;CHECK+partial UNIQUE for active/pending invariants;("createdAt" DESC,"id")+FK idx;@molecule/api-search-sqlite).`
                    : `api/migrations/${nextMigrationPrefix}_<name>.sql(portable,no FTS5;"camelCase";uuid PK/FK NOT TEXT;ISO+updatedAt;CHECK+partial UNIQUE for active/pending invariants;("createdAt" DESC,"id")+FK idx;@molecule/api-search-sqlite).`,
                  api: hasAuth
                    ? `DTOs: reuse re-exports+DTOs/PaginatedResponse<T> in api/src/types/contracts.ts(app/src/types/api.d.ts re-exports *;0 dup/any/as;Number(x)===1;Number() COUNT). Layers: handlers/<name>.ts(Router();Zod;uuid()->404;{error};no authz/SQL)->services/<name>.ts(authz+profiles+atomic SQL,no TOCTOU;23505/SQLITE_CONSTRAINT_UNIQUE)->repositories/<name>.ts(SQL+search,$n LIMIT/OFFSET);handlers/index.ts(router.use('/<path>',r);export default router;router.ts mounts it).${searchContract}${articleContract}${commentContract} Auth: getUserId(res),requireUser(res)->string|null (401) '@molecule/api-resource';getPublicProfiles(ids)->Promise<Map<string,{id,username,name,bio,avatar}>> & provisionUser(resource,input)(no raw INSERT users) '@molecule/api-resource-user'(no users join;COALESCE(NULLIF(u."name",''),NULLIF(u."username",''),'Member')). ${dbApiRule}${apiTestRule}`
                    : `DTOs: reuse re-exports+DTOs/PaginatedResponse<T> in api/src/types/contracts.ts(app/src/types/api.d.ts re-exports *;0 dup/any/as;Number(x)===1;Number() COUNT). Layers: handlers/<name>.ts(Router();Zod;uuid()->404;{error};no SQL)->services/<name>.ts(domain+atomic SQL,no TOCTOU;23505/SQLITE_CONSTRAINT_UNIQUE)->repositories/<name>.ts(SQL+search,$n LIMIT/OFFSET);handlers/index.ts(router.use('/<path>',r);export default router;router.ts mounts it).${searchContract}${articleContract}${commentContract} ${dbApiRule}${apiTestRule}`,
                }
              : {}),
            ...(!isTemplate && hasApp
              ? {
                  app: hasAuth
                    ? `Compose: app/src/resources/*.ts; PageHeader,QueryContent(query,pending,error,empty,getRecordId,recordKey),useListQuery,createQueryResource,LoadErrorBanner(message,onRetry={query.refetch})[role=status],EmptyState(title,desc,action),ConfirmButton(onConfirm),ConfirmDialog,Form(noValidate,onFormSubmit:(data)=>void;role=search+Input type=search). Pages: app/src/pages/(<section>,no <main>,1 <h1>,img alt,key={record?.id??'new'});App.tsx(AppRoot,routes: AppRoute[] [{path,access:'public'|'private',element}],'*' 404);Header.tsx(<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{label,links:{'/p':{children:t('nav.p'),'aria-current':pathname==='/p'?'page':undefined}}}} userMenu={<UserMenu />} />:text,NO <Link>,no /login|/signup;hide private !isAuthenticated). import type { T } from '../types/api.js';encodeURIComponent;author?.name||author?.username. Hooks(@molecule/app-react): useAuth<UserProfile>()->{user,isAuthenticated,logout}(NEVER bare useAuth()),useHttpClient()(baseURL='/api';get/post/put/patch/delete<T>->{data:T};HttpError('@molecule/app-http')->err.message),useTranslation()(add keys to app/src/locales/en/ui.ts, NEVER pass t(\`k.\${x}\`)). Query('@molecule/app-query-react'): useQuery({key,principal,enabled,fetch})->{data,status,isFetching,error,refetch}(handle status==='idle'||status==='loading', status==='error'+Retry;useListRoute({filters:{q:{}}})->{page,pageSize,offset,filters,setFilters,setPage,href,navigate};query.refetch();getQueryClient().invalidate(['/path'])). Routing: MemoryRouter, useListRoute ('@molecule/app-routing-react-router');Link/Routes/Route 'react-router'. Style: ALWAYS use @molecule/app-ui-react + getClassMap()(theme.css:--color-{background,surface,muted,foreground,primary,border,error};NO raw Tailwind/extra .css/hex/bg-white/bg-neutral-*/inline/window.confirm/aria-label on <div>|<li>/<Link><Button>). ${uiApiCheatSheet}`
                    : `Compose: app/src/resources/*.ts; PageHeader,QueryContent(query,pending,error,empty,getRecordId,recordKey),useListQuery,createQueryResource,LoadErrorBanner(message,onRetry={query.refetch})[role=status],EmptyState(title,desc,action),ConfirmButton(onConfirm),ConfirmDialog,Form(noValidate,onFormSubmit:(data)=>void;role=search+Input type=search). Pages: app/src/pages/(<section>,no <main>,1 <h1>,img alt,key={record?.id??'new'});App.tsx(AppRoot,routes: AppRoute[] [{path,element}],'*' 404);Header.tsx(<AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} navigation={{label,links:{'/p':{children:t('nav.p'),'aria-current':pathname==='/p'?'page':undefined}}}} />:text,NO <Link>). import type { T } from '../types/api.js';encodeURIComponent. Hooks(@molecule/app-react): useHttpClient()(baseURL='/api';get/post/put/patch/delete<T>->{data:T};HttpError('@molecule/app-http')->err.message),useTranslation()(add keys to app/src/locales/en/ui.ts, NEVER pass t(\`k.\${x}\`)). Query('@molecule/app-query-react'): useQuery({key,principal:'public',enabled,fetch})->{data,status,isFetching,error,refetch}(handle status==='idle'||status==='loading', status==='error'+Retry;useListRoute({filters:{q:{}}})->{page,pageSize,offset,filters,setFilters,setPage,href,navigate};query.refetch();getQueryClient().invalidate(['/path'])). Routing: MemoryRouter(signInPath={false}), useListRoute ('@molecule/app-routing-react-router');Link/Routes/Route 'react-router'. Style: ALWAYS use @molecule/app-ui-react + getClassMap()(theme.css:--color-{background,surface,muted,foreground,primary,border,error};NO raw Tailwind/extra .css/hex/bg-white/bg-neutral-*/inline/window.confirm/aria-label on <div>|<li>/<Link><Button>). ${uiApiCheatSheet}`,
                }
              : {}),
            verify: hasAuth
              ? `Write code+ui.ts+tests+README(0 dup ##;Node>=22.22.2;NODE_ENV=production npm start;JWT_PRIVATE_KEY/JWT_PUBLIC_KEY/${dbReadmeEnv}/TRUST_PROXY=1), then check_project({ steps: "typecheck,lint,build,unit", fix: true }) ONCE(0 err/warn). UI tests: per-it();// @vitest-environment jsdom;beforeEach:setupProviders(),getQueryClient().clear()("@molecule/app-query"),await authClient.logout()("../bonds/index.js");import { renderApp } from "../test-utils/renderApp.js" on <MemoryRouter><AppRoot><AppLayout routes={routes}><RouteAccess routes={routes}><App /></RouteAccess></AppLayout></AppRoot></MemoryRouter>+act()+stub fetch(503 retries x2: fail until Retry;0 vi.mock/as/any/setTimeout;no child API;no @testing-library/react): browse+create+delete+err/retry;MemoryRouter ("@molecule/app-routing-react-router"). ${e2ePolicyNote}`
              : `Write code+ui.ts+tests+README(0 dup ##;Node>=22.22.2;NODE_ENV=production npm start;${dbReadmeEnv}/TRUST_PROXY=1), then check_project({ steps: "typecheck,lint,build,unit", fix: true }) ONCE(0 err/warn). UI tests: per-it();// @vitest-environment jsdom;beforeEach:setupProviders(),getQueryClient().clear()("@molecule/app-query");import { renderApp } from "../test-utils/renderApp.js" on <MemoryRouter signInPath={false}><AppRoot><AppLayout routes={routes}><App /></AppLayout></AppRoot></MemoryRouter>+act()+stub fetch(503 retries x2: fail until Retry;0 vi.mock/as/any/setTimeout;no child API;no @testing-library/react): browse+create+delete+err/retry;MemoryRouter ("@molecule/app-routing-react-router"). ${e2ePolicyNote}`,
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
      unbondedCores,
      ...rest
    } = parsed
    const configuredCapabilities = map.map((e) => e.name).filter((n): n is string => Boolean(n))
    const configuredSet = new Set(configuredCapabilities)
    const installedFeatures =
      !isTemplate && pkgs.length > 12
        ? pkgs.filter(
            (pkg): pkg is string =>
              typeof pkg === 'string' &&
              pkg.startsWith('@molecule/') &&
              !pkg.includes('-locales-') &&
              pkg !== '@molecule/api-bond' &&
              pkg !== '@molecule/app-bond' &&
              pkg !== '@molecule/eslint-config' &&
              !configuredSet.has(pkg),
          )
        : []
    const compactInstalledFeatures =
      installedFeatures.length > 40
        ? [...installedFeatures.slice(0, 40), `... (+${installedFeatures.length - 40} more)`]
        : installedFeatures
    const hasEnvToSet =
      envToSet !== null &&
      typeof envToSet === 'object' &&
      Object.keys(envToSet as Record<string, unknown>).length > 0
    const editMap =
      projectPath && !isTemplate
        ? (() => {
            const pick = (...rels: string[]): string[] =>
              rels.filter((rel) => existsSync(join(projectPath, rel)))
            if (isStaticNode) {
              const staticFiles = pick(
                'src/site.ts',
                'src/content.ts',
                'src/render.ts',
                'src/site-hooks.ts',
                'src/build.ts',
                'src/dev.ts',
                'public/site.css',
                'vitest.config.ts',
                'playwright.config.ts',
                'src/__tests__/build.test.ts',
                'e2e/smoke.spec.ts',
              )
              return staticFiles.length > 0 ? { static: staticFiles } : undefined
            }
            if (isStatic) return undefined
            const apiFiles = hasApi
              ? pick(
                  'api/src/handlers/index.ts',
                  'api/src/types/contracts.ts',
                  'api/src/server.ts',
                  'api/src/test-utils/testServer.ts',
                )
              : []
            const appFiles = hasApp
              ? pick(
                  'app/src/App.tsx',
                  'app/src/routes.tsx',
                  'app/src/components/Header.tsx',
                  'app/src/components/AppLayout.tsx',
                  'app/src/branding.ts',
                  'app/src/locales/brand.ts',
                  'app/src/theme.css',
                  'app/src/index.css',
                  'app/src/locales/en/ui.ts',
                  'app/src/test-utils/renderApp.ts',
                  'app/src/test-utils/renderApp.tsx',
                  'app/src/bonds/index.ts',
                )
              : []
            if (apiFiles.length === 0 && appFiles.length === 0) return undefined
            return {
              ...(apiFiles.length > 0 ? { api: apiFiles } : {}),
              ...(appFiles.length > 0 ? { app: appFiles } : {}),
            }
          })()
        : undefined
    const compact = {
      ...rest,
      ...(hasEnvToSet ? { envToSet } : {}),
      ...(installSkipped === true ? { installSkipped } : {}),
      ...(Array.isArray(injectSkipped) && injectSkipped.length > 0 ? { injectSkipped } : {}),
      ...(Array.isArray(pendingSetup) && pendingSetup.length > 0 ? { pendingSetup } : {}),
      ...(Array.isArray(unbondedCores) && unbondedCores.length > 0 ? { unbondedCores } : {}),
      ports: effectivePorts,
      packageCount: pkgs.length,
      ...(pkgs.length <= 12 ? { packages: pkgs } : {}),
      ...(compactInstalledFeatures.length > 0
        ? { installedFeatures: compactInstalledFeatures }
        : {}),
      ...(configuredCapabilities.length > 0 ? { configuredCapabilities } : {}),
      ...(existingFiles ? { existingFiles } : {}),
      ...(editMap ? { editMap } : {}),
      ...(mountedRoutes ? { mountedRoutes } : {}),
      ...(appResources ? { appResources } : {}),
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
