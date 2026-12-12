/**
 * Project-level `@molecule/*` upgrade discovery, caching, and exact-pin application.
 *
 * Powers three surfaces from one shared implementation:
 *   1. `mlcl check` — fast, non-blocking, 24 h disk-cached upgrade notice.
 *   2. `mlcl upgrade` — interactive/scriptable project pin updater with per-release
 *      changelog summaries, exact pins, `npm install`, and post-upgrade `mlcl check`.
 *   3. `molecule-mcp` — `check_package_upgrades` tool and passive once-per-session
 *      security/bugfix hints on project-inspection calls.
 *
 * All network and filesystem inputs are injectable so every code path can be
 * verified deterministically offline.
 *
 * @module
 */

import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'

import { compareVersions, isNewerVersion, resolveMoleculeVersion } from './package-upgrades.js'
import { siteBaseUrl } from './platform-session.js'
import { getRawRegistry } from './registry.js'

/** Semver bump tier between an installed pin and a newer release. */
export type SemverBump = 'patch' | 'minor' | 'major'

/** Scope filter controlling which bump tiers `mlcl upgrade` selects. */
export type UpgradeScope = 'patch' | 'minor' | 'all'

/** One published release entry in `registry-releases.json`. */
export interface PackageReleaseEntry {
  version: string
  date: string
  kind: SemverBump
  summary: string
  security?: boolean
  bugfix?: boolean
}

/** Per-package record in `registry-releases.json`. */
export interface RegistryReleasePackage {
  latest: string
  date: string
  releases: PackageReleaseEntry[]
}

/** Shape of `https://www.molecule.dev/registry-releases.json`. */
export interface RegistryReleasesIndex {
  schemaVersion: number
  generatedFrom: string
  packages: Record<string, RegistryReleasePackage>
  /** Latest CLI release metadata (e.g. `mlcl`), used by `mlcl check` and `mlcl upgrade`. */
  cli?: {
    mlcl?: {
      latest: string
      date?: string
    }
  }
}

/** Where a `@molecule/*` dependency pin lives in the user's project. */
export interface ProjectDependencyLocation {
  manifestPath: string
  relPath: string
  field: 'dependencies' | 'devDependencies'
  current: string
}

/** One outdated `@molecule/*` package detected in a project. */
export interface ProjectPackageUpgrade {
  name: string
  current: string
  latest: string
  bump: SemverBump
  security: boolean
  bugfix: boolean
  changes: PackageReleaseEntry[]
  locations: ProjectDependencyLocation[]
}

/** Full result of scanning a project for `@molecule/*` upgrades. */
export interface ProjectUpgradeReport {
  scannedRoot: string
  manifests: string[]
  installedCount: number
  source: 'remote' | 'cache' | 'file' | 'bundled' | 'none'
  upgrades: ProjectPackageUpgrade[]
  securityCount: number
  bugfixCount: number
  majorCount: number
  minorCount: number
  patchCount: number
  /** Latest published `mlcl` CLI version from the release index, when available. */
  cliLatest?: string
}

/** Record of edits written to one project `package.json`. */
export interface AppliedManifestUpgrade {
  manifestPath: string
  relPath: string
  updated: Array<{ name: string; from: string; to: string }>
}

/** Disk cache TTL for passive upgrade checks (24 hours). */
export const RELEASES_CACHE_TTL_MS = 24 * 60 * 60 * 1000

/** Default timeout for passive (non-blocking) release-index fetches. */
export const PASSIVE_FETCH_TIMEOUT_MS = 1_500

/** Default timeout for explicit (`mlcl upgrade` / MCP tool) fetches. */
export const EXPLICIT_FETCH_TIMEOUT_MS = 8_000

const SKIP_VERSION_RE = /^(?:file:|link:|workspace:|npm:|https?:|git\+|github:|[*]|latest$|next$)/i
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.vite',
  'coverage',
  '.next',
  '.nuxt',
  '.output',
  '.svelte-kit',
  '.astro',
  '.cache',
  '.turbo',
  '.experiments',
  'tmp',
  'templates',
  'fixtures',
  '__fixtures__',
  '__tests__',
  'e2e',
  'test-results',
  'playwright-report',
  'out',
  'public',
  'src',
  'target',
  'vendor',
])
const MAX_NESTED_MANIFEST_DEPTH = 4
const SEMVER_CORE_RE = /^[v^~>=<\s]*(\d+)\.(\d+)\.(\d+)/

/** Remote URL for the compact release index. */
export function releasesIndexUrl(): string {
  return process.env.MOLECULE_RELEASES_URL ?? `${siteBaseUrl()}/registry-releases.json`
}

/** Disk cache location for the release index (`~/.mlcl/registry-releases-cache.json`). */
export function releasesCacheFile(): string {
  return (
    process.env.MLCL_RELEASES_CACHE_FILE || join(homedir(), '.mlcl', 'registry-releases-cache.json')
  )
}

/** True when the user explicitly opted out of passive upgrade checks. */
export function isUpgradeCheckDisabled(): boolean {
  return process.env.MOLECULE_UPGRADE_CHECK === '0'
}

/** Parse `[major, minor, patch]` from a semver pin, or `null` if non-semver. */
function parseSemverCore(version: string): [number, number, number] | null {
  const m = SEMVER_CORE_RE.exec(version.trim())
  if (!m) return null
  return [Number.parseInt(m[1], 10), Number.parseInt(m[2], 10), Number.parseInt(m[3], 10)]
}

/** Strip leading range prefixes (`^`, `~`, `v`) for exact display/comparison. */
export function normalizePinVersion(version: string): string {
  return version.trim().replace(/^[v^~>=<\s]+/, '')
}

/** Classify the semver tier of upgrading from `current` to `latest`. */
export function classifyBump(current: string, latest: string): SemverBump {
  const cur = parseSemverCore(current)
  const next = parseSemverCore(latest)
  if (!cur || !next) return 'patch'
  if (next[0] > cur[0]) return 'major'
  if (next[1] > cur[1]) return 'minor'
  return 'patch'
}

/** True when `bump` is allowed under `scope`. */
export function isBumpIncluded(bump: SemverBump, scope: UpgradeScope): boolean {
  if (scope === 'all') return true
  if (scope === 'minor') return bump === 'patch' || bump === 'minor'
  return bump === 'patch'
}

/** Expand simple npm workspace patterns (`api`, `sites/*`, `packages/*`) under `root`. */
function expandWorkspacePattern(root: string, pattern: string): string[] {
  const clean = pattern.replace(/^\.\//, '').replace(/\/+$/, '')
  if (!clean || clean.startsWith('!') || clean.includes('..')) return []
  if (!clean.includes('*')) {
    const manifest = join(root, clean, 'package.json')
    return existsSync(manifest) ? [resolve(manifest)] : []
  }
  const segments = clean.split('/')
  const found: string[] = []
  const walk = (dir: string, idx: number): void => {
    if (idx === segments.length) {
      const manifest = join(dir, 'package.json')
      if (existsSync(manifest)) found.push(resolve(manifest))
      return
    }
    const seg = segments[idx]
    if (seg === '*' || seg.includes('*')) {
      const re = new RegExp(
        `^${seg.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`,
      )
      let entries: Array<{ name: string; isDirectory: () => boolean }>
      try {
        entries = readdirSync(dir, { withFileTypes: true })
      } catch (_error) {
        return
      }
      for (const entry of entries) {
        if (!entry.isDirectory() || IGNORED_DIRS.has(entry.name)) continue
        if (re.test(entry.name)) walk(join(dir, entry.name), idx + 1)
      }
      return
    }
    const next = join(dir, seg)
    if (existsSync(next)) walk(next, idx + 1)
  }
  walk(root, 0)
  return found
}

/** True when a parsed `package.json` declares at least one `@molecule/*` dependency. */
function hasMoleculeDeps(pkg: {
  dependencies?: Record<string, unknown>
  devDependencies?: Record<string, unknown>
}): boolean {
  for (const field of ['dependencies', 'devDependencies'] as const) {
    const map = pkg[field]
    if (!map || typeof map !== 'object') continue
    if (Object.keys(map).some((name) => name.startsWith('@molecule/'))) return true
  }
  return false
}

/** Extract workspace glob patterns from a parsed `package.json`. */
function workspacePatternsOf(pkg: { workspaces?: string[] | { packages?: string[] } }): string[] {
  const list = Array.isArray(pkg.workspaces)
    ? pkg.workspaces
    : Array.isArray(pkg.workspaces?.packages)
      ? pkg.workspaces.packages
      : []
  return list.filter((pattern): pattern is string => typeof pattern === 'string')
}

/**
 * Find all project `package.json` manifests under `root`:
 * - root `package.json` and any `workspaces` it declares
 * - conventional `api/` + `app/` directories
 * - standalone nested Molecule sub-projects (e.g. `sites/www`, `sites/status/{api,app}`)
 *   up to {@link MAX_NESTED_MANIFEST_DEPTH} levels deep that declare `@molecule/*`
 *   dependencies (or workspaces containing them).
 *
 * @param root - Project root directory.
 * @returns Deduplicated, sorted absolute manifest paths.
 */
export function discoverProjectManifests(root: string): string[] {
  const absRoot = resolve(root)
  const seen = new Set<string>()
  const rootManifest = join(absRoot, 'package.json')

  if (existsSync(rootManifest)) {
    seen.add(rootManifest)
    try {
      const pkg = JSON.parse(readFileSync(rootManifest, 'utf8')) as {
        workspaces?: string[] | { packages?: string[] }
      }
      for (const pattern of workspacePatternsOf(pkg)) {
        for (const match of expandWorkspacePattern(absRoot, pattern)) seen.add(match)
      }
    } catch (_error) {
      // Malformed root package.json: still check conventional subdirs below.
    }
  }

  for (const sub of ['api', 'app']) {
    const manifest = join(absRoot, sub, 'package.json')
    if (existsSync(manifest)) seen.add(resolve(manifest))
  }

  // Also discover standalone nested Molecule sub-projects (e.g. sites/www, sites/blog,
  // sites/status/{api,app}) that are not listed in the root `workspaces` array.
  const scanNested = (dir: string, depth: number): void => {
    if (depth > MAX_NESTED_MANIFEST_DEPTH) return
    let entries: Array<{ name: string; isDirectory: () => boolean }>
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (_error) {
      return
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) continue
      const child = join(dir, entry.name)
      const manifest = resolve(join(child, 'package.json'))
      if (existsSync(manifest)) {
        try {
          const pkg = JSON.parse(readFileSync(manifest, 'utf8')) as {
            workspaces?: string[] | { packages?: string[] }
            dependencies?: Record<string, unknown>
            devDependencies?: Record<string, unknown>
          }
          if (hasMoleculeDeps(pkg)) seen.add(manifest)
          for (const pattern of workspacePatternsOf(pkg)) {
            for (const match of expandWorkspacePattern(child, pattern)) seen.add(match)
          }
        } catch (_error) {
          // Ignore malformed nested manifests during discovery.
        }
      }
      scanNested(child, depth + 1)
    }
  }

  // Only walk nested sub-projects when `absRoot` actually looks like a project
  // root (has package.json, .git, api/, or app/). Scanning unrelated directories
  // like `/tmp` would wander into arbitrary temp folders from other processes.
  const isProjectRoot =
    existsSync(rootManifest) ||
    existsSync(join(absRoot, '.git')) ||
    existsSync(join(absRoot, 'api')) ||
    existsSync(join(absRoot, 'app'))

  if (isProjectRoot) {
    scanNested(absRoot, 1)
  }

  return [...seen].sort((a, b) => a.localeCompare(b))
}

/**
 * Collect every pinned `@molecule/*` dependency across the project's manifests.
 *
 * @param root - Project root directory.
 */
export function discoverProjectMoleculeDeps(root: string): {
  manifests: string[]
  deps: Map<string, ProjectDependencyLocation[]>
} {
  const absRoot = resolve(root)
  const manifests = discoverProjectManifests(absRoot)
  const deps = new Map<string, ProjectDependencyLocation[]>()

  for (const manifestPath of manifests) {
    let parsed: {
      dependencies?: Record<string, unknown>
      devDependencies?: Record<string, unknown>
    }
    try {
      parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as typeof parsed
    } catch (_error) {
      continue
    }
    const relPath = relative(absRoot, manifestPath) || 'package.json'
    for (const field of ['dependencies', 'devDependencies'] as const) {
      const map = parsed[field]
      if (!map || typeof map !== 'object') continue
      for (const [name, raw] of Object.entries(map)) {
        if (!name.startsWith('@molecule/') || typeof raw !== 'string') continue
        const trimmed = raw.trim()
        if (!trimmed || SKIP_VERSION_RE.test(trimmed)) continue
        if (!parseSemverCore(trimmed)) continue
        const loc: ProjectDependencyLocation = {
          manifestPath,
          relPath,
          field,
          current: normalizePinVersion(trimmed),
        }
        const list = deps.get(name)
        if (list) list.push(loc)
        else deps.set(name, [loc])
      }
    }
  }

  return { manifests, deps }
}

/** Validate an untrusted JSON payload against {@link RegistryReleasesIndex}. */
export function isValidReleasesIndex(value: unknown): value is RegistryReleasesIndex {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    typeof obj.schemaVersion === 'number' &&
    typeof obj.generatedFrom === 'string' &&
    Boolean(obj.packages) &&
    typeof obj.packages === 'object' &&
    !Array.isArray(obj.packages)
  )
}

interface DiskReleasesCache {
  fetchedAt: number
  url: string
  index: RegistryReleasesIndex
}

function readDiskCache(cachePath: string): DiskReleasesCache | null {
  try {
    if (!existsSync(cachePath)) return null
    const parsed = JSON.parse(readFileSync(cachePath, 'utf8')) as Partial<DiskReleasesCache>
    if (
      typeof parsed?.fetchedAt === 'number' &&
      typeof parsed?.url === 'string' &&
      isValidReleasesIndex(parsed.index)
    ) {
      return parsed as DiskReleasesCache
    }
  } catch (_error) {
    // Corrupt or unreadable cache: treat as miss.
  }
  return null
}

function writeDiskCache(cachePath: string, entry: DiskReleasesCache): void {
  const temp = `${cachePath}.${randomUUID()}`
  try {
    mkdirSync(dirname(cachePath), { recursive: true, mode: 0o700 })
    writeFileSync(temp, `${JSON.stringify(entry)}\n`, { flag: 'wx', mode: 0o600 })
    renameSync(temp, cachePath)
  } catch (_error) {
    // Read-only or unavailable cache dir must never break CLI execution.
    try {
      rmSync(temp, { force: true })
    } catch (_cleanupError) {
      // Ignore cleanup failure.
    }
  }
}

/** Options for loading the remote/cached release index. */
export interface LoadReleasesOptions {
  refresh?: boolean
  timeoutMs?: number
  ttlMs?: number
  fetchImpl?: typeof fetch
  cachePath?: string
  filePath?: string
  url?: string
  now?: () => number
}

/**
 * Load `registry-releases.json` from an explicit local file, the 24 h disk cache,
 * or the network, never throwing on offline/timeout/HTTP errors.
 *
 * @param opts - Cache, URL, timeout, and fetch overrides.
 */
export async function loadReleasesIndex(opts: LoadReleasesOptions = {}): Promise<{
  index: RegistryReleasesIndex | null
  source: 'remote' | 'cache' | 'file' | 'none'
}> {
  const filePath = opts.filePath ?? process.env.MOLECULE_RELEASES_FILE
  if (filePath) {
    try {
      const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'))
      if (isValidReleasesIndex(parsed)) return { index: parsed, source: 'file' }
    } catch (_error) {
      // Fall through to none when explicit file is invalid/missing.
    }
    return { index: null, source: 'none' }
  }

  const url = opts.url ?? releasesIndexUrl()
  const cachePath = opts.cachePath ?? releasesCacheFile()
  const ttlMs = opts.ttlMs ?? RELEASES_CACHE_TTL_MS
  const now = opts.now ?? Date.now
  const cached = readDiskCache(cachePath)
  const cacheMatchesUrl = cached !== null && cached.url === url

  if (!opts.refresh && cacheMatchesUrl && now() - cached.fetchedAt < ttlMs) {
    return { index: cached.index, source: 'cache' }
  }

  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  const timeoutMs =
    opts.timeoutMs ?? (opts.refresh ? EXPLICIT_FETCH_TIMEOUT_MS : PASSIVE_FETCH_TIMEOUT_MS)

  if (typeof fetchImpl === 'function') {
    try {
      const response = await fetchImpl(url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (response.ok) {
        const parsed: unknown = await response.json()
        if (isValidReleasesIndex(parsed)) {
          writeDiskCache(cachePath, { fetchedAt: now(), url, index: parsed })
          return { index: parsed, source: 'remote' }
        }
      }
    } catch (_error) {
      // Offline, DNS failure, timeout, or non-JSON proxy response: fall back below.
    }
  }

  if (cacheMatchesUrl) {
    return { index: cached.index, source: 'cache' }
  }
  return { index: null, source: 'none' }
}

/** Query npm's lightweight `/latest` endpoint for a single package (returns null on error). */
export async function fetchNpmLatestVersion(
  packageName: string,
  fetchImpl: typeof fetch = globalThis.fetch,
  timeoutMs = 5_000,
): Promise<string | null> {
  if (typeof fetchImpl !== 'function') return null
  try {
    const encoded = packageName.startsWith('@')
      ? `@${encodeURIComponent(packageName.slice(1))}`
      : encodeURIComponent(packageName)
    const response = await fetchImpl(`https://registry.npmjs.org/${encoded}/latest`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) return null
    const data = (await response.json()) as { version?: unknown }
    return typeof data?.version === 'string' && parseSemverCore(data.version)
      ? data.version.trim()
      : null
  } catch (_error) {
    return null
  }
}

/** Options for {@link checkProjectUpgrades}. */
export interface CheckProjectUpgradesOptions extends LoadReleasesOptions {
  /** Which bump tiers to include (default `'all'`). */
  scope?: UpgradeScope
  /** Optional case-insensitive substring or exact package name filter. */
  filter?: string
  /** When true, also consult npm `/latest` for installed packages not yet reflected in the index. */
  includeNpmLatest?: boolean
  /** Injectable npm latest resolver for tests. */
  npmLatestFetcher?: (packageName: string) => Promise<string | null>
  /** When true (default), use bundled `mlcl/registry.json` versions as an offline floor. */
  useBundledRegistry?: boolean
  /** Respect `MOLECULE_UPGRADE_CHECK=0` when true (used by passive `mlcl check` / MCP hints). */
  passive?: boolean
}

const BUMP_ORDER: Record<SemverBump, number> = { patch: 0, minor: 1, major: 2 }

/**
 * Scan a Molecule project for outdated `@molecule/*` packages and attach
 * matching release notes and security/bugfix flags.
 *
 * Returns immediately with zero I/O or network calls when the project declares
 * no `@molecule/*` dependencies or when `passive: true` and upgrade checks are
 * opted out (`MOLECULE_UPGRADE_CHECK=0`).
 *
 * @param root - Project root directory.
 * @param opts - Scope, refresh, cache, and test-injection options.
 */
export async function checkProjectUpgrades(
  root: string,
  opts: CheckProjectUpgradesOptions = {},
): Promise<ProjectUpgradeReport> {
  const absRoot = resolve(root)
  const { manifests, deps } = discoverProjectMoleculeDeps(absRoot)

  const empty = (source: ProjectUpgradeReport['source'] = 'none'): ProjectUpgradeReport => ({
    scannedRoot: absRoot,
    manifests,
    installedCount: deps.size,
    source,
    upgrades: [],
    securityCount: 0,
    bugfixCount: 0,
    majorCount: 0,
    minorCount: 0,
    patchCount: 0,
  })

  if (deps.size === 0) return empty('none')
  if (opts.passive && isUpgradeCheckDisabled()) return empty('none')

  const { index, source: indexSource } = await loadReleasesIndex(opts)
  const bundledRegistry = opts.useBundledRegistry === false ? null : safeRawRegistry()

  // Optional live npm lookup (explicit `mlcl upgrade` only, skipped when using local file override).
  const npmVersions = new Map<string, string>()
  const shouldQueryNpm =
    opts.includeNpmLatest === true && !opts.filePath && !process.env.MOLECULE_RELEASES_FILE
  if (shouldQueryNpm) {
    const fetcher =
      opts.npmLatestFetcher ??
      ((name: string) =>
        fetchNpmLatestVersion(name, opts.fetchImpl ?? globalThis.fetch, opts.timeoutMs ?? 5_000))
    const names = [...deps.keys()]
    const concurrency = 8
    let cursor = 0
    const worker = async (): Promise<void> => {
      while (cursor < names.length) {
        const name = names[cursor++]
        const version = await fetcher(name)
        if (version) npmVersions.set(name, version)
      }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, names.length) }, () => worker()))
  }

  let effectiveSource: ProjectUpgradeReport['source'] = indexSource
  if (effectiveSource === 'none') {
    if (npmVersions.size > 0) effectiveSource = 'remote'
    else if (bundledRegistry) effectiveSource = 'bundled'
  }

  const scope = opts.scope ?? 'all'
  const filterLower = opts.filter?.trim().toLowerCase() ?? ''
  const upgrades: ProjectPackageUpgrade[] = []

  for (const [name, locations] of deps) {
    if (filterLower && !name.toLowerCase().includes(filterLower)) continue

    // Lowest installed pin across all manifests so partial workspace drift is caught.
    let lowestCurrent = locations[0].current
    for (const loc of locations.slice(1)) {
      if (compareVersions(loc.current, lowestCurrent) < 0) lowestCurrent = loc.current
    }

    const releaseRecord = index?.packages[name]
    const candidates: string[] = []
    if (releaseRecord?.latest) candidates.push(releaseRecord.latest)
    const npmLatest = npmVersions.get(name)
    if (npmLatest) candidates.push(npmLatest)
    if (bundledRegistry?.packages[name]) {
      candidates.push(resolveMoleculeVersion(bundledRegistry, name))
    }

    let latest: string | null = null
    for (const candidate of candidates) {
      if (!latest || isNewerVersion(candidate, latest)) latest = candidate
    }
    if (!latest || !isNewerVersion(latest, lowestCurrent)) continue

    const bump = classifyBump(lowestCurrent, latest)
    if (!isBumpIncluded(bump, scope)) continue

    const changes = (releaseRecord?.releases ?? []).filter(
      (entry) =>
        compareVersions(entry.version, lowestCurrent) > 0 &&
        compareVersions(entry.version, latest) <= 0,
    )
    const security = changes.some((c) => c.security === true)
    const bugfix = security || changes.some((c) => c.bugfix === true)

    upgrades.push({
      name,
      current: lowestCurrent,
      latest,
      bump,
      security,
      bugfix,
      changes,
      locations: locations.filter((loc) => isNewerVersion(latest, loc.current)),
    })
  }

  upgrades.sort((a, b) => {
    if (a.security !== b.security) return a.security ? -1 : 1
    if (a.bugfix !== b.bugfix) return a.bugfix ? -1 : 1
    if (a.bump !== b.bump) return BUMP_ORDER[a.bump] - BUMP_ORDER[b.bump]
    return a.name.localeCompare(b.name)
  })

  const cliLatest =
    typeof index?.cli?.mlcl?.latest === 'string' && parseSemverCore(index.cli.mlcl.latest)
      ? normalizePinVersion(index.cli.mlcl.latest)
      : undefined

  return {
    scannedRoot: absRoot,
    manifests,
    installedCount: deps.size,
    source: effectiveSource,
    upgrades,
    securityCount: upgrades.filter((u) => u.security).length,
    bugfixCount: upgrades.filter((u) => u.bugfix).length,
    majorCount: upgrades.filter((u) => u.bump === 'major').length,
    minorCount: upgrades.filter((u) => u.bump === 'minor').length,
    patchCount: upgrades.filter((u) => u.bump === 'patch').length,
    ...(cliLatest ? { cliLatest } : {}),
  }
}

function safeRawRegistry(): ReturnType<typeof getRawRegistry> | null {
  try {
    return getRawRegistry()
  } catch (_error) {
    return null
  }
}

/** Detect JSON indentation from a raw `package.json` file (defaults to 2 spaces). */
function detectIndent(raw: string): string | number {
  const match = /^([ \t]+)"/m.exec(raw)
  return match ? match[1] : 2
}

/**
 * Write exact upgraded pins into every affected project `package.json`.
 * Never adds new dependencies or range operators (`^`/`~`).
 *
 * @param upgrades - Upgrades to apply (from {@link checkProjectUpgrades}).
 * @returns One entry per modified manifest.
 */
export function applyProjectUpgrades(
  upgrades: readonly ProjectPackageUpgrade[],
): AppliedManifestUpgrade[] {
  const byManifest = new Map<
    string,
    {
      relPath: string
      edits: Array<{ name: string; field: 'dependencies' | 'devDependencies'; to: string }>
    }
  >()

  for (const upgrade of upgrades) {
    for (const loc of upgrade.locations) {
      let bucket = byManifest.get(loc.manifestPath)
      if (!bucket) {
        bucket = { relPath: loc.relPath, edits: [] }
        byManifest.set(loc.manifestPath, bucket)
      }
      bucket.edits.push({ name: upgrade.name, field: loc.field, to: upgrade.latest })
    }
  }

  const applied: AppliedManifestUpgrade[] = []
  for (const [manifestPath, bucket] of [...byManifest.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const raw = readFileSync(manifestPath, 'utf8')
    const indent = detectIndent(raw)
    const parsed = JSON.parse(raw) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    const updated: Array<{ name: string; from: string; to: string }> = []

    for (const edit of bucket.edits) {
      const section = parsed[edit.field]
      if (!section || typeof section[edit.name] !== 'string') continue
      const from = section[edit.name]
      if (from === edit.to) continue
      section[edit.name] = edit.to
      updated.push({ name: edit.name, from, to: edit.to })
    }

    if (updated.length > 0) {
      writeFileSync(manifestPath, `${JSON.stringify(parsed, null, indent)}\n`, 'utf8')
      applied.push({ manifestPath, relPath: bucket.relPath, updated })
    }
  }

  return applied
}

/**
 * Format a compact single-line notice for `mlcl check` when upgrades are available.
 * Returns `null` when nothing is outdated.
 *
 * @param report - Result of {@link checkProjectUpgrades}.
 * @param cliCommand - Active CLI invocation (`npx mlcl` or `mlcl`).
 */
export function formatUpgradeNoticeLine(
  report: ProjectUpgradeReport,
  cliCommand: string,
): string | null {
  const total = report.upgrades.length
  if (total === 0) return null
  const noun = total === 1 ? 'package has' : 'packages have'
  if (report.securityCount > 0 || report.bugfixCount > 0) {
    const parts: string[] = []
    if (report.securityCount > 0) parts.push(`${report.securityCount} security`)
    const nonSecBugfix = report.bugfixCount - report.securityCount
    if (nonSecBugfix > 0) parts.push(`${nonSecBugfix} bugfix`)
    const detail = parts.length > 0 ? ` (${parts.join(', ')})` : ''
    return `${total} @molecule/* ${noun} bug/security fixes available${detail} — run ${cliCommand} upgrade`
  }
  return `${total} @molecule/* ${noun} upgrades available — run ${cliCommand} upgrade`
}

/**
 * Format a compact passive upgrade hint for MCP project-inspection responses.
 * Returns `null` unless at least one installed package is behind a security or
 * bugfix release.
 *
 * @param report - Result of {@link checkProjectUpgrades}.
 * @param cliCommand - Active CLI invocation (`npx mlcl` or `mlcl`).
 * @param maxItems - Maximum package lines to display inline (default 5).
 */
export function formatMcpUpgradeHint(
  report: ProjectUpgradeReport,
  cliCommand: string,
  maxItems = 5,
): string | null {
  const important = report.upgrades.filter((u) => u.security || u.bugfix)
  if (important.length === 0) return null

  const lines = [
    `Molecule package updates available (security/bugfix — run \`${cliCommand} upgrade\` or call \`check_package_upgrades\`):`,
  ]
  for (const item of important.slice(0, maxItems)) {
    const tag = item.security ? 'security' : 'bugfix'
    const topChange =
      item.changes.find((c) => (item.security ? c.security : c.bugfix)) ?? item.changes[0]
    const summary = topChange?.summary ? `: ${topChange.summary}` : ''
    lines.push(`- ${item.name} ${item.current} -> ${item.latest} [${tag}]${summary}`)
  }
  if (important.length > maxItems) {
    lines.push(
      `(+${important.length - maxItems} more — call \`check_package_upgrades\` for full list)`,
    )
  }
  return lines.join('\n')
}
