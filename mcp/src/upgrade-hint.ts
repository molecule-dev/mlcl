/**
 * Shared release-index comparison and passive once-per-session upgrade hints
 * for `molecule-mcp` (both the stdio and hosted HTTP servers).
 *
 * Passive hints fire ONLY when installed `@molecule/*` packages in a project
 * are behind a security or bugfix release, are throttled to once per session
 * per project directory, add zero network calls for projects with no
 * `@molecule/*` dependencies, and never throw on offline/timeout failures.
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
import { dirname, join, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

export type SemverBump = 'patch' | 'minor' | 'major'
export type UpgradeScope = 'patch' | 'minor' | 'all'

export interface ReleaseEntry {
  version: string
  date: string
  kind: SemverBump
  summary: string
  security?: boolean
  bugfix?: boolean
}

export interface RegistryReleasePackage {
  latest: string
  date: string
  releases: ReleaseEntry[]
}

export interface RegistryReleasesIndex {
  schemaVersion: number
  generatedFrom: string
  packages: Record<string, RegistryReleasePackage>
}

export interface ComputedPackageUpgrade {
  name: string
  current: string
  latest: string
  bump: SemverBump
  security: boolean
  bugfix: boolean
  changes: ReleaseEntry[]
}

/** Shape optionally attached to `mlcl check --json` when the `mlcl` CLI itself is behind. */
export interface CheckJsonCliUpgrade {
  name: string
  current: string
  latest: string
  bump?: SemverBump | null
}

/** Shape optionally attached to `mlcl check --json` output when upgrades exist. */
export interface CheckJsonUpgrades {
  total: number
  security: number
  bugfix: number
  packages: Array<{
    name: string
    current: string
    latest: string
    bump: SemverBump
    security: boolean
    bugfix: boolean
    summary?: string
  }>
}

/** Default URL for the compact release index. */
export const DEFAULT_RELEASES_URL = 'https://www.molecule.dev/registry-releases.json'

/** Maximum packages accepted by the hosted `check_package_upgrades` tool. */
export const MAX_UPGRADE_CHECK_PACKAGES = 250

const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const PASSIVE_TIMEOUT_MS = 1_500
const SKIP_VERSION_RE = /^(?:file:|link:|workspace:|npm:|https?:|git\+|github:|[*]|latest$|next$)/i
const SEMVER_CORE_RE = /^[v^~>=<\s]*(\d+)\.(\d+)\.(\d+)/
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.vite',
  'coverage',
  '.next',
  '.nuxt',
  '.svelte-kit',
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
const BUMP_ORDER: Record<SemverBump, number> = { patch: 0, minor: 1, major: 2 }

/** Directories that already received an upgrade notice in this MCP server session. */
const notifiedDirectories = new Set<string>()

/** Reset per-session throttle state (for tests). */
export function resetUpgradeHintState(): void {
  notifiedDirectories.clear()
}

/** Mark a project directory as already notified in this session. */
export function markDirectoryNotified(directory?: string): void {
  notifiedDirectories.add(resolve(directory ?? process.cwd()))
}

/** Validate a parsed `registry-releases.json` payload. */
export function isReleasesIndexPayload(value: unknown): value is RegistryReleasesIndex {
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

function parseSemverCore(version: string): [number, number, number] | null {
  const m = SEMVER_CORE_RE.exec(version.trim())
  if (!m) return null
  return [Number.parseInt(m[1], 10), Number.parseInt(m[2], 10), Number.parseInt(m[3], 10)]
}

function normalizePin(version: string): string {
  return version.trim().replace(/^[v^~>=<\s]+/, '')
}

/** Compare two semver strings (`1` if `a > b`, `-1` if `a < b`, `0` if equal). */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string): { nums: number[]; pre: string } => {
    const cleaned = normalizePin(v)
    const dash = cleaned.indexOf('-')
    const core = dash === -1 ? cleaned : cleaned.slice(0, dash)
    const pre = dash === -1 ? '' : cleaned.slice(dash + 1)
    const nums = core.split('.').map((n) => Number.parseInt(n, 10) || 0)
    while (nums.length < 3) nums.push(0)
    return { nums, pre }
  }
  const pa = parse(a)
  const pb = parse(b)
  for (let i = 0; i < 3; i++) {
    if (pa.nums[i] !== pb.nums[i]) return pa.nums[i] > pb.nums[i] ? 1 : -1
  }
  if (pa.pre === pb.pre) return 0
  if (!pa.pre) return 1
  if (!pb.pre) return -1
  return pa.pre > pb.pre ? 1 : -1
}

/** Classify bump tier from `current` to `latest`. */
export function classifyBump(current: string, latest: string): SemverBump {
  const cur = parseSemverCore(current)
  const next = parseSemverCore(latest)
  if (!cur || !next) return 'patch'
  if (next[0] > cur[0]) return 'major'
  if (next[1] > cur[1]) return 'minor'
  return 'patch'
}

function isBumpIncluded(bump: SemverBump, scope: UpgradeScope): boolean {
  if (scope === 'all') return true
  if (scope === 'minor') return bump === 'patch' || bump === 'minor'
  return bump === 'patch'
}

/**
 * Compare a map of installed `@molecule/*` versions against a release index.
 * Used by both the hosted `check_package_upgrades` tool and local passive hints.
 */
export function computeUpgradesFromMap(
  installed: Record<string, string>,
  index: RegistryReleasesIndex,
  opts: { scope?: UpgradeScope; filter?: string } = {},
): ComputedPackageUpgrade[] {
  const scope = opts.scope ?? 'all'
  const filterLower = opts.filter?.trim().toLowerCase() ?? ''
  const upgrades: ComputedPackageUpgrade[] = []

  for (const [name, rawVersion] of Object.entries(installed)) {
    if (!name.startsWith('@molecule/') || typeof rawVersion !== 'string') continue
    if (filterLower && !name.toLowerCase().includes(filterLower)) continue
    const trimmed = rawVersion.trim()
    if (!trimmed || SKIP_VERSION_RE.test(trimmed) || !parseSemverCore(trimmed)) continue

    const record = Object.hasOwn(index.packages, name) ? index.packages[name] : undefined
    if (!record?.latest) continue
    const current = normalizePin(trimmed)
    if (compareSemver(record.latest, current) <= 0) continue

    const bump = classifyBump(current, record.latest)
    if (!isBumpIncluded(bump, scope)) continue

    const changes = (record.releases ?? []).filter(
      (r) => compareSemver(r.version, current) > 0 && compareSemver(r.version, record.latest) <= 0,
    )
    const security = changes.some((c) => c.security === true)
    const bugfix = security || changes.some((c) => c.bugfix === true)

    upgrades.push({
      name,
      current,
      latest: record.latest,
      bump,
      security,
      bugfix,
      changes,
    })
  }

  upgrades.sort((a, b) => {
    if (a.security !== b.security) return a.security ? -1 : 1
    if (a.bugfix !== b.bugfix) return a.bugfix ? -1 : 1
    if (a.bump !== b.bump) return BUMP_ORDER[a.bump] - BUMP_ORDER[b.bump]
    return a.name.localeCompare(b.name)
  })
  return upgrades
}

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
    if (seg.includes('*')) {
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

function workspacePatternsOf(pkg: { workspaces?: string[] | { packages?: string[] } }): string[] {
  const list = Array.isArray(pkg.workspaces)
    ? pkg.workspaces
    : Array.isArray(pkg.workspaces?.packages)
      ? pkg.workspaces.packages
      : []
  return list.filter((pattern): pattern is string => typeof pattern === 'string')
}

/** Collect the lowest pinned version of each `@molecule/*` dep in a local project. */
export function discoverLocalMoleculeDeps(directory: string): Record<string, string> {
  const root = resolve(directory)
  const manifests = new Set<string>()
  const rootManifest = join(root, 'package.json')
  if (existsSync(rootManifest)) {
    manifests.add(rootManifest)
    try {
      const pkg = JSON.parse(readFileSync(rootManifest, 'utf8')) as {
        workspaces?: string[] | { packages?: string[] }
      }
      for (const pattern of workspacePatternsOf(pkg)) {
        for (const m of expandWorkspacePattern(root, pattern)) manifests.add(m)
      }
    } catch (_error) {
      // Ignore malformed root manifest.
    }
  }
  for (const sub of ['api', 'app']) {
    const m = join(root, sub, 'package.json')
    if (existsSync(m)) manifests.add(resolve(m))
  }

  // Also discover standalone nested Molecule sub-projects (e.g. sites/www, sites/status/{api,app})
  // not listed in the root workspaces array.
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
          if (hasMoleculeDeps(pkg)) manifests.add(manifest)
          for (const pattern of workspacePatternsOf(pkg)) {
            for (const m of expandWorkspacePattern(child, pattern)) manifests.add(m)
          }
        } catch (_error) {
          // Ignore malformed nested manifests.
        }
      }
      scanNested(child, depth + 1)
    }
  }
  const isProjectRoot =
    existsSync(rootManifest) ||
    existsSync(join(root, '.git')) ||
    existsSync(join(root, 'api')) ||
    existsSync(join(root, 'app'))

  if (isProjectRoot) {
    scanNested(root, 1)
  }

  const installed: Record<string, string> = {}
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
    for (const field of ['dependencies', 'devDependencies'] as const) {
      const deps = parsed[field]
      if (!deps || typeof deps !== 'object') continue
      for (const [name, raw] of Object.entries(deps)) {
        if (!name.startsWith('@molecule/') || typeof raw !== 'string') continue
        const trimmed = raw.trim()
        if (!trimmed || SKIP_VERSION_RE.test(trimmed) || !parseSemverCore(trimmed)) continue
        const ver = normalizePin(trimmed)
        if (!installed[name] || compareSemver(ver, installed[name]) < 0) {
          installed[name] = ver
        }
      }
    }
  }
  return installed
}

function releasesUrl(): string {
  if (process.env.MOLECULE_RELEASES_URL) return process.env.MOLECULE_RELEASES_URL
  const site =
    process.env.MOLECULE_SITE_URL ??
    (process.env.MOLECULE_ENV === 'local' ? 'http://localhost:3000' : 'https://www.molecule.dev')
  return `${site.replace(/\/+$/, '')}/registry-releases.json`
}

function cachePath(): string {
  return (
    process.env.MLCL_RELEASES_CACHE_FILE || join(homedir(), '.mlcl', 'registry-releases-cache.json')
  )
}

interface DiskCache {
  fetchedAt: number
  url: string
  index: RegistryReleasesIndex
}

async function loadPassiveReleasesIndex(): Promise<RegistryReleasesIndex | null> {
  const fileOverride = process.env.MOLECULE_RELEASES_FILE
  if (fileOverride) {
    try {
      const parsed: unknown = JSON.parse(readFileSync(fileOverride, 'utf8'))
      return isReleasesIndexPayload(parsed) ? parsed : null
    } catch (_error) {
      return null
    }
  }

  const url = releasesUrl()
  const file = cachePath()
  let cached: DiskCache | null = null
  try {
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<DiskCache>
      if (
        typeof parsed?.fetchedAt === 'number' &&
        parsed.url === url &&
        isReleasesIndexPayload(parsed.index)
      ) {
        cached = parsed as DiskCache
      }
    }
  } catch (_error) {
    cached = null
  }

  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.index
  }

  try {
    const response = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(PASSIVE_TIMEOUT_MS),
    })
    if (response.ok) {
      const parsed: unknown = await response.json()
      if (isReleasesIndexPayload(parsed)) {
        const temp = `${file}.${randomUUID()}`
        try {
          mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
          writeFileSync(
            temp,
            `${JSON.stringify({ fetchedAt: Date.now(), url, index: parsed })}\n`,
            { flag: 'wx', mode: 0o600 },
          )
          renameSync(temp, file)
        } catch (_writeError) {
          try {
            rmSync(temp, { force: true })
          } catch (_rmError) {
            // Ignore cleanup errors.
          }
        }
        return parsed
      }
    }
  } catch (_error) {
    // Offline or timeout: fall through to stale cache if available.
  }

  return cached?.index ?? null
}

function formatHintLines(
  items: Array<{
    name: string
    current: string
    latest: string
    security: boolean
    bugfix: boolean
    summary?: string
  }>,
  maxItems = 5,
): string | null {
  const important = items.filter((item) => item.security || item.bugfix)
  if (important.length === 0) return null

  const lines = [
    `Molecule package updates available (security/bugfix — run \`${CLI_COMMAND} upgrade\` or call \`check_package_upgrades\`):`,
  ]
  for (const item of important.slice(0, maxItems)) {
    const tag = item.security ? 'security' : 'bugfix'
    const summary = item.summary ? `: ${item.summary}` : ''
    lines.push(`- ${item.name} ${item.current} -> ${item.latest} [${tag}]${summary}`)
  }
  if (important.length > maxItems) {
    lines.push(
      `(+${important.length - maxItems} more — call \`check_package_upgrades\` for full list)`,
    )
  }
  return lines.join('\n')
}

/**
 * Compute a passive, once-per-session security/bugfix upgrade hint for a local
 * project directory. Returns `null` when opted out, already notified, no
 * `@molecule/*` packages are installed, or no security/bugfix fixes exist.
 *
 * @param directory - Project directory (defaults to cwd).
 * @param precomputed - Optional `upgrades` payload already computed by `mlcl check --json`.
 */
export async function passiveUpgradeHintForDirectory(
  directory?: string,
  precomputed?: CheckJsonUpgrades,
  cliUpgrade?: CheckJsonCliUpgrade,
): Promise<string | null> {
  if (process.env.MOLECULE_UPGRADE_CHECK === '0') return null
  const dir = resolve(directory ?? process.cwd())
  if (notifiedDirectories.has(dir)) return null

  const cliLine =
    cliUpgrade?.current && cliUpgrade?.latest
      ? `mlcl CLI update available: ${cliUpgrade.current} -> ${cliUpgrade.latest} — run \`${CLI_COMMAND} upgrade\`.`
      : null

  if (precomputed || cliLine) {
    const pkgHint = precomputed ? formatHintLines(precomputed.packages) : null
    const combined = [pkgHint, cliLine].filter(Boolean).join('\n') || null
    if (combined) notifiedDirectories.add(dir)
    return combined
  }

  const installed = discoverLocalMoleculeDeps(dir)
  if (Object.keys(installed).length === 0) return null

  const index = await loadPassiveReleasesIndex()
  if (!index) return null

  const upgrades = computeUpgradesFromMap(installed, index, { scope: 'all' })
  const hint = formatHintLines(
    upgrades.map((u) => {
      const top = u.changes.find((c) => (u.security ? c.security : c.bugfix)) ?? u.changes[0]
      return {
        name: u.name,
        current: u.current,
        latest: u.latest,
        security: u.security,
        bugfix: u.bugfix,
        summary: top?.summary,
      }
    }),
  )
  if (hint) notifiedDirectories.add(dir)
  return hint
}

/** Append an optional upgrade hint block cleanly onto tool output text. */
export function appendUpgradeHint(body: string, hint: string | null): string {
  return hint ? `${body}\n\n${hint}` : body
}
