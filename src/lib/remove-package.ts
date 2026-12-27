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

import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, relative, sep } from 'node:path'

import { ts } from 'ts-morph'

import { resolveLocalePackages } from './features.js'
import { refreshAppTranslationCatalogs } from './injector.js'
import { getRawRegistry, loadRegistry } from './registry.js'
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
  /** Whether `src/bonds/index.*` will be updated. */
  bondsIndexPath: string | null
  bondsIndexNextContent: string | null
  /** Whether `src/bonds/locales.*` will be updated. */
  apiLocalesPath: string | null
  apiLocalesNextContent: string | null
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

function collectSourceFiles(dir: string, stopAtNestedManifest = false): string[] {
  if (!existsSync(dir)) return []
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        const subDir = join(dir, entry.name)
        if (stopAtNestedManifest && existsSync(join(subDir, 'package.json'))) continue
        files.push(...collectSourceFiles(subDir, stopAtNestedManifest))
      }
    } else if (SOURCE_EXTENSIONS.has(extname(entry.name))) {
      files.push(join(dir, entry.name))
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

/**
 * Finds installed runtime `@molecule/*` packages in a workspace that are never
 * imported anywhere in that workspace (directly or as a peer/core implied by an
 * imported package). Locales, infrastructure/framework packages, test/e2e/vite
 * tooling, unregistered packages, and workspaces using a `*-bonds-default`
 * bundle are excluded so only genuinely removable dependencies are returned.
 *
 * @param workspaceDir - Workspace directory containing `package.json`.
 * @param rawRegistry - Optional raw registry (defaults to {@link getRawRegistry}).
 * @returns Sorted list of unused `@molecule/*` runtime dependency names.
 */
export function findUnusedMoleculePackages(
  workspaceDir: string,
  rawRegistry: Registry = getRawRegistry(),
): string[] {
  const manifestPath = join(workspaceDir, 'package.json')
  if (!existsSync(manifestPath)) return []
  let manifest: PackageManifest
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PackageManifest
  } catch (_error) {
    // Malformed package.json cannot be safely analyzed for unused packages.
    return []
  }

  const runtimeDeps = new Set(Object.keys(manifest.dependencies ?? {}))
  const allDeps = new Set([...runtimeDeps, ...Object.keys(manifest.devDependencies ?? {})])
  if ([...allDeps].some((d) => /^@molecule\/(?:app|api)-bonds-default\b/.test(d))) {
    return []
  }

  const allWorkspaceCode = collectSourceFiles(workspaceDir, true)
  const importedMolecules = new Set<string>()
  for (const file of allWorkspaceCode) {
    const stripped = stripCommentsPreservingLines(readFileSync(file, 'utf8'))
    for (const pkg of importedMoleculePackages(stripped)) {
      importedMolecules.add(pkg)
    }
  }

  const impliedUsed = new Set(importedMolecules)
  if (allDeps.has('@molecule/app-vite-config-default')) {
    impliedUsed.add('@molecule/app-pwa-default')
    impliedUsed.add('@molecule/app-version')
    impliedUsed.add('@molecule/app-service-worker-default')
  }
  const queue = [...impliedUsed]
  while (queue.length > 0) {
    const current = queue.pop()!
    const meta = rawRegistry.packages[current]
    if (!meta) continue
    for (const peer of meta.moleculePeers ?? []) {
      if (!impliedUsed.has(peer)) {
        impliedUsed.add(peer)
        queue.push(peer)
      }
    }
    if (meta.implements && !impliedUsed.has(meta.implements)) {
      impliedUsed.add(meta.implements)
      queue.push(meta.implements)
    }
  }

  return [...runtimeDeps]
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

  // Scan non-generated source files for remaining imports of removed packages (and candidate locales).
  const isGeneratedWiringFile = (filePath: string): boolean => {
    if (deletedBondSet.has(filePath)) return true
    if (filePath === bondsIndexPath || filePath === apiLocalesPath) return true
    const rel = relative(workspaceDir, filePath).split(sep).join('/')
    if (/^src\/locales\/packages(?:\.[^/]+)?\.[cm]?[jt]s$/i.test(rel)) return true
    if (/^src\/locales\/(?:types\.ts|catalogs\.d\.ts)$/i.test(rel)) return true
    return false
  }

  const allSourceFiles = collectSourceFiles(srcDir)
  const appSourceEntries = allSourceFiles
    .filter((filePath) => !isGeneratedWiringFile(filePath))
    .map((filePath) => ({
      filePath,
      relPath: relative(workspaceDir, filePath).split(sep).join('/'),
      // Strip comments so generated recipe/JSDoc comments naming a package do not falsely block removal.
      content: stripCommentsPreservingLines(readFileSync(filePath, 'utf8')),
    }))

  for (const pkg of requested) {
    const importers = new Set(
      appSourceEntries
        .filter((entry) => fileImportsPackage(entry.content, pkg))
        .map((entry) => entry.relPath),
    )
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
        !appSourceEntries.some((entry) => fileImportsPackage(entry.content, name)),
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
        !appSourceEntries.some((entry) => fileImportsPackage(entry.content, dep)),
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
    bondsIndexPath: bondsIndexNextContent !== null ? bondsIndexPath : null,
    bondsIndexNextContent,
    apiLocalesPath: apiLocalesNextContent !== null ? apiLocalesPath : null,
    apiLocalesNextContent,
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

  // 2. Update `src/bonds/index.ts` and `src/bonds/locales.ts` BEFORE deleting bond files
  //    so a mid-way failure never leaves broken imports behind.
  if (plan.bondsIndexPath && plan.bondsIndexNextContent !== null) {
    writeFileSync(plan.bondsIndexPath, plan.bondsIndexNextContent, 'utf8')
    modifiedFiles.push(plan.bondsIndexPath)
  }
  if (plan.apiLocalesPath && plan.apiLocalesNextContent !== null) {
    writeFileSync(plan.apiLocalesPath, plan.apiLocalesNextContent, 'utf8')
    modifiedFiles.push(plan.apiLocalesPath)
  }

  // 3. Delete obsolete generated bond files
  for (const file of plan.bondFilesToDelete) {
    if (existsSync(file)) {
      rmSync(file, { force: true })
      deletedFiles.push(file)
    }
  }

  // 4. Refresh app translation catalogs (`src/locales/packages.*.ts` & `catalogs.d.ts`)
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
