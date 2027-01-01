/**
 * Clean removal of `@molecule/*` packages from a workspace:
 *   1. Validates that no kept `@molecule/*` package requires the removed package
 *      via `moleculePeers`, and that no non-generated source file still imports it
 *      (unless forced).
 *   2. Auto-prunes companion `@molecule/*-locales-*` packages that were only
 *      needed by the removed packages, plus unused third-party runtime deps
 *      brought solely by them.
 *   3. Removes generated bond files under `src/bonds/` that wire the removed
 *      packages, removes their imports/exports/setup calls from `src/bonds/index.ts`,
 *      prunes removed locale registrations from `src/bonds/locales.ts`, and
 *      regenerates app translation catalogs (`src/locales/packages.*.ts`).
 *
 * @module
 */

import { existsSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'

import { ts } from 'ts-morph'

import { evaluateCoreProviderUsage, findUnbondedCores } from './capability-map.js'
import { resolveLocalePackages } from './features.js'
import { refreshAppTranslationCatalogs } from './injector.js'
import { getRawRegistry, loadRegistry } from './registry.js'
import {
  planResourceClientLintRemovalSync,
  removeResourceClientLint,
} from './resource-client-lint.js'
import {
  findContractSymbolConsumers,
  nonGeneratedContractsSource,
  pruneResourceContracts,
} from './resource-contracts.js'
import type { InferredPackage, Registry } from './schema.js'

const SOURCE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.vue',
  '.svelte',
])
const STYLE_EXTENSIONS = new Set(['.css', '.scss', '.sass', '.less', '.pcss'])
const LINE_COMMENT_STYLE_EXTENSIONS = new Set(['.scss', '.sass', '.less'])
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.vite'])
const BOND_WIRING_HELPERS = new Set([
  '@molecule/api-bond',
  '@molecule/app-bond',
  '@molecule/api-secrets',
  '@molecule/api-config',
  '@molecule/api-logger',
])

interface PackageManifest {
  name?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  molecule?: { projectType?: string; framework?: string; locales?: string[] }
  [key: string]: unknown
}

/** Blocking conflict that prevents safe removal unless `--force` is passed. */
export interface RemovalBlocker {
  packageName: string
  kind: 'peer-required' | 'source-imported'
  /** Package names (for `peer-required`) or workspace-relative file paths (for `source-imported`). */
  references: string[]
}

/** Computed plan for removing one or more `@molecule/*` packages from one workspace. */
export interface PackageRemovalPlan {
  workspaceDir: string
  isApp: boolean
  /** Requested packages that are declared in this workspace's `package.json`. */
  requested: string[]
  /** Requested packages that were not declared in this workspace's `package.json`. */
  notInstalled: string[]
  /** Orphaned companion `@molecule/*-locales-*` packages automatically included in removal. */
  companionLocales: string[]
  /** Third-party dependencies brought solely by the removed packages and no longer used. */
  orphanThirdParty: string[]
  /** All package names to delete from `package.json` (`requested + companionLocales + orphanThirdParty`). */
  allRemoved: string[]
  /** Generated bond files under `src/bonds/` to delete (absolute paths). */
  bondFilesToDelete: string[]
  /** Untouched generated resource facade files under `src/App/Resource/` to delete (absolute paths). */
  resourceFilesToDelete: string[]
  /** Whether `src/bonds/index.*` will be updated. */
  bondsIndexPath: string | null
  bondsIndexNextContent: string | null
  /** Whether `src/bonds/locales.*` will be updated. */
  apiLocalesPath: string | null
  apiLocalesNextContent: string | null
  /** Whether `src/App/router.*` will be updated to remove generated resource mounts. */
  apiRouterPath: string | null
  apiRouterNextContent: string | null
  /** Whether `src/types/contracts.*` will be updated to prune generated resource type exports. */
  apiContractsPath: string | null
  apiContractsNextContent: string | null
  /** Whether sibling `app/eslint.config.{js,mjs}` will be updated to prune stale resource clients. */
  siblingAppLintPath: string | null
  siblingAppLintNextContent: string | null
  /** Untouched, unimported generated `app/src/resources/<file>.ts` files to delete (absolute paths). */
  siblingAppResourceFilesToDelete: string[]
  /** Generated app translation catalog files (`src/locales/packages.*.ts`, `catalogs.d.ts`) to refresh. */
  appLocaleFilesToRefresh: string[]
  /** Blocking peer or source-import references (empty when safe to remove). */
  blockers: RemovalBlocker[]
}

/** Result of executing a {@link PackageRemovalPlan}. */
export interface PackageRemovalResult {
  workspaceDir: string
  removedPackages: string[]
  deletedFiles: string[]
  modifiedFiles: string[]
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function fileImportsPackage(source: string, packageName: string): boolean {
  const quoted = escapeRegExp(packageName)
  return new RegExp(
    `(?:\\bfrom\\s*|\\bimport\\s*\\(\\s*|\\brequire\\s*\\(\\s*|\\bimport\\s+)['"]${quoted}(?:/[^'"]*)?['"]`,
  ).test(source)
}

function importedMoleculePackages(source: string): Set<string> {
  const found = new Set<string>()
  const re =
    /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"](@molecule\/[a-z0-9-]+)(?:\/[^'"]*)?['"]/g
  let match = re.exec(source)
  while (match) {
    found.add(match[1])
    match = re.exec(source)
  }
  return found
}

function collectSourceFiles(
  dir: string,
  stopAtNestedManifest = false,
  includeStyles = false,
): string[] {
  if (!existsSync(dir)) return []
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        const subDir = join(dir, entry.name)
        if (stopAtNestedManifest && existsSync(join(subDir, 'package.json'))) continue
        files.push(...collectSourceFiles(subDir, stopAtNestedManifest, includeStyles))
      }
    } else {
      const ext = extname(entry.name).toLowerCase()
      if (SOURCE_EXTENSIONS.has(ext) || (includeStyles && STYLE_EXTENSIONS.has(ext))) {
        files.push(join(dir, entry.name))
      }
    }
  }
  return files
}

function stripCommentsPreservingLines(source: string): string {
  return source.replace(
    /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g,
    (match) => (match.startsWith('/') ? match.replace(/[^\n]/g, ' ') : match),
  )
}

function stripCssComments(source: string, allowLineComments = false): string {
  const pattern = allowLineComments
    ? /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|\/\*[\s\S]*?\*\/|(?<![:(])\/\/[^\n]*/g
    : /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|\/\*[\s\S]*?\*\//g
  return source.replace(pattern, (match) =>
    match.startsWith('/') ? match.replace(/[^\n]/g, ' ') : match,
  )
}

function findInstalledPackageDir(workspaceDir: string, pkgName: string): string | null {
  const parts = pkgName.split('/')
  let cur = resolve(workspaceDir)
  for (let depth = 0; depth < 6; depth++) {
    const candidate = join(cur, 'node_modules', ...parts)
    if (existsSync(candidate)) return candidate
    const parent = dirname(cur)
    if (parent === cur) break
    cur = parent
  }
  return null
}

function resolveExportTarget(target: unknown): string[] {
  if (typeof target === 'string') return [target]
  if (Array.isArray(target)) return target.flatMap(resolveExportTarget)
  if (target && typeof target === 'object') {
    const out: string[] = []
    for (const val of Object.values(target as Record<string, unknown>)) {
      out.push(...resolveExportTarget(val))
    }
    return out
  }
  return []
}

function isResolvablePackageSubpath(pkgDir: string, subpath: string): boolean {
  if (subpath.split('/').some((seg) => seg === '..' || seg === '')) return false
  const pkgJsonPath = join(pkgDir, 'package.json')
  let pkgJson: { exports?: unknown; style?: string; main?: string } | null = null
  if (existsSync(pkgJsonPath)) {
    try {
      pkgJson = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as {
        exports?: unknown
        style?: string
        main?: string
      }
    } catch (_error) {
      pkgJson = null
    }
  }
  if (!subpath) {
    return existsSync(pkgJsonPath) || existsSync(pkgDir)
  }
  const directCandidates = [join(pkgDir, subpath), join(pkgDir, `${subpath}.css`)]
  if (pkgJson?.exports && typeof pkgJson.exports === 'object' && !Array.isArray(pkgJson.exports)) {
    const exportsMap = pkgJson.exports as Record<string, unknown>
    const key = `./${subpath}`
    const cssKey = `./${subpath}.css`
    for (const exactKey of [key, cssKey]) {
      if (exactKey in exportsMap) {
        const targets = resolveExportTarget(exportsMap[exactKey])
        if (targets.some((t) => existsSync(resolve(pkgDir, t)))) return true
      }
    }
    for (const [pattern, rawTarget] of Object.entries(exportsMap)) {
      const starIdx = pattern.indexOf('*')
      if (starIdx === -1) continue
      const prefix = pattern.slice(0, starIdx)
      const suffix = pattern.slice(starIdx + 1)
      if (!key.startsWith(prefix) || !key.endsWith(suffix)) continue
      const matched = key.slice(prefix.length, key.length - suffix.length)
      const targets = resolveExportTarget(rawTarget)
      for (const t of targets) {
        const resolved = resolve(pkgDir, t.replace(/\*/g, matched))
        if (resolved.startsWith(`${resolve(pkgDir)}${sep}`) && existsSync(resolved)) return true
      }
    }
  }
  const resolvedPkgDir = resolve(pkgDir)
  return directCandidates.some((candidate) => {
    const abs = resolve(candidate)
    return abs.startsWith(`${resolvedPkgDir}${sep}`) && existsSync(abs)
  })
}

/**
 * Extract installed package names (`@molecule/*` and third-party) referenced by
 * resolvable CSS `@import` rules and `url(...)` assets, ignoring comments and
 * external/data/fragment URLs.
 */
export function extractCssPackageReferences(
  source: string,
  options: {
    cssFilePath: string
    workspaceDir: string
    installedDeps: ReadonlySet<string>
  },
): Set<string> {
  const found = new Set<string>()
  const ext = extname(options.cssFilePath).toLowerCase()
  const stripped = stripCssComments(source, LINE_COMMENT_STYLE_EXTENSIONS.has(ext))
  const cssDir = dirname(options.cssFilePath)

  const candidates: Array<{ spec: string; kind: 'import' | 'url' }> = []
  const importRe = /@import\s+(?:url\(\s*)?(?:'([^'\n]+)'|"([^"\n]+)"|([^;\s)'"]+))(?:\s*\))?/gi
  for (const match of stripped.matchAll(importRe)) {
    const spec = (match[1] ?? match[2] ?? match[3] ?? '').trim()
    if (spec) candidates.push({ spec, kind: 'import' })
  }
  const urlRe = /\burl\(\s*(?:'([^'\n]+)'|"([^"\n]+)"|([^)'"\s]+))\s*\)/gi
  for (const match of stripped.matchAll(urlRe)) {
    const spec = (match[1] ?? match[2] ?? match[3] ?? '').trim()
    if (spec) candidates.push({ spec, kind: 'url' })
  }

  for (const { spec, kind } of candidates) {
    const cleanSpec = spec.replace(/[?#].*$/, '').trim()
    if (!cleanSpec) continue
    if (/^(?:https?:|data:|blob:|about:|file:|#|\/\/)/i.test(cleanSpec)) continue

    let bareSpec: string | null = null
    let explicitPkgPrefix = false
    if (cleanSpec.startsWith('~')) {
      bareSpec = cleanSpec.slice(1)
      explicitPkgPrefix = true
    } else {
      const nmMatch = /(?:^|\/)node_modules\/((?:@[^/]+\/[^/]+|[^/]+)(?:\/.*)?)$/.exec(cleanSpec)
      if (nmMatch) {
        bareSpec = nmMatch[1]!
        explicitPkgPrefix = true
      } else if (!cleanSpec.startsWith('.') && !cleanSpec.startsWith('/')) {
        bareSpec = cleanSpec
      }
    }
    if (!bareSpec) continue

    const pkgMatch =
      /^(@[a-z0-9-~][a-z0-9-._~]*\/[a-z0-9-~][a-z0-9-._~]*|[a-z0-9-~][a-z0-9-._~]*)(?:\/(.*))?$/i.exec(
        bareSpec,
      )
    if (!pkgMatch) continue
    const pkgName = pkgMatch[1]!
    const subpath = pkgMatch[2] ?? ''
    if (!options.installedDeps.has(pkgName)) continue
    if (subpath && subpath.split('/').some((seg) => seg === '..')) continue

    if (kind === 'url' && !explicitPkgPrefix && !pkgName.startsWith('@')) {
      // If a matching local asset sits next to the stylesheet, it is a relative asset, not a package.
      if (existsSync(resolve(cssDir, cleanSpec))) continue
      if (!subpath) continue
    }

    const pkgDir = findInstalledPackageDir(options.workspaceDir, pkgName)
    if (pkgDir) {
      if (isResolvablePackageSubpath(pkgDir, subpath)) {
        found.add(pkgName)
      }
    } else {
      found.add(pkgName)
    }
  }

  return found
}

function readInstalledMoleculeDependencies(
  workspaceDir: string,
  pkgName: string,
): { required: string[]; optional: string[] } {
  const pkgDir = findInstalledPackageDir(workspaceDir, pkgName)
  if (!pkgDir) return { required: [], optional: [] }
  const pkgManifestPath = join(pkgDir, 'package.json')
  if (!existsSync(pkgManifestPath)) return { required: [], optional: [] }
  try {
    const pkgManifest = JSON.parse(readFileSync(pkgManifestPath, 'utf8')) as {
      dependencies?: Record<string, unknown>
      optionalDependencies?: Record<string, unknown>
      peerDependencies?: Record<string, unknown>
      peerDependenciesMeta?: Record<string, { optional?: unknown } | undefined>
    }
    const required = new Set<string>()
    const optional = new Set<string>()
    const peerMeta =
      pkgManifest.peerDependenciesMeta && typeof pkgManifest.peerDependenciesMeta === 'object'
        ? pkgManifest.peerDependenciesMeta
        : {}

    if (pkgManifest.dependencies && typeof pkgManifest.dependencies === 'object') {
      for (const dep of Object.keys(pkgManifest.dependencies)) {
        if (dep.startsWith('@molecule/')) required.add(dep)
      }
    }
    if (pkgManifest.peerDependencies && typeof pkgManifest.peerDependencies === 'object') {
      for (const peer of Object.keys(pkgManifest.peerDependencies)) {
        if (!peer.startsWith('@molecule/')) continue
        if (peerMeta[peer]?.optional === true) optional.add(peer)
        else required.add(peer)
      }
    }
    if (pkgManifest.optionalDependencies && typeof pkgManifest.optionalDependencies === 'object') {
      for (const opt of Object.keys(pkgManifest.optionalDependencies)) {
        if (opt.startsWith('@molecule/') && !required.has(opt)) optional.add(opt)
      }
    }
    for (const peer of Object.keys(peerMeta)) {
      if (peer.startsWith('@molecule/') && !required.has(peer)) optional.add(peer)
    }

    return { required: [...required], optional: [...optional] }
  } catch (_error) {
    return { required: [], optional: [] }
  }
}

/**
 * Finds installed runtime `@molecule/*` packages in a workspace that are never
 * imported anywhere in that workspace (directly or as a peer/core/optional peer
 * implied by an imported package via registry metadata or installed
 * `node_modules/<pkg>/package.json`). Locales, infrastructure/framework packages,
 * test/e2e/vite tooling, unregistered packages, and workspaces using a
 * `*-bonds-default` bundle are excluded so only genuinely removable dependencies
 * are returned.
 *
 * @param workspaceDir - Workspace directory containing `package.json`.
 * @param rawRegistry - Optional raw registry (defaults to {@link getRawRegistry}).
 * @returns Sorted list of unused `@molecule/*` runtime dependency names.
 */
/** Installed provider bond that is not imported yet, but is required by an active core consumer. */
export interface UnwiredNeededBond {
  bond: string
  core: string
  reason: 'requires-global' | 'unresolved-dynamic'
  detail?: string
}

/** Combined unused-package and unwired-bond analysis for one workspace. */
export interface UnusedMoleculePackageAnalysis {
  /** Unused `@molecule/*` runtime dependencies safe to remove without triggering missing-provider warnings. */
  unused: string[]
  /** Unimported provider bonds preserved because removing them would leave an active core unbonded. */
  unwiredNeededBonds: UnwiredNeededBond[]
}

const PROD_TEST_FILE_RE = /\.(?:test|spec)\.[cm]?[jt]sx?$/i
const PROD_TEST_DIR_RE = /(?:^|\/)(?:__tests__|tests|e2e|test-utils)\//i

/**
 * Analyze declared `@molecule/*` runtime dependencies in `workspaceDir/package.json` for unused
 * packages while enforcing consistency with core provider requirements: before marking an
 * unimported provider bond as removable, evaluates whether removing it would leave an active
 * core package unbonded for a global-provider consumer or unresolved dynamic usage.
 */
export function analyzeUnusedMoleculePackages(
  workspaceDir: string,
  rawRegistry: Registry = getRawRegistry(),
): UnusedMoleculePackageAnalysis {
  const manifestPath = join(workspaceDir, 'package.json')
  if (!existsSync(manifestPath)) return { unused: [], unwiredNeededBonds: [] }
  let manifest: PackageManifest
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest
  } catch (_error) {
    // Malformed package.json cannot be safely analyzed for unused packages.
    return { unused: [], unwiredNeededBonds: [] }
  }

  const runtimeDeps = new Set(Object.keys(manifest.dependencies ?? {}))
  const allDeps = new Set([...runtimeDeps, ...Object.keys(manifest.devDependencies ?? {})])
  if ([...allDeps].some((d) => /^@molecule\/(?:app|api)-bonds-default\b/.test(d))) {
    return { unused: [], unwiredNeededBonds: [] }
  }

  const allWorkspaceCode = collectSourceFiles(workspaceDir, true, true)
  const prodCodeFiles: string[] = []
  const importedMolecules = new Set<string>()
  let apiContractsFilePath: string | null = null
  let apiContractsRawSource: string | null = null
  for (const file of allWorkspaceCode) {
    const relFile = relative(workspaceDir, file).split(sep).join('/')
    const rawFile = readFileSync(file, 'utf8')
    if (STYLE_EXTENSIONS.has(extname(file).toLowerCase())) {
      for (const pkg of extractCssPackageReferences(rawFile, {
        cssFilePath: file,
        workspaceDir,
        installedDeps: allDeps,
      })) {
        if (pkg.startsWith('@molecule/')) importedMolecules.add(pkg)
      }
      continue
    }
    if (!PROD_TEST_FILE_RE.test(relFile) && !PROD_TEST_DIR_RE.test(relFile)) {
      prodCodeFiles.push(file)
    }
    const isApiContracts = /^src\/types\/contracts\.[cm]?[jt]s$/i.test(relFile)
    if (isApiContracts) {
      apiContractsFilePath = file
      apiContractsRawSource = rawFile
    }
    const effective = isApiContracts
      ? nonGeneratedContractsSource(rawFile, rawRegistry.packages)
      : rawFile
    const stripped = stripCommentsPreservingLines(effective)
    for (const pkg of importedMoleculePackages(stripped)) {
      importedMolecules.add(pkg)
    }
  }

  // If `src/types/contracts.ts` contains verified generated re-exports for an `@molecule/api-resource-*`
  // package, treat that package as used whenever any projected remaining file in this workspace or
  // sibling `app/` consumes one of its re-exported DTO symbols (e.g. via `app/src/types/api.d.ts`).
  if (apiContractsFilePath && apiContractsRawSource !== null) {
    const candidateContractResources = new Set(
      [...runtimeDeps].filter(
        (pkg) => pkg.startsWith('@molecule/api-resource-') && !importedMolecules.has(pkg),
      ),
    )
    if (candidateContractResources.size > 0) {
      const pruned = pruneResourceContracts(
        apiContractsRawSource,
        candidateContractResources,
        rawRegistry.packages,
      )
      if (pruned.removedSymbolsByPackage.size > 0) {
        const srcDir = join(workspaceDir, 'src')
        const siblingAppDir =
          basename(workspaceDir) === 'api' ? join(dirname(workspaceDir), 'app') : null
        const projectRoot = basename(workspaceDir) === 'api' ? dirname(workspaceDir) : workspaceDir
        const siblingPlan = planResourceClientLintRemovalSync(projectRoot, 'app', [
          ...pruned.removedSymbolsByPackage.keys(),
        ])
        const consumers = findContractSymbolConsumers(
          apiContractsFilePath,
          pruned.content,
          pruned.removedSymbolsByPackage,
          [
            { workspaceDir, srcDir },
            ...(siblingAppDir && existsSync(join(siblingAppDir, 'src'))
              ? [
                  {
                    workspaceDir: siblingAppDir,
                    srcDir: join(siblingAppDir, 'src'),
                    excludedFiles: new Set(siblingPlan.filesToDelete),
                  },
                ]
              : []),
          ],
        )
        for (const [pkg, files] of consumers) {
          if (files.size > 0) importedMolecules.add(pkg)
        }
      }
    }
  }

  const impliedUsed = new Set(importedMolecules)
  if (allDeps.has('@molecule/app-vite-config-default')) {
    impliedUsed.add('@molecule/app-pwa-default')
    impliedUsed.add('@molecule/app-version')
    impliedUsed.add('@molecule/app-service-worker-default')
  }
  const queue = [...impliedUsed]
  const enqueue = (dep: string): void => {
    if (dep.startsWith('@molecule/') && !impliedUsed.has(dep)) {
      impliedUsed.add(dep)
      queue.push(dep)
    }
  }
  while (queue.length > 0) {
    const current = queue.pop()!
    const installedDeps = readInstalledMoleculeDependencies(workspaceDir, current)
    for (const dep of installedDeps.required) {
      enqueue(dep)
    }
    for (const optDep of installedDeps.optional) {
      // Optional peers/dependencies (such as lazy dynamic-import adapters) are
      // retained when installed in the workspace without traversing uninstalled branches.
      if (allDeps.has(optDep)) {
        enqueue(optDep)
      }
    }
    const optionalSet = new Set(installedDeps.optional)
    const meta = rawRegistry.packages[current]
    if (!meta) continue
    for (const peer of meta.moleculePeers ?? []) {
      if (!optionalSet.has(peer)) enqueue(peer)
    }
    for (const dep of meta.runtimeDependencies ?? []) {
      if (!optionalSet.has(dep)) enqueue(dep)
    }
    if (meta.implements) {
      enqueue(meta.implements)
    }
  }

  const candidateUnused = [...runtimeDeps]
    .filter((pkg) => {
      if (!pkg.startsWith('@molecule/')) return false
      const meta = rawRegistry.packages[pkg]
      if (!meta) return false
      if (
        meta.type === 'locales' ||
        meta.type === 'infrastructure' ||
        meta.type === 'framework' ||
        pkg.includes('-locales-') ||
        pkg.includes('-e2e-') ||
        pkg.includes('-testing-') ||
        pkg.includes('-vite-config-')
      ) {
        return false
      }
      return !impliedUsed.has(pkg)
    })
    .sort()

  const candidateSet = new Set(candidateUnused)
  const remainingAfterRemoval = new Set([...allDeps].filter((d) => !candidateSet.has(d)))
  const unbondedAfterRemoval = new Set(
    findUnbondedCores(remainingAfterRemoval, rawRegistry).map((u) => u.core),
  )

  const unused: string[] = []
  const unwiredNeededBonds: UnwiredNeededBond[] = []
  const coreVerdictCache = new Map<string, ReturnType<typeof evaluateCoreProviderUsage>>()

  for (const pkg of candidateUnused) {
    const meta = rawRegistry.packages[pkg]
    let implementedCore: string | null =
      meta?.implements && meta.type !== 'framework' ? meta.implements : null
    if (!implementedCore) {
      for (const dep of remainingAfterRemoval) {
        if (
          rawRegistry.packages[dep]?.type === 'core' &&
          pkg.startsWith(`${dep}-`) &&
          !pkg.includes('-locales-') &&
          !pkg.includes('-e2e-') &&
          !pkg.includes('-testing-')
        ) {
          implementedCore = dep
          break
        }
      }
    }
    if (implementedCore && unbondedAfterRemoval.has(implementedCore)) {
      let verdict = coreVerdictCache.get(implementedCore)
      if (!verdict) {
        verdict = evaluateCoreProviderUsage(
          implementedCore,
          prodCodeFiles,
          rawRegistry.packages[implementedCore],
        )
        coreVerdictCache.set(implementedCore, verdict)
      }
      if (
        verdict.requirement === 'requires-global' ||
        verdict.requirement === 'unresolved-dynamic'
      ) {
        unwiredNeededBonds.push({
          bond: pkg,
          core: implementedCore,
          reason: verdict.requirement,
          ...(verdict.consumerDetail ? { detail: verdict.consumerDetail } : {}),
        })
        continue
      }
    }
    unused.push(pkg)
  }

  return { unused, unwiredNeededBonds }
}

/**
 * Find declared `@molecule/*` runtime dependencies in `workspaceDir/package.json`
 * that are never imported in any workspace source file (and not required as a
 * peer/dependency of an imported `@molecule/*` package, nor needed as an unwired
 * provider bond for an active global-provider consumer core).
 *
 * @param workspaceDir - Workspace directory containing `package.json`.
 * @param rawRegistry - Optional raw registry (defaults to {@link getRawRegistry}).
 * @returns Sorted list of unused `@molecule/*` runtime dependency names.
 */
export function findUnusedMoleculePackages(
  workspaceDir: string,
  rawRegistry: Registry = getRawRegistry(),
): string[] {
  return analyzeUnusedMoleculePackages(workspaceDir, rawRegistry).unused
}

function findExistingFile(dir: string, stems: readonly string[]): string | null {
  for (const stem of stems) {
    for (const ext of ['.ts', '.js', '.mts', '.mjs']) {
      const candidate = join(dir, `${stem}${ext}`)
      if (existsSync(candidate)) return candidate
    }
  }
  return null
}

function stripExtension(fileName: string): string {
  return fileName.replace(/\.(?:[cm]?[jt]sx?)$/i, '')
}

function moduleSpecifierMatchesStem(specifier: string, stems: ReadonlySet<string>): boolean {
  if (!specifier.startsWith('./')) return false
  const stripped = stripExtension(specifier.slice(2))
  return stems.has(stripped)
}

function removeRanges(
  source: string,
  ranges: ReadonlyArray<{ start: number; end: number }>,
): string {
  const sorted = [...ranges].sort((a, b) => b.start - a.start)
  let out = source
  for (const range of sorted) {
    let start = range.start
    let end = range.end
    // Expand to consume the full line when removing a standalone statement.
    while (start > 0 && (out[start - 1] === ' ' || out[start - 1] === '\t')) start--
    if (out[end] === '\r' && out[end + 1] === '\n') end += 2
    else if (out[end] === '\n') end += 1
    out = out.slice(0, start) + out.slice(end)
  }
  return out.replace(/\n{3,}/g, '\n\n')
}

function statementUsesOnlyIdentifiers(
  stmt: ts.Statement,
  removedIds: ReadonlySet<string>,
): boolean {
  if (!ts.isExpressionStatement(stmt)) return false
  let expr: ts.Expression = stmt.expression
  if (ts.isAwaitExpression(expr)) expr = expr.expression
  if (!ts.isCallExpression(expr)) return false
  if (ts.isIdentifier(expr.expression) && removedIds.has(expr.expression.text)) {
    return true
  }
  return false
}

/**
 * Remove imports, re-exports, and `setupProviders()`/`setupBonds()` invocations
 * belonging to deleted bond files or removed `@molecule/*` packages from `src/bonds/index.ts`.
 *
 * @param source - Existing `src/bonds/index.ts` text.
 * @param deletedBondStems - Basenames (without extension) of deleted files inside `src/bonds/`.
 * @param removedPackages - Package names being removed.
 * @returns Updated source text (unchanged when nothing matched).
 */
export function pruneBondsIndex(
  source: string,
  deletedBondStems: ReadonlySet<string>,
  removedPackages: ReadonlySet<string>,
): string {
  if (deletedBondStems.size === 0 && removedPackages.size === 0) return source
  const file = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true)
  const ranges: Array<{ start: number; end: number }> = []
  const removedIdentifiers = new Set<string>()

  const isRemovedSpecifier = (spec: string): boolean =>
    removedPackages.has(spec) ||
    [...removedPackages].some((pkg) => spec.startsWith(`${pkg}/`)) ||
    moduleSpecifierMatchesStem(spec, deletedBondStems)

  for (const stmt of file.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      if (isRemovedSpecifier(stmt.moduleSpecifier.text)) {
        const clause = stmt.importClause
        if (clause?.name) removedIdentifiers.add(clause.name.text)
        if (clause?.namedBindings) {
          if (ts.isNamespaceImport(clause.namedBindings)) {
            removedIdentifiers.add(clause.namedBindings.name.text)
          } else if (ts.isNamedImports(clause.namedBindings)) {
            for (const el of clause.namedBindings.elements) {
              removedIdentifiers.add(el.name.text)
            }
          }
        }
        ranges.push({ start: stmt.getStart(file), end: stmt.end })
      }
      continue
    }

    if (
      ts.isExportDeclaration(stmt) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      isRemovedSpecifier(stmt.moduleSpecifier.text)
    ) {
      ranges.push({ start: stmt.getStart(file), end: stmt.end })
    }
  }

  if (removedIdentifiers.size > 0) {
    for (const stmt of file.statements) {
      if (ts.isFunctionDeclaration(stmt) && stmt.body) {
        for (const bodyStmt of stmt.body.statements) {
          if (statementUsesOnlyIdentifiers(bodyStmt, removedIdentifiers)) {
            ranges.push({ start: bodyStmt.getStart(file), end: bodyStmt.end })
          }
        }
      }
    }
  }

  if (ranges.length === 0) return source
  return removeRanges(source, ranges)
}

/**
 * Remove imports and `localeModules` array entries for removed `@molecule/*-locales-*`
 * packages from `api/src/bonds/locales.ts`.
 *
 * @param source - Existing `src/bonds/locales.ts` text.
 * @param removedPackages - Package names being removed.
 * @returns Updated source text (unchanged when nothing matched).
 */
export function pruneApiLocalesFile(source: string, removedPackages: ReadonlySet<string>): string {
  if (removedPackages.size === 0) return source
  const file = ts.createSourceFile('locales.ts', source, ts.ScriptTarget.Latest, true)
  const ranges: Array<{ start: number; end: number }> = []
  const removedIdentifiers = new Set<string>()

  for (const stmt of file.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text
      if (
        removedPackages.has(spec) ||
        [...removedPackages].some((pkg) => spec.startsWith(`${pkg}/`))
      ) {
        const clause = stmt.importClause
        if (clause?.name) removedIdentifiers.add(clause.name.text)
        if (clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
          removedIdentifiers.add(clause.namedBindings.name.text)
        }
        if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          for (const el of clause.namedBindings.elements) removedIdentifiers.add(el.name.text)
        }
        ranges.push({ start: stmt.getStart(file), end: stmt.end })
      }
    }
  }

  if (ranges.length === 0) return source

  // Rewrite `localeModules = [...]` cleanly by rebuilding its kept elements.
  const replacementEdits: Array<{ start: number; end: number; text: string }> = []
  for (const stmt of file.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (
        ts.isIdentifier(decl.name) &&
        decl.name.text === 'localeModules' &&
        decl.initializer &&
        ts.isArrayLiteralExpression(decl.initializer)
      ) {
        const kept = decl.initializer.elements
          .filter((el) => !(ts.isIdentifier(el) && removedIdentifiers.has(el.text)))
          .map((el) => el.getText(file))
        replacementEdits.push({
          start: decl.initializer.getStart(file),
          end: decl.initializer.end,
          text: kept.length > 0 ? `[\n  ${kept.join(',\n  ')},\n]` : '[]',
        })
      }
    }
  }

  let updated = source
  // Apply array replacements first (they live below imports, so import offsets stay valid
  // only if we apply ALL edits in descending start order!).
  const allEdits: Array<{ start: number; end: number; text: string | null }> = [
    ...ranges.map((r) => ({ ...r, text: null })),
    ...replacementEdits,
  ].sort((a, b) => b.start - a.start)

  for (const edit of allEdits) {
    if (edit.text !== null) {
      updated = updated.slice(0, edit.start) + edit.text + updated.slice(edit.end)
    } else {
      let start = edit.start
      let end = edit.end
      while (start > 0 && (updated[start - 1] === ' ' || updated[start - 1] === '\t')) start--
      if (updated[end] === '\r' && updated[end + 1] === '\n') end += 2
      else if (updated[end] === '\n') end += 1
      updated = updated.slice(0, start) + updated.slice(end)
    }
  }
  return updated.replace(/\n{3,}/g, '\n\n')
}

/**
 * Fallback pruner for `app/src/locales/packages.<locale>.ts` when `refreshAppTranslationCatalogs`
 * cannot run (for example when `node_modules` is absent during `--no-install`).
 */
export function pruneAppPackageLocalesFile(
  source: string,
  removedPackages: ReadonlySet<string>,
): string {
  if (removedPackages.size === 0) return source
  const file = ts.createSourceFile('packages.en.ts', source, ts.ScriptTarget.Latest, true)
  const ranges: Array<{ start: number; end: number }> = []
  const removedIdentifiers = new Set<string>()

  for (const stmt of file.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text
      if (
        removedPackages.has(spec) ||
        [...removedPackages].some((pkg) => spec.startsWith(`${pkg}/`))
      ) {
        const clause = stmt.importClause
        if (clause?.name) removedIdentifiers.add(clause.name.text)
        if (clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
          removedIdentifiers.add(clause.namedBindings.name.text)
        }
        if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          for (const el of clause.namedBindings.elements) removedIdentifiers.add(el.name.text)
        }
        ranges.push({ start: stmt.getStart(file), end: stmt.end })
      }
    }
  }

  if (ranges.length === 0) return source

  const replacementEdits: Array<{ start: number; end: number; text: string }> = []
  for (const stmt of file.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (
        ts.isIdentifier(decl.name) &&
        decl.name.text === 'strings' &&
        decl.initializer &&
        ts.isObjectLiteralExpression(decl.initializer)
      ) {
        const kept = decl.initializer.properties
          .filter(
            (prop) =>
              !(
                ts.isSpreadAssignment(prop) &&
                ts.isIdentifier(prop.expression) &&
                removedIdentifiers.has(prop.expression.text)
              ),
          )
          .map((prop) => prop.getText(file))
        replacementEdits.push({
          start: decl.initializer.getStart(file),
          end: decl.initializer.end,
          text: kept.length > 0 ? `{\n  ${kept.join(',\n  ')},\n}` : '{}',
        })
      }
    }
  }

  let updated = source
  const allEdits: Array<{ start: number; end: number; text: string | null }> = [
    ...ranges.map((r) => ({ ...r, text: null })),
    ...replacementEdits,
  ].sort((a, b) => b.start - a.start)

  for (const edit of allEdits) {
    if (edit.text !== null) {
      updated = updated.slice(0, edit.start) + edit.text + updated.slice(edit.end)
    } else {
      let start = edit.start
      let end = edit.end
      while (start > 0 && (updated[start - 1] === ' ' || updated[start - 1] === '\t')) start--
      if (updated[end] === '\r' && updated[end + 1] === '\n') end += 2
      else if (updated[end] === '\n') end += 1
      updated = updated.slice(0, start) + updated.slice(end)
    }
  }
  return updated.replace(/\n{3,}/g, '\n\n')
}

const ROUTER_HTTP_METHODS = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'options',
  'head',
  'all',
])

/**
 * Determine whether `filePath` is an untouched generated resource facade under
 * `src/App/Resource/<Name>/index.{ts,js}` that solely re-exports or builds the
 * default `requestHandlerMap` for one of `removedResourcePkgs`.
 *
 * Returns `{ packageName, resourceName }` when safe to delete, or `null` when
 * the file has been customized or belongs to another package.
 */
export function detectUntouchedResourceFacade(
  workspaceDir: string,
  filePath: string,
  content: string,
  removedResourcePkgs: ReadonlySet<string>,
): { packageName: string; resourceName: string } | null {
  if (removedResourcePkgs.size === 0) return null
  const rel = relative(workspaceDir, filePath).split(sep).join('/')
  const pathMatch = /^src\/App\/Resource\/([^/]+)\/index\.[cm]?[jt]s$/i.exec(rel)
  if (!pathMatch) return null
  const resourceName = pathMatch[1]

  const file = ts.createSourceFile('index.ts', content, ts.ScriptTarget.Latest, true)
  if (file.statements.length === 0) return null

  const rawRegistry = getRawRegistry().packages
  const allowedReExportsFor = (pkg: string): ReadonlySet<string> =>
    new Set(['authorization', ...(rawRegistry[pkg]?.reExports ?? [])])

  let matchedPkg: string | null = null
  const importedFromPkg = new Set<string>()
  const usedImports = new Set<string>()
  let importedCreateRequestHandler = false
  let usedCreateRequestHandler = false
  let hasHandlerMap = false
  let hasStarExport = false

  for (const stmt of file.statements) {
    if (ts.isImportDeclaration(stmt)) {
      if (!ts.isStringLiteral(stmt.moduleSpecifier) || !stmt.importClause) return null
      if (stmt.importClause.isTypeOnly || stmt.importClause.name) return null
      const bindings = stmt.importClause.namedBindings
      if (!bindings || !ts.isNamedImports(bindings) || bindings.elements.length === 0) return null
      const spec = stmt.moduleSpecifier.text
      if (spec === '@molecule/api-resource') {
        if (
          importedCreateRequestHandler ||
          bindings.elements.length !== 1 ||
          bindings.elements[0].isTypeOnly ||
          bindings.elements[0].propertyName !== undefined ||
          bindings.elements[0].name.text !== 'createRequestHandler'
        ) {
          return null
        }
        importedCreateRequestHandler = true
        continue
      }
      if (!removedResourcePkgs.has(spec)) return null
      if (matchedPkg !== null && matchedPkg !== spec) return null
      matchedPkg = spec
      for (const el of bindings.elements) {
        if (el.isTypeOnly || el.propertyName !== undefined) return null
        importedFromPkg.add(el.name.text)
      }
      continue
    }

    if (ts.isExportDeclaration(stmt)) {
      if (stmt.isTypeOnly) return null
      if (stmt.moduleSpecifier) {
        if (!ts.isStringLiteral(stmt.moduleSpecifier)) return null
        const spec = stmt.moduleSpecifier.text
        if (!removedResourcePkgs.has(spec)) return null
        if (matchedPkg !== null && matchedPkg !== spec) return null
        matchedPkg = spec
        if (!stmt.exportClause) {
          if (file.statements.length !== 1) return null
          hasStarExport = true
          continue
        }
        if (!ts.isNamedExports(stmt.exportClause) || stmt.exportClause.elements.length === 0) {
          return null
        }
        const allowed = allowedReExportsFor(spec)
        for (const el of stmt.exportClause.elements) {
          if (el.isTypeOnly || el.propertyName !== undefined) return null
          const name = el.name.text
          if (name === 'requestHandlerMap') {
            if (hasHandlerMap) return null
            hasHandlerMap = true
          } else if (!allowed.has(name)) {
            return null
          }
        }
        continue
      }
      // Local re-export (`export { authorization }`) of an allowed accessor/reExport imported from `matchedPkg`.
      if (
        matchedPkg !== null &&
        stmt.exportClause &&
        ts.isNamedExports(stmt.exportClause) &&
        stmt.exportClause.elements.length > 0
      ) {
        const allowed = allowedReExportsFor(matchedPkg)
        for (const el of stmt.exportClause.elements) {
          if (el.isTypeOnly || el.propertyName !== undefined) return null
          const name = el.name.text
          if (!importedFromPkg.has(name) || !allowed.has(name)) return null
          usedImports.add(name)
        }
        continue
      }
      return null
    }

    if (ts.isVariableStatement(stmt)) {
      const isExported = Boolean(
        stmt.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword),
      )
      const isConst = (stmt.declarationList.flags & ts.NodeFlags.Const) !== 0
      if (
        !isExported ||
        !isConst ||
        hasHandlerMap ||
        stmt.declarationList.declarations.length !== 1
      ) {
        return null
      }
      const decl = stmt.declarationList.declarations[0]
      if (
        !ts.isIdentifier(decl.name) ||
        decl.name.text !== 'requestHandlerMap' ||
        decl.type !== undefined ||
        !decl.initializer
      ) {
        return null
      }
      const init = decl.initializer
      if (ts.isCallExpression(init) && ts.isIdentifier(init.expression)) {
        const callee = init.expression.text
        if (!importedFromPkg.has(callee)) return null
        // Form 1: `createRequestHandlerMap(createRequestHandler)`
        if (
          importedCreateRequestHandler &&
          callee === 'createRequestHandlerMap' &&
          init.arguments.length === 1 &&
          ts.isIdentifier(init.arguments[0]) &&
          init.arguments[0].text === 'createRequestHandler'
        ) {
          usedImports.add(callee)
          usedCreateRequestHandler = true
          hasHandlerMap = true
          continue
        }
        // Form 2: `optionsFactory({})` with untouched empty options object
        if (
          init.arguments.length === 1 &&
          ts.isObjectLiteralExpression(init.arguments[0]) &&
          init.arguments[0].properties.length === 0
        ) {
          usedImports.add(callee)
          hasHandlerMap = true
          continue
        }
        return null
      }
      // Form 3: `{ handlerA, handlerB } as const` (or plain object literal of imported handlers)
      let objExpr: ts.Expression = init
      if (ts.isAsExpression(init)) {
        if (
          !ts.isTypeReferenceNode(init.type) ||
          !ts.isIdentifier(init.type.typeName) ||
          init.type.typeName.text !== 'const'
        ) {
          return null
        }
        objExpr = init.expression
      }
      if (
        ts.isObjectLiteralExpression(objExpr) &&
        objExpr.properties.length > 0 &&
        objExpr.properties.every(
          (prop) => ts.isShorthandPropertyAssignment(prop) && importedFromPkg.has(prop.name.text),
        )
      ) {
        for (const prop of objExpr.properties) {
          if (ts.isShorthandPropertyAssignment(prop)) usedImports.add(prop.name.text)
        }
        hasHandlerMap = true
        continue
      }
      return null
    }

    return null
  }

  if (!matchedPkg || (!hasHandlerMap && !hasStarExport)) return null
  if (importedCreateRequestHandler && !usedCreateRequestHandler) return null
  for (const name of importedFromPkg) {
    if (!usedImports.has(name)) return null
  }
  return { packageName: matchedPkg, resourceName }
}

function statementReferencesAnyIdentifier(node: ts.Node, ids: ReadonlySet<string>): boolean {
  let found = false
  const visit = (cur: ts.Node): void => {
    if (found) return
    if (ts.isIdentifier(cur) && ids.has(cur.text)) {
      const parent = cur.parent
      // Ignore property names (`obj.Tag` or `{ Tag: 1 }`), only count value/type references.
      if (
        (ts.isPropertyAccessExpression(parent) && parent.name === cur) ||
        (ts.isPropertyAssignment(parent) && parent.name === cur) ||
        (ts.isMethodDeclaration(parent) && parent.name === cur)
      ) {
        return
      }
      found = true
      return
    }
    ts.forEachChild(cur, visit)
  }
  visit(node)
  return found
}

function isGeneratedResourceRouteMount(
  stmt: ts.Statement,
  removedResourceIds: ReadonlySet<string>,
): boolean {
  if (removedResourceIds.size === 0 || !ts.isExpressionStatement(stmt)) return false
  const expr = stmt.expression
  if (!ts.isCallExpression(expr) || !ts.isPropertyAccessExpression(expr.expression)) return false
  if (
    !ts.isIdentifier(expr.expression.expression) ||
    expr.expression.expression.text !== 'router'
  ) {
    return false
  }
  if (!ROUTER_HTTP_METHODS.has(expr.expression.name.text)) return false
  if (expr.arguments.length < 2 || !ts.isStringLiteralLike(expr.arguments[0])) return false
  return expr.arguments
    .slice(1)
    .every(
      (arg) =>
        ts.isPropertyAccessExpression(arg) &&
        ts.isIdentifier(arg.expression) &&
        removedResourceIds.has(arg.expression.text),
    )
}

function isUntouchedZeroArgAuthGate(
  stmt: ts.Statement,
  removedAuthIds: ReadonlySet<string>,
): boolean {
  if (removedAuthIds.size === 0 || !ts.isExpressionStatement(stmt)) return false
  const expr = stmt.expression
  if (!ts.isCallExpression(expr) || !ts.isPropertyAccessExpression(expr.expression)) return false
  if (
    !ts.isIdentifier(expr.expression.expression) ||
    expr.expression.expression.text !== 'router' ||
    expr.expression.name.text !== 'use' ||
    expr.arguments.length !== 1
  ) {
    return false
  }
  const arg = expr.arguments[0]
  return (
    ts.isCallExpression(arg) &&
    arg.arguments.length === 0 &&
    ts.isPropertyAccessExpression(arg.expression) &&
    arg.expression.name.text === 'verifyMiddleware' &&
    ts.isIdentifier(arg.expression.expression) &&
    removedAuthIds.has(arg.expression.expression.text)
  )
}

function isRouterDeclarationStmt(stmt: ts.Statement): boolean {
  if (!ts.isVariableStatement(stmt) || stmt.declarationList.declarations.length !== 1) return false
  const decl = stmt.declarationList.declarations[0]
  return ts.isIdentifier(decl.name) && decl.name.text === 'router'
}

function pruneRouterHeaderComments(source: string, removedPackages: ReadonlySet<string>): string {
  if (removedPackages.size === 0) return source
  const file = ts.createSourceFile('router.ts', source, ts.ScriptTarget.Latest, true)
  const headerEnd = file.statements[0]?.getStart(file) ?? source.length
  if (headerEnd === 0) return source
  const header = source.slice(0, headerEnd)
  const lines = header.split('\n')
  const mountLineRe = /^\/\/ {3}(@molecule\/[a-z0-9-]+)(?:[ (:]|$)/
  let removedAny = false
  const nextLines: string[] = []
  for (const line of lines) {
    const m = mountLineRe.exec(line)
    if (m && removedPackages.has(m[1])) {
      removedAny = true
      continue
    }
    nextLines.push(line)
  }
  if (!removedAny) return source
  const hasRemainingMount = nextLines.some((line) => mountLineRe.test(line))
  if (!hasRemainingMount) {
    const headingIdx = nextLines.findIndex((line) => line.startsWith('// Mounted here'))
    if (headingIdx >= 0) {
      nextLines[headingIdx] = '// It mounts no package routes for the selected features.'
    }
  }
  return nextLines.join('\n') + source.slice(headerEnd)
}

/**
 * Prune generated resource imports, route mounts, authorization middleware mounts,
 * and header comment lines belonging to removed `@molecule/api-resource-*` packages
 * from `src/App/router.ts`, preserving all user-written custom routes.
 *
 * When a removed resource identifier is still referenced by a user-written statement,
 * returns `{ content: source, remainingRefs: true }` without mutating `router.ts` so
 * the caller can surface `src/App/router.ts` as a blocker.
 */
export function pruneApiRouter(
  source: string,
  deletedResourceNames: ReadonlySet<string>,
  removedPackages: ReadonlySet<string>,
): { content: string; remainingRefs: boolean } {
  if (deletedResourceNames.size === 0 && removedPackages.size === 0) {
    return { content: source, remainingRefs: false }
  }
  const file = ts.createSourceFile('router.ts', source, ts.ScriptTarget.Latest, true)
  const removedImportStmts = new Set<ts.Statement>()
  const removedResourceIds = new Set<string>()
  const removedAuthIds = new Set<string>()
  const allRemovedIds = new Set<string>()

  const isRemovedRouterSpecifier = (spec: string): boolean => {
    if (
      removedPackages.has(spec) ||
      [...removedPackages].some((pkg) => spec.startsWith(`${pkg}/`))
    ) {
      return true
    }
    const resMatch = /^\.\/Resource\/([^/]+)(?:\/index(?:\.[cm]?[jt]s)?)?$/i.exec(spec)
    return Boolean(resMatch && deletedResourceNames.has(resMatch[1]))
  }

  for (const stmt of file.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue
    if (!isRemovedRouterSpecifier(stmt.moduleSpecifier.text)) continue
    const clause = stmt.importClause
    // Never silently delete side-effect imports of a removed resource.
    if (!clause) {
      return { content: source, remainingRefs: true }
    }
    removedImportStmts.add(stmt)
    if (clause.name) {
      removedResourceIds.add(clause.name.text)
      allRemovedIds.add(clause.name.text)
    }
    if (clause.namedBindings) {
      if (ts.isNamespaceImport(clause.namedBindings)) {
        removedResourceIds.add(clause.namedBindings.name.text)
        allRemovedIds.add(clause.namedBindings.name.text)
      } else if (ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          const importedName = (el.propertyName ?? el.name).text
          const localName = el.name.text
          allRemovedIds.add(localName)
          if (importedName === 'requestHandlerMap') removedResourceIds.add(localName)
          else if (importedName === 'authorization') removedAuthIds.add(localName)
        }
      }
    }
  }

  const removedMountStmts = new Set<ts.Statement>()
  const candidateAuthGates = new Set<ts.Statement>()
  for (const stmt of file.statements) {
    if (removedImportStmts.has(stmt)) continue
    if (isGeneratedResourceRouteMount(stmt, removedResourceIds)) {
      removedMountStmts.add(stmt)
    } else if (isUntouchedZeroArgAuthGate(stmt, removedAuthIds)) {
      candidateAuthGates.add(stmt)
    }
  }

  // Never delete router-level authorization middleware while any retained route,
  // middleware, or non-boilerplate statement remains in the router, or when the
  // middleware carries custom options (e.g. `{ role: 'admin' }`).
  if (candidateAuthGates.size > 0) {
    const hasRetainedRouterActivity = file.statements.some(
      (stmt) =>
        !removedImportStmts.has(stmt) &&
        !removedMountStmts.has(stmt) &&
        !candidateAuthGates.has(stmt) &&
        !ts.isImportDeclaration(stmt) &&
        !isRouterDeclarationStmt(stmt),
    )
    if (!hasRetainedRouterActivity) {
      for (const gate of candidateAuthGates) removedMountStmts.add(gate)
    }
  }

  if (allRemovedIds.size > 0) {
    for (const stmt of file.statements) {
      if (removedImportStmts.has(stmt) || removedMountStmts.has(stmt)) continue
      if (statementReferencesAnyIdentifier(stmt, allRemovedIds)) {
        return { content: source, remainingRefs: true }
      }
    }
  }

  const ranges: Array<{ start: number; end: number }> = []
  for (const stmt of [...removedImportStmts, ...removedMountStmts]) {
    ranges.push({ start: stmt.getStart(file), end: stmt.end })
  }

  let updated = ranges.length > 0 ? removeRanges(source, ranges) : source
  updated = pruneRouterHeaderComments(updated, removedPackages)
  return { content: updated, remainingRefs: false }
}

function installedThirdPartyDeps(workspaceDir: string, pkgName: string): string[] {
  for (let at = workspaceDir; ; at = dirname(at)) {
    const manifest = join(at, 'node_modules', pkgName, 'package.json')
    if (existsSync(manifest)) {
      try {
        const parsed = JSON.parse(readFileSync(manifest, 'utf8')) as PackageManifest
        return Object.keys(parsed.dependencies ?? {}).filter((d) => !d.startsWith('@molecule/'))
      } catch (_error) {
        return []
      }
    }
    if (dirname(at) === at) return []
  }
}

function scriptRunsPackage(scriptsText: string, name: string): boolean {
  return new RegExp(`(?:^|[\\s/'"=])${escapeRegExp(name)}(?:$|[\\s@/'"])`, 'm').test(scriptsText)
}

/**
 * Plan the removal of `requestedNames` from a single workspace (`api/`, `app/`, or standalone).
 * Makes zero filesystem mutations.
 */
export function planPackageRemoval(
  workspaceDir: string,
  requestedNames: readonly string[],
  registryPackages: readonly InferredPackage[] = loadRegistry(),
): PackageRemovalPlan {
  const manifestPath = join(workspaceDir, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest
  const declared = { ...manifest.dependencies, ...manifest.devDependencies }
  const declaredNames = Object.keys(declared)
  const declaredSet = new Set(declaredNames)

  const uniqueRequested = [...new Set(requestedNames)]
  const requested = uniqueRequested.filter((name) => declaredSet.has(name))
  const notInstalled = uniqueRequested.filter((name) => !declaredSet.has(name))

  const isApp =
    manifest.molecule?.projectType === 'app' ||
    basename(workspaceDir) === 'app' ||
    declaredNames.some((d) => d.startsWith('@molecule/app-'))

  const rawRegistry = getRawRegistry().packages
  const byName = new Map(registryPackages.map((p) => [p.name, p]))

  // Determine which declared @molecule/* packages remain after removing `requested`.
  const initialRemovedSet = new Set(requested)
  const keptBeforeLocalePrune = declaredNames.filter(
    (name) => name.startsWith('@molecule/') && !initialRemovedSet.has(name),
  )

  // Check peer blockers: any kept @molecule/* package that declares a removed package in moleculePeers.
  const blockers: RemovalBlocker[] = []
  for (const pkg of requested) {
    const dependents = keptBeforeLocalePrune
      .filter((kept) => (rawRegistry[kept]?.moleculePeers ?? []).includes(pkg))
      .sort()
    if (dependents.length > 0) {
      blockers.push({ packageName: pkg, kind: 'peer-required', references: dependents })
    }
  }

  // Auto-prune companion locale packages that were only needed by removed packages.
  // Exclude locale packages themselves from the input because `resolveLocalePackages`
  // skips any locale already present in `selectedNames`.
  const isLocalePkg = (name: string): boolean => byName.get(name)?.molecule?.type === 'locales'
  const nonLocaleBefore = declaredNames.filter(
    (name) => name.startsWith('@molecule/') && !isLocalePkg(name),
  )
  const nonLocaleAfter = keptBeforeLocalePrune.filter((name) => !isLocalePkg(name))
  const localesBefore = new Set(resolveLocalePackages(nonLocaleBefore, [...registryPackages]))
  const localesAfter = new Set(resolveLocalePackages(nonLocaleAfter, [...registryPackages]))

  const srcDir = join(workspaceDir, 'src')
  const bondsDir = join(srcDir, 'bonds')
  const bondsIndexPath = findExistingFile(bondsDir, ['index'])
  const apiLocalesPath = findExistingFile(bondsDir, ['locales'])
  const apiRouterPath = findExistingFile(join(srcDir, 'App'), ['router'])

  // Identify generated bond files in `src/bonds/` that wire removed packages.
  // Auxiliary wiring helpers (`@molecule/api-bond`, `@molecule/app-bond`, etc.)
  // and the removed provider's core interface may co-occur in a generated bond file.
  const removedWithCoreAllowance = new Set<string>([...initialRemovedSet, ...BOND_WIRING_HELPERS])
  for (const pkg of initialRemovedSet) {
    const impl = byName.get(pkg)?.molecule?.implements ?? rawRegistry[pkg]?.implements
    if (impl) removedWithCoreAllowance.add(impl)
  }

  const bondFilesToDelete: string[] = []
  const bondFileRemovedPackages = new Map<string, string[]>()
  if (existsSync(bondsDir)) {
    for (const entry of readdirSync(bondsDir, { withFileTypes: true })) {
      if (!entry.isFile() || !SOURCE_EXTENSIONS.has(extname(entry.name))) continue
      const fullPath = join(bondsDir, entry.name)
      if (fullPath === bondsIndexPath || fullPath === apiLocalesPath) continue
      const content = readFileSync(fullPath, 'utf8')
      const imported = importedMoleculePackages(content)
      if (imported.size === 0) continue
      const touched = [...imported].filter((name) => initialRemovedSet.has(name))
      const onlyRemovedOrItsCore = [...imported].every((name) => removedWithCoreAllowance.has(name))
      if (touched.length > 0 && onlyRemovedOrItsCore) {
        bondFilesToDelete.push(fullPath)
        bondFileRemovedPackages.set(fullPath, touched)
      }
    }
  }
  bondFilesToDelete.sort()
  const deletedBondSet = new Set(bondFilesToDelete)
  const deletedBondStems = new Set(bondFilesToDelete.map((p) => stripExtension(basename(p))))

  // Identify untouched generated resource facade files under `src/App/Resource/<Name>/index.ts`
  // for removed `@molecule/api-resource-*` packages so they do not falsely block removal.
  const removedResourcePkgs = new Set(
    requested.filter((name) => name.startsWith('@molecule/api-resource-')),
  )
  const resourceFilesToDelete: string[] = []
  const resourceFacadeByPath = new Map<string, { packageName: string; resourceName: string }>()
  const resourcesRootDir = join(srcDir, 'App', 'Resource')
  if (removedResourcePkgs.size > 0 && existsSync(resourcesRootDir)) {
    for (const entry of readdirSync(resourcesRootDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const candidate = findExistingFile(join(resourcesRootDir, entry.name), ['index'])
      if (!candidate) continue
      const content = readFileSync(candidate, 'utf8')
      const detected = detectUntouchedResourceFacade(
        workspaceDir,
        candidate,
        content,
        removedResourcePkgs,
      )
      if (detected) {
        resourceFilesToDelete.push(candidate)
        resourceFacadeByPath.set(candidate, detected)
      }
    }
  }
  resourceFilesToDelete.sort()
  const deletedResourceSet = new Set(resourceFilesToDelete)
  const deletedResourceNames = new Set(
    [...resourceFacadeByPath.values()].map((info) => info.resourceName),
  )

  // Compute AST-cleaned `src/App/router.ts` for removed resource packages before blocker scanning.
  // If `router.ts` contains custom non-generated references to a removed resource, leave it intact
  // so it is properly reported as a `source-imported` blocker.
  let apiRouterNextContent: string | null = null
  let apiRouterEffectiveContent: string | null = null
  if (apiRouterPath && (deletedResourceNames.size > 0 || removedResourcePkgs.size > 0)) {
    const currentRouter = readFileSync(apiRouterPath, 'utf8')
    const prunedRouter = pruneApiRouter(currentRouter, deletedResourceNames, removedResourcePkgs)
    if (!prunedRouter.remainingRefs) {
      apiRouterEffectiveContent = prunedRouter.content
      if (prunedRouter.content !== currentRouter) {
        apiRouterNextContent = prunedRouter.content
      }
    }
  }

  // Compute sibling app resource client removals BEFORE scanning projected remaining source for
  // contract consumers so untouched, unimported generated app clients slated for deletion do not
  // falsely block removal of their resource's generated contract exports.
  let siblingAppLintPath: string | null = null
  let siblingAppLintNextContent: string | null = null
  let siblingAppResourceFilesToDelete: string[] = []
  const siblingAppDir =
    !isApp && basename(workspaceDir) === 'api' ? join(dirname(workspaceDir), 'app') : null
  if (!isApp && removedResourcePkgs.size > 0) {
    const projectRoot = basename(workspaceDir) === 'api' ? dirname(workspaceDir) : workspaceDir
    const siblingPlan = planResourceClientLintRemovalSync(projectRoot, 'app', [
      ...removedResourcePkgs,
    ])
    siblingAppLintPath = siblingPlan.configPath
    siblingAppLintNextContent = siblingPlan.nextConfigContent
    siblingAppResourceFilesToDelete = siblingPlan.filesToDelete
  }

  // Prune ONLY verified generated resource DTO re-exports inside owned markers of
  // `src/types/contracts.ts`, then scan projected remaining `api/` + sibling `app/` sources
  // (including transitive frontend type barrels like `app/src/types/api.d.ts`) for real consumers.
  const apiContractsPath = !isApp ? findExistingFile(join(srcDir, 'types'), ['contracts']) : null
  let apiContractsNextContent: string | null = null
  let apiContractsEffectiveContent: string | null = null
  let removedContractSymbolsByPkg = new Map<string, string[]>()
  if (apiContractsPath && removedResourcePkgs.size > 0) {
    const currentContracts = readFileSync(apiContractsPath, 'utf8')
    const prunedContracts = pruneResourceContracts(
      currentContracts,
      removedResourcePkgs,
      rawRegistry,
    )
    if (prunedContracts.changed) {
      apiContractsEffectiveContent = prunedContracts.content
      apiContractsNextContent = prunedContracts.content
      removedContractSymbolsByPkg = prunedContracts.removedSymbolsByPackage
    }
  }

  const contractConsumersByPkg =
    apiContractsPath && removedContractSymbolsByPkg.size > 0
      ? findContractSymbolConsumers(
          apiContractsPath,
          apiContractsEffectiveContent ?? readFileSync(apiContractsPath, 'utf8'),
          removedContractSymbolsByPkg,
          [
            {
              workspaceDir,
              srcDir,
              excludedFiles: new Set([...deletedBondSet, ...deletedResourceSet]),
              projectedOverrides: new Map(
                apiRouterPath && apiRouterEffectiveContent !== null
                  ? [[apiRouterPath, apiRouterEffectiveContent]]
                  : [],
              ),
            },
            ...(siblingAppDir && existsSync(join(siblingAppDir, 'src'))
              ? [
                  {
                    workspaceDir: siblingAppDir,
                    srcDir: join(siblingAppDir, 'src'),
                    excludedFiles: new Set(siblingAppResourceFilesToDelete),
                  },
                ]
              : []),
          ],
        )
      : new Map<string, Set<string>>()

  // Scan non-generated source files for remaining imports of removed packages (and candidate locales).
  const isGeneratedWiringFile = (filePath: string): boolean => {
    if (deletedBondSet.has(filePath)) return true
    if (deletedResourceSet.has(filePath)) return true
    if (filePath === bondsIndexPath || filePath === apiLocalesPath) return true
    const rel = relative(workspaceDir, filePath).split(sep).join('/')
    if (/^src\/locales\/packages(?:\.[^/]+)?\.[cm]?[jt]s$/i.test(rel)) return true
    if (/^src\/locales\/(?:types\.ts|catalogs\.d\.ts)$/i.test(rel)) return true
    return false
  }

  const allSourceFiles = collectSourceFiles(srcDir, false, true)
  const appSourceEntries = allSourceFiles
    .filter((filePath) => !isGeneratedWiringFile(filePath))
    .map((filePath) => {
      const isStyle = STYLE_EXTENSIONS.has(extname(filePath).toLowerCase())
      const rawContent =
        filePath === apiRouterPath && apiRouterEffectiveContent !== null
          ? apiRouterEffectiveContent
          : filePath === apiContractsPath && apiContractsEffectiveContent !== null
            ? apiContractsEffectiveContent
            : readFileSync(filePath, 'utf8')
      const cssPackages = isStyle
        ? extractCssPackageReferences(rawContent, {
            cssFilePath: filePath,
            workspaceDir,
            installedDeps: declaredSet,
          })
        : null
      return {
        filePath,
        relPath: relative(workspaceDir, filePath).split(sep).join('/'),
        // Strip comments so generated recipe/JSDoc comments naming a package do not falsely block removal.
        content: isStyle ? '' : stripCommentsPreservingLines(rawContent),
        cssPackages,
      }
    })
  const entryUsesPackage = (entry: (typeof appSourceEntries)[number], pkgName: string): boolean =>
    entry.cssPackages ? entry.cssPackages.has(pkgName) : fileImportsPackage(entry.content, pkgName)

  for (const pkg of requested) {
    const importers = new Set(
      appSourceEntries
        .filter((entry) => entryUsesPackage(entry, pkg))
        .map((entry) => entry.relPath),
    )
    // Flag genuine remaining consumers of contract symbols removed from `src/types/contracts.ts`
    // (including consumers importing via `app/src/types/api.d.ts` or other wildcard barrels).
    for (const consumerPath of contractConsumersByPkg.get(pkg) ?? []) {
      importers.add(relative(workspaceDir, consumerPath).split(sep).join('/'))
    }
    // Also flag non-generated source files that directly import a bond file slated for deletion.
    for (const [bondPath, touchedPkgs] of bondFileRemovedPackages) {
      if (!touchedPkgs.includes(pkg)) continue
      const stem = stripExtension(basename(bondPath))
      const bondImportRe = new RegExp(
        `(?:\\bfrom\\s*|\\bimport\\s*\\(\\s*|\\brequire\\s*\\(\\s*|\\bimport\\s+)['"][^'"]*(?:^|/)bonds/${escapeRegExp(stem)}(?:\\.[cm]?[jt]s)?['"]`,
      )
      for (const entry of appSourceEntries) {
        if (bondImportRe.test(entry.content)) importers.add(entry.relPath)
      }
    }
    // Also flag non-generated source files (other than cleanly pruned router.ts) importing a deleted resource facade.
    for (const info of resourceFacadeByPath.values()) {
      if (info.packageName !== pkg) continue
      const resourceImportRe = new RegExp(
        `(?:\\bfrom\\s*|\\bimport\\s*\\(\\s*|\\brequire\\s*\\(\\s*|\\bimport\\s+)['"][^'"]*(?:^|/)Resource/${escapeRegExp(info.resourceName)}(?:/index(?:\\.[cm]?[jt]s)?)?['"]`,
      )
      for (const entry of appSourceEntries) {
        if (resourceImportRe.test(entry.content)) importers.add(entry.relPath)
      }
    }
    if (importers.size > 0) {
      blockers.push({
        packageName: pkg,
        kind: 'source-imported',
        references: [...importers].sort(),
      })
    }
  }

  const companionLocales = declaredNames
    .filter(
      (name) =>
        !initialRemovedSet.has(name) &&
        localesBefore.has(name) &&
        !localesAfter.has(name) &&
        !appSourceEntries.some((entry) => entryUsesPackage(entry, name)),
    )
    .sort()

  const removedMoleculeSet = new Set([...requested, ...companionLocales])

  // Prune third-party deps brought ONLY by removed @molecule/* packages.
  const candidateThirdParty = new Set<string>()
  for (const pkg of removedMoleculeSet) {
    for (const dep of installedThirdPartyDeps(workspaceDir, pkg)) candidateThirdParty.add(dep)
    for (const dep of rawRegistry[pkg]?.runtimeDependencies ?? []) {
      if (!dep.startsWith('@molecule/')) candidateThirdParty.add(dep)
    }
  }

  const keptMoleculeNames = declaredNames.filter(
    (name) => name.startsWith('@molecule/') && !removedMoleculeSet.has(name),
  )
  const neededThirdParty = new Set<string>()
  for (const pkg of keptMoleculeNames) {
    for (const dep of installedThirdPartyDeps(workspaceDir, pkg)) neededThirdParty.add(dep)
    for (const dep of rawRegistry[pkg]?.runtimeDependencies ?? []) neededThirdParty.add(dep)
  }
  const scriptsText = Object.values(manifest.scripts ?? {}).join('\n')
  const orphanThirdParty = [...candidateThirdParty]
    .filter(
      (dep) =>
        declaredSet.has(dep) &&
        !neededThirdParty.has(dep) &&
        !scriptRunsPackage(scriptsText, dep) &&
        !appSourceEntries.some((entry) => entryUsesPackage(entry, dep)),
    )
    .sort()

  const allRemoved = [...requested, ...companionLocales, ...orphanThirdParty]

  // Compute AST-cleaned contents for `src/bonds/index.ts` and `src/bonds/locales.ts`.
  let bondsIndexNextContent: string | null = null
  if (bondsIndexPath) {
    const current = readFileSync(bondsIndexPath, 'utf8')
    const next = pruneBondsIndex(current, deletedBondStems, removedMoleculeSet)
    if (next !== current) bondsIndexNextContent = next
  }

  let apiLocalesNextContent: string | null = null
  if (apiLocalesPath) {
    const current = readFileSync(apiLocalesPath, 'utf8')
    const next = pruneApiLocalesFile(current, removedMoleculeSet)
    if (next !== current) apiLocalesNextContent = next
  }

  const appLocaleFilesToRefresh: string[] = []
  const removesAnyLocale = [...removedMoleculeSet].some((name) => isLocalePkg(name))
  if (isApp && removesAnyLocale) {
    const localesDir = join(srcDir, 'locales')
    if (existsSync(localesDir)) {
      for (const entry of readdirSync(localesDir, { withFileTypes: true })) {
        if (
          entry.isFile() &&
          /^(?:packages\.[^/]+\.[cm]?[jt]s|(?:catalogs|bond-keys\.generated)\.d\.ts)$/i.test(
            entry.name,
          )
        ) {
          appLocaleFilesToRefresh.push(join(localesDir, entry.name))
        }
      }
      appLocaleFilesToRefresh.sort()
    }
  }

  return {
    workspaceDir,
    isApp,
    requested,
    notInstalled,
    companionLocales,
    orphanThirdParty,
    allRemoved,
    bondFilesToDelete,
    resourceFilesToDelete,
    bondsIndexPath: bondsIndexNextContent !== null ? bondsIndexPath : null,
    bondsIndexNextContent,
    apiLocalesPath: apiLocalesNextContent !== null ? apiLocalesPath : null,
    apiLocalesNextContent,
    apiRouterPath: apiRouterNextContent !== null ? apiRouterPath : null,
    apiRouterNextContent,
    apiContractsPath: apiContractsNextContent !== null ? apiContractsPath : null,
    apiContractsNextContent,
    siblingAppLintPath,
    siblingAppLintNextContent,
    siblingAppResourceFilesToDelete,
    appLocaleFilesToRefresh,
    blockers,
  }
}

/**
 * Apply a {@link PackageRemovalPlan} to disk: update `package.json`, delete
 * generated bond files, prune `src/bonds/index.ts` & `src/bonds/locales.ts`,
 * and refresh app translation catalogs when applicable.
 */
export async function applyPackageRemoval(plan: PackageRemovalPlan): Promise<PackageRemovalResult> {
  const deletedFiles: string[] = []
  const modifiedFiles: string[] = []

  if (plan.allRemoved.length === 0) {
    return { workspaceDir: plan.workspaceDir, removedPackages: [], deletedFiles, modifiedFiles }
  }

  // 1. Update package.json
  const manifestPath = join(plan.workspaceDir, 'package.json')
  const raw = readFileSync(manifestPath, 'utf8')
  const indentMatch = /^([ \t]+)"/m.exec(raw)
  const indent = indentMatch ? indentMatch[1] : 2
  const manifest = JSON.parse(raw) as PackageManifest
  let manifestChanged = false
  for (const name of plan.allRemoved) {
    if (manifest.dependencies && name in manifest.dependencies) {
      delete manifest.dependencies[name]
      manifestChanged = true
    }
    if (manifest.devDependencies && name in manifest.devDependencies) {
      delete manifest.devDependencies[name]
      manifestChanged = true
    }
  }
  if (manifestChanged) {
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, indent)}\n`, 'utf8')
    modifiedFiles.push(manifestPath)
  }

  // 2. Update `src/bonds/index.ts`, `src/bonds/locales.ts`, and `src/App/router.ts`
  //    BEFORE deleting bond or resource facade files so a mid-way failure never leaves broken imports.
  if (plan.bondsIndexPath && plan.bondsIndexNextContent !== null) {
    writeFileSync(plan.bondsIndexPath, plan.bondsIndexNextContent, 'utf8')
    modifiedFiles.push(plan.bondsIndexPath)
  }
  if (plan.apiLocalesPath && plan.apiLocalesNextContent !== null) {
    writeFileSync(plan.apiLocalesPath, plan.apiLocalesNextContent, 'utf8')
    modifiedFiles.push(plan.apiLocalesPath)
  }
  if (plan.apiRouterPath && plan.apiRouterNextContent !== null) {
    writeFileSync(plan.apiRouterPath, plan.apiRouterNextContent, 'utf8')
    modifiedFiles.push(plan.apiRouterPath)
  }
  if (plan.apiContractsPath && plan.apiContractsNextContent !== null) {
    writeFileSync(plan.apiContractsPath, plan.apiContractsNextContent, 'utf8')
    modifiedFiles.push(plan.apiContractsPath)
  }

  // 3. Delete obsolete generated bond files and untouched generated resource facades
  for (const file of plan.bondFilesToDelete) {
    if (existsSync(file)) {
      rmSync(file, { force: true })
      deletedFiles.push(file)
    }
  }
  for (const file of plan.resourceFilesToDelete) {
    if (existsSync(file)) {
      rmSync(file, { force: true })
      deletedFiles.push(file)
      const parentDir = dirname(file)
      try {
        if (readdirSync(parentDir).length === 0) rmdirSync(parentDir)
      } catch (_error) {
        // Non-empty or already removed.
      }
    }
  }

  // 4. Prune stale `generatedResourceClients` in sibling `app/eslint.config.{js,mjs}`
  //    and delete untouched, unimported generated `app/src/resources/<file>.ts` files.
  const removedResources = plan.allRemoved.filter((name) =>
    name.startsWith('@molecule/api-resource-'),
  )
  if (!plan.isApp && removedResources.length > 0) {
    const projectRoot =
      basename(plan.workspaceDir) === 'api' ? dirname(plan.workspaceDir) : plan.workspaceDir
    const siblingResult = await removeResourceClientLint(projectRoot, 'app', removedResources)
    modifiedFiles.push(...siblingResult.modifiedFiles)
    deletedFiles.push(...siblingResult.deletedFiles)
  }

  // 5. Refresh app translation catalogs (`src/locales/packages.*.ts` & `catalogs.d.ts`)
  if (plan.isApp) {
    const removedSet = new Set(plan.allRemoved)
    try {
      await refreshAppTranslationCatalogs(plan.workspaceDir)
    } catch (_error) {
      // Fallback when node_modules is missing (e.g. `--no-install` before install):
      // prune removed locale imports and spreads directly from `src/locales/packages.*.ts`.
      const localesDir = join(plan.workspaceDir, 'src', 'locales')
      if (existsSync(localesDir)) {
        for (const entry of readdirSync(localesDir, { withFileTypes: true })) {
          if (!entry.isFile() || !/^packages\.[^/]+\.[cm]?[jt]s$/i.test(entry.name)) continue
          const full = join(localesDir, entry.name)
          const current = readFileSync(full, 'utf8')
          const next = pruneAppPackageLocalesFile(current, removedSet)
          if (next !== current) {
            writeFileSync(full, next, 'utf8')
            modifiedFiles.push(full)
          }
        }
      }
    }
  }

  return {
    workspaceDir: plan.workspaceDir,
    removedPackages: plan.allRemoved,
    deletedFiles,
    modifiedFiles,
  }
}
