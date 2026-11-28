/**
 * Write the registry's install-script decisions into a project's `allowScripts`.
 *
 * npm 12 blocks a dependency's install script until the root package.json's `allowScripts`
 * approves it. An explicit denial skips it without a warning. npm 11.20 runs unreviewed scripts
 * with a notice by default and also honors explicit denials. mlcl captures npm's
 * output, so an agent found the notice only in npm's log and spent turns deciding whether bcrypt
 * and esbuild had to compile (they do not: their tarballs ship the binaries). The registry records,
 * per third-party package, whether its script must run (`installScripts`); each of them in the
 * project's tree gets one `allowScripts` entry, by name. An entry already there, for the name or a
 * version of it, is the user's and stays. A package with no decision is left to npm.
 *
 * The decision has to be in place BEFORE the install that adds the package, and a lock entry's
 * `hasInstallScript` does not say whether npm will run a script. better-sqlite3 ships its binaries
 * in `prebuilds/` and opts out of npm's automatic `node-gyp rebuild` with `gypfile: false`, so its
 * lock entry has no `hasInstallScript`; but an install from a lock reads the package from the lock
 * entry, which does not carry `gypfile`, finds the `binding.gyp` on disk and compiles SQLite all
 * the same (`@npmcli/arborist` rebuild.js). Every SQLite create from mlcl's starter lock compiled
 * it, fetching Node's headers from nodejs.org, and failed where that host was unreachable (harness
 * eval scaffold, 2026-11-25, Codex, 2 of 5 runs, which then spent minutes rebuilding it by hand).
 * So a lock's packages are decided by name whatever their entry says, and before an install mlcl
 * runs ({@link decideBeforeInstall}) every package the registry decides gets its entry; the ones
 * the install did not bring are taken back out after it. In a project mlcl did not just create,
 * the packages its lock already holds are left alone: the app's own dependencies are the user's
 * to decide.
 *
 * @module
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { loadInstallScriptDecisions } from './registry.js'

/** What one pass wrote. */
export interface InstallScriptEntries {
  /** Names given an `allowScripts` entry, sorted. */
  written: string[]
  /** Already installed packages that just received approval and may need a rebuild. */
  skipped: { name: string; selector: string }[]
}

/** A lockfile's `packages` map: install path → entry. */
export type LockPackages = Record<string, unknown>

/**
 * The registry package names a lock holds, including dependencies installed under aliases.
 *
 * @param root - The npm root (the project, or its workspace root).
 * @param lock - The lock entries to read instead of the root's package-lock.json.
 * @returns Package names, deduplicated.
 */
export function lockedNames(root: string, lock?: LockPackages): Set<string> {
  return new Set(lockedLocations(root, lock).values())
}

/**
 * Read the installed tree's lock entries when available.
 *
 * @param root - The npm root.
 * @returns Lock entries, or an empty map if npm will have to resolve the tree again.
 */
function readLockPackages(root: string): LockPackages {
  try {
    const raw = readFileSync(join(root, 'package-lock.json'), 'utf8')
    return (JSON.parse(raw) as { packages?: LockPackages } | null)?.packages ?? {}
  } catch (error) {
    // npm install can replace a missing or corrupt lock, so there are no old entries to use.
    if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === 'ENOENT')
      return {}
    throw error
  }
}

/**
 * Install paths and their corresponding registry package names.
 *
 * @param root - The npm root.
 * @param lock - Entries supplied by the caller in place of the lockfile on disk.
 * @returns The registry name at each install path in the lock.
 */
function lockedLocations(root: string, lock = readLockPackages(root)): Map<string, string> {
  const locations = new Map<string, string>()
  for (const [location, entry] of Object.entries(lock)) {
    const at = location.lastIndexOf('node_modules/')
    if (at === -1) continue
    // npm records the package's actual name when it differs from the install directory.
    // allowScripts addresses that registry name even for an aliased transitive dependency.
    const name = (entry as { name?: string } | null)?.name
    locations.set(
      location,
      typeof name === 'string' ? name : location.slice(at + 'node_modules/'.length),
    )
  }
  return locations
}

/**
 * Give each package of the project's lock that the registry decides an `allowScripts` entry in the
 * root package.json, whether or not its lock entry says it has a script.
 *
 * @param root - The npm root, where `package.json` and `package-lock.json` are.
 * @param options - Options.
 * @param options.decisions - Decisions by package name (default: the registry's).
 * @param options.lock - Lock entries to read instead of the root's package-lock.json: a project
 *   created without an install, whose tree is the shipped starter lock's.
 * @param options.names - The names to decide instead of the lock's: every decided name, before an
 *   install ({@link decideBeforeInstall}).
 * @param options.except - Names to leave alone: those the lock had before an install into an app
 *   mlcl did not just create (`mlcl add` gave an Express app's own esbuild a decision, and Codex
 *   spent a reinstall taking it back out: harness eval `add`, 2026-11-25).
 * @returns The names written, and the approved ones whose installed copy skipped its script.
 */
export function writeInstallScriptEntries(
  root: string,
  {
    decisions = loadInstallScriptDecisions(),
    lock,
    names,
    except,
  }: {
    decisions?: Record<string, { run: boolean }>
    lock?: LockPackages
    names?: Iterable<string>
    except?: ReadonlySet<string>
  } = {},
): InstallScriptEntries {
  const manifestPath = join(root, 'package.json')
  if (!existsSync(manifestPath)) return { written: [], skipped: [] }
  const manifest = readManifest(manifestPath)
  const allow = { ...manifest.allowScripts }
  const decided = (name: string): boolean =>
    Object.keys(allow).some((key) => key === name || key.startsWith(`${name}@`))
  const locations = lockedLocations(root, lock)
  const written: string[] = []
  for (const name of [...new Set(names ?? locations.values())].sort()) {
    const decision = decisions[name]
    if (!decision || decided(name) || except?.has(name)) continue
    allow[name] = decision.run
    written.push(name)
  }
  if (written.length === 0) return { written, skipped: [] }
  writeManifest(manifestPath, { ...manifest, allowScripts: sortKeys(allow) })
  const approved = new Set(written.filter((name) => decisions[name]?.run))
  const skipped = [...locations]
    .filter(
      ([location, name]) => approved.has(name) && existsSync(join(root, location, 'package.json')),
    )
    .map(([location, name]) => ({ name, selector: resolve(root, location) }))

  // An existing install can predate the lock. Keep the name selector for its hoisted packages.
  for (const name of approved) {
    const location = `node_modules/${name}`
    if (!locations.has(location) && existsSync(join(root, location, 'package.json')))
      skipped.push({ name, selector: name })
  }
  return { written, skipped }
}

/**
 * Before an install mlcl runs: give every package the registry decides its `allowScripts` entry,
 * so the install never runs a script the registry turned off, whichever of them it brings. Call
 * {@link pruneUnusedEntries} with the result once the install ends, done or failed.
 *
 * @param root - The npm root, where `package.json` and `package-lock.json` are.
 * @param options - Options.
 * @param options.decisions - Decisions by package name (default: the registry's).
 * @param options.wholeTree - The whole tree is mlcl's to decide: a project it just created. Without
 *   it, the packages the lock already holds are the app's own and get no entry.
 * @returns The names written, and the approved ones whose installed copy skipped its script.
 */
export function decideBeforeInstall(
  root: string,
  {
    decisions = loadInstallScriptDecisions(),
    wholeTree = false,
  }: { decisions?: Record<string, { run: boolean }>; wholeTree?: boolean } = {},
): InstallScriptEntries {
  const lock = readLockPackages(root)
  return writeInstallScriptEntries(root, {
    decisions,
    lock,
    names: Object.keys(decisions),
    except: wholeTree ? undefined : lockedNames(root, lock),
  })
}

/**
 * After an install: take back out the entries {@link decideBeforeInstall} wrote for packages the
 * install did not bring, read from the lock it wrote. An entry for a package the lock holds stays
 * even when its lock entry names no script: a later `npm ci` from that lock would otherwise
 * compile better-sqlite3.
 *
 * @param root - The npm root, where `package.json` and `package-lock.json` are.
 * @param written - The names {@link decideBeforeInstall} wrote.
 * @returns The names removed, sorted.
 */
export function pruneUnusedEntries(root: string, written: readonly string[]): string[] {
  const manifestPath = join(root, 'package.json')
  if (written.length === 0 || !existsSync(manifestPath)) return []
  const locked = lockedNames(root)
  const removed = written.filter((name) => !locked.has(name)).sort()
  if (removed.length === 0) return []
  const manifest = readManifest(manifestPath)
  const allow = { ...manifest.allowScripts }
  for (const name of removed) delete allow[name]
  const { allowScripts: _dropped, ...rest } = manifest
  writeManifest(
    manifestPath,
    Object.keys(allow).length ? { ...manifest, allowScripts: sortKeys(allow) } : rest,
  )
  return removed
}

/** A root package.json, as this module reads it. */
type Manifest = Record<string, unknown> & { allowScripts?: Record<string, boolean> }

/**
 * Read a package.json.
 *
 * @param path - The file.
 * @returns Its content.
 */
function readManifest(path: string): Manifest {
  return JSON.parse(readFileSync(path, 'utf8')) as Manifest
}

/**
 * Write a package.json as npm formats it.
 *
 * @param path - The file.
 * @param manifest - The content.
 */
function writeManifest(path: string, manifest: Manifest): void {
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`)
}

/**
 * The packages whose install script the project's `allowScripts` keeps off as the registry decided
 * (`false`, by name). A reader seeing `"better-sqlite3": false` took the SQLite driver for unbuilt
 * and spent up to 50 s proving it loads (harness eval scaffold, 2026-11-25, Codex, 3 of 5 runs):
 * create's closing output names them and says none needs its script.
 *
 * @param root - The npm root, where `package.json` is.
 * @param decisions - Decisions by package name (default: the registry's).
 * @returns The names, sorted.
 */
export function installScriptsOff(
  root: string,
  decisions: Record<string, { run: boolean }> = loadInstallScriptDecisions(),
): string[] {
  let allowScripts: Record<string, boolean>
  try {
    allowScripts =
      (
        JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
          allowScripts?: Record<string, boolean>
        } | null
      )?.allowScripts ?? {}
  } catch (_error) {
    // No package.json, or one that does not parse: nothing to explain, and create's closing output
    // must not fail on it.
    return []
  }
  const names = Object.entries(allowScripts)
    .filter(([key, run]) => run === false && decisions[allowScriptsName(key)]?.run === false)
    .map(([key]) => allowScriptsName(key))
  return [...new Set(names)].sort()
}

/**
 * The package an `allowScripts` key names: the key itself, or the name of a `name@version` key.
 *
 * @param key - The key (`bcrypt`, `bcrypt@6.0.0`, `@parcel/watcher@2.5.1`).
 * @returns The package name.
 */
function allowScriptsName(key: string): string {
  const at = key.indexOf('@', 1)
  return at === -1 ? key : key.slice(0, at)
}

/**
 * The entries in name order, as `npm install-scripts` writes them.
 *
 * @param entries - `allowScripts` entries.
 * @returns The same entries, sorted by key.
 */
function sortKeys(entries: Record<string, boolean>): Record<string, boolean> {
  return Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)))
}
