/**
 * Self-upgrade detection and execution for the `mlcl` CLI itself.
 *
 * `mlcl` can be invoked in four distinct ways, and each needs a different upgrade path:
 *   1. `npx` — running from npm's ephemeral `_npx` cache; re-execing `npx --yes mlcl@<latest>`
 *      immediately refreshes the cached CLI and runs the upgrade on the new version.
 *   2. `global` — installed via `npm install -g mlcl`; run `npm install -g mlcl@<latest>`
 *      and re-exec on the newly installed binary (falling back cleanly on permission errors).
 *   3. `local` — installed as a project dependency (`node_modules/mlcl`); bump the exact
 *      `mlcl` pin in the project's `package.json` so the normal `npm install` upgrades it.
 *   4. `dev` — running from a source/git checkout; never mutate or re-exec.
 *
 * @module
 */

import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'

import { npmFailureDetail, npmInstallArgs } from './npm-install.js'
import { npmInstallRoot } from './npm-install-root.js'
import { compareVersions, isNewerVersion } from './package-upgrades.js'
import {
  classifyBump,
  fetchNpmLatestVersion,
  normalizePinVersion,
  type ProjectDependencyLocation,
  type SemverBump,
} from './project-upgrades.js'

/** How the currently running `mlcl` CLI binary was installed/invoked. */
export type CliInstallMode = 'dev' | 'npx' | 'local' | 'global'

/** Evaluated self-upgrade state for the running `mlcl` CLI. */
export interface CliSelfUpgradeInfo {
  name: 'mlcl'
  current: string
  latest: string
  updateAvailable: boolean
  bump: SemverBump | null
  installMode: CliInstallMode
  pinLocations: ProjectDependencyLocation[]
}

/** Result of attempting to re-exec an upgraded `mlcl` CLI. */
export interface CliReexecResult {
  spawned: boolean
  exitCode: number
  error?: string
}

const SKIP_VERSION_RE = /^(?:file:|link:|workspace:|npm:|https?:|git\+|github:|[*]|latest$|next$)/i
const SEMVER_CORE_RE = /^[v^~>=<\s]*(\d+)\.(\d+)\.(\d+)/

/** Environment guard preventing recursive self-upgrade re-exec loops. */
export const CLI_SELF_UPGRADED_ENV = 'MLCL_SELF_UPGRADED'

/** Resolve the root directory of the currently running `mlcl` package. */
export function defaultCliRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
}

/** Read the currently running `mlcl` version from its `package.json`. */
export function readRunningCliVersion(cliRoot = defaultCliRoot()): string {
  try {
    const pkg = JSON.parse(readFileSync(join(cliRoot, 'package.json'), 'utf8')) as {
      version?: unknown
    }
    if (typeof pkg.version === 'string' && pkg.version.trim()) return pkg.version.trim()
  } catch (_error) {
    // Fall back when package.json cannot be read.
  }
  return '0.0.0'
}

function isInsideDir(child: string, parent: string): boolean {
  const rel = relative(parent, child)
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

function safeRealpath(path: string): string {
  try {
    return realpathSync(path)
  } catch (_error) {
    return resolve(path)
  }
}

/**
 * Determine how the running `mlcl` CLI was installed/invoked.
 *
 * @param cliRoot - Root directory containing the running `mlcl`'s `package.json`.
 * @param projectRoot - Optional project directory where the command was invoked.
 */
export function detectCliInstallMode(
  cliRoot = defaultCliRoot(),
  projectRoot?: string,
): CliInstallMode {
  const absCli = resolve(cliRoot)
  if (
    existsSync(join(absCli, '.git')) ||
    existsSync(join(absCli, 'src', 'commands', 'upgrade.ts'))
  ) {
    return 'dev'
  }
  if (absCli.split(/[\\/]/).includes('_npx')) {
    return 'npx'
  }
  if (projectRoot) {
    const absProject = resolve(projectRoot)
    const installRoot = resolve(npmInstallRoot(absProject))
    const cliReal = safeRealpath(absCli)
    for (const candidateRoot of new Set([absProject, installRoot])) {
      const localModules = join(candidateRoot, 'node_modules')
      if (isInsideDir(absCli, localModules) || isInsideDir(cliReal, safeRealpath(localModules))) {
        return 'local'
      }
    }
  }
  return 'global'
}

/**
 * Find any project manifests that pin `mlcl` in `dependencies` or `devDependencies`.
 *
 * @param manifests - Absolute paths to project `package.json` files.
 * @param projectRoot - Project root for computing relative manifest paths.
 */
export function discoverProjectCliLocations(
  manifests: readonly string[],
  projectRoot: string,
): ProjectDependencyLocation[] {
  const absRoot = resolve(projectRoot)
  const locations: ProjectDependencyLocation[] = []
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
    const relPath = relative(absRoot, manifestPath).split(sep).join('/') || 'package.json'
    for (const field of ['dependencies', 'devDependencies'] as const) {
      const map = parsed[field]
      if (!map || typeof map !== 'object') continue
      const raw = map.mlcl
      if (typeof raw !== 'string') continue
      const trimmed = raw.trim()
      if (!trimmed || SKIP_VERSION_RE.test(trimmed) || !SEMVER_CORE_RE.test(trimmed)) continue
      locations.push({
        manifestPath,
        relPath,
        field,
        current: normalizePinVersion(trimmed),
      })
    }
  }
  return locations
}

/** Options for {@link checkCliSelfUpgrade}. */
export interface CheckCliSelfUpgradeOptions {
  /** Project root directory (used to distinguish local vs global installs). */
  projectRoot: string
  /** Already-discovered project `package.json` paths (for updating local `mlcl` pins). */
  manifests?: readonly string[]
  /** Override the running CLI root directory (for tests). */
  cliRoot?: string
  /** Override the running `mlcl` version string (for tests). */
  currentVersion?: string
  /** Override install-mode detection (for tests). */
  installMode?: CliInstallMode
  /** Latest `mlcl` version from `registry-releases.json`, if present. */
  indexCliLatest?: string | null
  /** When true, also query npm `/latest` for `mlcl`. */
  includeNpmLatest?: boolean
  /** Injectable npm latest fetcher (for tests). */
  npmLatestFetcher?: (packageName: string) => Promise<string | null>
  /** Injectable fetch implementation. */
  fetchImpl?: typeof fetch
  /** Timeout in milliseconds for live npm lookup. */
  timeoutMs?: number
}

/**
 * Evaluate whether a newer `mlcl` CLI version is available and which project
 * manifests pin `mlcl` below it.
 */
export async function checkCliSelfUpgrade(
  opts: CheckCliSelfUpgradeOptions,
): Promise<CliSelfUpgradeInfo> {
  const cliRoot = opts.cliRoot ?? defaultCliRoot()
  const current = normalizePinVersion(opts.currentVersion ?? readRunningCliVersion(cliRoot))
  const installMode = opts.installMode ?? detectCliInstallMode(cliRoot, opts.projectRoot)

  const candidates: string[] = []
  if (opts.indexCliLatest && SEMVER_CORE_RE.test(opts.indexCliLatest)) {
    candidates.push(normalizePinVersion(opts.indexCliLatest))
  }

  const shouldQueryNpm =
    opts.includeNpmLatest === true &&
    (opts.npmLatestFetcher !== undefined || !process.env.MOLECULE_RELEASES_FILE)
  if (shouldQueryNpm) {
    const fetcher =
      opts.npmLatestFetcher ??
      ((name: string) =>
        fetchNpmLatestVersion(name, opts.fetchImpl ?? globalThis.fetch, opts.timeoutMs ?? 5_000))
    const npmLatest = await fetcher('mlcl')
    if (npmLatest && SEMVER_CORE_RE.test(npmLatest)) {
      candidates.push(normalizePinVersion(npmLatest))
    }
  }

  let latest = current
  for (const candidate of candidates) {
    if (isNewerVersion(candidate, latest)) latest = candidate
  }

  const updateAvailable = isNewerVersion(latest, current)
  const allPins = opts.manifests
    ? discoverProjectCliLocations(opts.manifests, opts.projectRoot)
    : []
  const outdatedPins = allPins.filter((loc) => isNewerVersion(latest, loc.current))

  // Also classify a bump when a local pin is behind `latest` even if the running binary is already newer.
  let lowestPin = current
  for (const loc of outdatedPins) {
    if (compareVersions(loc.current, lowestPin) < 0) lowestPin = loc.current
  }
  const hasBump = updateAvailable || outdatedPins.length > 0
  const bump = hasBump ? classifyBump(updateAvailable ? current : lowestPin, latest) : null

  return {
    name: 'mlcl',
    current,
    latest,
    updateAvailable,
    bump,
    installMode,
    pinLocations: outdatedPins,
  }
}

/**
 * Format a one-line non-blocking CLI update notice for `mlcl check`, or `null`
 * when the CLI is up to date or running from a local source checkout.
 */
export function formatCliUpgradeNoticeLine(info: CliSelfUpgradeInfo): string | null {
  if (!info.updateAvailable || info.installMode === 'dev') return null
  const cmd =
    info.installMode === 'npx'
      ? `${CLI_COMMAND.replace(/^npx\s+/, 'npx --yes ')}@latest upgrade`
      : `${CLI_COMMAND} upgrade`
  return `mlcl CLI update available: ${info.current} -> ${info.latest} — run ${cmd}`
}

/** Describe what `mlcl upgrade` will do for the CLI itself in human plan output. */
export function describeCliUpgradeAction(info: CliSelfUpgradeInfo): string {
  if (info.installMode === 'dev') {
    if (info.pinLocations.length > 0) return 'update project package.json pin'
    return 'local source checkout — self-upgrade skipped'
  }
  if (info.installMode === 'npx')
    return `re-run with ${CLI_COMMAND.replace(/^npx\s+/, 'npx --yes ')}@${info.latest} upgrade`
  if (info.installMode === 'global') return `npm install -g mlcl@${info.latest}`
  return info.pinLocations.length > 0
    ? 'update project package.json pin + npm install'
    : `npm install -D mlcl@${info.latest}`
}

/** Install a specific `mlcl` version globally via `npm install -g`. */
export async function runGlobalMlclUpgrade(version: string): Promise<void> {
  await execa('npm', [...npmInstallArgs(), '-g', `mlcl@${version}`], {
    stdio: ['inherit', 'pipe', 'pipe'],
  })
}

/**
 * Re-exec the `upgrade` command under the refreshed CLI binary (`npx` or global),
 * setting {@link CLI_SELF_UPGRADED_ENV} so the child process never loops.
 */
export async function reexecUpgradedMlcl(
  mode: 'npx' | 'global',
  version: string,
  argv: readonly string[],
): Promise<CliReexecResult> {
  const env = { ...process.env, [CLI_SELF_UPGRADED_ENV]: '1' }
  try {
    const res =
      mode === 'npx'
        ? await execa('npx', ['--yes', `mlcl@${version}`, 'upgrade', ...argv], {
            env,
            stdio: 'inherit',
            reject: false,
          })
        : await execa(process.argv[0], [process.argv[1], 'upgrade', ...argv], {
            env,
            stdio: 'inherit',
            reject: false,
          })
    return {
      spawned: true,
      exitCode: res.exitCode ?? 1,
    }
  } catch (error) {
    return {
      spawned: false,
      exitCode: 1,
      error: npmFailureDetail(error),
    }
  }
}
