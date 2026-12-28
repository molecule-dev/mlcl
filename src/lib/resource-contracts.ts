/**
 * Shared generation, verification, pruning, and consumer analysis for
 * `api/src/types/contracts.ts` generated resource DTO re-exports.
 *
 * Keeps `mlcl inject`, `mlcl create`, and `mlcl remove` on one canonical contract
 * model so generated resource contracts are derived from registry metadata and
 * cleanly reversible without false blockers or broken consumer imports.
 *
 * @module
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'

import { ts } from 'ts-morph'

import type { RegistryEntry } from './schema.js'

/** Opening marker owning mlcl-generated resource type re-exports in `api/src/types/contracts.ts`. */
export const RESOURCE_CONTRACTS_MARKER_START = '// BEGIN MOLECULE RESOURCE CONTRACTS'

/** Closing marker owning mlcl-generated resource type re-exports in `api/src/types/contracts.ts`. */
export const RESOURCE_CONTRACTS_MARKER_END = '// END MOLECULE RESOURCE CONTRACTS'

/** Built-in contract symbols declared locally in the scaffolded `api/src/types/contracts.ts`. */
export const BASE_RESOURCE_CONTRACT_NAMES: ReadonlySet<string> = new Set([
  'PublicAuthor',
  'AuthUser',
  'AuthResponse',
  'PaginatedResponse',
  'ApiErrorResponse',
])

const INTERNAL_OR_SERVER_TYPE_SUFFIX_RE =
  /(?:Row|Error|HandlerOptions|RequestHandlerMap|HandlerResource|AccessCheck|AccessContext|AccessError|Middleware|Authorizer|Resolver|Hooks|Service|ServiceOptions|Config|OwnershipContext|HashVersion|SessionContext|LimitsConfig|PolicyOptions)$/

const INTERNAL_OR_SERVER_TYPE_EXACT = new Set([
  'Resource',
  'Props',
  'CreateProps',
  'UpdateProps',
  'SecretProps',
  'CreateSecretProps',
  'CreateOAuthProps',
  'UpdatePasswordSecretProps',
  'UpdatePlanProps',
  'VerifyTwoFactorProps',
  'VerifyTwoFactorSecretProps',
  'AuthenticatedUser',
  'InventorySession',
])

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

const SKIPPED_SCAN_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '.git', '.vite'])

function isPublicDtoTypeName(name: string): boolean {
  if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) return false
  if (/^[A-Z0-9_]+$/.test(name)) return false
  if (INTERNAL_OR_SERVER_TYPE_SUFFIX_RE.test(name) || INTERNAL_OR_SERVER_TYPE_EXACT.has(name)) {
    return false
  }
  return true
}

/**
 * Derive public DTO type names exported by a single `@molecule/api-resource-*` package
 * purely from its registry metadata (`responseRecord`, scanned `declarations`, and `exports`).
 */
export function derivePackageContractTypes(
  pkgName: string,
  entry: RegistryEntry | undefined,
): string[] {
  if (!pkgName.startsWith('@molecule/api-resource-') || !entry) return []
  // Auth/session resources without a domain `responseRecord` (e.g. user/device) are already
  // represented by `PublicAuthor`, `AuthUser`, and `AuthResponse` in `contracts.ts`.
  if (entry.category === 'auth' && !entry.responseRecord) return []

  const exportsList = entry.exports ?? []
  if (exportsList.length === 0) return []
  const exportedSet = new Set(exportsList)
  const decls = entry.declarations ?? {}

  const typeDecls = new Set<string>()
  const valueDecls = new Set<string>()
  for (const [name, text] of Object.entries(decls)) {
    const trimmed = text.trim()
    if (/^(?:export\s+)?(?:interface|type)\s+/.test(trimmed)) {
      typeDecls.add(name)
    } else {
      valueDecls.add(name)
    }
  }

  const selected = new Set<string>()
  const primaryRecordName = entry.responseRecord?.name
  if (
    primaryRecordName &&
    exportedSet.has(primaryRecordName) &&
    isPublicDtoTypeName(primaryRecordName)
  ) {
    selected.add(primaryRecordName)
  }

  if (typeDecls.size > 0) {
    for (const name of typeDecls) {
      if (exportedSet.has(name) && isPublicDtoTypeName(name)) {
        selected.add(name)
      }
    }
    // Include exported public DTO types referenced by included type declarations or service signatures.
    for (const [name, text] of Object.entries(decls)) {
      if (typeDecls.has(name) && !selected.has(name)) continue
      for (const match of text.matchAll(/\b([A-Z][A-Za-z0-9]+)\b/g)) {
        const ref = match[1]!
        if (exportedSet.has(ref) && !valueDecls.has(ref) && isPublicDtoTypeName(ref)) {
          selected.add(ref)
        }
      }
    }
  } else {
    for (const exp of exportsList) {
      if (!valueDecls.has(exp) && isPublicDtoTypeName(exp)) {
        selected.add(exp)
      }
    }
  }

  return [...selected].sort()
}

/** One generated `export type { ... } from '@molecule/api-resource-*'` line. */
export interface GeneratedResourceContractExport {
  packageName: string
  typeNames: string[]
  line: string
}

/**
 * Compute deterministic, collision-free generated type re-export lines for a set of
 * `@molecule/api-resource-*` packages. Symbols declared locally in `contracts.ts` are
 * never shadowed, and when two resources export the same symbol name, the resource whose
 * `responseRecord.name` matches owns it (otherwise the alphabetically first package).
 */
export function buildResourceContractExports(
  pkgNames: readonly string[],
  rawRegistry: Readonly<Record<string, RegistryEntry>>,
  reservedNames: ReadonlySet<string> = BASE_RESOURCE_CONTRACT_NAMES,
): GeneratedResourceContractExport[] {
  const uniqueResourcePkgs = [
    ...new Set(pkgNames.filter((pkg) => pkg.startsWith('@molecule/api-resource-'))),
  ].sort()

  const rawByPkg = new Map<string, string[]>()
  const primaryOwner = new Map<string, string>()
  for (const pkgName of uniqueResourcePkgs) {
    const entry = rawRegistry[pkgName]
    const derived = derivePackageContractTypes(pkgName, entry).filter(
      (name) => !reservedNames.has(name),
    )
    if (derived.length === 0) continue
    rawByPkg.set(pkgName, derived)
    const recName = entry?.responseRecord?.name
    if (recName && derived.includes(recName) && !primaryOwner.has(recName)) {
      primaryOwner.set(recName, pkgName)
    }
  }

  const claimed = new Set<string>(reservedNames)
  const result: GeneratedResourceContractExport[] = []
  for (const pkgName of uniqueResourcePkgs) {
    const derived = rawByPkg.get(pkgName)
    if (!derived) continue
    const kept: string[] = []
    for (const typeName of derived) {
      const owner = primaryOwner.get(typeName)
      if (owner && owner !== pkgName) continue
      if (claimed.has(typeName)) continue
      claimed.add(typeName)
      kept.push(typeName)
    }
    if (kept.length > 0) {
      kept.sort()
      result.push({
        packageName: pkgName,
        typeNames: kept,
        line: `export type { ${kept.join(', ')} } from '${pkgName}'`,
      })
    }
  }
  return result
}

/** Render the marker-delimited managed resource contracts block. */
export function renderResourceContractsBlock(
  exportsList: readonly Pick<GeneratedResourceContractExport, 'line'>[],
): string {
  return [
    RESOURCE_CONTRACTS_MARKER_START,
    ...exportsList.map((entry) => entry.line),
    RESOURCE_CONTRACTS_MARKER_END,
  ].join('\n')
}

/** Render a fresh `api/src/types/contracts.ts` file with optional resource DTO re-exports. */
export function renderBaseResourceContracts(
  pkgNames: readonly string[] = [],
  rawRegistry: Readonly<Record<string, RegistryEntry>> = {},
): string {
  const generatedExports =
    pkgNames.length > 0 ? buildResourceContractExports(pkgNames, rawRegistry) : []
  const resourceBlock = renderResourceContractsBlock(generatedExports)
  return [
    '/** Shared API contracts, re-exported by app/src/types/api.d.ts. */',
    '',
    resourceBlock,
    '',
    'export interface PublicAuthor {',
    '  id: string',
    '  username: string | null',
    '  name: string | null',
    '  bio: string | null',
    '  avatar: string | null',
    '}',
    '',
    'export interface AuthUser extends PublicAuthor {',
    '  email?: string | null',
    '}',
    '',
    'export interface AuthResponse {',
    '  props?: AuthUser',
    '  user?: AuthUser',
    '  accessToken?: string',
    '}',
    '',
    'export interface PaginatedResponse<T> {',
    '  data: T[]',
    '  total: number',
    '  limit: number',
    '  offset: number',
    '}',
    '',
    'export interface ApiErrorResponse {',
    '  error: string',
    '  errorKey?: string',
    '}',
    '',
  ].join('\n')
}

/** One parsed statement inside the managed resource contracts marker block. */
export interface ManagedContractStatement {
  /** Statement start offset relative to `innerText`. */
  start: number
  /** Statement end offset relative to `innerText`. */
  end: number
  /** String literal module specifier, or null if not an export-from declaration. */
  packageName: string | null
  /** True when `export type { ... } from '...'` with no aliases and no star export. */
  isPlainTypeNamedReExport: boolean
  /** Exported specifiers on this statement (`imported` is original name, `local` is exported name). */
  specifiers: Array<{ imported: string; local: string }>
  /** True when the statement matches a verified mlcl-generated DTO export for its package. */
  isVerifiedGenerated: boolean
}

/** Result of parsing the owned marker region of `api/src/types/contracts.ts`. */
export type ManagedContractsBlockResult =
  | { kind: 'missing' }
  | { kind: 'malformed'; reason: string }
  | {
      kind: 'valid'
      /** Character offset of the start marker line in `source`. */
      blockStart: number
      /** Character offset immediately after the end marker text (excluding trailing newline). */
      blockEnd: number
      /** Text strictly between the start marker line and end marker line. */
      innerText: string
      /** All top-level statements inside the marker block. */
      statements: ManagedContractStatement[]
      /** True only when the marker block contains solely plain generated re-export statements and no user comments/code. */
      isPureGeneratedBlock: boolean
    }

interface MarkerLineMatch {
  lineStart: number
  lineEnd: number
  textEnd: number
}

function findStandaloneMarkerLines(source: string, marker: string): MarkerLineMatch[] {
  const matches: MarkerLineMatch[] = []
  let offset = 0
  while (offset <= source.length) {
    const nl = source.indexOf('\n', offset)
    const lineEnd = nl === -1 ? source.length : nl + 1
    const rawLine = source.slice(offset, nl === -1 ? source.length : nl)
    const lineNoCr = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine
    if (lineNoCr.trim() === marker) {
      matches.push({
        lineStart: offset,
        lineEnd,
        textEnd: offset + lineNoCr.length,
      })
    }
    if (nl === -1) break
    offset = lineEnd
  }
  return matches
}

function hasCommentsInInnerText(innerText: string): boolean {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    ts.LanguageVariant.Standard,
    innerText,
  )
  let token = scanner.scan()
  while (token !== ts.SyntaxKind.EndOfFileToken) {
    if (
      token === ts.SyntaxKind.SingleLineCommentTrivia ||
      token === ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      return true
    }
    token = scanner.scan()
  }
  return false
}

function isMarkerInsideTopLevelTrivia(source: string, offset: number): boolean {
  const sf = ts.createSourceFile('contracts.ts', source, ts.ScriptTarget.Latest, true)
  for (const stmt of sf.statements) {
    const stmtStart = stmt.getStart(sf)
    if (offset >= stmtStart && offset < stmt.end) {
      return false
    }
  }
  return true
}

function parseSourceDiagnosticsCount(sf: ts.SourceFile): number {
  const withDiag = sf as ts.SourceFile & { parseDiagnostics?: readonly unknown[] }
  return Array.isArray(withDiag.parseDiagnostics) ? withDiag.parseDiagnostics.length : 0
}

/**
 * Parse and validate the `// BEGIN MOLECULE RESOURCE CONTRACTS` .. `// END MOLECULE RESOURCE CONTRACTS`
 * managed region of `api/src/types/contracts.ts`.
 */
export function parseManagedResourceContractsBlock(
  source: string,
  rawRegistry: Readonly<Record<string, RegistryEntry>> = {},
): ManagedContractsBlockResult {
  const startMatches = findStandaloneMarkerLines(source, RESOURCE_CONTRACTS_MARKER_START)
  const endMatches = findStandaloneMarkerLines(source, RESOURCE_CONTRACTS_MARKER_END)

  const hasRawStart = source.includes(RESOURCE_CONTRACTS_MARKER_START)
  const hasRawEnd = source.includes(RESOURCE_CONTRACTS_MARKER_END)

  if (!hasRawStart && !hasRawEnd) {
    return { kind: 'missing' }
  }
  if (startMatches.length !== 1 || endMatches.length !== 1) {
    return {
      kind: 'malformed',
      reason: 'Expected exactly one standalone start marker and one standalone end marker.',
    }
  }
  const startMarker = startMatches[0]!
  const endMarker = endMatches[0]!
  if (endMarker.lineStart < startMarker.lineEnd) {
    return { kind: 'malformed', reason: 'End marker appears before start marker.' }
  }
  if (
    !isMarkerInsideTopLevelTrivia(source, startMarker.lineStart) ||
    !isMarkerInsideTopLevelTrivia(source, endMarker.lineStart)
  ) {
    return {
      kind: 'malformed',
      reason: 'Contract markers are nested inside a declaration or expression.',
    }
  }

  const innerText = source.slice(startMarker.lineEnd, endMarker.lineStart)
  const innerSf = ts.createSourceFile('contracts.inner.ts', innerText, ts.ScriptTarget.Latest, true)
  if (parseSourceDiagnosticsCount(innerSf) > 0) {
    return {
      kind: 'malformed',
      reason: 'Managed resource contracts block has TypeScript syntax errors.',
    }
  }

  const hasInnerComments = hasCommentsInInnerText(innerText)
  const statements: ManagedContractStatement[] = []
  let allPlainResourceTypeExports = !hasInnerComments

  for (const stmt of innerSf.statements) {
    if (
      ts.isExportDeclaration(stmt) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      const pkgName = stmt.moduleSpecifier.text
      const isNamed = Boolean(stmt.exportClause && ts.isNamedExports(stmt.exportClause))
      const specifiers: Array<{ imported: string; local: string }> = []
      let hasAlias = false
      let hasElementTypeOnly = false
      if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          if (el.propertyName !== undefined) hasAlias = true
          if (el.isTypeOnly) hasElementTypeOnly = true
          specifiers.push({
            imported: (el.propertyName ?? el.name).text,
            local: el.name.text,
          })
        }
      }
      const isPlainTypeNamedReExport =
        stmt.isTypeOnly && isNamed && specifiers.length > 0 && !hasAlias && !hasElementTypeOnly

      const allowed = new Set(derivePackageContractTypes(pkgName, rawRegistry[pkgName]))
      const uniqueLocals = new Set(specifiers.map((s) => s.local))
      const isVerifiedGenerated =
        isPlainTypeNamedReExport &&
        pkgName.startsWith('@molecule/api-resource-') &&
        allowed.size > 0 &&
        uniqueLocals.size === specifiers.length &&
        specifiers.every((s) => allowed.has(s.imported))

      if (!isPlainTypeNamedReExport || !pkgName.startsWith('@molecule/api-resource-')) {
        allPlainResourceTypeExports = false
      }
      statements.push({
        start: stmt.getStart(innerSf),
        end: stmt.end,
        packageName: pkgName,
        isPlainTypeNamedReExport,
        specifiers,
        isVerifiedGenerated,
      })
    } else {
      allPlainResourceTypeExports = false
      statements.push({
        start: stmt.getStart(innerSf),
        end: stmt.end,
        packageName: null,
        isPlainTypeNamedReExport: false,
        specifiers: [],
        isVerifiedGenerated: false,
      })
    }
  }

  return {
    kind: 'valid',
    blockStart: startMarker.lineStart,
    blockEnd: endMarker.textEnd,
    innerText,
    statements,
    isPureGeneratedBlock: allPlainResourceTypeExports,
  }
}

/** Collect all exported symbol names declared in a TypeScript file. */
export function collectExportedSymbolNames(source: string): Set<string> {
  const sf = ts.createSourceFile('contracts.ts', source, ts.ScriptTarget.Latest, true)
  const names = new Set<string>()
  const hasExportModifier = (node: ts.Node): boolean =>
    ts.canHaveModifiers(node) &&
    Boolean(ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))

  const collectBinding = (binding: ts.BindingName): void => {
    if (ts.isIdentifier(binding)) {
      names.add(binding.text)
    } else {
      for (const el of binding.elements) {
        if (ts.isBindingElement(el)) collectBinding(el.name)
      }
    }
  }

  for (const stmt of sf.statements) {
    if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
      for (const el of stmt.exportClause.elements) {
        names.add(el.name.text)
      }
      continue
    }
    if (!hasExportModifier(stmt)) continue
    if (
      (ts.isInterfaceDeclaration(stmt) ||
        ts.isTypeAliasDeclaration(stmt) ||
        ts.isClassDeclaration(stmt) ||
        ts.isEnumDeclaration(stmt) ||
        ts.isFunctionDeclaration(stmt)) &&
      stmt.name
    ) {
      names.add(stmt.name.text)
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        collectBinding(decl.name)
      }
    }
  }
  return names
}

/**
 * Update an existing `api/src/types/contracts.ts` file's managed marker block for `pkgNames`.
 * Returns the updated file contents, or `null` when unchanged or when markers are missing,
 * malformed, or contain user edits.
 */
export function updateResourceContractsContent(
  existingSource: string,
  pkgNames: readonly string[],
  rawRegistry: Readonly<Record<string, RegistryEntry>>,
): string | null {
  if (!existingSource) {
    return renderBaseResourceContracts(pkgNames, rawRegistry)
  }
  const parsed = parseManagedResourceContractsBlock(existingSource, rawRegistry)
  if (parsed.kind !== 'valid' || !parsed.isPureGeneratedBlock) {
    return null
  }
  const outsideSource =
    existingSource.slice(0, parsed.blockStart) + '\n' + existingSource.slice(parsed.blockEnd)
  const reservedOutside = collectExportedSymbolNames(outsideSource)
  const generatedExports = buildResourceContractExports(pkgNames, rawRegistry, reservedOutside)
  const nextBlock = renderResourceContractsBlock(generatedExports)
  const updated =
    existingSource.slice(0, parsed.blockStart) + nextBlock + existingSource.slice(parsed.blockEnd)
  return updated !== existingSource ? updated : null
}

/** Result of pruning verified generated exports for removed resource packages from `contracts.ts`. */
export interface PruneResourceContractsResult {
  content: string
  changed: boolean
  status: 'pruned' | 'unchanged' | 'missing' | 'malformed' | 'user-edited'
  /** Removed packages whose generated contract statements were cleanly pruned. */
  prunedPackages: string[]
  /** Exported type names removed from `contracts.ts` per pruned package (excluding names still exported elsewhere in `contracts.ts`). */
  removedSymbolsByPackage: Map<string, string[]>
}

/**
 * Prune ONLY verified mlcl-generated `export type { ... } from '@molecule/api-resource-*'`
 * statements inside a valid, unedited managed marker block in `api/src/types/contracts.ts`.
 *
 * Refuses to mutate malformed markers, user-edited blocks, aliased re-exports, custom
 * non-DTO exports, or any export outside the owned markers.
 */
export function pruneResourceContracts(
  source: string,
  removedPackages: ReadonlySet<string>,
  rawRegistry: Readonly<Record<string, RegistryEntry>>,
): PruneResourceContractsResult {
  if (removedPackages.size === 0) {
    return {
      content: source,
      changed: false,
      status: 'unchanged',
      prunedPackages: [],
      removedSymbolsByPackage: new Map(),
    }
  }

  const parsed = parseManagedResourceContractsBlock(source, rawRegistry)
  if (parsed.kind === 'missing' || parsed.kind === 'malformed') {
    return {
      content: source,
      changed: false,
      status: parsed.kind,
      prunedPackages: [],
      removedSymbolsByPackage: new Map(),
    }
  }
  if (!parsed.isPureGeneratedBlock) {
    return {
      content: source,
      changed: false,
      status: 'user-edited',
      prunedPackages: [],
      removedSymbolsByPackage: new Map(),
    }
  }

  // Group statements inside the managed block by removed package to verify every statement for a package.
  const stmtsByRemovedPkg = new Map<string, ManagedContractStatement[]>()
  for (const stmt of parsed.statements) {
    if (stmt.packageName && removedPackages.has(stmt.packageName)) {
      const list = stmtsByRemovedPkg.get(stmt.packageName) ?? []
      list.push(stmt)
      stmtsByRemovedPkg.set(stmt.packageName, list)
    }
  }

  if (stmtsByRemovedPkg.size === 0) {
    return {
      content: source,
      changed: false,
      status: 'unchanged',
      prunedPackages: [],
      removedSymbolsByPackage: new Map(),
    }
  }

  const prunablePackages = new Set<string>()
  for (const [pkgName, stmts] of stmtsByRemovedPkg) {
    if (stmts.every((stmt) => stmt.isVerifiedGenerated)) {
      prunablePackages.add(pkgName)
    }
  }

  if (prunablePackages.size === 0) {
    return {
      content: source,
      changed: false,
      status: 'user-edited',
      prunedPackages: [],
      removedSymbolsByPackage: new Map(),
    }
  }

  const keptLines: string[] = []
  const rawRemovedByPkg = new Map<string, Set<string>>()
  for (const stmt of parsed.statements) {
    if (stmt.packageName && prunablePackages.has(stmt.packageName)) {
      const set = rawRemovedByPkg.get(stmt.packageName) ?? new Set<string>()
      for (const spec of stmt.specifiers) set.add(spec.local)
      rawRemovedByPkg.set(stmt.packageName, set)
      continue
    }
    keptLines.push(parsed.innerText.slice(stmt.start, stmt.end).trim())
  }

  const nextBlock = [
    RESOURCE_CONTRACTS_MARKER_START,
    ...keptLines,
    RESOURCE_CONTRACTS_MARKER_END,
  ].join('\n')
  const nextContent = source.slice(0, parsed.blockStart) + nextBlock + source.slice(parsed.blockEnd)

  const remainingExports = collectExportedSymbolNames(nextContent)
  const removedSymbolsByPackage = new Map<string, string[]>()
  for (const pkgName of [...prunablePackages].sort()) {
    const syms = [...(rawRemovedByPkg.get(pkgName) ?? [])]
      .filter((sym) => !remainingExports.has(sym))
      .sort()
    removedSymbolsByPackage.set(pkgName, syms)
  }

  return {
    content: nextContent,
    changed: nextContent !== source,
    status: nextContent !== source ? 'pruned' : 'unchanged',
    prunedPackages: [...prunablePackages].sort(),
    removedSymbolsByPackage,
  }
}

/**
 * Extract only the non-generated `@molecule/*` package imports from `api/src/types/contracts.ts`
 * so `--unused` detection ignores untouched generated resource contract re-exports while
 * preserving custom/aliased/outside-marker imports.
 */
export function nonGeneratedContractsSource(
  source: string,
  rawRegistry: Readonly<Record<string, RegistryEntry>>,
): string {
  const parsed = parseManagedResourceContractsBlock(source, rawRegistry)
  if (parsed.kind !== 'valid' || !parsed.isPureGeneratedBlock) {
    return source
  }
  const keptLines: string[] = []
  for (const stmt of parsed.statements) {
    if (stmt.isVerifiedGenerated) continue
    keptLines.push(parsed.innerText.slice(stmt.start, stmt.end).trim())
  }
  const nextBlock = [
    RESOURCE_CONTRACTS_MARKER_START,
    ...keptLines,
    RESOURCE_CONTRACTS_MARKER_END,
  ].join('\n')
  return source.slice(0, parsed.blockStart) + nextBlock + source.slice(parsed.blockEnd)
}

function collectFilesRecursive(dir: string): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIPPED_SCAN_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
      out.push(...collectFilesRecursive(join(dir, entry.name)))
    } else if (SOURCE_EXTENSIONS.has(extname(entry.name))) {
      out.push(resolve(dir, entry.name))
    }
  }
  return out
}

function stripModuleExt(filePath: string): string {
  return filePath.replace(/\.d\.(?:[cm]?ts)$/i, '').replace(/\.(?:[cm]?[jt]sx?)$/i, '')
}

function extractSfcScripts(source: string): Array<{ code: string; kind: ts.ScriptKind }> {
  const blocks: Array<{ code: string; kind: ts.ScriptKind }> = []
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi
  let match = re.exec(source)
  while (match) {
    const attrs = match[1] ?? ''
    const body = match[2] ?? ''
    const langMatch = /\blang\s*=\s*['"]([^'"]+)['"]/i.exec(attrs)
    const lang = (langMatch?.[1] ?? '').toLowerCase()
    const kind =
      lang === 'tsx'
        ? ts.ScriptKind.TSX
        : lang === 'jsx'
          ? ts.ScriptKind.JSX
          : lang === 'js'
            ? ts.ScriptKind.JS
            : ts.ScriptKind.TS
    blocks.push({ code: body, kind })
    match = re.exec(source)
  }
  return blocks
}

function resolveRelativeTarget(
  fromFile: string,
  specifier: string,
  srcDir: string,
  byStem: ReadonlyMap<string, string[]>,
): string[] {
  const clean = specifier.split(/[?#]/, 1)[0] ?? ''
  if (!clean) return []
  let base: string
  if (clean.startsWith('.')) {
    base = stripModuleExt(resolve(dirname(fromFile), clean))
  } else if (clean.startsWith('@/') || clean.startsWith('~/')) {
    base = stripModuleExt(resolve(srcDir, clean.slice(2)))
  } else {
    return []
  }
  const direct = byStem.get(base) ?? []
  const index = byStem.get(join(base, 'index')) ?? []
  return [...new Set([...direct, ...index])]
}

function fileUsesNamespaceMember(
  sf: ts.SourceFile,
  namespaceName: string,
  targetSymbols: ReadonlySet<string>,
): boolean {
  let matched = false
  const visit = (node: ts.Node): void => {
    if (matched) return
    if (
      ts.isQualifiedName(node) &&
      ts.isIdentifier(node.left) &&
      node.left.text === namespaceName &&
      targetSymbols.has(node.right.text)
    ) {
      matched = true
      return
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === namespaceName &&
      targetSymbols.has(node.name.text)
    ) {
      matched = true
      return
    }
    if (
      ts.isIndexedAccessTypeNode(node) &&
      ts.isTypeReferenceNode(node.objectType) &&
      ts.isIdentifier(node.objectType.typeName) &&
      node.objectType.typeName.text === namespaceName &&
      ts.isLiteralTypeNode(node.indexType) &&
      ts.isStringLiteral(node.indexType.literal) &&
      targetSymbols.has(node.indexType.literal.text)
    ) {
      matched = true
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return matched
}

/** One workspace source tree to include in contract consumer scanning. */
export interface ContractScanRoot {
  /** Workspace root (e.g. `api/` or `app/`). */
  workspaceDir: string
  /** Source directory to scan (typically `<workspaceDir>/src`). */
  srcDir: string
  /** Files slated for deletion that must be excluded from projected remaining source. */
  excludedFiles?: ReadonlySet<string>
  /** Projected replacement contents for files modified in the removal plan. */
  projectedOverrides?: ReadonlyMap<string, string>
}

/**
 * Scan projected remaining source files across `api/` and sibling `app/` for genuine
 * consumers of removed contract symbols, following direct imports, explicit re-exports,
 * aliased imports, namespace member accesses, `import('...').Type`, and transitive
 * wildcard barrels (including `app/src/types/api.d.ts`).
 *
 * Returns a map from package name to absolute file paths consuming its removed symbols.
 */
export function findContractSymbolConsumers(
  contractsPath: string,
  projectedContractsContent: string,
  removedSymbolsByPackage: ReadonlyMap<string, readonly string[]>,
  scanRoots: readonly ContractScanRoot[],
): Map<string, Set<string>> {
  const consumersByPackage = new Map<string, Set<string>>()
  const symbolToPackages = new Map<string, string[]>()
  for (const [pkg, symbols] of removedSymbolsByPackage) {
    for (const sym of symbols) {
      const list = symbolToPackages.get(sym) ?? []
      list.push(pkg)
      symbolToPackages.set(sym, list)
    }
  }
  if (symbolToPackages.size === 0) return consumersByPackage
  const allRemovedSymbols = new Set(symbolToPackages.keys())

  const absContractsPath = resolve(contractsPath)
  const fileInfo = new Map<string, { srcDir: string; content: string; scripts: ts.SourceFile[] }>()
  const byStem = new Map<string, string[]>()

  const registerFile = (absPath: string, srcDir: string, content: string): void => {
    const ext = extname(absPath).toLowerCase()
    const scripts: ts.SourceFile[] =
      ext === '.vue' || ext === '.svelte'
        ? extractSfcScripts(content).map((b, idx) =>
            ts.createSourceFile(
              `${absPath}#script${idx}.ts`,
              b.code,
              ts.ScriptTarget.Latest,
              true,
              b.kind,
            ),
          )
        : [
            ts.createSourceFile(
              absPath,
              content,
              ts.ScriptTarget.Latest,
              true,
              ext === '.tsx'
                ? ts.ScriptKind.TSX
                : ext === '.jsx'
                  ? ts.ScriptKind.JSX
                  : ts.ScriptKind.TS,
            ),
          ]
    fileInfo.set(absPath, { srcDir, content, scripts })
    const stem = stripModuleExt(absPath)
    const list = byStem.get(stem) ?? []
    if (!list.includes(absPath)) list.push(absPath)
    byStem.set(stem, list)
  }

  for (const root of scanRoots) {
    const excluded = new Set([...(root.excludedFiles ?? [])].map((f) => resolve(f)))
    const overrides = new Map<string, string>()
    for (const [k, v] of root.projectedOverrides ?? []) overrides.set(resolve(k), v)
    for (const file of collectFilesRecursive(root.srcDir)) {
      if (excluded.has(file)) continue
      const content =
        file === absContractsPath
          ? projectedContractsContent
          : (overrides.get(file) ?? readFileSync(file, 'utf8'))
      registerFile(file, resolve(root.srcDir), content)
    }
  }
  if (!fileInfo.has(absContractsPath)) {
    registerFile(absContractsPath, dirname(absContractsPath), projectedContractsContent)
  }

  // Build transitive barrel graph: track every file that re-exports symbols from `contracts.ts`
  // via `export * from ...` / `export type * from ...` (wildcard) or `export * as Ns from ...`.
  const wildcardBarrels = new Set<string>([absContractsPath])
  const namespaceBarrelExports = new Map<string, Map<string, Set<string>>>()

  let expanded = true
  while (expanded) {
    expanded = false
    for (const [file, info] of fileInfo) {
      for (const sf of info.scripts) {
        for (const stmt of sf.statements) {
          if (
            !ts.isExportDeclaration(stmt) ||
            !stmt.moduleSpecifier ||
            !ts.isStringLiteral(stmt.moduleSpecifier)
          ) {
            continue
          }
          const targets = resolveRelativeTarget(
            file,
            stmt.moduleSpecifier.text,
            info.srcDir,
            byStem,
          )
          if (!targets.some((t) => wildcardBarrels.has(t))) continue
          if (!stmt.exportClause) {
            // `export * from '...'` or `export type * from '...'`
            if (!wildcardBarrels.has(file)) {
              wildcardBarrels.add(file)
              expanded = true
            }
          } else if (ts.isNamespaceExport(stmt.exportClause)) {
            // `export * as Ns from '...'`
            const nsName = stmt.exportClause.name.text
            const nsMap = namespaceBarrelExports.get(file) ?? new Map<string, Set<string>>()
            const set = nsMap.get(nsName) ?? new Set<string>()
            for (const sym of allRemovedSymbols) set.add(sym)
            nsMap.set(nsName, set)
            namespaceBarrelExports.set(file, nsMap)
          }
        }
      }
    }
  }

  const recordConsumer = (symbolName: string, filePath: string): void => {
    for (const pkg of symbolToPackages.get(symbolName) ?? []) {
      const set = consumersByPackage.get(pkg) ?? new Set<string>()
      set.add(filePath)
      consumersByPackage.set(pkg, set)
    }
  }

  // Inspect every projected remaining file for genuine imports/usages of removed contract symbols.
  for (const [file, info] of fileInfo) {
    for (const sf of info.scripts) {
      for (const stmt of sf.statements) {
        if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
          const targets = resolveRelativeTarget(
            file,
            stmt.moduleSpecifier.text,
            info.srcDir,
            byStem,
          )
          const hitsWildcardBarrel = targets.some((t) => wildcardBarrels.has(t))
          const nsTargetMaps = targets
            .map((t) => namespaceBarrelExports.get(t))
            .filter((m): m is Map<string, Set<string>> => Boolean(m))
          if (!hitsWildcardBarrel && nsTargetMaps.length === 0) continue
          const clause = stmt.importClause
          if (!clause?.namedBindings) continue
          if (ts.isNamedImports(clause.namedBindings)) {
            for (const el of clause.namedBindings.elements) {
              const imported = (el.propertyName ?? el.name).text
              if (hitsWildcardBarrel && allRemovedSymbols.has(imported)) {
                recordConsumer(imported, file)
              }
              for (const nsMap of nsTargetMaps) {
                const forwarded = nsMap.get(imported)
                if (forwarded && fileUsesNamespaceMember(sf, el.name.text, forwarded)) {
                  for (const sym of forwarded) {
                    if (fileUsesNamespaceMember(sf, el.name.text, new Set([sym]))) {
                      recordConsumer(sym, file)
                    }
                  }
                }
              }
            }
          } else if (ts.isNamespaceImport(clause.namedBindings) && hitsWildcardBarrel) {
            const nsName = clause.namedBindings.name.text
            for (const sym of allRemovedSymbols) {
              if (fileUsesNamespaceMember(sf, nsName, new Set([sym]))) {
                recordConsumer(sym, file)
              }
            }
          }
          continue
        }

        if (
          ts.isExportDeclaration(stmt) &&
          stmt.moduleSpecifier &&
          ts.isStringLiteral(stmt.moduleSpecifier) &&
          stmt.exportClause &&
          ts.isNamedExports(stmt.exportClause)
        ) {
          const targets = resolveRelativeTarget(
            file,
            stmt.moduleSpecifier.text,
            info.srcDir,
            byStem,
          )
          if (!targets.some((t) => wildcardBarrels.has(t))) continue
          for (const el of stmt.exportClause.elements) {
            const imported = (el.propertyName ?? el.name).text
            if (allRemovedSymbols.has(imported)) {
              recordConsumer(imported, file)
            }
          }
        }
      }

      // Also catch inline `import('../types/api.js').Tag` type queries.
      const visitTypes = (node: ts.Node): void => {
        if (
          ts.isImportTypeNode(node) &&
          ts.isLiteralTypeNode(node.argument) &&
          ts.isStringLiteral(node.argument.literal) &&
          node.qualifier
        ) {
          const targets = resolveRelativeTarget(
            file,
            node.argument.literal.text,
            info.srcDir,
            byStem,
          )
          if (targets.some((t) => wildcardBarrels.has(t))) {
            let leftmost: ts.EntityName = node.qualifier
            while (ts.isQualifiedName(leftmost)) leftmost = leftmost.left
            if (allRemovedSymbols.has(leftmost.text)) {
              recordConsumer(leftmost.text, file)
            }
          }
        }
        ts.forEachChild(node, visitTypes)
      }
      visitTypes(sf)
    }
  }

  return consumersByPackage
}
