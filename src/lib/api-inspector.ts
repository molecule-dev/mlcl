/**
 * Shared API Inspector engine: loopback-only SSRF validation, query/header/body
 * normalization, OpenAPI + source-file route discovery, local HTTP request
 * execution, and sandbox probe script builders.
 *
 * mlcl owns this module (`mlcl/src/lib/api-inspector.ts`): `mlcl api routes`,
 * `mlcl api request`, and the MCP `list_api_routes` / `send_api_request` tools
 * run it directly; molecule-dev's API runs a byte-identical copy
 * (`molecule-dev/api/src/ai/api-inspector.ts`, enforced by
 * `api-mirrored-modules.json`) behind `ProjectOps` and Synthase's
 * `list_api_routes` / `send_api_request` tools so every surface behaves
 * identically.
 *
 * @module
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

/** Allowed HTTP methods for sandbox and local API Inspector requests. */
export const API_INSPECTOR_METHODS = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
] as const

/** Allowed HTTP method literal union. */
export type ApiInspectorMethod = (typeof API_INSPECTOR_METHODS)[number]

const API_INSPECTOR_METHOD_SET: ReadonlySet<string> = new Set(API_INSPECTOR_METHODS)

/** Maximum request body accepted by the API Inspector (256 KB). */
export const MAX_API_REQUEST_BODY_BYTES = 256 * 1024

/** Maximum response body returned by the API Inspector (256 KB). */
export const MAX_API_RESPONSE_BODY_BYTES = 256 * 1024

/** Standard loopback paths probed for OpenAPI/Swagger specs. */
export const OPENAPI_DISCOVERY_PATHS = [
  '/openapi.json',
  '/swagger.json',
  '/api-docs.json',
  '/docs/json',
  '/v3/api-docs',
  '/api/openapi.json',
  '/api/swagger.json',
] as const

/** Request payload for {@link runLocalApiRequest} and sandbox API execution. */
export interface ApiInspectorRequestInput {
  method?: string
  path?: string
  query?: Record<string, unknown>
  headers?: Record<string, unknown>
  body?: unknown
  port?: number
}

/** Response shape returned by local and sandbox API Inspector requests. */
export interface ApiInspectorRequestResult {
  ok: boolean
  status: number
  statusText: string
  durationMs: number
  headers: Record<string, string>
  body: string
  truncated: boolean
  url: string
  error?: string
}

/** A single discovered endpoint returned by route discovery. */
export interface DiscoveredApiEndpoint {
  method: string
  path: string
  summary?: string
  tag?: string
  sampleBody?: string
}

/** Result of route discovery (OpenAPI/Swagger preferred, else source scan). */
export interface DiscoveredApiRoutesResult {
  source: 'openapi' | 'routes' | 'default'
  specPath?: string
  title?: string
  version?: string
  endpoints: DiscoveredApiEndpoint[]
}

/** Validated, normalized request ready to execute against `127.0.0.1:<port><path>`. */
export interface NormalizedApiInspectorRequest {
  method: ApiInspectorMethod
  path: string
  port: number
  headers: Record<string, string>
  body?: string
  bodyIgnoredNote?: string
}

/**
 * Validate an HTTP method against {@link API_INSPECTOR_METHODS}.
 *
 * @param rawMethod - Caller-supplied HTTP method (defaults to `GET`).
 * @returns Normalized method or an error string.
 */
export function validateApiInspectorMethod(
  rawMethod?: string,
): { method: ApiInspectorMethod } | { error: string } {
  const method = String(rawMethod ?? 'GET')
    .trim()
    .toUpperCase()
  if (!API_INSPECTOR_METHOD_SET.has(method)) {
    return {
      error: `Unsupported HTTP method "${method}". Allowed: ${API_INSPECTOR_METHODS.join(', ')}.`,
    }
  }
  return { method: method as ApiInspectorMethod }
}

/**
 * Validate a loopback TCP port (`1024..65535`).
 *
 * @param rawPort - Caller-supplied port (falls back to `defaultPort`).
 * @param defaultPort - Default port when `rawPort` is omitted (default `4000`).
 * @returns Validated port or an error string.
 */
export function validateApiInspectorPort(
  rawPort: unknown,
  defaultPort = 4000,
): { port: number } | { error: string } {
  const port = rawPort === undefined || rawPort === null ? defaultPort : Number(rawPort)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    return { error: 'Port must be an integer between 1024 and 65535.' }
  }
  return { port }
}

/**
 * Normalize a relative API route path and merge optional query parameters,
 * enforcing the loopback-only SSRF boundary (never an external URL or host).
 *
 * @param rawPath - Relative route path (e.g. `"/api/users"` or `"health"`).
 * @param query - Optional query parameters to merge onto the path.
 * @returns Normalized leading-slash path or an error string.
 */
export function normalizeApiInspectorPath(
  rawPath: string,
  query?: Record<string, unknown>,
): { path: string } | { error: string } {
  const trimmed = rawPath.trim()
  if (!trimmed) return { error: 'Path is required (e.g. "/api/users" or "/health").' }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.startsWith('//')) {
    return {
      error:
        'Path must start with "/" as a relative route on the API server (e.g. "/api/users"), never a full URL or host.',
    }
  }
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  if (withSlash.length > 2048 || /[\r\n\0\s]/.test(withSlash)) {
    return {
      error: 'Path must start with "/" and contain no spaces or control characters.',
    }
  }
  if (!query || typeof query !== 'object' || Array.isArray(query)) {
    return { path: withSlash }
  }
  const entries = Object.entries(query).filter(([, v]) => v !== undefined && v !== null)
  if (entries.length === 0) return { path: withSlash }

  const qIdx = withSlash.indexOf('?')
  const basePath = qIdx >= 0 ? withSlash.slice(0, qIdx) : withSlash
  const existingQs = qIdx >= 0 ? withSlash.slice(qIdx + 1) : ''
  const params = new URLSearchParams(existingQs)
  for (const [key, value] of entries) {
    const cleanKey = key.trim()
    if (!cleanKey) continue
    params.set(cleanKey, String(value))
  }
  const qs = params.toString()
  const merged = qs ? `${basePath}?${qs}` : basePath
  if (merged.length > 2048) {
    return { error: 'Path with query parameters exceeds 2048 characters.' }
  }
  return { path: merged }
}

/**
 * Sanitize caller-supplied HTTP request headers (header-injection safe).
 *
 * @param rawHeaders - Record of header name/value pairs.
 * @returns Clean header map.
 */
export function sanitizeApiInspectorHeaders(rawHeaders: unknown): Record<string, string> {
  const headers: Record<string, string> = {}
  if (!rawHeaders || typeof rawHeaders !== 'object' || Array.isArray(rawHeaders)) {
    return headers
  }
  for (const [k, v] of Object.entries(rawHeaders as Record<string, unknown>)) {
    const name = String(k).trim()
    if (!name || name.length > 128 || /[^A-Za-z0-9\-_]/.test(name)) continue
    headers[name] = String(v ?? '')
      .replace(/[\r\n\0]/g, '')
      .slice(0, 4096)
  }
  return headers
}

/**
 * Validate and normalize a full API Inspector request input (method, path,
 * query params, port, headers, and serialized body with default JSON
 * `Content-Type` when appropriate).
 *
 * @param input - Raw request input.
 * @param defaultPort - Fallback port when `input.port` is omitted (default `4000`).
 * @returns Normalized request or an error object.
 */
export function normalizeApiInspectorRequest(
  input: ApiInspectorRequestInput,
  defaultPort = 4000,
):
  { request: NormalizedApiInspectorRequest } | { error: string; code: 'method' | 'path' | 'port' } {
  const methodRes = validateApiInspectorMethod(input.method)
  if ('error' in methodRes) return { error: methodRes.error, code: 'method' }

  const pathRes = normalizeApiInspectorPath(String(input.path ?? ''), input.query)
  if ('error' in pathRes) return { error: pathRes.error, code: 'path' }

  const portRes = validateApiInspectorPort(input.port, defaultPort)
  if ('error' in portRes) return { error: portRes.error, code: 'port' }

  const headers = sanitizeApiInspectorHeaders(input.headers)
  const allowsBody = methodRes.method !== 'GET' && methodRes.method !== 'HEAD'
  let body: string | undefined
  let bodyIgnoredNote: string | undefined

  if (input.body !== undefined && input.body !== null) {
    if (!allowsBody) {
      bodyIgnoredNote = `${methodRes.method} requests do not carry a body; body was omitted.`
    } else if (typeof input.body === 'string') {
      body = input.body.slice(0, MAX_API_REQUEST_BODY_BYTES)
    } else {
      body = JSON.stringify(input.body, null, 2).slice(0, MAX_API_REQUEST_BODY_BYTES)
    }
  }

  if (
    body !== undefined &&
    body.trim().length > 0 &&
    !Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')
  ) {
    const trimmedBody = body.trim()
    const looksJson =
      typeof input.body !== 'string' || trimmedBody.startsWith('{') || trimmedBody.startsWith('[')
    if (looksJson) headers['Content-Type'] = 'application/json'
  }

  return {
    request: {
      method: methodRes.method,
      path: pathRes.path,
      port: portRes.port,
      headers,
      ...(body !== undefined ? { body } : {}),
      ...(bodyIgnoredNote ? { bodyIgnoredNote } : {}),
    },
  }
}

/**
 * Read optional `apiPort` and `healthPath` from `<dir>/molecule.json` for local
 * API Inspector commands.
 *
 * @param dir - Local project directory.
 * @returns Resolved `{ apiPort, healthPath }` with safe defaults.
 */
export function resolveLocalApiConfig(dir: string): { apiPort: number; healthPath: string } {
  let apiPort = 4000
  let healthPath = '/health'
  const cfgPath = join(dir, 'molecule.json')
  if (!existsSync(cfgPath)) return { apiPort, healthPath }
  try {
    const raw = JSON.parse(readFileSync(cfgPath, 'utf8')) as {
      apiPort?: unknown
      healthPath?: unknown
    }
    if (
      typeof raw.apiPort === 'number' &&
      Number.isInteger(raw.apiPort) &&
      raw.apiPort >= 1024 &&
      raw.apiPort <= 65535
    ) {
      apiPort = raw.apiPort
    }
    if (
      typeof raw.healthPath === 'string' &&
      raw.healthPath.startsWith('/') &&
      !/[\s\r\n\0]/.test(raw.healthPath)
    ) {
      healthPath = raw.healthPath
    }
  } catch (_error) {
    // Ignore malformed molecule.json and fall back to defaults.
  }
  return { apiPort, healthPath }
}

/** Build a small example JSON payload from an OpenAPI schema node. */
function sampleFromOpenApiSchema(schema: unknown, depth: number): unknown {
  if (!schema || typeof schema !== 'object' || depth > 2) return undefined
  const node = schema as Record<string, unknown>
  if (node.example !== undefined) return node.example
  if (node.default !== undefined) return node.default
  if (node.type === 'object' && node.properties && typeof node.properties === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(node.properties as Record<string, unknown>).slice(0, 8)) {
      const val = sampleFromOpenApiSchema(v, depth + 1)
      if (val !== undefined) out[k] = val
    }
    return out
  }
  if (node.type === 'array') {
    const item = sampleFromOpenApiSchema(node.items, depth + 1)
    return item !== undefined ? [item] : []
  }
  if (node.type === 'string') return node.format === 'email' ? 'user@example.com' : ''
  if (node.type === 'number' || node.type === 'integer') return 0
  if (node.type === 'boolean') return false
  return undefined
}

/**
 * Parse an OpenAPI / Swagger JSON document into {@link DiscoveredApiRoutesResult}.
 *
 * @param doc - Parsed JSON object.
 * @param specPath - Loopback path where the spec was fetched.
 * @returns Parsed route summary or `null` when `doc` is not an OpenAPI/Swagger document.
 */
export function parseOpenApiDocument(
  doc: unknown,
  specPath: string,
): DiscoveredApiRoutesResult | null {
  if (!doc || typeof doc !== 'object') return null
  const spec = doc as {
    openapi?: unknown
    swagger?: unknown
    info?: { title?: unknown; version?: unknown }
    paths?: Record<string, unknown>
  }
  if ((!spec.openapi && !spec.swagger) || !spec.paths || typeof spec.paths !== 'object') {
    return null
  }
  const endpoints: DiscoveredApiEndpoint[] = []
  for (const [routePath, pathItem] of Object.entries(spec.paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue
    for (const [m, op] of Object.entries(pathItem as Record<string, unknown>)) {
      if (!API_INSPECTOR_METHOD_SET.has(m.toUpperCase()) || !op || typeof op !== 'object') continue
      const operation = op as {
        summary?: unknown
        tags?: unknown[]
        requestBody?: { content?: Record<string, { example?: unknown; schema?: unknown }> }
      }
      let sampleBody: string | undefined
      const jsonContent = operation.requestBody?.content?.['application/json']
      if (jsonContent) {
        const sample =
          jsonContent.example !== undefined
            ? jsonContent.example
            : sampleFromOpenApiSchema(jsonContent.schema, 0)
        if (sample !== undefined) sampleBody = JSON.stringify(sample, null, 2)
      }
      endpoints.push({
        method: m.toUpperCase(),
        path: routePath.startsWith('/') ? routePath : `/${routePath}`,
        ...(typeof operation.summary === 'string'
          ? { summary: operation.summary.slice(0, 120) }
          : {}),
        ...(Array.isArray(operation.tags) && typeof operation.tags[0] === 'string'
          ? { tag: operation.tags[0].slice(0, 48) }
          : {}),
        ...(sampleBody !== undefined ? { sampleBody } : {}),
      })
      if (endpoints.length >= 120) break
    }
    if (endpoints.length >= 120) break
  }
  return {
    source: 'openapi',
    specPath,
    ...(typeof spec.info?.title === 'string' ? { title: spec.info.title.slice(0, 80) } : {}),
    ...(typeof spec.info?.version === 'string' ? { version: spec.info.version.slice(0, 32) } : {}),
    endpoints,
  }
}

/**
 * Scan workspace source files under `appRoot` for declared HTTP routes
 * (Express, Fastify, Hono, FastAPI, Flask).
 *
 * @param appRoot - Root directory of the project.
 * @param healthPath - Default health endpoint path (default `'/health'`).
 * @returns Discovered routes summary.
 */
export function scanSourceApiRoutes(
  appRoot: string,
  healthPath = '/health',
): DiscoveredApiRoutesResult {
  const candidates = [join(appRoot, 'api', 'src'), join(appRoot, 'src'), appRoot]
  const rootDir = candidates.find((d) => existsSync(d)) ?? appRoot
  const files: string[] = []
  const SKIP = new Set([
    'node_modules',
    'dist',
    'build',
    '.git',
    '__tests__',
    'test',
    'tests',
    'e2e',
    '.next',
    'coverage',
  ])

  const walk = (dir: string, depth: number): void => {
    if (depth > 5 || files.length >= 120) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (_error) {
      return
    }
    for (const ent of entries) {
      if (SKIP.has(ent.name)) continue
      const full = join(dir, ent.name)
      if (ent.isDirectory()) {
        walk(full, depth + 1)
      } else if (
        /\.(ts|tsx|js|mjs|cjs|py|go)$/.test(ent.name) &&
        !/\.(test|spec)\./.test(ent.name)
      ) {
        files.push(full)
        if (files.length >= 120) return
      }
    }
  }
  walk(rootDir, 0)

  const fileSet = new Set(files)
  const fileSrc = new Map<string, string>()
  for (const file of files) {
    try {
      const src = readFileSync(file, 'utf8')
      if (src.length <= 256 * 1024) fileSrc.set(file, src)
    } catch (_error) {
      // Ignore unreadable source file.
    }
  }

  const resolveImport = (fromFile: string, spec: string): string | null => {
    if (!spec.startsWith('./') && !spec.startsWith('../')) return null
    const baseDir = dirname(fromFile)
    const stripped = spec.replace(/\.(?:[cm]?js|tsx?)$/, '')
    const candidates = [
      join(baseDir, spec),
      join(baseDir, `${stripped}.ts`),
      join(baseDir, `${stripped}.tsx`),
      join(baseDir, `${stripped}.js`),
      join(baseDir, `${stripped}.mjs`),
      join(baseDir, `${stripped}.cjs`),
      join(baseDir, stripped, 'index.ts'),
      join(baseDir, stripped, 'index.js'),
      join(baseDir, stripped, 'index.mjs'),
    ]
    for (const candidate of candidates) {
      if (fileSet.has(candidate)) return candidate
    }
    return null
  }

  const parseImports = (file: string, src: string): Map<string, string> => {
    const map = new Map<string, string>()
    const importRe = /\bimport\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"`]([^'"`]+)['"`]/g
    let m: RegExpExecArray | null
    while ((m = importRe.exec(src)) !== null) {
      const clause = (m[1] ?? '').trim()
      const spec = m[2] ?? ''
      const target = resolveImport(file, spec)
      if (!target) continue
      const defMatch = clause.match(/^([A-Za-z_$][\w$]*)/)
      if (defMatch?.[1]) map.set(defMatch[1], target)
      const namedMatch = clause.match(/\{([\s\S]*?)\}/)
      if (namedMatch?.[1]) {
        for (const part of namedMatch[1].split(',')) {
          const clean = part.trim().replace(/^type\s+/, '')
          if (!clean) continue
          const alias = clean.match(/\bas\s+([A-Za-z_$][\w$]*)$/)
          const ident = alias?.[1] ?? clean.match(/^([A-Za-z_$][\w$]*)$/)?.[1]
          if (ident) map.set(ident, target)
        }
      }
    }
    return map
  }

  const joinMount = (parent: string, seg: string): string => {
    const cleanParent = parent === '/' ? '' : parent.replace(/\/+$/, '')
    const cleanSeg = seg === '/' ? '' : seg.replace(/\/+$/, '')
    if (!cleanParent) return cleanSeg
    if (!cleanSeg) return cleanParent
    return `${cleanParent}${cleanSeg.startsWith('/') ? cleanSeg : `/${cleanSeg}`}`.replace(
      /\/+/g,
      '/',
    )
  }

  const serverFile =
    files.find(
      (f) => dirname(f) === rootDir && /^(server|app|main|index)\.(ts|js|mjs)$/.test(basename(f)),
    ) ?? files.find((f) => /\/(server|app|main)\.(ts|js|mjs)$/.test(f))

  // Build sub-router mount edges (`router.use('/todos', todos)` and transparent `router.use(handlersRouter)`).
  const mountEdges = new Map<string, Array<{ target: string; prefix: string }>>()
  const mountWithPrefixRe =
    /\b(?:app|router|server|fastify|r)\.use\(\s*['"`](\/[^'"`\s$]*)['"`]\s*,([^;)\n]+)\)/g
  const mountBareRe = /\b(?:app|router|server|fastify|r)\.use\(\s*([A-Za-z_$][\w$]*)\s*\)/g
  let apiPrefix = ''
  for (const [file, src] of fileSrc) {
    const imports = parseImports(file, src)
    const edges: Array<{ target: string; prefix: string }> = []
    if (file === serverFile) {
      const m = src.match(/\.use\(\s*['"`](\/api(?:\/v\d+)?)['"`]\s*,\s*router\b/)
      if (m?.[1]) apiPrefix = m[1]
    }
    mountWithPrefixRe.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = mountWithPrefixRe.exec(src)) !== null) {
      const prefix = m[1] ?? ''
      const args = m[2] ?? ''
      for (const identMatch of args.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)) {
        const target = imports.get(identMatch[1] ?? '')
        if (target && target !== file) edges.push({ target, prefix })
      }
    }
    mountBareRe.lastIndex = 0
    while ((m = mountBareRe.exec(src)) !== null) {
      const target = imports.get(m[1] ?? '')
      if (target && target !== file) edges.push({ target, prefix: '' })
    }
    if (edges.length > 0) mountEdges.set(file, edges)
  }

  // Resolve full mount prefixes for every reachable router file via BFS from serverFile (or any root mounter).
  const fileMountPrefixes = new Map<string, string[]>()
  const addFilePrefix = (file: string, prefix: string): boolean => {
    const list = fileMountPrefixes.get(file) ?? []
    if (list.includes(prefix)) return false
    list.push(prefix)
    fileMountPrefixes.set(file, list)
    return true
  }
  const queue: Array<{ file: string; prefix: string; depth: number }> = []
  if (serverFile) {
    addFilePrefix(serverFile, '')
    queue.push({ file: serverFile, prefix: '', depth: 0 })
  }
  while (queue.length > 0) {
    const cur = queue.shift()!
    if (cur.depth >= 8) continue
    for (const edge of mountEdges.get(cur.file) ?? []) {
      const nextPrefix = joinMount(cur.prefix, edge.prefix)
      if (addFilePrefix(edge.target, nextPrefix)) {
        queue.push({ file: edge.target, prefix: nextPrefix, depth: cur.depth + 1 })
      }
    }
  }
  // If a router file mounts sub-routers outside serverFile reachability, still honor its explicit prefix.
  for (const [file, edges] of mountEdges) {
    if (fileMountPrefixes.has(file)) continue
    const basePrefix = file === serverFile ? '' : apiPrefix
    for (const edge of edges) {
      if (fileMountPrefixes.has(edge.target)) continue
      addFilePrefix(edge.target, joinMount(basePrefix, edge.prefix))
    }
  }

  const seen = new Set<string>()
  const endpoints: DiscoveredApiEndpoint[] = []
  const add = (method: string, routePath: string, tag: string): void => {
    const clean = routePath.replace(/\/+/g, '/')
    const key = `${method} ${clean}`
    if (seen.has(key) || endpoints.length >= 120) return
    seen.add(key)
    endpoints.push({ method, path: clean, tag })
  }
  add('GET', healthPath, 'System')

  const jsRe =
    /\b(?:app|router|server|fastify|r)\.(get|post|put|patch|delete|head|options)\(\s*['"`](\/[^'"`\s$]*)['"`]/g
  const pyRe = /@(?:app|router|bp)\.(get|post|put|patch|delete)\(\s*['"](\/[^'"\s]*)['"]/g
  for (const file of files) {
    const src = fileSrc.get(file)
    if (!src) continue
    const isServer = file === serverFile
    const baseTag = basename(file).replace(/\.[^.]+$/, '')
    const prettyTag =
      baseTag === 'index' || baseTag === 'router' || baseTag === 'server'
        ? undefined
        : baseTag.charAt(0).toUpperCase() + baseTag.slice(1)
    const mountedPrefixes = fileMountPrefixes.get(file)
    const prefixes =
      mountedPrefixes && mountedPrefixes.length > 0
        ? mountedPrefixes
        : [!isServer && apiPrefix ? apiPrefix : '']
    for (const re of [jsRe, pyRe]) {
      re.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = re.exec(src)) !== null) {
        const method = (match[1] ?? 'GET').toUpperCase()
        const rawPath = match[2] ?? '/'
        for (const mountPrefix of prefixes) {
          let routePath = rawPath
          if (
            mountPrefix &&
            routePath !== healthPath &&
            routePath !== mountPrefix &&
            !routePath.startsWith(`${mountPrefix}/`)
          ) {
            routePath = mountPrefix + (routePath === '/' ? '' : routePath)
          }
          const seg = routePath
            .replace(/^\/api\//, '/')
            .split('/')
            .filter(Boolean)[0]
          const tag = prettyTag ?? (seg ? seg.charAt(0).toUpperCase() + seg.slice(1) : 'General')
          add(method, routePath, tag)
        }
      }
    }
  }
  return { source: endpoints.length > 1 ? 'routes' : 'default', endpoints }
}

/**
 * Discover API routes for a local project: probes loopback OpenAPI/Swagger
 * endpoints on `127.0.0.1:<port>` first, then falls back to scanning workspace
 * source files.
 *
 * @param options - Optional directory, port, and health path overrides.
 * @returns Discovered routes summary.
 */
export async function discoverLocalApiRoutes(options?: {
  dir?: string
  port?: number
  healthPath?: string
}): Promise<DiscoveredApiRoutesResult> {
  const dir = options?.dir ?? process.cwd()
  const localCfg = resolveLocalApiConfig(dir)
  const portCheck = validateApiInspectorPort(options?.port, localCfg.apiPort)
  const port = 'error' in portCheck ? localCfg.apiPort : portCheck.port
  const healthPath =
    typeof options?.healthPath === 'string' &&
    options.healthPath.startsWith('/') &&
    !/[\s\r\n\0]/.test(options.healthPath)
      ? options.healthPath
      : localCfg.healthPath

  for (const specPath of OPENAPI_DISCOVERY_PATHS) {
    try {
      const ac = new AbortController()
      const timer = setTimeout(() => ac.abort(), 1200)
      const res = await fetch(`http://127.0.0.1:${port}${specPath}`, { signal: ac.signal })
      clearTimeout(timer)
      if (!res.ok) continue
      const text = await res.text()
      if (!text || text.length > 2 * 1024 * 1024 || !text.trim().startsWith('{')) continue
      const parsed = parseOpenApiDocument(JSON.parse(text), specPath)
      if (parsed) return parsed
    } catch (_error) {
      // Probe next candidate path.
    }
  }
  return scanSourceApiRoutes(dir, healthPath)
}

/**
 * Execute a single SSRF-safe loopback HTTP request against
 * `http://127.0.0.1:<port><path>` (never an external host).
 *
 * @param input - Request method, path, query, headers, body, and optional port.
 * @param options - Optional local project directory (for `molecule.json` default port).
 * @returns Response metadata, headers, and body.
 */
export async function runLocalApiRequest(
  input: ApiInspectorRequestInput,
  options?: { dir?: string },
): Promise<ApiInspectorRequestResult> {
  const localCfg = options?.dir ? resolveLocalApiConfig(options.dir) : { apiPort: 4000 }
  const normalized = normalizeApiInspectorRequest(input, localCfg.apiPort)
  if ('error' in normalized) {
    throw new Error(normalized.error)
  }
  const { method, path: reqPath, port, headers, body } = normalized.request
  const targetUrl = `http://127.0.0.1:${port}${reqPath}`
  const t0 = Date.now()
  try {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 15_000)
    const res = await fetch(targetUrl, {
      method,
      headers,
      ...(body !== undefined ? { body } : {}),
      redirect: 'manual',
      signal: ac.signal,
    })
    clearTimeout(timer)
    const buf = Buffer.from(await res.arrayBuffer())
    const truncated = buf.length > MAX_API_RESPONSE_BODY_BYTES
    const text = buf.subarray(0, MAX_API_RESPONSE_BODY_BYTES).toString('utf8')
    const resHeaders: Record<string, string> = {}
    res.headers.forEach((v, k) => {
      resHeaders[k] = v
    })
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText || '',
      durationMs: Date.now() - t0,
      headers: resHeaders,
      body: text,
      truncated,
      url: targetUrl,
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      statusText: 'Connection failed',
      durationMs: Date.now() - t0,
      headers: {},
      body: '',
      truncated: false,
      url: targetUrl,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

/**
 * Build the self-contained Node script executed inside a sandbox container by
 * `runSandboxApiRequest` so sandbox execution shares the exact same loopback
 * fetch settings and caps as {@link runLocalApiRequest}.
 */
export function buildSandboxApiRequestScript(
  cfg: {
    url: string
    method: ApiInspectorMethod
    headers: Record<string, string>
    body?: string
    maxBytes?: number
  },
  marker: string,
): string {
  const payloadB64 = Buffer.from(
    JSON.stringify({
      url: cfg.url,
      method: cfg.method,
      headers: cfg.headers,
      ...(cfg.body !== undefined ? { body: cfg.body } : {}),
      maxBytes: cfg.maxBytes ?? MAX_API_RESPONSE_BODY_BYTES,
    }),
    'utf8',
  ).toString('base64')
  return `
const cfg = JSON.parse(Buffer.from(${JSON.stringify(payloadB64)}, 'base64').toString('utf8'));
const t0 = Date.now();
(async () => {
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 15000);
    const res = await fetch(cfg.url, {
      method: cfg.method,
      headers: cfg.headers,
      body: cfg.body,
      redirect: 'manual',
      signal: ac.signal,
    });
    clearTimeout(timer);
    const buf = Buffer.from(await res.arrayBuffer());
    const truncated = buf.length > cfg.maxBytes;
    const text = buf.subarray(0, cfg.maxBytes).toString('utf8');
    const hdrs = {};
    res.headers.forEach((v, k) => { hdrs[k] = v; });
    console.log(${JSON.stringify(marker)} + JSON.stringify({
      ok: res.ok,
      status: res.status,
      statusText: res.statusText || '',
      durationMs: Date.now() - t0,
      headers: hdrs,
      body: text,
      truncated,
      url: cfg.url,
    }));
  } catch (err) {
    console.log(${JSON.stringify(marker)} + JSON.stringify({
      ok: false,
      status: 0,
      statusText: 'Connection failed',
      durationMs: Date.now() - t0,
      headers: {},
      body: '',
      truncated: false,
      url: cfg.url,
      error: err && err.message ? String(err.message) : String(err),
    }));
  }
})();
`
}

/**
 * Build the self-contained Node script executed inside a sandbox container by
 * `discoverSandboxApiRoutes`, reusing {@link OPENAPI_DISCOVERY_PATHS} and the
 * same OpenAPI + source-file scanning rules as {@link discoverLocalApiRoutes}.
 */
export function buildSandboxApiRoutesScript(
  cfg: { port: number; healthPath: string },
  marker: string,
): string {
  const cfgB64 = Buffer.from(
    JSON.stringify({
      port: cfg.port,
      healthPath: cfg.healthPath,
      openApiPaths: OPENAPI_DISCOVERY_PATHS,
    }),
    'utf8',
  ).toString('base64')
  return `
const fs = require('fs');
const path = require('path');
const cfg = JSON.parse(Buffer.from(${JSON.stringify(cfgB64)}, 'base64').toString('utf8'));
const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
const OPENAPI_PATHS = cfg.openApiPaths;

function sampleFromSchema(schema, depth) {
  if (!schema || typeof schema !== 'object' || depth > 2) return undefined;
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.type === 'object' && schema.properties && typeof schema.properties === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(schema.properties).slice(0, 8)) {
      const val = sampleFromSchema(v, depth + 1);
      if (val !== undefined) out[k] = val;
    }
    return out;
  }
  if (schema.type === 'array') {
    const item = sampleFromSchema(schema.items, depth + 1);
    return item !== undefined ? [item] : [];
  }
  if (schema.type === 'string') return schema.format === 'email' ? 'user@example.com' : '';
  if (schema.type === 'number' || schema.type === 'integer') return 0;
  if (schema.type === 'boolean') return false;
  return undefined;
}

async function tryOpenApi() {
  for (const specPath of OPENAPI_PATHS) {
    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 1200);
      const res = await fetch('http://127.0.0.1:' + cfg.port + specPath, { signal: ac.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const text = await res.text();
      if (!text || text.length > 2 * 1024 * 1024 || !text.trim().startsWith('{')) continue;
      const doc = JSON.parse(text);
      if (!doc || typeof doc !== 'object' || (!doc.openapi && !doc.swagger) || !doc.paths || typeof doc.paths !== 'object') continue;
      const endpoints = [];
      for (const [routePath, pathItem] of Object.entries(doc.paths)) {
        if (!pathItem || typeof pathItem !== 'object') continue;
        for (const [m, op] of Object.entries(pathItem)) {
          if (!METHODS.has(m.toLowerCase()) || !op || typeof op !== 'object') continue;
          let sampleBody;
          const jsonContent = op.requestBody && op.requestBody.content && op.requestBody.content['application/json'];
          if (jsonContent) {
            const sample = jsonContent.example !== undefined ? jsonContent.example : sampleFromSchema(jsonContent.schema, 0);
            if (sample !== undefined) sampleBody = JSON.stringify(sample, null, 2);
          }
          endpoints.push({
            method: m.toUpperCase(),
            path: routePath.startsWith('/') ? routePath : '/' + routePath,
            summary: typeof op.summary === 'string' ? op.summary.slice(0, 120) : undefined,
            tag: Array.isArray(op.tags) && typeof op.tags[0] === 'string' ? op.tags[0].slice(0, 48) : undefined,
            sampleBody,
          });
          if (endpoints.length >= 120) break;
        }
        if (endpoints.length >= 120) break;
      }
      return {
        source: 'openapi',
        specPath,
        title: doc.info && typeof doc.info.title === 'string' ? doc.info.title.slice(0, 80) : undefined,
        version: doc.info && typeof doc.info.version === 'string' ? doc.info.version.slice(0, 32) : undefined,
        endpoints,
      };
    } catch (_err) {
      // Probe next candidate path
    }
  }
  return null;
}

function scanSourceRoutes() {
  let appRoot = '/workspace';
  try {
    const raw = fs.readFileSync('/etc/mol/app-root', 'utf8').trim();
    if (raw) appRoot = raw;
  } catch (_err) {}
  const candidates = [path.join(appRoot, 'api', 'src'), path.join(appRoot, 'src'), appRoot];
  const rootDir = candidates.find((d) => fs.existsSync(d)) || appRoot;
  const files = [];
  const SKIP = new Set(['node_modules', 'dist', 'build', '.git', '__tests__', 'test', 'tests', 'e2e', '.next', 'coverage']);
  function walk(dir, depth) {
    if (depth > 5 || files.length >= 120) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_e) { return; }
    for (const ent of entries) {
      if (SKIP.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full, depth + 1);
      else if (/\\.(ts|tsx|js|mjs|cjs|py|go)$/.test(ent.name) && !/\\.(test|spec)\\./.test(ent.name)) {
        files.push(full);
        if (files.length >= 120) return;
      }
    }
  }
  walk(rootDir, 0);

  const fileSet = new Set(files);
  const fileSrc = new Map();
  for (const file of files) {
    try {
      const src = fs.readFileSync(file, 'utf8');
      if (src.length <= 256 * 1024) fileSrc.set(file, src);
    } catch (_e) {}
  }

  function resolveImport(fromFile, spec) {
    if (!spec.startsWith('./') && !spec.startsWith('../')) return null;
    const baseDir = path.dirname(fromFile);
    const stripped = spec.replace(/\\.(?:[cm]?js|tsx?)$/, '');
    const cands = [
      path.join(baseDir, spec),
      path.join(baseDir, stripped + '.ts'),
      path.join(baseDir, stripped + '.tsx'),
      path.join(baseDir, stripped + '.js'),
      path.join(baseDir, stripped + '.mjs'),
      path.join(baseDir, stripped + '.cjs'),
      path.join(baseDir, stripped, 'index.ts'),
      path.join(baseDir, stripped, 'index.js'),
      path.join(baseDir, stripped, 'index.mjs'),
    ];
    for (const c of cands) {
      if (fileSet.has(c)) return c;
    }
    return null;
  }

  function parseImports(file, src) {
    const map = new Map();
    const importRe = /\\bimport\\s+(?:type\\s+)?([\\s\\S]*?)\\s+from\\s+['"\`]([^'"\`]+)['"\`]/g;
    let m;
    while ((m = importRe.exec(src)) !== null) {
      const clause = (m[1] || '').trim();
      const target = resolveImport(file, m[2] || '');
      if (!target) continue;
      const defMatch = clause.match(/^([A-Za-z_$][\\w$]*)/);
      if (defMatch && defMatch[1]) map.set(defMatch[1], target);
      const namedMatch = clause.match(/\\{([\\s\\S]*?)\\}/);
      if (namedMatch && namedMatch[1]) {
        for (const part of namedMatch[1].split(',')) {
          const clean = part.trim().replace(/^type\\s+/, '');
          if (!clean) continue;
          const alias = clean.match(/\\bas\\s+([A-Za-z_$][\\w$]*)$/);
          const ident = (alias && alias[1]) || (clean.match(/^([A-Za-z_$][\\w$]*)$/) || [])[1];
          if (ident) map.set(ident, target);
        }
      }
    }
    return map;
  }

  function joinMount(parent, seg) {
    const cleanParent = parent === '/' ? '' : parent.replace(/\\/+$/, '');
    const cleanSeg = seg === '/' ? '' : seg.replace(/\\/+$/, '');
    if (!cleanParent) return cleanSeg;
    if (!cleanSeg) return cleanParent;
    return (cleanParent + (cleanSeg.startsWith('/') ? cleanSeg : '/' + cleanSeg)).replace(/\\/+/g, '/');
  }

  const serverFile =
    files.find((f) => path.dirname(f) === rootDir && /^(server|app|main|index)\\.(ts|js|mjs)$/.test(path.basename(f))) ||
    files.find((f) => /\\/(server|app|main)\\.(ts|js|mjs)$/.test(f));

  const mountEdges = new Map();
  const mountWithPrefixRe = /\\b(?:app|router|server|fastify|r)\\.use\\(\\s*['"\`](\\/[^'"\`\\s$]*)['"\`]\\s*,([^;)\\n]+)\\)/g;
  const mountBareRe = /\\b(?:app|router|server|fastify|r)\\.use\\(\\s*([A-Za-z_$][\\w$]*)\\s*\\)/g;
  let apiPrefix = '';
  for (const [file, src] of fileSrc) {
    const imports = parseImports(file, src);
    const edges = [];
    if (file === serverFile) {
      const m = src.match(/\\.use\\(\\s*['"\`](\\/api(?:\\/v\\d+)?)['"\`]\\s*,\\s*router\\b/);
      if (m) apiPrefix = m[1];
    }
    mountWithPrefixRe.lastIndex = 0;
    let m;
    while ((m = mountWithPrefixRe.exec(src)) !== null) {
      const prefix = m[1] || '';
      const args = m[2] || '';
      for (const identMatch of args.matchAll(/\\b([A-Za-z_$][\\w$]*)\\b/g)) {
        const target = imports.get(identMatch[1] || '');
        if (target && target !== file) edges.push({ target, prefix });
      }
    }
    mountBareRe.lastIndex = 0;
    while ((m = mountBareRe.exec(src)) !== null) {
      const target = imports.get(m[1] || '');
      if (target && target !== file) edges.push({ target, prefix: '' });
    }
    if (edges.length > 0) mountEdges.set(file, edges);
  }

  const fileMountPrefixes = new Map();
  function addFilePrefix(file, prefix) {
    const list = fileMountPrefixes.get(file) || [];
    if (list.includes(prefix)) return false;
    list.push(prefix);
    fileMountPrefixes.set(file, list);
    return true;
  }
  const queue = [];
  if (serverFile) {
    addFilePrefix(serverFile, '');
    queue.push({ file: serverFile, prefix: '', depth: 0 });
  }
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.depth >= 8) continue;
    for (const edge of mountEdges.get(cur.file) || []) {
      const nextPrefix = joinMount(cur.prefix, edge.prefix);
      if (addFilePrefix(edge.target, nextPrefix)) {
        queue.push({ file: edge.target, prefix: nextPrefix, depth: cur.depth + 1 });
      }
    }
  }
  for (const [file, edges] of mountEdges) {
    if (fileMountPrefixes.has(file)) continue;
    const basePrefix = file === serverFile ? '' : apiPrefix;
    for (const edge of edges) {
      if (fileMountPrefixes.has(edge.target)) continue;
      addFilePrefix(edge.target, joinMount(basePrefix, edge.prefix));
    }
  }

  const seen = new Set();
  const endpoints = [];
  function add(method, routePath, tag) {
    const clean = routePath.replace(/\\/+/g, '/');
    const key = method + ' ' + clean;
    if (seen.has(key) || endpoints.length >= 120) return;
    seen.add(key);
    endpoints.push({ method, path: clean, tag });
  }
  add('GET', cfg.healthPath, 'System');

  const jsRe = /\\b(?:app|router|server|fastify|r)\\.(get|post|put|patch|delete|head|options)\\(\\s*['"\`](\\/[^'"\`\\s$]*)['"\`]/g;
  const pyRe = /@(?:app|router|bp)\\.(get|post|put|patch|delete)\\(\\s*['"](\\/[^'"\\s]*)['"]/g;
  for (const file of files) {
    const src = fileSrc.get(file);
    if (!src) continue;
    const isServer = file === serverFile;
    const baseTag = path.basename(file).replace(/\\.[^.]+$/, '');
    const prettyTag = baseTag === 'index' || baseTag === 'router' || baseTag === 'server'
      ? undefined
      : baseTag.charAt(0).toUpperCase() + baseTag.slice(1);
    const mountedPrefixes = fileMountPrefixes.get(file);
    const prefixes = mountedPrefixes && mountedPrefixes.length > 0
      ? mountedPrefixes
      : [!isServer && apiPrefix ? apiPrefix : ''];
    for (const re of [jsRe, pyRe]) {
      re.lastIndex = 0;
      let match;
      while ((match = re.exec(src)) !== null) {
        const method = match[1].toUpperCase();
        const rawPath = match[2];
        for (const mountPrefix of prefixes) {
          let routePath = rawPath;
          if (mountPrefix && routePath !== cfg.healthPath && routePath !== mountPrefix && !routePath.startsWith(mountPrefix + '/')) {
            routePath = mountPrefix + (routePath === '/' ? '' : routePath);
          }
          const seg = routePath.replace(/^\\/api\\//, '/').split('/').filter(Boolean)[0];
          const tag = prettyTag || (seg ? seg.charAt(0).toUpperCase() + seg.slice(1) : 'General');
          add(method, routePath, tag);
        }
      }
    }
  }
  return { source: endpoints.length > 1 ? 'routes' : 'default', endpoints };
}

(async () => {
  const openApi = await tryOpenApi();
  const result = openApi || scanSourceRoutes();
  console.log(${JSON.stringify(marker)} + JSON.stringify(result));
})();
`
}
