import { existsSync, readFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

/** Resolved build and rendering configuration for this static site. */
export interface SiteConfig {
  title: string
  description: string
  siteUrl: string
  basePath: string
  /**
   * When true and `basePath` is a subpath (e.g. `/blog/`), write built output under
   * `<outDir>/<subpath>/` instead of the root of `<outDir>/` (matching nested deployments).
   */
  mountBasePath: boolean
  postsPerPage: number
  rootDir: string
  postsDir: string
  publicDir: string
  outDir: string
}

/** Optional overrides passed to {@link resolveSiteConfig} (useful in tests and custom builds). */
export type SiteConfigOverrides = Partial<SiteConfig>

/**
 * Load key=value pairs from `.env` in `rootDir` without overriding variables already in `process.env`.
 */
export function loadEnvFile(rootDir: string): void {
  const envPath = join(rootDir, '.env')
  if (!existsSync(envPath)) return
  const raw = readFileSync(envPath, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val
    }
  }
}

/** Normalize BASE_PATH to a canonical URL-encoded path starting and ending with `/` (e.g. `/` or `/my%20docs/`), rejecting traversal segments. */
export function normalizeBasePath(raw?: string): string {
  const cleaned = (raw ?? '/').trim()
  if (!cleaned || cleaned === '/') return '/'
  if ([...cleaned].some((ch) => ch.charCodeAt(0) < 32 || ch === '\\')) {
    throw new Error(`Invalid BASE_PATH "${cleaned}": control characters and backslashes are not allowed`)
  }
  const rawSegments = cleaned.replace(/^\/+|\/+$/g, '').split('/')
  const encodedSegments: string[] = []
  for (const seg of rawSegments) {
    let decoded: string
    try {
      decoded = decodeURIComponent(seg)
    } catch (error) {
      throw new Error(`Invalid BASE_PATH "${cleaned}": malformed percent-encoding`, { cause: error })
    }
    if (
      !decoded ||
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      [...decoded].some((ch) => ch.charCodeAt(0) < 32)
    ) {
      throw new Error(
        `Invalid BASE_PATH "${cleaned}": dot, empty, or traversal path segments are not allowed`,
      )
    }
    const preEscaped = decoded
      .replace(/%/g, '%25')
      .replace(/ /g, '%20')
      .replace(/\?/g, '%3F')
      .replace(/#/g, '%23')
    encodedSegments.push(new URL(`http://example.invalid/${preEscaped}`).pathname.slice(1))
  }
  return `/${encodedSegments.join('/')}/`
}

/**
 * Resolve the output or serve directory for `basePath`, enforcing that a mounted subpath
 * always stays strictly inside `rootDir`.
 */
export function resolveMountedDir(
  rootDir: string,
  basePath: string,
  mountBasePath: boolean,
): string {
  const canonicalRoot = resolve(rootDir)
  const normalizedBase = normalizeBasePath(basePath)
  if (!mountBasePath || normalizedBase === '/') return canonicalRoot
  const decodedSegments = normalizedBase
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((seg) => decodeURIComponent(seg))
  const mounted = resolve(canonicalRoot, ...decodedSegments)
  if (mounted !== canonicalRoot && !mounted.startsWith(`${canonicalRoot}${sep}`)) {
    throw new Error(`Mounted base path "${normalizedBase}" escapes root "${canonicalRoot}"`)
  }
  return mounted
}

/** Validate and normalize `SITE_URL` as an `http:` or `https:` origin without credentials, query, or hash. */
export function normalizeSiteUrl(raw?: string): string {
  const cleaned = (raw ?? 'https://example.com').trim() || 'https://example.com'
  let parsed: URL
  try {
    parsed = new URL(cleaned)
  } catch (error) {
    throw new Error(`Invalid SITE_URL "${cleaned}": must be an absolute http(s) URL`, {
      cause: error,
    })
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid SITE_URL "${cleaned}": protocol must be http: or https:`)
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(
      `Invalid SITE_URL "${cleaned}": credentials, query strings, and fragments are not allowed`,
    )
  }
  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    throw new Error(
      `Invalid SITE_URL "${cleaned}": put subpaths in BASE_PATH instead of SITE_URL`,
    )
  }
  return parsed.origin
}

/** Resolve site configuration from overrides, environment variables, and sensible defaults. */
export function resolveSiteConfig(overrides: SiteConfigOverrides = {}): SiteConfig {
  const rootDir = resolve(overrides.rootDir ?? process.cwd())
  loadEnvFile(rootDir)
  const siteUrl = normalizeSiteUrl(overrides.siteUrl ?? process.env.SITE_URL ?? 'https://example.com')
  const basePath = normalizeBasePath(overrides.basePath ?? process.env.BASE_PATH ?? '/')
  return {
    title: overrides.title ?? process.env.SITE_TITLE ?? '{{PROJECT_TITLE}}',
    description:
      overrides.description ??
      process.env.SITE_DESCRIPTION ??
      'Notes, guides, and updates built with Molecule.',
    siteUrl,
    basePath,
    mountBasePath:
      overrides.mountBasePath ??
      (process.env.MOUNT_BASE_PATH === '1' || process.env.MOUNT_BASE_PATH === 'true'),
    postsPerPage: overrides.postsPerPage ?? 10,
    rootDir,
    postsDir: resolve(overrides.postsDir ?? join(rootDir, 'posts')),
    publicDir: resolve(overrides.publicDir ?? join(rootDir, 'public')),
    outDir: resolve(overrides.outDir ?? join(rootDir, 'dist')),
  }
}

/** Prefix a site-relative path with the configured `basePath`. */
export function withBase(path: string, basePath: string): string {
  const normalizedBase = normalizeBasePath(basePath)
  const clean = path.replace(/^\/+/, '')
  if (!clean) return normalizedBase
  return `${normalizedBase}${clean}`
}

/** Build an absolute URL (for canonical tags, RSS, Atom, and sitemap entries). */
export function absoluteUrl(path: string, siteUrl: string, basePath: string): string {
  const origin = siteUrl.replace(/\/+$/, '')
  return `${origin}${withBase(path, basePath)}`
}
