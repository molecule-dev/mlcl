/**
 * The feature routers of a resource's editable Express router: the exported `<feature>Router`
 * blocks (`oauthRouter`, `emailsRouter`, `twoFactorRouter`, `paymentsRouter`) that the generated
 * App router mounts only when the stack has that feature.
 *
 * A custom scaffold writes a feature router's code only with its feature, as the mounts already
 * did. In the r18 scaffold eval (2026-11-24) every stack without them still carried all four in
 * `handlers/auth.ts` as exported, unmounted code, and Codex rewrote the file to delete them in one
 * of five runs. A later inject that brings the feature (an email transport added with `mlcl add`)
 * appends its block to the project's file, which the project owns and may have edited.
 *
 * A block is the router's declaration, every statement that names it, and each module-scope
 * constant only those statements use (two-factor's own rate limit). The comment above a statement
 * goes with it.
 *
 * @module
 */

import { ts } from 'ts-morph'

/**
 * Extract package subpath specifiers (e.g. `'./express'`) imported or re-exported from
 * `<packageName>/<subpath>` inside a TypeScript router module.
 */
export function extractPackageSubpathImports(packageName: string, source: string): string[] {
  const prefix = `${packageName}/`
  const subpaths = new Set<string>()
  const sf = ts.createSourceFile('router.ts', source, ts.ScriptTarget.Latest, true)
  for (const stmt of sf.statements) {
    if (
      (ts.isImportDeclaration(stmt) || ts.isExportDeclaration(stmt)) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      const spec = stmt.moduleSpecifier.text
      if (spec.startsWith(prefix)) {
        const rest = spec.slice(prefix.length)
        if (rest) subpaths.add(`./${rest}`)
      }
    }
  }
  return [...subpaths]
}

const NODE_ESM_EXPORT_CONDITIONS = new Set([
  'import',
  'node',
  'node-addons',
  'module-sync',
  'default',
])

function hasProhibitedExportSegment(pathPart: string): boolean {
  const segments = pathPart.split(/[/\\]/)
  for (const rawSeg of segments) {
    let decoded = rawSeg
    try {
      decoded = decodeURIComponent(rawSeg)
    } catch (_error) {
      // Preserve raw segment when percent-encoding is malformed.
    }
    const seg = decoded.toLowerCase()
    if (seg === '.' || seg === '..' || seg === 'node_modules') return true
  }
  return false
}

/**
 * Validate a resolved relative target string in Node 26 `resolvePackageTargetString` order:
 * 1. Missing `./` prefix or prohibited segment (`.`, `..`, `node_modules`) -> `'excluded'`
 *    (`ERR_INVALID_PACKAGE_TARGET`, recoverable inside array fallbacks).
 * 2. Encoded path separator (`%2f` / `%5c`) -> `'config-error'` (`ERR_INVALID_MODULE_SPECIFIER`,
 *    fatal even inside array fallbacks).
 */
function validateRelativeExportTarget(target: string): 'matched' | 'excluded' | 'config-error' {
  if (!target.startsWith('./')) return 'excluded'
  if (hasProhibitedExportSegment(target.slice(2))) return 'excluded'
  // Node 26 checks `%2f` / `%5c` encoded path separators ONLY on the URL pathname (before `?` or `#`).
  const pathOnly = target.split(/[?#]/, 1)[0]!
  if (/%2f|%5c/i.test(pathOnly)) return 'config-error'
  return 'matched'
}

/**
 * Exact parity with Node 26's `isArrayIndex(key)` in `lib/internal/modules/esm/resolve.js`:
 * rejects any canonical numeric key in `[0, 0xFFFFFFFF)` (including non-integers such as `'1.5'`
 * and `'0.5'`), while allowing `'01'`, `'1.0'`, `'-1'`, `'1e5'`, and `'4294967295'`.
 */
function isArrayIndexKey(key: string): boolean {
  const keyNum = +key
  return `${keyNum}` === key && keyNum >= 0 && keyNum < 0xffffffff
}

/**
 * Resolve a Node.js conditional `exports` target under NodeNext / Node 26 ESM conditions
 * (`import` / `node` / `node-addons` / `module-sync` / `default`), preserving key insertion order
 * and distinguishing fatal errors (`'config-error'`, e.g. numeric condition keys or `%2f`/`%5c`
 * encoded separators) from recoverable per-target exclusions (`'excluded'`, e.g. `null`,
 * booleans, missing `./`, prohibited segments) and unmatched conditions (`'unmatched'`) in exact
 * parity with Node 26's `PACKAGE_TARGET_RESOLVE`.
 */
function matchEsmExportTarget(
  target: unknown,
  patternMatch?: string,
): 'matched' | 'excluded' | 'unmatched' | 'config-error' {
  if (target === null) return 'excluded'
  if (typeof target === 'string') {
    const resolved =
      patternMatch !== undefined ? target.replaceAll('*', () => patternMatch) : target
    return validateRelativeExportTarget(resolved)
  }
  if (Array.isArray(target)) {
    if (target.length === 0) return 'excluded'
    let sawExcluded = false
    for (const item of target) {
      const res = matchEsmExportTarget(item, patternMatch)
      if (res === 'config-error') return 'config-error'
      if (res === 'matched') return 'matched'
      if (res === 'excluded') sawExcluded = true
    }
    return sawExcluded ? 'excluded' : 'unmatched'
  }
  if (target && typeof target === 'object') {
    const entries = Object.entries(target as Record<string, unknown>)
    for (const [condition] of entries) {
      if (isArrayIndexKey(condition)) return 'config-error'
    }
    for (const [condition, value] of entries) {
      if (!NODE_ESM_EXPORT_CONDITIONS.has(condition)) continue
      const res = matchEsmExportTarget(value, patternMatch)
      if (res !== 'unmatched') return res
    }
    return 'unmatched'
  }
  // Any other primitive value (boolean, number, undefined, etc.) is ERR_INVALID_PACKAGE_TARGET.
  return 'excluded'
}

/**
 * Whether a package.json `exports` field exposes `subpath` (e.g. `'./express'`) under NodeNext
 * ESM resolution:
 * - Rejects root-only string/condition-sugar exports, mixed subpath/condition keys, integer-index
 *   condition keys, invalid non-string targets, `require`-only or `types`-only objects, invalid
 *   target/wildcard-capture segments (`.`, `..`, `node_modules`), and explicit `null` exclusions
 *   (including more-specific wildcard `null` overrides).
 * - Checks exact keys first, then the most specific matching `*` pattern per Node.js
 *   `PATTERN_KEY_COMPARE` (longest prefix first, then longest suffix).
 */
export function packageExportsSubpath(exportsField: unknown, subpath: string): boolean {
  if (typeof exportsField === 'string') return false
  if (!exportsField || typeof exportsField !== 'object' || Array.isArray(exportsField)) {
    return false
  }
  const map = exportsField as Record<string, unknown>
  const keys = Object.keys(map)
  if (keys.length === 0 || keys.every((key) => !key.startsWith('.'))) {
    return subpath === '.' && matchEsmExportTarget(map) === 'matched'
  }
  // Mixing subpath keys (starting with `.`) and condition keys is ERR_INVALID_PACKAGE_CONFIG.
  if (keys.some((key) => !key.startsWith('.'))) return false
  if (Object.hasOwn(map, subpath)) {
    return matchEsmExportTarget(map[subpath]) === 'matched'
  }
  const matchingPatterns: Array<{
    prefix: string
    suffix: string
    match: string
    target: unknown
  }> = []
  for (const [pattern, target] of Object.entries(map)) {
    if (!pattern.startsWith('./')) continue
    const starIdx = pattern.indexOf('*')
    if (starIdx === -1 || starIdx !== pattern.lastIndexOf('*')) continue
    const prefix = pattern.slice(0, starIdx)
    const suffix = pattern.slice(starIdx + 1)
    if (
      subpath.startsWith(prefix) &&
      subpath.endsWith(suffix) &&
      subpath.length > prefix.length + suffix.length
    ) {
      const match = subpath.slice(prefix.length, subpath.length - suffix.length)
      matchingPatterns.push({ prefix, suffix, match, target })
    }
  }
  if (matchingPatterns.length === 0) return false
  matchingPatterns.sort(
    (a, b) => b.prefix.length - a.prefix.length || b.suffix.length - a.suffix.length,
  )
  const best = matchingPatterns[0]!
  // Node.js rejects prohibited path segments (`.`, `..`, `node_modules`) inside the wildcard
  // capture itself (`ERR_INVALID_MODULE_SPECIFIER`) before target substitution, while `%2f`/`%5c`
  // encoded path separators are checked on the substituted target URL pathname (so `?path=*` and
  // `#*` allow `%2f` just like Node 26).
  if (hasProhibitedExportSegment(best.match)) return false
  return matchEsmExportTarget(best.target, best.match) === 'matched'
}

/**
 * Scan past trivia (whitespace and comments) starting at `pos` to see whether the next token
 * before `limit` is a comma, returning the offset right after that comma or null when absent.
 */
function findTrailingCommaEnd(source: string, pos: number, limit: number): number | null {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    ts.LanguageVariant.Standard,
    source,
  )
  scanner.setTextPos(pos)
  const token = scanner.scan()
  if (token === ts.SyntaxKind.CommaToken && scanner.getTextPos() <= limit) {
    return scanner.getTextPos()
  }
  return null
}

/**
 * The exported name of a feature's router: `two-factor` → `twoFactorRouter`.
 *
 * @param feature - The feature name, as resource routes mark it (`optional`).
 * @returns The router's exported name.
 */
export function featureRouterName(feature: string): string {
  return `${feature.replace(/-(\w)/g, (_match: string, ch: string) => ch.toUpperCase())}Router`
}

/** Collect named exported runtime value binding names from a TypeScript router file. */
export function exportedRouterValueNames(source: string): Set<string> {
  const exported = new Set<string>()
  const sf = ts.createSourceFile('handler.ts', source, ts.ScriptTarget.Latest, true)
  const hasModifier = (node: ts.Node, kind: ts.SyntaxKind): boolean =>
    Boolean(ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((mod) => mod.kind === kind))
  const hasNamedExport = (node: ts.Node): boolean =>
    hasModifier(node, ts.SyntaxKind.ExportKeyword) &&
    !hasModifier(node, ts.SyntaxKind.DefaultKeyword)
  const collectBindingNames = (name: ts.BindingName): void => {
    if (ts.isIdentifier(name)) {
      exported.add(name.text)
    } else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      for (const el of name.elements) {
        if (ts.isBindingElement(el)) collectBindingNames(el.name)
      }
    }
  }
  for (const stmt of sf.statements) {
    if (
      (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) &&
      stmt.name &&
      hasNamedExport(stmt)
    ) {
      exported.add(stmt.name.text)
    } else if (ts.isVariableStatement(stmt) && hasNamedExport(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        collectBindingNames(decl.name)
      }
    } else if (
      ts.isExportDeclaration(stmt) &&
      !stmt.isTypeOnly &&
      stmt.exportClause &&
      ts.isNamedExports(stmt.exportClause)
    ) {
      for (const spec of stmt.exportClause.elements) {
        if (!spec.isTypeOnly && spec.name.text !== 'default') exported.add(spec.name.text)
      }
    }
  }
  return exported
}

function featureRouterFallbackBase(canonicalExportName: string): string {
  return canonicalExportName.endsWith('Router')
    ? `${canonicalExportName.slice(0, -'Router'.length)}FeatureRouter`
    : `${canonicalExportName}Feature`
}

/**
 * Resolve the actual runtime export name for a feature router inside a handler file: returns
 * `canonicalExportName` when exported, or a non-colliding fallback export (`<feature>FeatureRouter`
 * / `<feature>FeatureRouter2`, ...) emitted when `canonicalExportName` collided with an existing
 * type-only or non-exported binding.
 */
export function resolveExportedFeatureRouterName(
  exportedNames: ReadonlySet<string>,
  canonicalExportName: string,
): string | null {
  if (exportedNames.has(canonicalExportName)) return canonicalExportName
  const base = featureRouterFallbackBase(canonicalExportName)
  if (exportedNames.has(base)) return base
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const indexedRe = new RegExp(`^${escaped}(\\d+)$`)
  const numbered = [...exportedNames]
    .map((name) => ({ name, match: indexedRe.exec(name) }))
    .filter((entry): entry is { name: string; match: RegExpExecArray } => entry.match !== null)
    .sort((a, b) => Number(a.match[1]) - Number(b.match[1]))
  return numbered[0]?.name ?? null
}

/** Top-level type/interface names declared by a statement. */
function typeDeclaredNames(statement: ts.Statement): string[] {
  if (
    (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) &&
    statement.name
  ) {
    return [statement.name.text]
  }
  return []
}

/** The identifiers a node reads, its own declared names left out. */
function referencedNames(node: ts.Node): Set<string> {
  const names = new Set<string>()
  const visit = (child: ts.Node): void => {
    if (ts.isIdentifier(child)) {
      const parent = child.parent
      const declares =
        (ts.isVariableDeclaration(parent) && parent.name === child) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === child) ||
        (ts.isPropertyAssignment(parent) && parent.name === child)
      if (!declares) names.add(child.text)
    }
    ts.forEachChild(child, visit)
  }
  visit(node)
  return names
}

/** The names a top-level statement declares (including destructured bindings). */
function declaredNames(statement: ts.Statement): string[] {
  if (
    (ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isEnumDeclaration(statement)) &&
    statement.name
  ) {
    return [statement.name.text]
  }
  if (!ts.isVariableStatement(statement)) return []
  const names = new Set<string>()
  for (const declaration of statement.declarationList.declarations) {
    collectBindingPatternNames(declaration.name, names)
  }
  return [...names]
}

/** The exported names explicitly re-exported by a top-level `export { ... }` declaration. */
function exportedNames(statement: ts.Statement): string[] {
  if (
    ts.isExportDeclaration(statement) &&
    !statement.isTypeOnly &&
    statement.exportClause &&
    ts.isNamedExports(statement.exportClause)
  ) {
    return statement.exportClause.elements.filter((el) => !el.isTypeOnly).map((el) => el.name.text)
  }
  return []
}

/** Top-level binding names introduced by an `import` declaration (both value and type-only). */
function importedBindingNames(statement: ts.Statement): string[] {
  if (!ts.isImportDeclaration(statement) || !statement.importClause) {
    return []
  }
  const names: string[] = []
  if (statement.importClause.name) names.push(statement.importClause.name.text)
  const nb = statement.importClause.namedBindings
  if (nb && ts.isNamedImports(nb)) {
    for (const el of nb.elements) names.push(el.name.text)
  } else if (nb && ts.isNamespaceImport(nb)) {
    names.push(nb.name.text)
  }
  return names
}

/**
 * The top-level statements of each feature router's block, by feature.
 *
 * @param file - The parsed router source.
 * @param features - The features the resource's routes mark (`optional`).
 * @returns The statement indexes of each feature present in the source.
 */
function featureBlocks(file: ts.SourceFile, features: readonly string[]): Map<string, Set<number>> {
  const statements = [...file.statements]
  const declared = statements.map(declaredNames)
  const exported = statements.map(exportedNames)
  const reads = statements.map(referencedNames)
  const blocks = new Map<string, Set<number>>()
  for (const feature of features) {
    const router = featureRouterName(feature)
    const own = new Set<number>()
    statements.forEach((_statement, index) => {
      if (
        declared[index]!.includes(router) ||
        exported[index]!.includes(router) ||
        reads[index]!.has(router)
      ) {
        own.add(index)
      }
    })
    if (own.size === 0) continue
    // A module-scope constant only this block reads goes with it.
    for (let grown = true; grown;) {
      grown = false
      statements.forEach((_statement, index) => {
        if (own.has(index) || declared[index]!.length === 0) return
        const readers = statements
          .map((_other, other) => other)
          .filter(
            (other) => other !== index && declared[index]!.some((name) => reads[other]!.has(name)),
          )
        if (readers.length > 0 && readers.every((other) => own.has(other))) {
          own.add(index)
          grown = true
        }
      })
    }
    blocks.set(feature, own)
  }
  return blocks
}

interface OptionalPropertyMatch {
  feature: string
  style: 'leading' | 'trailing'
  commentText: string
  start: number
  end: number
  node: ts.PropertyAssignment
  objectLiteral: ts.ObjectLiteralExpression
}

const OPTIONAL_COMMENT_RE = /\/\/\s*optional:\s*([a-z0-9-]+)\b/i

function propertyKeyName(prop: ts.ObjectLiteralElementLike): string | null {
  if (
    !ts.isPropertyAssignment(prop) &&
    !ts.isShorthandPropertyAssignment(prop) &&
    !ts.isMethodDeclaration(prop) &&
    !ts.isGetAccessorDeclaration(prop) &&
    !ts.isSetAccessorDeclaration(prop)
  ) {
    return null
  }
  const name = prop.name
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteral(name) ||
    ts.isNoSubstitutionTemplateLiteral(name)
  ) {
    return name.text
  }
  if (ts.isComputedPropertyName(name)) {
    const inner = unwrapRouterExpr(name.expression)
    if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) {
      return inner.text
    }
  }
  return null
}

/**
 * Inspect a `PropertyAssignment` for a leading or trailing same-line `// optional: <feature>`
 * marker, without mistaking the previous sibling's trailing comment for a leading comment.
 */
function matchOptionalProperty(
  node: ts.PropertyAssignment,
  file: ts.SourceFile,
  source: string,
  featureSet: ReadonlySet<string>,
): OptionalPropertyMatch | null {
  if (!ts.isObjectLiteralExpression(node.parent)) return null
  const fullStart = node.getFullStart()
  const start = node.getStart(file)
  const end = node.getEnd()

  let prevLineStart = fullStart
  while (prevLineStart > 0 && source[prevLineStart - 1] !== '\n') prevLineStart--
  const prefixBeforeFullStart = source.slice(prevLineStart, fullStart)
  let dropStart = fullStart
  let leadingText = source.slice(fullStart, start)
  if (/\S/.test(prefixBeforeFullStart)) {
    const nlIdx = leadingText.indexOf('\n')
    if (nlIdx !== -1) {
      dropStart = fullStart + (nlIdx > 0 && leadingText[nlIdx - 1] === '\r' ? nlIdx - 1 : nlIdx)
      leadingText = leadingText.slice(nlIdx + 1)
    } else {
      leadingText = ''
    }
  }

  const endAfterComma = findTrailingCommaEnd(source, end, node.parent.getEnd()) ?? end
  let lineEnd = endAfterComma
  while (lineEnd < source.length && source[lineEnd] !== '\n' && source[lineEnd] !== '\r') {
    lineEnd++
  }
  // A trailing `// optional: <feature>` comment belongs to `node` ONLY when nothing except
  // whitespace sits between `endAfterComma` and the comment (so two properties on one line,
  // `a: 1, b: 2, // optional: feat`, mark ONLY `b: 2` and leave `a: 1` untouched).
  const trailingText = source.slice(endAfterComma, lineEnd)
  const trailingTrimmed = trailingText.trim()
  const trailingMatch = /^\/\/\s*optional:\s*([a-z0-9-]+)\s*$/i.exec(trailingTrimmed)
  if (trailingMatch?.[1] && featureSet.has(trailingMatch[1])) {
    return {
      feature: trailingMatch[1],
      style: 'trailing',
      commentText: trailingTrimmed,
      start: dropStart,
      end: lineEnd,
      node,
      objectLiteral: node.parent,
    }
  }

  const leadingMatch = OPTIONAL_COMMENT_RE.exec(leadingText)
  if (leadingMatch?.[1] && featureSet.has(leadingMatch[1])) {
    return {
      feature: leadingMatch[1],
      style: 'leading',
      commentText: leadingMatch[0].trim(),
      start: dropStart,
      end: endAfterComma,
      node,
      objectLiteral: node.parent,
    }
  }

  return null
}

/** Collect every `PropertyAssignment` tagged with `// optional: <feature>` in `file`. */
function collectOptionalProperties(
  file: ts.SourceFile,
  source: string,
  features: readonly string[],
): OptionalPropertyMatch[] {
  const featureSet = new Set(features)
  const matches: OptionalPropertyMatch[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node)) {
      const matched = matchOptionalProperty(node, file, source, featureSet)
      if (matched) matches.push(matched)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return matches
}

/**
 * Property assignments marked with a leading or trailing `// optional: <feature>` comment
 * inside a resource's scaffold router (for example an optional filter flag or query parameter
 * when an optional peer package is absent). Returned as character spans `[start, end)`
 * to delete when that feature is disabled.
 */
function optionalPropertyDrops(
  file: ts.SourceFile,
  source: string,
  features: readonly string[],
  enabled: ReadonlySet<string>,
): OptionalPropertyMatch[] {
  return collectOptionalProperties(file, source, features).filter(
    (entry) => !enabled.has(entry.feature),
  )
}

/**
 * A resource router's source with only the feature routers (and optional
 * `// optional: <feature>` properties) the stack has.
 *
 * @param source - The resource's editable router source (registry `expressRouter`).
 * @param features - The features its routes mark (`optional`).
 * @param enabled - The features the stack has.
 * @returns The source without the blocks of the features it lacks.
 */
export function routerWithFeatures(
  source: string,
  features: readonly string[],
  enabled: ReadonlySet<string>,
): string {
  const file = ts.createSourceFile('router.ts', source, ts.ScriptTarget.Latest, true)
  const drop = new Set<number>()
  for (const [feature, block] of featureBlocks(file, features))
    if (!enabled.has(feature)) for (const index of block) drop.add(index)
  const rawPropDrops = optionalPropertyDrops(file, source, features, enabled).filter((d) => {
    // Ignore properties already inside a dropped top-level statement.
    return !file.statements.some(
      (stmt, idx) => drop.has(idx) && d.start >= stmt.getFullStart() && d.end <= stmt.getEnd(),
    )
  })
  // Coalesce nested optional property deletions: if an outer property assignment is dropped,
  // every optional property inside its subtree goes with it and must not emit an overlapping edit.
  const rawDroppedNodes = new Set<ts.Node>(rawPropDrops.map((d) => d.node))
  const propDrops = rawPropDrops.filter((d) => {
    let cur: ts.Node | undefined = d.node.parent
    while (cur) {
      if (rawDroppedNodes.has(cur)) return false
      cur = cur.parent
    }
    return true
  })
  if (drop.size === 0 && propDrops.length === 0) return source
  const droppedPropNodes = new Set<ts.Node>(propDrops.map((d) => d.node))
  // Identifiers still referenced by kept non-import statements: named imports
  // used only by stripped feature blocks are pruned so `noUnusedLocals` stays clean.
  const keptRefs = new Set<string>()
  const collectKeptRefs = (node: ts.Node): void => {
    if (droppedPropNodes.has(node)) return
    if (ts.isIdentifier(node)) {
      const parent = node.parent
      const declares =
        (ts.isVariableDeclaration(parent) && parent.name === node) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isPropertyAssignment(parent) && parent.name === node)
      if (!declares) keptRefs.add(node.text)
    }
    ts.forEachChild(node, collectKeptRefs)
  }
  file.statements.forEach((statement, index) => {
    if (drop.has(index) || ts.isImportDeclaration(statement)) return
    collectKeptRefs(statement)
  })
  const replacements = new Map<number, string>()
  file.statements.forEach((statement, index) => {
    if (drop.has(index) || !ts.isImportDeclaration(statement)) return
    const clause = statement.importClause
    if (!clause) return
    const prefix = clause.isTypeOnly ? 'import type' : 'import'
    const mod = statement.moduleSpecifier.getText(file)
    const leading = source.slice(statement.getFullStart(), statement.getStart(file))
    const defaultKept = Boolean(clause.name && keptRefs.has(clause.name.text))
    const nb = clause.namedBindings
    if (!nb) {
      if (clause.name && !defaultKept) drop.add(index)
      return
    }
    if (ts.isNamespaceImport(nb)) {
      const nsKept = keptRefs.has(nb.name.text)
      if (!defaultKept && !nsKept) {
        drop.add(index)
        return
      }
      if (defaultKept === Boolean(clause.name) && nsKept) return
      const parts: string[] = []
      if (defaultKept && clause.name) parts.push(clause.name.text)
      if (nsKept) parts.push(`* as ${nb.name.text}`)
      replacements.set(index, `${leading}${prefix} ${parts.join(', ')} from ${mod}`)
      return
    }
    if (!ts.isNamedImports(nb)) return
    const elements = nb.elements
    const kept = elements.filter((el) => keptRefs.has(el.name.text))
    if (defaultKept === Boolean(clause.name) && kept.length === elements.length) return
    if (!defaultKept && kept.length === 0) {
      drop.add(index)
      return
    }
    const parts: string[] = []
    if (defaultKept && clause.name) parts.push(clause.name.text)
    if (kept.length > 0) {
      const multiline = nb.getText(file).includes('\n')
      const specifiers = multiline
        ? `\n  ${kept.map((el) => el.getText(file)).join(',\n  ')},\n`
        : ` ${kept.map((el) => el.getText(file)).join(', ')} `
      parts.push(`{${specifiers}}`)
    }
    replacements.set(index, `${leading}${prefix} ${parts.join(', ')} from ${mod}`)
  })
  const edits: Array<{ start: number; end: number; text: string }> = []
  file.statements.forEach((statement, index) => {
    if (drop.has(index)) {
      edits.push({ start: statement.getFullStart(), end: statement.getEnd(), text: '' })
    } else if (replacements.has(index)) {
      edits.push({
        start: statement.getFullStart(),
        end: statement.getEnd(),
        text: replacements.get(index)!,
      })
    }
  })
  const dropsByObj = new Map<ts.ObjectLiteralExpression, OptionalPropertyMatch[]>()
  for (const propDrop of propDrops) {
    const list = dropsByObj.get(propDrop.objectLiteral) ?? []
    list.push(propDrop)
    dropsByObj.set(propDrop.objectLiteral, list)
  }
  for (const [obj, list] of dropsByObj) {
    if (list.length === obj.properties.length) {
      edits.push({ start: obj.getStart(file), end: obj.getEnd(), text: '{}' })
    } else {
      for (const propDrop of list) {
        edits.push({ start: propDrop.start, end: propDrop.end, text: '' })
      }
    }
  }
  edits.sort((a, b) => a.start - b.start || b.end - a.end)
  let out = ''
  let at = 0
  for (const edit of edits) {
    if (edit.start < at) continue
    out += source.slice(at, edit.start) + edit.text
    at = edit.end
  }
  return out + source.slice(at)
}

function lineIndentAt(source: string, offset: number): string {
  let lineStart = offset
  while (lineStart > 0 && source[lineStart - 1] !== '\n') lineStart--
  const match = /^[ \t]*/.exec(source.slice(lineStart, offset))
  return match?.[0] ?? ''
}

// Full set of Express Router HTTP route methods (matching Node `http.METHODS` + `all`).
const ROUTE_HANDLER_METHODS = new Set([
  'acl',
  'all',
  'bind',
  'checkout',
  'connect',
  'copy',
  'delete',
  'get',
  'head',
  'link',
  'lock',
  'm-search',
  'merge',
  'mkactivity',
  'mkcalendar',
  'mkcol',
  'move',
  'notify',
  'options',
  'patch',
  'post',
  'propfind',
  'proppatch',
  'purge',
  'put',
  'query',
  'rebind',
  'report',
  'search',
  'source',
  'subscribe',
  'trace',
  'unbind',
  'unlink',
  'unlock',
  'unsubscribe',
])
const ROUTER_CHAIN_METHODS = new Set([...ROUTE_HANDLER_METHODS, 'use', 'route', 'param'])
const EXPRESS_ROUTER_TYPE_RE = /^(?:Router|IRouter|Express|Application)$/
const EXPRESS_ROUTER_FACTORY_RE = /^(?:Router|express|create[A-Za-z0-9_]*Router)$/

function typeNodeMentionsExpressRouter(typeNode: ts.TypeNode | undefined): boolean {
  if (!typeNode) return false
  if (ts.isParenthesizedTypeNode(typeNode)) {
    return typeNodeMentionsExpressRouter(typeNode.type)
  }
  if (ts.isUnionTypeNode(typeNode) || ts.isIntersectionTypeNode(typeNode)) {
    return typeNode.types.some((member) => typeNodeMentionsExpressRouter(member))
  }
  if (ts.isTypeReferenceNode(typeNode)) {
    // Inspect ONLY the outer referenced type name (never generic type arguments, so
    // `Cache<Router>`, `Promise<Router>`, or `Map<string, Router>` NEVER match).
    const name = ts.isIdentifier(typeNode.typeName)
      ? typeNode.typeName.text
      : ts.isQualifiedName(typeNode.typeName)
        ? typeNode.typeName.right.text
        : null
    return Boolean(name && EXPRESS_ROUTER_TYPE_RE.test(name))
  }
  return false
}

function bindingNameDeclares(bindingName: ts.BindingName, target: string): boolean {
  if (ts.isIdentifier(bindingName)) return bindingName.text === target
  if (ts.isObjectBindingPattern(bindingName) || ts.isArrayBindingPattern(bindingName)) {
    for (const el of bindingName.elements) {
      if (ts.isBindingElement(el) && bindingNameDeclares(el.name, target)) return true
    }
  }
  return false
}

/**
 * Lexically resolve `ident` from its own AST position (enclosing function/constructor/accessor
 * parameters and local block/loop/switch/catch/function/class declarations before module-level
 * declarations) so an unrelated `function other(cache: Router)` or a shadowing
 * `constructor(router: number)` NEVER causes a non-router binding to resolve to an outer router.
 */
function resolveLexicalBinding(
  fromNode: ts.Node,
  name: string,
):
  | ts.ParameterDeclaration
  | ts.VariableDeclaration
  | ts.FunctionDeclaration
  | ts.ClassDeclaration
  | ts.FunctionExpression
  | ts.ClassExpression
  | null {
  let cur: ts.Node | undefined = fromNode.parent
  while (cur) {
    if (ts.isFunctionLike(cur)) {
      for (const param of cur.parameters) {
        if (bindingNameDeclares(param.name, name)) return param
      }
      if (
        (ts.isFunctionExpression(cur) || ts.isFunctionDeclaration(cur)) &&
        cur.name &&
        cur.name.text === name
      ) {
        return cur
      }
    }
    if (ts.isClassExpression(cur) && cur.name && cur.name.text === name) {
      return cur
    }
    if (
      ts.isForStatement(cur) &&
      cur.initializer &&
      ts.isVariableDeclarationList(cur.initializer)
    ) {
      for (const decl of cur.initializer.declarations) {
        if (bindingNameDeclares(decl.name, name)) return decl
      }
    }
    if (
      (ts.isForOfStatement(cur) || ts.isForInStatement(cur)) &&
      ts.isVariableDeclarationList(cur.initializer)
    ) {
      for (const decl of cur.initializer.declarations) {
        if (bindingNameDeclares(decl.name, name)) return decl
      }
    }
    if (
      ts.isCatchClause(cur) &&
      cur.variableDeclaration &&
      bindingNameDeclares(cur.variableDeclaration.name, name)
    ) {
      return cur.variableDeclaration
    }
    if (
      ts.isBlock(cur) ||
      ts.isCaseClause(cur) ||
      ts.isDefaultClause(cur) ||
      ts.isSourceFile(cur) ||
      ts.isModuleBlock(cur)
    ) {
      for (const stmt of cur.statements) {
        if (ts.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            if (bindingNameDeclares(decl.name, name)) return decl
          }
        } else if (
          (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) &&
          stmt.name &&
          stmt.name.text === name
        ) {
          return stmt
        }
      }
    }
    cur = cur.parent
  }
  return null
}

function isExpressRouterParameter(param: ts.ParameterDeclaration): boolean {
  if (!ts.isIdentifier(param.name)) return false
  // When an explicit type annotation is present (e.g. `constructor(router: number)` or
  // `fn(router: Cache)`), trust the type annotation strictly and never override it by name.
  if (param.type) return typeNodeMentionsExpressRouter(param.type)
  if (ts.isConstructorDeclaration(param.parent) || ts.isSetAccessorDeclaration(param.parent)) {
    return false
  }
  return param.name.text === 'router' || param.name.text === 'app'
}

function resolveImportedBindingInfo(
  ident: ts.Identifier,
): { moduleSpec: string; originalName: string } | null {
  if (resolveLexicalBinding(ident, ident.text) !== null) return null
  const sf = ident.getSourceFile()
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || stmt.importClause?.isTypeOnly) continue
    if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue
    const moduleSpec = stmt.moduleSpecifier.text
    const clause = stmt.importClause
    if (!clause) continue
    if (clause.name && clause.name.text === ident.text) {
      return { moduleSpec, originalName: moduleSpec === 'express' ? 'express' : 'default' }
    }
    if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      for (const el of clause.namedBindings.elements) {
        if (el.isTypeOnly) continue
        if (el.name.text === ident.text) {
          return { moduleSpec, originalName: (el.propertyName ?? el.name).text }
        }
      }
    } else if (
      clause.namedBindings &&
      ts.isNamespaceImport(clause.namedBindings) &&
      clause.namedBindings.name.text === ident.text
    ) {
      return { moduleSpec, originalName: '*' }
    }
  }
  return null
}

function resolveImportedFactoryOriginalName(ident: ts.Identifier): string | null {
  const info = resolveImportedBindingInfo(ident)
  if (!info || info.originalName === 'default' || info.originalName === '*') return null
  return info.originalName
}

function isLocalFunctionWrapperBinding(binding: ts.Node | null): boolean {
  if (!binding) return false
  if (ts.isFunctionDeclaration(binding) || ts.isClassDeclaration(binding)) return true
  if (ts.isVariableDeclaration(binding) && binding.initializer) {
    return ts.isFunctionLike(unwrapRouterExpr(binding.initializer))
  }
  return false
}

function singleReturnedExprFromFunction(fn: ts.FunctionLikeDeclarationBase): ts.Expression | null {
  if (!fn.body) return null
  if (!ts.isBlock(fn.body)) return fn.body
  const returns: ts.Expression[] = []
  const scan = (node: ts.Node): void => {
    if (node !== fn.body && ts.isFunctionLike(node)) return
    if (ts.isReturnStatement(node)) {
      if (node.expression) returns.push(node.expression)
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(fn.body)
  return returns.length === 1 ? returns[0]! : null
}

function resolveConstStringExpr(expr: ts.Expression, seen = new Set<ts.Node>()): string | null {
  const u = unwrapRouterExpr(expr)
  if (seen.has(u)) return null
  if (ts.isStringLiteral(u) || ts.isNoSubstitutionTemplateLiteral(u)) return u.text
  if (ts.isIdentifier(u)) {
    const binding = resolveLexicalBinding(u, u.text)
    if (
      binding &&
      ts.isVariableDeclaration(binding) &&
      ts.isIdentifier(binding.name) &&
      binding.initializer &&
      binding.parent &&
      ts.isVariableDeclarationList(binding.parent) &&
      (binding.parent.flags & ts.NodeFlags.Const) !== 0
    ) {
      return resolveConstStringExpr(binding.initializer, new Set(seen).add(u))
    }
  }
  return null
}

function extractRawDynamicImportCallSpec(expr: ts.Expression): string | null {
  const u = unwrapRouterExpr(expr)
  if (
    ts.isCallExpression(u) &&
    u.expression.kind === ts.SyntaxKind.ImportKeyword &&
    u.arguments.length >= 1
  ) {
    return resolveConstStringExpr(u.arguments[0]!)
  }
  return null
}

function bindingElementKey(el: ts.BindingElement): string | null {
  if (el.dotDotDotToken) return null
  if (!el.propertyName) return ts.isIdentifier(el.name) ? el.name.text : null
  if (
    ts.isIdentifier(el.propertyName) ||
    ts.isStringLiteral(el.propertyName) ||
    ts.isNoSubstitutionTemplateLiteral(el.propertyName)
  ) {
    return el.propertyName.text
  }
  if (ts.isComputedPropertyName(el.propertyName)) {
    const inner = unwrapRouterExpr(el.propertyName.expression)
    if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) {
      return inner.text
    }
  }
  return null
}

function resolveCalleeImportOrigin(
  expr: ts.Expression,
  seen = new Set<ts.Node>(),
): { moduleSpec: string; originalName: string; fromNamespace: boolean } | null {
  const cur = unwrapRouterExpr(expr)
  if (seen.has(cur)) return null
  const nextSeen = new Set(seen).add(cur)
  if (ts.isAwaitExpression(cur)) {
    const awaited = unwrapRouterExpr(cur.expression)
    const directSpec = extractRawDynamicImportCallSpec(awaited)
    if (directSpec) {
      return { moduleSpec: directSpec, originalName: '*', fromNamespace: true }
    }
    if (ts.isIdentifier(awaited)) {
      const promiseBinding = resolveLexicalBinding(awaited, awaited.text)
      if (
        promiseBinding &&
        !nextSeen.has(promiseBinding) &&
        ts.isVariableDeclaration(promiseBinding) &&
        ts.isIdentifier(promiseBinding.name) &&
        promiseBinding.initializer
      ) {
        const promiseSpec = extractRawDynamicImportCallSpec(promiseBinding.initializer)
        if (promiseSpec) {
          return { moduleSpec: promiseSpec, originalName: '*', fromNamespace: true }
        }
      }
    }
    return null
  }
  if (ts.isIdentifier(cur)) {
    const binding = resolveLexicalBinding(cur, cur.text)
    if (binding && !nextSeen.has(binding)) {
      if (isLocalFunctionWrapperBinding(binding)) return null
      if (ts.isVariableDeclaration(binding) && binding.initializer) {
        if (ts.isIdentifier(binding.name)) {
          return resolveCalleeImportOrigin(binding.initializer, new Set(nextSeen).add(binding))
        }
        if (ts.isObjectBindingPattern(binding.name)) {
          for (const el of binding.name.elements) {
            if (el.dotDotDotToken || !ts.isIdentifier(el.name) || el.name.text !== cur.text) {
              continue
            }
            const propKey = bindingElementKey(el)
            if (!propKey) continue
            const base = resolveCalleeImportOrigin(
              binding.initializer,
              new Set(nextSeen).add(binding),
            )
            if (!base) return null
            if (base.originalName === '*') {
              return { moduleSpec: base.moduleSpec, originalName: propKey, fromNamespace: false }
            }
            return {
              moduleSpec: base.moduleSpec,
              originalName: `${base.originalName}.${propKey}`,
              fromNamespace: base.fromNamespace,
            }
          }
        }
      }
      return null
    }
    const info = resolveImportedBindingInfo(cur)
    return info ? { ...info, fromNamespace: info.originalName === '*' } : null
  }
  if (ts.isPropertyAccessExpression(cur)) {
    const recv = resolveCalleeImportOrigin(cur.expression, nextSeen)
    if (!recv) return null
    return {
      moduleSpec: recv.moduleSpec,
      originalName:
        recv.originalName === '*' ? cur.name.text : `${recv.originalName}.${cur.name.text}`,
      fromNamespace: recv.fromNamespace || recv.originalName === '*',
    }
  }
  if (ts.isElementAccessExpression(cur)) {
    const arg = unwrapRouterExpr(cur.argumentExpression)
    if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) {
      const recv = resolveCalleeImportOrigin(cur.expression, nextSeen)
      if (!recv) return null
      return {
        moduleSpec: recv.moduleSpec,
        originalName: recv.originalName === '*' ? arg.text : `${recv.originalName}.${arg.text}`,
        fromNamespace: recv.fromNamespace || recv.originalName === '*',
      }
    }
  }
  return null
}

function resolveCanonicalCalleeName(expr: ts.Expression, seen = new Set<ts.Node>()): string | null {
  const cur = unwrapRouterExpr(expr)
  if (seen.has(cur)) return null
  const nextSeen = new Set(seen).add(cur)
  if (ts.isIdentifier(cur)) {
    const binding = resolveLexicalBinding(cur, cur.text)
    if (binding && !nextSeen.has(binding)) {
      if (ts.isVariableDeclaration(binding) && binding.initializer) {
        if (ts.isFunctionLike(unwrapRouterExpr(binding.initializer))) return null
        if (ts.isObjectBindingPattern(binding.name)) {
          const origin = resolveCalleeImportOrigin(cur, seen)
          return origin && origin.originalName !== '*' ? origin.originalName : null
        }
        const resolved = resolveCanonicalCalleeName(
          binding.initializer,
          new Set(nextSeen).add(binding),
        )
        if (resolved) return resolved
      }
      if (ts.isFunctionDeclaration(binding) || ts.isClassDeclaration(binding)) return null
      return cur.text
    }
    const importedOriginal = resolveImportedFactoryOriginalName(cur)
    return importedOriginal ?? cur.text
  }
  if (ts.isPropertyAccessExpression(cur)) {
    const recv = resolveCanonicalCalleeName(cur.expression, nextSeen)
    return recv ? `${recv}.${cur.name.text}` : cur.name.text
  }
  if (ts.isElementAccessExpression(cur)) {
    const arg = unwrapRouterExpr(cur.argumentExpression)
    if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) {
      const recv = resolveCanonicalCalleeName(cur.expression, nextSeen)
      return recv ? `${recv}.${arg.text}` : arg.text
    }
  }
  return null
}

function isExpressRouterFactoryCallee(expr: ts.Expression): boolean {
  const canonical = resolveCanonicalCalleeName(expr)
  if (!canonical) return false
  if (EXPRESS_ROUTER_FACTORY_RE.test(canonical)) return true
  const lastDot = canonical.lastIndexOf('.')
  return lastDot >= 0 && EXPRESS_ROUTER_FACTORY_RE.test(canonical.slice(lastDot + 1))
}

function extractRoutePathLiteral(arg: ts.Expression): string | null {
  const unwrapped = unwrapRouterExpr(arg)
  return ts.isStringLiteral(unwrapped) || ts.isNoSubstitutionTemplateLiteral(unwrapped)
    ? unwrapped.text
    : null
}

/**
 * Resolve `expr` to its canonical Express router declaration node (or direct factory call node),
 * or return `null` when `expr` is NOT an Express router binding in lexical scope.
 */
function resolveExpressRouterOrigin(
  expr: ts.Expression,
  seen = new Set<ts.Node>(),
): ts.Node | null {
  const cur = unwrapRouterExpr(expr)
  if (seen.has(cur)) return null
  const nextSeen = new Set(seen).add(cur)

  if (ts.isIdentifier(cur)) {
    const binding = resolveLexicalBinding(cur, cur.text)
    if (!binding || nextSeen.has(binding)) return null
    nextSeen.add(binding)
    if (ts.isParameter(binding)) {
      return isExpressRouterParameter(binding) ? binding : null
    }
    if (!ts.isVariableDeclaration(binding) || !ts.isIdentifier(binding.name)) return null
    if (binding.initializer) {
      const origin = resolveExpressRouterOrigin(binding.initializer, nextSeen)
      if (origin) {
        // Keep the module-level/exported variable binding as identity when initialized by a
        // factory call (e.g. `const router = Router()`), and follow simple identifier aliases.
        return ts.isIdentifier(unwrapRouterExpr(binding.initializer)) ? origin : binding
      }
    }
    if (typeNodeMentionsExpressRouter(binding.type)) return binding
    return null
  }

  if (ts.isCallExpression(cur)) {
    const varDecl = enclosingVarDeclForExpr(cur)
    if (isExpressRouterFactoryCallee(cur.expression)) {
      return varDecl && ts.isIdentifier(varDecl.name) ? varDecl : cur
    }
    // Follow local wrapper functions returning a single Express router expression (e.g.
    // `const createWidgetRouter = () => make({ rateLimit: false }); export default createWidgetRouter()`)
    // so `make(...)` inherits the wrapper call's export identity (`'default'`).
    const calleeExpr = unwrapRouterExpr(cur.expression)
    if (ts.isIdentifier(calleeExpr)) {
      const fnBinding = resolveLexicalBinding(calleeExpr, calleeExpr.text)
      if (fnBinding && !nextSeen.has(fnBinding)) {
        const initExpr =
          ts.isVariableDeclaration(fnBinding) && fnBinding.initializer
            ? unwrapRouterExpr(fnBinding.initializer)
            : null
        const fnNode = ts.isFunctionDeclaration(fnBinding)
          ? fnBinding
          : initExpr && ts.isFunctionLike(initExpr)
            ? initExpr
            : null
        const retExpr = fnNode ? singleReturnedExprFromFunction(fnNode) : null
        if (retExpr) {
          const origin = resolveExpressRouterOrigin(retExpr, new Set(nextSeen).add(fnBinding))
          if (origin) return origin
        }
      }
    } else if (ts.isFunctionLike(calleeExpr)) {
      const retExpr = singleReturnedExprFromFunction(calleeExpr)
      if (retExpr) {
        const origin = resolveExpressRouterOrigin(retExpr, nextSeen)
        if (origin) return origin
      }
    }
    if (ts.isPropertyAccessExpression(cur.expression)) {
      const method = cur.expression.name.text
      if (ROUTER_CHAIN_METHODS.has(method.toLowerCase())) {
        return resolveExpressRouterOrigin(cur.expression.expression, nextSeen)
      }
    }
    if (ts.isElementAccessExpression(cur.expression)) {
      const arg = unwrapRouterExpr(cur.expression.argumentExpression)
      if (
        (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
        ROUTER_CHAIN_METHODS.has(arg.text.toLowerCase())
      ) {
        return resolveExpressRouterOrigin(cur.expression.expression, nextSeen)
      }
    }
  }
  return null
}

function enclosingVarDeclForExpr(expr: ts.Expression): ts.VariableDeclaration | null {
  let cur: ts.Node = expr
  while (cur.parent) {
    const parent = cur.parent
    if (
      ts.isParenthesizedExpression(parent) ||
      ts.isAsExpression(parent) ||
      ts.isSatisfiesExpression(parent) ||
      ts.isTypeAssertionExpression(parent) ||
      ts.isNonNullExpression(parent)
    ) {
      cur = parent
      continue
    }
    // Fluent router chaining: `const r2 = createWidgetRouter({ ... }).get('/x', h) satisfies Router`
    if (
      ts.isPropertyAccessExpression(parent) &&
      parent.expression === cur &&
      ROUTER_CHAIN_METHODS.has(parent.name.text.toLowerCase()) &&
      parent.parent &&
      ts.isCallExpression(parent.parent) &&
      parent.parent.expression === parent
    ) {
      cur = parent.parent
      continue
    }
    if (
      ts.isElementAccessExpression(parent) &&
      parent.expression === cur &&
      parent.parent &&
      ts.isCallExpression(parent.parent) &&
      parent.parent.expression === parent
    ) {
      const arg = unwrapRouterExpr(parent.argumentExpression)
      if (
        (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
        ROUTER_CHAIN_METHODS.has(arg.text.toLowerCase())
      ) {
        cur = parent.parent
        continue
      }
    }
    if (ts.isVariableDeclaration(parent) && parent.initializer === cur) {
      return parent
    }
    return null
  }
  return null
}

function isLocalRouterOriginNode(node: ts.Node): boolean {
  if (ts.isParameter(node)) return isExpressRouterParameter(node)
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
    if (node.initializer) {
      const unwrappedInit = unwrapRouterExpr(node.initializer)
      if (ts.isIdentifier(unwrappedInit)) return false
      return resolveExpressRouterOrigin(node.initializer) !== null
    }
    return typeNodeMentionsExpressRouter(node.type)
  }
  if (ts.isCallExpression(node)) {
    if (enclosingVarDeclForExpr(node)) return false
    return resolveExpressRouterOrigin(node) === node
  }
  return false
}

/**
 * Assign a comment/whitespace-invariant local identity (`local:var:<name>#<ord>` or
 * `local:anon#<ord>`) so prepending comments or lines never shifts a local router's identity.
 */
function stableLocalRouterIdentity(origin: ts.Node, file: ts.SourceFile): string {
  if (
    (ts.isVariableDeclaration(origin) || ts.isParameter(origin)) &&
    ts.isIdentifier(origin.name)
  ) {
    const wantedName = origin.name.text
    let ordinal = 0
    let found = false
    const visit = (node: ts.Node): void => {
      if (found) return
      if (node === origin) {
        found = true
        return
      }
      if (
        (ts.isVariableDeclaration(node) || ts.isParameter(node)) &&
        ts.isIdentifier(node.name) &&
        node.name.text === wantedName &&
        isLocalRouterOriginNode(node)
      ) {
        ordinal++
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
    return `local:var:${wantedName}#${ordinal}`
  }

  let ordinal = 0
  let found = false
  const visit = (node: ts.Node): void => {
    if (found) return
    if (node === origin) {
      found = true
      return
    }
    if (ts.isCallExpression(node) && isLocalRouterOriginNode(node)) {
      ordinal++
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return `local:anon#${ordinal}`
}

function extractRouterMethodCall(
  call: ts.CallExpression,
): { receiver: ts.Expression; method: string } | null {
  if (ts.isPropertyAccessExpression(call.expression)) {
    return { receiver: call.expression.expression, method: call.expression.name.text.toLowerCase() }
  }
  if (ts.isElementAccessExpression(call.expression)) {
    const arg = unwrapRouterExpr(call.expression.argumentExpression)
    if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) {
      return { receiver: call.expression.expression, method: arg.text.toLowerCase() }
    }
  }
  return null
}

function countLocalRouters(file: ts.SourceFile): number {
  const localIds = new Set<string>()
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.arguments.length >= 2) {
      const methodCall = extractRouterMethodCall(node)
      if (methodCall && ROUTE_HANDLER_METHODS.has(methodCall.method)) {
        const id = routerExportIdentity(methodCall.receiver, file)
        if (id?.startsWith('local:')) localIds.add(id)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return localIds.size
}

/**
 * Classify a resolved Express router origin by its module export role (`'default'`,
 * `'named:<exportName>'`, or stable `'local:var:<name>#<ord>'` / `'local:anon#<ord>'`) so route
 * matching never jumps between distinct routers in the same file (for example `adminRouter` vs
 * the default-exported resource `router`, or two local routers sharing `GET /` even after comments
 * are prepended).
 */
function routerExportIdentity(expr: ts.Expression, file: ts.SourceFile): string | null {
  const origin = resolveExpressRouterOrigin(expr)
  if (!origin) return null

  const hasExportKeyword = (node: ts.Node): boolean =>
    Boolean(
      ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword),
    )

  if (ts.isVariableDeclaration(origin) && ts.isIdentifier(origin.name)) {
    const localName = origin.name.text
    for (const stmt of file.statements) {
      if (ts.isExportAssignment(stmt) && !stmt.isExportEquals) {
        const expOrigin = resolveExpressRouterOrigin(stmt.expression)
        if (expOrigin === origin) return 'default'
      } else if (
        ts.isExportDeclaration(stmt) &&
        !stmt.isTypeOnly &&
        stmt.exportClause &&
        ts.isNamedExports(stmt.exportClause)
      ) {
        for (const spec of stmt.exportClause.elements) {
          if (spec.isTypeOnly) continue
          const specIdent = spec.propertyName ?? spec.name
          if (ts.isIdentifier(specIdent) && resolveExpressRouterOrigin(specIdent) === origin) {
            return spec.name.text === 'default' ? 'default' : `named:${spec.name.text}`
          }
        }
      }
    }
    const varStmt = origin.parent?.parent
    if (varStmt && ts.isVariableStatement(varStmt) && hasExportKeyword(varStmt)) {
      return `named:${localName}`
    }
    return stableLocalRouterIdentity(origin, file)
  }

  for (const stmt of file.statements) {
    if (ts.isExportAssignment(stmt) && !stmt.isExportEquals) {
      if (resolveExpressRouterOrigin(stmt.expression) === origin) return 'default'
    }
  }
  return stableLocalRouterIdentity(origin, file)
}

interface EnclosingExpressRouteInfo {
  method: string
  path: string | null
  routerId: string
}

/**
 * If `node`'s IMMEDIATE enclosing function is an Express route callback registered on an actual
 * lexically-bound Express router receiver (`router.get('/path', ..., (req, res) => ...)`), return
 * that route's HTTP method, literal path (when present), and canonical router export identity.
 * Never matches unrelated `.get()` calls (e.g. `cache.get(...)`, even if another function has a
 * `cache: Router` parameter!) or walks out of a nested callback/helper/constructor into an outer
 * route handler.
 */
function enclosingExpressRoute(
  node: ts.Node,
  file: ts.SourceFile,
): EnclosingExpressRouteInfo | null {
  let cur: ts.Node | undefined = node.parent
  while (cur) {
    if (ts.isFunctionLike(cur)) {
      if (ts.isArrowFunction(cur) || ts.isFunctionExpression(cur)) {
        // Unwrap type/paren wrappers around the route handler argument (such as
        // `Router()['get']('/', ((req, res) => ...) satisfies RequestHandler)`).
        let argNode: ts.Node = cur
        while (
          argNode.parent &&
          (ts.isParenthesizedExpression(argNode.parent) ||
            ts.isAsExpression(argNode.parent) ||
            ts.isSatisfiesExpression(argNode.parent) ||
            ts.isTypeAssertionExpression(argNode.parent) ||
            ts.isNonNullExpression(argNode.parent))
        ) {
          argNode = argNode.parent
        }
        if (
          argNode.parent &&
          ts.isCallExpression(argNode.parent) &&
          argNode.parent.arguments.length >= 2 &&
          argNode.parent.arguments.includes(argNode as ts.Expression)
        ) {
          const methodCall = extractRouterMethodCall(argNode.parent)
          if (methodCall && ROUTE_HANDLER_METHODS.has(methodCall.method)) {
            const routerId = routerExportIdentity(methodCall.receiver, file)
            if (routerId) {
              const routePath = extractRoutePathLiteral(argNode.parent.arguments[0]!)
              return { method: methodCall.method, path: routePath, routerId }
            }
          }
        }
      }
      return null
    }
    cur = cur.parent
  }
  return null
}

function routerIdentityMatches(
  srcRouterId: string,
  targetRouterId: string,
  targetFileHasSrcRouterId: boolean,
  srcLocalCount = 0,
  targetLocalCount = 0,
): boolean {
  if (srcRouterId === targetRouterId) return true
  if (targetFileHasSrcRouterId) return false
  // Allow renamed local router matching ONLY when BOTH files have a single unexported local
  // router (never allowing options to jump between multiple local routers sharing a route).
  return (
    srcRouterId.startsWith('local:') &&
    targetRouterId.startsWith('local:') &&
    srcLocalCount === 1 &&
    targetLocalCount === 1
  )
}

/** Whether `targetFile` registers an Express route on `wantedRouterId` (when specified) with `(method, routePath)`. */
function fileHasExactExpressRoute(
  targetFile: ts.SourceFile,
  method: string,
  routePath: string,
  wantedRouterId?: string,
): boolean {
  const normWanted = normalizeRoutePath(routePath)
  let found = false
  const visit = (node: ts.Node): void => {
    if (found) return
    if (ts.isCallExpression(node) && node.arguments.length >= 2) {
      const methodCall = extractRouterMethodCall(node)
      if (methodCall && methodCall.method === method) {
        const routerId = routerExportIdentity(methodCall.receiver, targetFile)
        if (routerId && (!wantedRouterId || routerId === wantedRouterId)) {
          const literalPath = extractRoutePathLiteral(node.arguments[0]!)
          if (literalPath !== null && normalizeRoutePath(literalPath) === normWanted) {
            found = true
            return
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(targetFile)
  return found
}

function fileHasRouterWithIdentity(targetFile: ts.SourceFile, wantedRouterId: string): boolean {
  for (const stmt of targetFile.statements) {
    if (
      wantedRouterId === 'default' &&
      ts.isExportAssignment(stmt) &&
      !stmt.isExportEquals &&
      routerExportIdentity(stmt.expression, targetFile) === 'default'
    ) {
      return true
    }
    if (
      ts.isExportDeclaration(stmt) &&
      !stmt.isTypeOnly &&
      stmt.exportClause &&
      ts.isNamedExports(stmt.exportClause)
    ) {
      for (const spec of stmt.exportClause.elements) {
        if (spec.isTypeOnly) continue
        const specIdent = spec.propertyName ?? spec.name
        if (
          ts.isIdentifier(specIdent) &&
          routerExportIdentity(specIdent, targetFile) === wantedRouterId
        ) {
          return true
        }
      }
    }
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name) &&
          routerExportIdentity(decl.name, targetFile) === wantedRouterId
        ) {
          return true
        }
      }
    }
  }
  let found = false
  const visit = (node: ts.Node): void => {
    if (found) return
    if (ts.isCallExpression(node) && node.arguments.length >= 2) {
      const methodCall = extractRouterMethodCall(node)
      if (methodCall && ROUTE_HANDLER_METHODS.has(methodCall.method)) {
        if (routerExportIdentity(methodCall.receiver, targetFile) === wantedRouterId) {
          found = true
          return
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(targetFile)
  return found
}

function findMatchingTargetObject(
  srcObj: ts.ObjectLiteralExpression,
  srcFile: ts.SourceFile,
  targetFile: ts.SourceFile,
  srcPropNode?: ts.PropertyAssignment,
): { obj: ts.ObjectLiteralExpression | null; emptyCall?: ts.CallExpression } | null {
  // Support nested object literals inside a parent property assignment (e.g. `bookmarks: { ... }`),
  // recursively resolving the parent object literal and matching the same property key in `targetFile`.
  if (
    ts.isPropertyAssignment(srcObj.parent) &&
    ts.isObjectLiteralExpression(srcObj.parent.parent)
  ) {
    const parentKey = propertyKeyName(srcObj.parent)
    if (!parentKey) return null
    const parentMatch = findMatchingTargetObject(
      srcObj.parent.parent,
      srcFile,
      targetFile,
      srcPropNode,
    )
    if (!parentMatch?.obj) return null
    for (const prop of parentMatch.obj.properties) {
      if (
        ts.isPropertyAssignment(prop) &&
        propertyKeyName(prop) === parentKey &&
        ts.isObjectLiteralExpression(prop.initializer)
      ) {
        return { obj: prop.initializer }
      }
    }
    return null
  }
  if (!ts.isCallExpression(srcObj.parent)) return null
  const calleeText = srcObj.parent.expression.getText(srcFile)
  const srcCalleeCanonical = resolveCanonicalCalleeName(srcObj.parent.expression) ?? calleeText
  const srcImportedCallee = resolveCalleeImportOrigin(srcObj.parent.expression)
  const srcLocalText = unwrapRouterExpr(srcObj.parent.expression).getText(srcFile)
  const matchesCallee = (expr: ts.Expression, file: ts.SourceFile): boolean => {
    const unwrapped = unwrapRouterExpr(expr)
    if (srcImportedCallee) {
      const targetImported = resolveCalleeImportOrigin(unwrapped)
      if (targetImported) {
        if (targetImported.originalName === srcImportedCallee.originalName) {
          if (targetImported.moduleSpec === srcImportedCallee.moduleSpec) return true
          if (EXPRESS_ROUTER_FACTORY_RE.test(srcImportedCallee.originalName)) return true
          // Distinct modules exporting the same generic symbol (e.g. `import { list as ordersList }
          // from './orders/service.js'` vs `import { list as productsList } from './products/service.js'`,
          // OR nested `./widgets/notes/service.js` vs `./widgets/service.js`) MUST NOT cross-match on
          // bare `list`, generic `service`, or an ancestor directory: compare the deepest non-generic
          // identity segment (leaf stem) across the full module specifier path!
          const targetLocalText = unwrapped.getText(file)
          const srcSegs = moduleSpecIdentitySegments(srcImportedCallee.moduleSpec)
          const targetSegs = moduleSpecIdentitySegments(targetImported.moduleSpec)
          const srcStem = srcSegs.at(-1) ?? ''
          const targetStem = targetSegs.at(-1) ?? ''
          if (srcSegs.length > 0 && targetSegs.length > 0) {
            if (targetStem === srcStem) {
              if (srcSegs.length === 1 || srcSegs.every((seg) => targetSegs.includes(seg))) {
                return true
              }
            }
            return false
          }
          if (targetLocalText === srcLocalText) {
            return !srcStem || !targetStem || srcStem === targetStem
          }
          return Boolean(srcStem && targetLocalText.toLowerCase().includes(srcStem))
        }
        if (targetImported.fromNamespace !== srcImportedCallee.fromNamespace) {
          const targetCanonical = resolveCanonicalCalleeName(unwrapped)
          return targetCanonical !== null && targetCanonical === srcCalleeCanonical
        }
        return false
      }
      // Reject local function/arrow/class wrappers shadowing an imported factory name
      // (e.g. `import { createWidgetRouter as make } ...; const createWidgetRouter = () => make(...)`).
      if (
        ts.isIdentifier(unwrapped) &&
        isLocalFunctionWrapperBinding(resolveLexicalBinding(unwrapped, unwrapped.text))
      ) {
        return false
      }
    }
    const targetCanonical = resolveCanonicalCalleeName(unwrapped)
    if (targetCanonical !== null) return targetCanonical === srcCalleeCanonical
    return expr.getText(file) === calleeText
  }
  const argIndex = srcObj.parent.arguments.indexOf(srcObj)
  if (argIndex < 0) return null

  const srcRoute = enclosingExpressRoute(srcObj, srcFile)
  const targetHasSrcRouter = Boolean(
    srcRoute && fileHasRouterWithIdentity(targetFile, srcRoute.routerId),
  )
  const srcLocalCount = srcRoute?.routerId.startsWith('local:') ? countLocalRouters(srcFile) : 0
  const targetLocalCount = srcRoute?.routerId.startsWith('local:')
    ? countLocalRouters(targetFile)
    : 0
  const exactRouteExistsInTarget =
    srcRoute?.path != null &&
    fileHasExactExpressRoute(
      targetFile,
      srcRoute.method,
      srcRoute.path,
      targetHasSrcRouter ? srcRoute.routerId : undefined,
    )

  // Also capture any variable binding wrapping a top-level factory call (unwrapping
  // `satisfies Router`, `as Router`, parentheses, etc. so `const r2 = createRouter(...) satisfies Router`
  // keeps its stable `local:var:r2#0` identity and never redirects to `r1`).
  const factoryOwnerId = (call: ts.CallExpression, file: ts.SourceFile): string | null => {
    const varDecl = enclosingVarDeclForExpr(call)
    if (varDecl && ts.isIdentifier(varDecl.name)) {
      return routerExportIdentity(varDecl.name, file)
    }
    return routerExportIdentity(call, file)
  }
  const srcFactoryOwner = !srcRoute ? factoryOwnerId(srcObj.parent, srcFile) : null
  const targetHasSrcFactoryOwner = Boolean(
    srcFactoryOwner && fileHasRouterWithIdentity(targetFile, srcFactoryOwner),
  )

  const srcParams = enclosingFunctionParams(srcPropNode ?? srcObj)
  const srcPropRefs = srcPropNode ? referencedNames(srcPropNode) : new Set<string>()
  const requiredParamIndices: number[] = []
  srcParams.forEach((param, idx) => {
    if (param && srcPropRefs.has(param)) requiredParamIndices.push(idx)
  })

  const srcKeys = new Set(
    srcObj.properties.map(propertyKeyName).filter((k): k is string => k !== null),
  )
  const calls: ts.CallExpression[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && matchesCallee(node.expression, targetFile)) {
      calls.push(node)
    }
    ts.forEachChild(node, visit)
  }
  visit(targetFile)
  if (calls.length === 0) return null

  let srcFactoryLocalCount = 0
  if (srcFactoryOwner?.startsWith('local:')) {
    const countSrc = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        matchesCallee(node.expression, srcFile) &&
        factoryOwnerId(node, srcFile)?.startsWith('local:')
      ) {
        srcFactoryLocalCount++
      }
      ts.forEachChild(node, countSrc)
    }
    countSrc(srcFile)
  }
  const targetFactoryLocalCount = srcFactoryOwner?.startsWith('local:')
    ? calls.filter((c) => factoryOwnerId(c, targetFile)?.startsWith('local:')).length
    : 0

  let best: {
    obj: ts.ObjectLiteralExpression | null
    emptyCall?: ts.CallExpression
    score: number
  } | null = null
  for (const call of calls) {
    const targetRoute = enclosingExpressRoute(call, targetFile)
    let routeBonus = 0
    if (srcRoute) {
      // Never match an unrelated helper call, non-router `.get()` call, nested callback, or a
      // route registered on a DIFFERENT Express router binding in the same file.
      if (!targetRoute || targetRoute.method !== srcRoute.method) continue
      if (
        !routerIdentityMatches(
          srcRoute.routerId,
          targetRoute.routerId,
          targetHasSrcRouter,
          srcLocalCount,
          targetLocalCount,
        )
      ) {
        continue
      }
      if (srcRoute.path !== null && targetRoute.path !== null) {
        const normSrc = normalizeRoutePath(srcRoute.path)
        const normTarget = normalizeRoutePath(targetRoute.path)
        if (normSrc === normTarget) {
          routeBonus = 10_000
        } else if (exactRouteExistsInTarget) {
          // When the exact route exists on the target router (even if unplaceable due to a
          // destructured request param), NEVER redirect the option into a different sibling route!
          continue
        } else if (!normSrc.includes(':') && (normTarget === '/' || normSrc === '/')) {
          routeBonus = 1_000
        } else {
          continue
        }
      } else if (exactRouteExistsInTarget) {
        continue
      } else {
        routeBonus = 1_000
      }
    } else if (targetRoute) {
      // Top-level/factory source call should strongly prefer calls outside route handlers.
      routeBonus = -1_000
    } else if (srcFactoryOwner) {
      const targetOwner = factoryOwnerId(call, targetFile)
      if (targetOwner === srcFactoryOwner) {
        routeBonus = 5_000
      } else if (
        targetOwner &&
        !routerIdentityMatches(
          srcFactoryOwner,
          targetOwner,
          targetHasSrcFactoryOwner,
          srcFactoryLocalCount,
          targetFactoryLocalCount,
        )
      ) {
        continue
      }
    }

    if (requiredParamIndices.length > 0) {
      const targetParams = enclosingFunctionParams(call)
      // Every parameter slot referenced by the restored property (for example `req` at index 0)
      // MUST map to an actual identifier parameter (never missing or destructured `{ query }`).
      if (requiredParamIndices.some((idx) => !targetParams[idx])) continue
    }

    // When multiple `.list(...)` calls appear in the same matched route handler (e.g.
    // `ordersList(...)` and `productsList(...)` inside `GET /products`, or nested child services
    // like `./widgets/notes/service.js` vs `./widgets/service.js`), prefer the call whose deepest
    // module identity segment or identifier matches the route's collection segment.
    const routePathForHint = srcRoute?.path ?? targetRoute?.path ?? ''
    const calleeRouteBonus = scoreCalleeAgainstRoute(call.expression, targetFile, routePathForHint)

    const arg = call.arguments[argIndex]
    if (arg && ts.isObjectLiteralExpression(arg)) {
      let overlap = 0
      for (const prop of arg.properties) {
        const key = propertyKeyName(prop)
        if (key && srcKeys.has(key)) overlap++
      }
      const score = routeBonus + calleeRouteBonus + 10 + overlap
      if (!best || score > best.score) best = { obj: arg, score }
    } else if (argIndex === 0 && call.arguments.length === 0) {
      const score = routeBonus + calleeRouteBonus + 1
      if (!best || score > best.score) best = { obj: null, emptyCall: call, score }
    }
  }
  return best ? { obj: best.obj, ...(best.emptyCall ? { emptyCall: best.emptyCall } : {}) } : null
}

const GENERIC_MODULE_FILENAMES = new Set([
  'index',
  'express',
  'service',
  'services',
  'handler',
  'handlers',
  'router',
  'routes',
  'route',
  'repo',
  'repository',
  'repositories',
  'store',
  'stores',
  'client',
  'clients',
  'api',
  'queries',
  'query',
  'model',
  'models',
  'db',
  'data',
  'util',
  'utils',
  'helper',
  'helpers',
  'src',
  'dist',
  'lib',
])

function normalizeModuleStem(raw: string): string {
  const withoutPrefix = raw.toLowerCase().replace(/^api-resource-/, '')
  return withoutPrefix.length > 3 && withoutPrefix.endsWith('s')
    ? withoutPrefix.slice(0, -1)
    : withoutPrefix
}

function moduleSpecIdentitySegments(spec: string): string[] {
  const segs = spec
    .replace(/\.[^./]+$/, '')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..')
    .map((seg) => seg.toLowerCase())
    .filter((seg) => !seg.startsWith('@') && !GENERIC_MODULE_FILENAMES.has(seg))
  return segs.map(normalizeModuleStem)
}

function moduleSpecLeafStem(spec: string): string {
  return moduleSpecIdentitySegments(spec).at(-1) ?? ''
}

const GENERIC_LIST_CALLEE_NOUNS = new Set([
  'list',
  'get',
  'find',
  'fetch',
  'load',
  'query',
  'search',
  'all',
  'items',
  'item',
  'rows',
  'row',
  'records',
  'record',
  'entries',
  'entry',
  'page',
  'data',
  'results',
  'result',
  'collection',
  'service',
  'repo',
  'repository',
  'store',
  'client',
  'db',
  'api',
  'many',
  'one',
  'first',
  'paginated',
  'paged',
  'filtered',
  'sorted',
  'recent',
  'latest',
])

const EXPRESS_RESPONSE_METHOD_RE =
  /^(?:json|jsonp|send|sendFile|sendStatus|render|end|status|set|header|type|redirect|cookie|clearCookie|append|links|location|format|attachment|download)$/i

function extractResourceStemFromIdent(ident: string): string | null {
  const prefixMatch = /^(?:list|get|find|fetch|load|query|search)([A-Z][A-Za-z0-9]*)$/.exec(ident)
  if (prefixMatch?.[1]) {
    const stem = normalizeModuleStem(prefixMatch[1])
    if (stem && !GENERIC_LIST_CALLEE_NOUNS.has(stem)) return stem
  }
  const suffixMatch = /^([a-z][a-zA-Z0-9]*)(?:List|Query|Search|Feed|Page)$/.exec(ident)
  if (suffixMatch?.[1]) {
    const stem = normalizeModuleStem(suffixMatch[1])
    if (stem && !GENERIC_LIST_CALLEE_NOUNS.has(stem)) return stem
  }
  return null
}

const LIST_CALLEE_NAME_RE =
  /^(?:(?:list|search|query|fetch|load|findAll|findMany|getAll|getMany)(?:[A-Z][A-Za-z0-9]*)?|get[A-Z][A-Za-z0-9]*s|[a-z][a-zA-Z0-9]*(?:List|Query|Search|Feed|Page))$/

const NON_LIST_CALLEE_NAME_RE =
  /^(?:(?:resolve|create|update|delete|remove|destroy|parse|validate|check|verify|assert|format|build|count|exists|has|is)[A-Z]|(?:find|get|load|fetch|read|select)(?:Unique|First|One|Single)(?:OrThrow)?(?:[A-Z]|$)|(?:find|get|load|fetch|read)By[A-Z])|(?:ById|BySlug|ByKey|ByName|ResourceId|Id)$/

function isListOrQueryCallee(calleeExpr: ts.Expression, file: ts.SourceFile): boolean {
  const unwrapped = unwrapRouterExpr(calleeExpr)
  const localNames: string[] = []
  if (ts.isIdentifier(unwrapped)) {
    localNames.push(unwrapped.text)
  } else if (ts.isPropertyAccessExpression(unwrapped)) {
    localNames.push(unwrapped.name.text)
  } else if (ts.isElementAccessExpression(unwrapped)) {
    const arg = unwrapRouterExpr(unwrapped.argumentExpression)
    if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) {
      localNames.push(arg.text)
    }
  } else {
    localNames.push(unwrapped.getText(file))
  }
  const importOrigin = resolveCalleeImportOrigin(unwrapped)
  const origLeaf =
    importOrigin && importOrigin.originalName !== '*' && importOrigin.originalName !== 'default'
      ? (importOrigin.originalName.split('.').at(-1) ?? importOrigin.originalName)
      : null
  // Reject non-list helpers FIRST on their true imported original name (so aliasing
  // `import { resolveWidgetResourceId as loadWidget }` NEVER bypasses the exclusion) and on the
  // local name!
  if (origLeaf && NON_LIST_CALLEE_NAME_RE.test(origLeaf)) return false
  if (localNames.some((name) => NON_LIST_CALLEE_NAME_RE.test(name))) return false
  const candidates =
    origLeaf && !localNames.includes(origLeaf) ? [...localNames, origLeaf] : localNames
  return candidates.some((name) => LIST_CALLEE_NAME_RE.test(name))
}

function extractCalleeResourceStem(
  calleeExpr: ts.Expression,
  file: ts.SourceFile,
  importOrigin?: { moduleSpec: string; originalName: string; fromNamespace: boolean } | null,
): string | null {
  const unwrapped = unwrapRouterExpr(calleeExpr)
  const receiverStem = (expr: ts.Expression): string | null => {
    const recv = unwrapRouterExpr(expr)
    const raw = ts.isIdentifier(recv)
      ? recv.text
      : ts.isPropertyAccessExpression(recv)
        ? recv.name.text
        : null
    if (!raw) return null
    const stem = normalizeModuleStem(raw)
    return stem && !GENERIC_LIST_CALLEE_NOUNS.has(stem) ? stem : null
  }
  if (ts.isPropertyAccessExpression(unwrapped)) {
    const fromMember = extractResourceStemFromIdent(unwrapped.name.text)
    if (fromMember) return fromMember
    if (LIST_CALLEE_NAME_RE.test(unwrapped.name.text)) {
      const fromRecv = receiverStem(unwrapped.expression)
      if (fromRecv) return fromRecv
    }
  } else if (ts.isElementAccessExpression(unwrapped)) {
    const arg = unwrapRouterExpr(unwrapped.argumentExpression)
    if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) {
      const fromMember = extractResourceStemFromIdent(arg.text)
      if (fromMember) return fromMember
      if (LIST_CALLEE_NAME_RE.test(arg.text)) {
        const fromRecv = receiverStem(unwrapped.expression)
        if (fromRecv) return fromRecv
      }
    }
  }
  const direct = extractResourceStemFromIdent(unwrapped.getText(file))
  if (direct) return direct
  if (
    importOrigin &&
    importOrigin.originalName !== '*' &&
    importOrigin.originalName !== 'default'
  ) {
    const origLeaf = importOrigin.originalName.split('.').at(-1) ?? importOrigin.originalName
    const fromOrig = extractResourceStemFromIdent(origLeaf)
    if (fromOrig) return fromOrig
  }
  return null
}

function classifyCalleeAgainstRoute(
  calleeExpr: ts.Expression,
  file: ts.SourceFile,
  routePath: string,
): 'match-leaf' | 'match-name' | 'neutral' | 'mismatch' {
  const collectionSeg =
    routePath
      .split('/')
      .filter((seg) => seg && !seg.startsWith(':'))
      .at(-1)
      ?.toLowerCase() ?? ''
  if (!collectionSeg) return 'neutral'
  const routeStem = normalizeModuleStem(collectionSeg)
  const importOrigin = resolveCalleeImportOrigin(calleeExpr)
  const leafStem = importOrigin ? moduleSpecLeafStem(importOrigin.moduleSpec) : ''
  const explicitCalleeStem = extractCalleeResourceStem(calleeExpr, file, importOrigin)
  if (explicitCalleeStem) {
    if (explicitCalleeStem !== routeStem) {
      // An explicit callee identifier naming a DIFFERENT resource (e.g. `listNotes` inside
      // `GET /widgets`, even from a shared barrel `./catalog.js`) is ALWAYS a mismatch.
      return 'mismatch'
    }
    // An explicit callee identifier naming the TARGET resource (e.g. `listWidgets` imported from
    // a neutral barrel `./catalog.js`) matches the route even when the barrel filename differs!
    return leafStem === routeStem ? 'match-leaf' : 'match-name'
  }
  if (leafStem) {
    // Prioritize the deepest non-generic module segment (for example `./widgets/notes/service.js`
    // owns `note`, NOT `widget`) so a nested child resource service never steals filters from the
    // parent resource service (`./widgets/service.js`).
    return leafStem === routeStem ? 'match-leaf' : 'mismatch'
  }
  const calleeNameHints =
    `${calleeExpr.getText(file)} ${resolveCanonicalCalleeName(calleeExpr) ?? ''}`.toLowerCase()
  if (
    calleeNameHints.includes(collectionSeg) ||
    (routeStem && calleeNameHints.includes(routeStem))
  ) {
    return 'match-name'
  }
  return 'neutral'
}

function scoreCalleeAgainstRoute(
  calleeExpr: ts.Expression,
  file: ts.SourceFile,
  routePath: string,
): number {
  const kind = classifyCalleeAgainstRoute(calleeExpr, file, routePath)
  if (kind === 'match-leaf') return 1_000
  if (kind === 'match-name') return 500
  if (kind === 'mismatch') return -500
  return 0
}

function isExpressResponseCall(callExpr: ts.CallExpression, responseParam: string | null): boolean {
  let cur: ts.Expression = unwrapRouterExpr(callExpr.expression)
  let sawResponseMethod = false
  while (true) {
    if (ts.isPropertyAccessExpression(cur)) {
      if (EXPRESS_RESPONSE_METHOD_RE.test(cur.name.text)) {
        sawResponseMethod = true
      }
      cur = unwrapRouterExpr(cur.expression)
      continue
    }
    if (ts.isElementAccessExpression(cur)) {
      const arg = unwrapRouterExpr(cur.argumentExpression)
      if (
        (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
        EXPRESS_RESPONSE_METHOD_RE.test(arg.text)
      ) {
        sawResponseMethod = true
      }
      cur = unwrapRouterExpr(cur.expression)
      continue
    }
    if (ts.isCallExpression(cur)) {
      cur = unwrapRouterExpr(cur.expression)
      continue
    }
    break
  }
  if (!sawResponseMethod || !ts.isIdentifier(cur)) return false
  if (responseParam) return cur.text === responseParam
  return cur.text === 'res' || cur.text === 'response'
}

function exprContainsRequestQueryReadWithBindings(
  expr: ts.Expression,
  requestParam: string,
  localVarInits: ReadonlyMap<string, ts.Expression>,
  seen = new Set<ts.Node>(),
): boolean {
  const u = unwrapRouterExpr(expr)
  if (seen.has(u)) return false
  const nextSeen = new Set(seen).add(u)
  if (exprContainsRequestQueryRead(u, requestParam)) return true
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (ts.isIdentifier(node)) {
      const init = localVarInits.get(node.text)
      if (
        init &&
        exprContainsRequestQueryReadWithBindings(init, requestParam, localVarInits, nextSeen)
      ) {
        found = true
      }
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(u)
  return found
}

function collectBindingPatternNames(pattern: ts.BindingName, out: Set<string>): void {
  if (ts.isIdentifier(pattern)) {
    out.add(pattern.text)
    return
  }
  for (const el of pattern.elements) {
    if (ts.isBindingElement(el)) collectBindingPatternNames(el.name, out)
  }
}

function collectNestedDeclaredBindings(sf: ts.SourceFile): Set<string> {
  const nested = new Set<string>()
  const visit = (node: ts.Node, depth: number): void => {
    if (ts.isImportDeclaration(node)) return
    if (depth > 0) {
      if (ts.isVariableDeclaration(node)) {
        collectBindingPatternNames(node.name, nested)
      } else if (ts.isParameter(node)) {
        collectBindingPatternNames(node.name, nested)
      } else if (
        (ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isClassDeclaration(node) ||
          ts.isClassExpression(node) ||
          ts.isEnumDeclaration(node)) &&
        node.name
      ) {
        nested.add(node.name.text)
      } else if (ts.isCatchClause(node) && node.variableDeclaration) {
        collectBindingPatternNames(node.variableDeclaration.name, nested)
      }
    }
    const nextDepth =
      ts.isBlock(node) ||
      ts.isFunctionLike(node) ||
      ts.isCatchClause(node) ||
      ts.isForStatement(node) ||
      ts.isForInStatement(node) ||
      ts.isForOfStatement(node)
        ? depth + 1
        : depth
    ts.forEachChild(node, (child) => visit(child, nextDepth))
  }
  for (const stmt of sf.statements) visit(stmt, 0)
  return nested
}

function isNameDeclaredWithinEnclosingScopes(
  targetNode: ts.Node,
  boundaryNode: ts.Node,
  name: string,
): boolean {
  let cur: ts.Node | undefined = targetNode.parent
  while (cur) {
    if (ts.isBlock(cur) || ts.isCaseClause(cur) || ts.isDefaultClause(cur)) {
      for (const stmt of cur.statements) {
        if (ts.isVariableStatement(stmt)) {
          const names = new Set<string>()
          for (const decl of stmt.declarationList.declarations) {
            collectBindingPatternNames(decl.name, names)
          }
          if (names.has(name)) return true
        } else if (
          (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) &&
          stmt.name?.text === name
        ) {
          return true
        }
      }
    } else if (ts.isFunctionLike(cur)) {
      const names = new Set<string>()
      for (const param of cur.parameters) collectBindingPatternNames(param.name, names)
      if (names.has(name)) return true
    } else if (ts.isCatchClause(cur) && cur.variableDeclaration) {
      const names = new Set<string>()
      collectBindingPatternNames(cur.variableDeclaration.name, names)
      if (names.has(name)) return true
    }
    if (cur === boundaryNode) break
    cur = cur.parent
  }
  return false
}
export interface RouterFeatureReinjectionOptions {
  /** TypeScript declarations for the router factory options (e.g. installed `dist/router.d.ts`). */
  routerDeclarations?: string
  /** Optional legacy router template carrying `// optional: <feature>` markers for inline calls. */
  legacySource?: string
}

function enclosingFunctionParams(node: ts.Node): string[] {
  let cur: ts.Node | undefined = node.parent
  while (cur) {
    if (ts.isFunctionLike(cur)) {
      return cur.parameters.map((p) => (ts.isIdentifier(p.name) ? p.name.text : ''))
    }
    cur = cur.parent
  }
  return []
}

/**
 * Rewrite free identifier references inside `propNode` according to `renames` (never touching
 * property keys or property-access member names), so restoring an optional property into a route
 * handler whose `(req, res)` parameters were renamed (e.g. to `(request, response)`) never emits
 * dangling identifiers.
 */
function renderNodeTextWithIdentifierRenames(
  rootNode: ts.Node,
  srcFile: ts.SourceFile,
  renames: ReadonlyMap<string, string>,
  useFullText = false,
  renameDeclNames?: ReadonlySet<string>,
): string {
  const baseStart = useFullText ? rootNode.getFullStart() : rootNode.getStart(srcFile)
  const raw = useFullText ? rootNode.getFullText(srcFile) : rootNode.getText(srcFile)
  if (renames.size === 0) return raw
  const edits: Array<{ start: number; end: number; replacement: string }> = []
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) {
      const replacement = renames.get(node.text)
      if (replacement) {
        const parent = node.parent
        const allowDeclRename = Boolean(renameDeclNames?.has(node.text))
        const isDeclName =
          (ts.isVariableDeclaration(parent) && parent.name === node) ||
          (ts.isFunctionDeclaration(parent) && parent.name === node) ||
          (ts.isClassDeclaration(parent) && parent.name === node)
        const isNonRef =
          (ts.isPropertyAssignment(parent) && parent.name === node) ||
          (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
          (ts.isParameter(parent) && parent.name === node) ||
          (!allowDeclRename && isDeclName) ||
          (ts.isImportSpecifier(parent) && (parent.name === node || parent.propertyName === node))
        if (!isNonRef) {
          if (ts.isShorthandPropertyAssignment(parent) && parent.name === node) {
            edits.push({
              start: node.getStart(srcFile) - baseStart,
              end: node.getEnd() - baseStart,
              replacement: `${node.text}: ${replacement}`,
            })
          } else {
            edits.push({
              start: node.getStart(srcFile) - baseStart,
              end: node.getEnd() - baseStart,
              replacement,
            })
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.isPropertyAssignment(rootNode) ? rootNode.initializer : rootNode)
  if (edits.length === 0) return raw
  let out = raw
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = `${out.slice(0, edit.start)}${edit.replacement}${out.slice(edit.end)}`
  }
  return out
}

function renderPropertyTextWithParamRenames(
  propNode: ts.PropertyAssignment,
  srcFile: ts.SourceFile,
  renames: ReadonlyMap<string, string>,
): string {
  return renderNodeTextWithIdentifierRenames(propNode, srcFile, renames, false)
}

function buildParamRenameMap(srcNode: ts.Node, targetNode: ts.Node): Map<string, string> {
  const srcParams = enclosingFunctionParams(srcNode)
  const targetParams = enclosingFunctionParams(targetNode)
  const renames = new Map<string, string>()
  const len = Math.min(srcParams.length, targetParams.length)
  for (let i = 0; i < len; i++) {
    const from = srcParams[i]
    const to = targetParams[i]
    if (from && to && from !== to) renames.set(from, to)
  }
  return renames
}

interface DocumentedQueryTarget {
  param: string
  method?: string
  routePath?: string
}

const DOCUMENTED_HTTP_METHOD_RE = new RegExp(
  `\\b(${[...ROUTE_HANDLER_METHODS]
    .sort((a, b) => b.length - a.length)
    .map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')})\\s+(\\/[A-Za-z0-9_/:.-]*)`,
  'i',
)

/**
 * Inspect router factory TypeScript declarations (for example `dist/router.d.ts`) to find a query
 * parameter name documented as `?param=` (and any associated HTTP method + route path such as
 * `` `GET /widgets` `` or `` `HEAD /sizes` ``) in the JSDoc of option property `optionKey`.
 */
function extractDocumentedQueryTarget(
  routerDeclarations: string,
  optionKey: string,
): DocumentedQueryTarget | null {
  const sf = ts.createSourceFile('router.d.ts', routerDeclarations, ts.ScriptTarget.Latest, true)
  let found: DocumentedQueryTarget | null = null
  const visit = (node: ts.Node): void => {
    if (found) return
    if (
      ts.isPropertySignature(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === optionKey
    ) {
      const leading = routerDeclarations.slice(node.getFullStart(), node.getStart(sf))
      const match = /\?([A-Za-z_$][\w$]*)=/.exec(leading)
      if (match?.[1]) {
        const routeMatch = DOCUMENTED_HTTP_METHOD_RE.exec(leading)
        const cleanedRoutePath = routeMatch?.[2]
          ? routeMatch[2].replace(/[.,;:)\]]+$/, '') || '/'
          : undefined
        found = {
          param: match[1],
          ...(routeMatch?.[1] ? { method: routeMatch[1].toLowerCase() } : {}),
          ...(cleanedRoutePath ? { routePath: cleanedRoutePath } : {}),
        }
        return
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return found
}

interface InlineQueryListTarget {
  obj: ts.ObjectLiteralExpression | null
  emptyCall?: ts.CallExpression
  requestParam: string
  queryHelper: string | null
  existingKeys: Set<string>
}

function normalizeRoutePath(routePath: string): string {
  const trimmed = routePath.trim()
  if (trimmed === '/') return '/'
  return trimmed.replace(/\/+$/, '') || '/'
}

function routePathMatchesDocumented(handlerPath: string, docPath: string): boolean {
  const h = normalizeRoutePath(handlerPath)
  const d = normalizeRoutePath(docPath)
  if (h === d) return true
  // Subrouter mounted at the collection base (e.g. `router.get('/', ...)` for documented `GET /items`).
  if (!d.includes(':') && h === '/') return true
  return false
}

function unwrapRouterExpr(expr: ts.Expression): ts.Expression {
  let cur = expr
  for (;;) {
    if (ts.isParenthesizedExpression(cur)) cur = cur.expression
    else if (ts.isAsExpression(cur)) cur = cur.expression
    else if (ts.isSatisfiesExpression(cur)) cur = cur.expression
    else if (ts.isTypeAssertionExpression(cur)) cur = cur.expression
    else if (ts.isNonNullExpression(cur)) cur = cur.expression
    else return cur
  }
}

function isRequestQueryObject(expr: ts.Expression, requestParam: string): boolean {
  const cur = unwrapRouterExpr(expr)
  if (ts.isPropertyAccessExpression(cur)) {
    const base = unwrapRouterExpr(cur.expression)
    return ts.isIdentifier(base) && base.text === requestParam && cur.name.text === 'query'
  }
  if (ts.isElementAccessExpression(cur) && cur.argumentExpression) {
    const base = unwrapRouterExpr(cur.expression)
    const arg = unwrapRouterExpr(cur.argumentExpression)
    return (
      ts.isIdentifier(base) &&
      base.text === requestParam &&
      (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
      arg.text === 'query'
    )
  }
  return false
}

function isRequestQueryFieldRead(expr: ts.Expression, requestParam: string): boolean {
  const cur = unwrapRouterExpr(expr)
  if (ts.isPropertyAccessExpression(cur)) {
    return isRequestQueryObject(cur.expression, requestParam)
  }
  if (ts.isElementAccessExpression(cur) && cur.argumentExpression) {
    return isRequestQueryObject(cur.expression, requestParam)
  }
  return false
}

function exprContainsRequestQueryRead(expr: ts.Expression, requestParam: string): boolean {
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (
      ts.isArrowFunction(node) ||
      ts.isFunctionExpression(node) ||
      ts.isFunctionDeclaration(node)
    ) {
      return
    }
    if (ts.isExpression(node) && isRequestQueryFieldRead(node, requestParam)) {
      found = true
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(expr)
  return found
}

/**
 * Locate an inline Express route handler in `targetFile` matching `routeTarget` (when a route
 * method/path is documented in declarations) that passes an options object literal populated from
 * `<requestParam>.query.<key>` (including type assertions, bracket access, or helper calls) into
 * a service call, inferring the actual request parameter name and query-string parser helper
 * directly from the target AST.
 */
function findInlineQueryListTarget(
  targetFile: ts.SourceFile,
  routeTarget?: Pick<DocumentedQueryTarget, 'method' | 'routePath'>,
  wantedRouterId = 'default',
  srcLocalCount = 0,
): InlineQueryListTarget | null {
  const expectedMethod = routeTarget?.method ?? 'get'
  const hasWantedRouter = fileHasRouterWithIdentity(targetFile, wantedRouterId)
  const targetLocalCount = wantedRouterId.startsWith('local:') ? countLocalRouters(targetFile) : 0
  const exactRouteExists = Boolean(
    routeTarget?.routePath &&
    fileHasExactExpressRoute(
      targetFile,
      expectedMethod,
      routeTarget.routePath,
      hasWantedRouter ? wantedRouterId : undefined,
    ),
  )
  let best: { target: InlineQueryListTarget; score: number } | null = null
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.arguments.length >= 2) {
      const methodCall = extractRouterMethodCall(node)
      if (methodCall && methodCall.method === expectedMethod) {
        const routerId = routerExportIdentity(methodCall.receiver, targetFile)
        if (
          !routerId ||
          !routerIdentityMatches(
            wantedRouterId,
            routerId,
            hasWantedRouter,
            srcLocalCount,
            targetLocalCount,
          )
        ) {
          ts.forEachChild(node, visit)
          return
        }
        const handlerPath = extractRoutePathLiteral(node.arguments[0]!)
        if (routeTarget?.routePath) {
          if (!handlerPath) {
            ts.forEachChild(node, visit)
            return
          }
          if (exactRouteExists) {
            if (normalizeRoutePath(handlerPath) !== normalizeRoutePath(routeTarget.routePath)) {
              ts.forEachChild(node, visit)
              return
            }
          } else if (!routePathMatchesDocumented(handlerPath, routeTarget.routePath)) {
            ts.forEachChild(node, visit)
            return
          }
        }
        const handler = unwrapRouterExpr(node.arguments[node.arguments.length - 1]!)
        if (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler)) {
          const firstParam = handler.parameters[0]
          const secondParam = handler.parameters[1]
          const requestParam =
            firstParam && ts.isIdentifier(firstParam.name) ? firstParam.name.text : null
          const responseParam =
            secondParam && ts.isIdentifier(secondParam.name) ? secondParam.name.text : null
          if (requestParam) {
            const isCollectionPath = handlerPath !== null && !handlerPath.includes(':')
            // Collect handler-local variable initializers so shorthand options like
            // `const limit = Number(req.query.limit); list({ limit })` still count as query reads.
            const localVarInits = new Map<string, ts.Expression>()
            const collectLocalVars = (n: ts.Node): void => {
              if (
                n !== handler.body &&
                (ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n))
              ) {
                return
              }
              if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
                localVarInits.set(n.name.text, n.initializer)
              }
              ts.forEachChild(n, collectLocalVars)
            }
            collectLocalVars(handler.body)
            const scanHandler = (inner: ts.Node): void => {
              if (
                inner !== handler.body &&
                (ts.isArrowFunction(inner) ||
                  ts.isFunctionExpression(inner) ||
                  ts.isFunctionDeclaration(inner))
              ) {
                return
              }
              if (ts.isCallExpression(inner) && !isExpressResponseCall(inner, responseParam)) {
                const calleeClass = classifyCalleeAgainstRoute(
                  inner.expression,
                  targetFile,
                  routeTarget?.routePath ?? handlerPath ?? '',
                )
                const isListLikeCallee = isListOrQueryCallee(inner.expression, targetFile)
                // NEVER target a call explicitly belonging to a DIFFERENT resource (e.g.
                // `listNotes(...)` inside `GET /widgets`) OR a non-list helper call such as
                // `resolveWidgetResourceId({ resourceId: String(req.query.slug) })`!
                if (calleeClass !== 'mismatch' && isListLikeCallee) {
                  const exactPathMatch = Boolean(
                    routeTarget?.routePath &&
                    handlerPath !== null &&
                    normalizeRoutePath(handlerPath) === normalizeRoutePath(routeTarget.routePath),
                  )
                  const calleePriority =
                    calleeClass === 'match-leaf'
                      ? 55_000
                      : calleeClass === 'match-name'
                        ? 50_000
                        : 0
                  if (
                    inner.arguments.length >= 1 &&
                    ts.isObjectLiteralExpression(inner.arguments[0]!)
                  ) {
                    const obj = inner.arguments[0]!
                    let queryReads = 0
                    let detectedHelper: string | null = null
                    const existingKeys = new Set<string>()
                    const inspectValueExpr = (expr: ts.Expression): void => {
                      const init = unwrapRouterExpr(expr)
                      if (
                        ts.isCallExpression(init) &&
                        ts.isIdentifier(init.expression) &&
                        init.arguments.length === 1 &&
                        isRequestQueryFieldRead(init.arguments[0]!, requestParam)
                      ) {
                        queryReads++
                        if (!detectedHelper) {
                          // ONLY reuse Molecule's verified `queryString` helper imported from
                          // `@molecule/api-resource` (never arbitrary user wrappers or aliases like
                          // `const asString = String`, which turn omitted params into `"undefined"`).
                          const helperOrigin = resolveCalleeImportOrigin(init.expression)
                          if (
                            helperOrigin?.moduleSpec === '@molecule/api-resource' &&
                            helperOrigin.originalName === 'queryString' &&
                            !isNameDeclaredWithinEnclosingScopes(obj, handler, init.expression.text)
                          ) {
                            detectedHelper = init.expression.text
                          }
                        }
                      } else if (
                        exprContainsRequestQueryReadWithBindings(init, requestParam, localVarInits)
                      ) {
                        queryReads++
                      }
                    }
                    for (const prop of obj.properties) {
                      const k = propertyKeyName(prop)
                      if (k) existingKeys.add(k)
                      if (ts.isShorthandPropertyAssignment(prop)) {
                        const bound = localVarInits.get(prop.name.text)
                        if (bound) inspectValueExpr(bound)
                        continue
                      }
                      if (!ts.isPropertyAssignment(prop)) continue
                      inspectValueExpr(prop.initializer)
                    }
                    const looksLikeListCall =
                      isListLikeCallee &&
                      (calleeClass === 'match-leaf' ||
                        calleeClass === 'match-name' ||
                        [...existingKeys].some((k) =>
                          /^(?:limit|offset|page|perPage|pageSize|cursor|sort|order|tag|q|search|filter|status|author)$/i.test(
                            k,
                          ),
                        ))
                    if (queryReads > 0 || looksLikeListCall) {
                      const score =
                        (exactPathMatch ? 1_000_000 : 0) +
                        calleePriority +
                        (queryReads > 0 ? 10_000 : 0) +
                        (isCollectionPath ? 1_000 : 0) +
                        queryReads +
                        10
                      if (!best || score > best.score) {
                        best = {
                          target: { obj, requestParam, queryHelper: detectedHelper, existingKeys },
                          score,
                        }
                      }
                    }
                  } else if (
                    inner.arguments.length === 0 &&
                    isListLikeCallee &&
                    (calleeClass === 'match-leaf' || calleeClass === 'match-name')
                  ) {
                    const score =
                      (exactPathMatch ? 1_000_000 : 0) +
                      calleePriority +
                      (isCollectionPath ? 1_000 : 0) +
                      1
                    if (!best || score > best.score) {
                      best = {
                        target: {
                          obj: null,
                          emptyCall: inner,
                          requestParam,
                          queryHelper: null,
                          existingKeys: new Set(),
                        },
                        score,
                      }
                    }
                  }
                }
              }
              ts.forEachChild(inner, scanHandler)
            }
            scanHandler(handler.body)
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(targetFile)
  return best ? (best as { target: InlineQueryListTarget; score: number }).target : null
}

function formatOptionalPropLine(
  entry: OptionalPropertyMatch,
  srcFile: ts.SourceFile,
  indent: string,
  paramRenames?: ReadonlyMap<string, string>,
): string {
  const propText =
    paramRenames && paramRenames.size > 0
      ? renderPropertyTextWithParamRenames(entry.node, srcFile, paramRenames)
      : entry.node.getText(srcFile)
  const srcIndent = lineIndentAt(srcFile.text, entry.node.getStart(srcFile))
  const reindented = propText
    .split('\n')
    .map((line, idx) => {
      if (idx === 0) return `${indent}${line}`
      if (srcIndent && line.startsWith(srcIndent)) return `${indent}${line.slice(srcIndent.length)}`
      return line
    })
    .join('\n')
  if (entry.style === 'trailing') {
    return `${reindented}, ${entry.commentText}`
  }
  return `${indent}${entry.commentText}\n${reindented},`
}

/**
 * The project's router file with the feature routers and feature-associated optional properties
 * (`// optional: <feature>`) it lacks added, for the features the stack now has.
 *
 * @param existing - The project's router file.
 * @param source - The resource's editable router source (registry `expressRouter`).
 * @param features - The features its routes mark (`optional`).
 * @param enabled - The features the stack has.
 * @param options - Optional router declarations or legacy source used for generic cross-format
 *   bridging when `existing` does not call the factory declared in `source`.
 * @returns The file with each missing option property and feature router block inserted,
 *   or undefined when nothing is missing (or when a required option cannot be placed cleanly).
 */
export function routerWithAddedFeatures(
  existing: string,
  source: string,
  features: readonly string[],
  enabled: ReadonlySet<string>,
  options?: RouterFeatureReinjectionOptions,
): string | undefined {
  // Strip currently-disabled optional features from the template BEFORE restoring so enabling a
  // parent optional feature never re-introduces a disabled nested child feature.
  const activeSource = routerWithFeatures(source, features, enabled)
  const file = ts.createSourceFile('router.ts', activeSource, ts.ScriptTarget.Latest, true)
  const target = ts.createSourceFile('router.ts', existing, ts.ScriptTarget.Latest, true)
  const existingExportedValues = exportedRouterValueNames(existing)
  const occupiedNames = new Set(
    target.statements.flatMap((stmt) => [
      ...declaredNames(stmt),
      ...exportedNames(stmt),
      ...importedBindingNames(stmt),
      ...typeDeclaredNames(stmt),
    ]),
  )
  const hasExportedFeatureRouter = (feature: string): boolean =>
    resolveExportedFeatureRouterName(existingExportedValues, featureRouterName(feature)) !== null
  const blocks = featureBlocks(file, features)
  // Only skip optional properties inside feature blocks that are ACTUALLY missing in `existing`
  // (being appended as whole blocks); if a feature block already exists in `existing`, keep its
  // nested optional properties so enabling a child feature later inserts cleanly inside it.
  const blocksBeingAddedStmtIndices = new Set<number>()
  for (const [feature, block] of blocks) {
    if (enabled.has(feature) && !hasExportedFeatureRouter(feature)) {
      for (const idx of block) blocksBeingAddedStmtIndices.add(idx)
    }
  }

  // Restore any missing `// optional: <feature>` property assignments inside matching object
  // literals in kept statements (e.g. optional filter flags on router factories or list handlers).
  const rawOptionalPropsToRestore = collectOptionalProperties(file, activeSource, features).filter(
    (entry) => {
      if (!enabled.has(entry.feature)) return false
      return !file.statements.some(
        (stmt, idx) =>
          blocksBeingAddedStmtIndices.has(idx) &&
          entry.start >= stmt.getFullStart() &&
          entry.end <= stmt.getEnd(),
      )
    },
  )
  // Track which outer optional properties are ACTUALLY missing in `existing` (being restored as a
  // whole): skip nested optional properties inside those missing parents (the parent already
  // carries its enabled nested properties), while KEEPING nested optional properties whose parent
  // already exists in `existing` so enabling a child feature later inserts cleanly inside it.
  const missingOptionalNodes = new Set<ts.Node>()
  for (const entry of rawOptionalPropsToRestore) {
    const key = propertyKeyName(entry.node)
    if (!key) continue
    const matched = findMatchingTargetObject(entry.objectLiteral, file, target, entry.node)
    const alreadyPresent = Boolean(
      matched?.obj?.properties.some((prop) => propertyKeyName(prop) === key),
    )
    if (!alreadyPresent) missingOptionalNodes.add(entry.node)
  }
  const optionalPropsToRestore = rawOptionalPropsToRestore.filter((entry) => {
    let cur: ts.Node | undefined = entry.node.parent
    while (cur) {
      if (missingOptionalNodes.has(cur)) return false
      cur = cur.parent
    }
    return true
  })

  const activeLegacySource = options?.legacySource
    ? routerWithFeatures(options.legacySource, features, enabled)
    : undefined
  const legacyFile = activeLegacySource
    ? ts.createSourceFile('legacy-router.ts', activeLegacySource, ts.ScriptTarget.Latest, true)
    : null
  const legacyOptionalProps =
    legacyFile && activeLegacySource
      ? collectOptionalProperties(legacyFile, activeLegacySource, features)
      : []

  // Resolve aliased or locally shadowed imports from `source` against `target` BEFORE rendering
  // restored optional properties and appended feature router blocks so e.g.
  // `import { createWidgetRouter as make } ...; const createWidgetRouter = () => make(...)`
  // rewrites `createWidgetRouter.reactions()` -> `make.reactions()` and never collides with local
  // declarations (zero TS2440 / TS2339).
  const targetLocalDecls = new Set<string>()
  for (const stmt of target.statements) {
    if (ts.isImportDeclaration(stmt)) continue
    for (const name of declaredNames(stmt)) targetLocalDecls.add(name)
  }
  const targetNestedDecls = collectNestedDeclaredBindings(target)
  const allTargetIdents = new Set<string>()
  const collectTargetIdents = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) allTargetIdents.add(node.text)
    ts.forEachChild(node, collectTargetIdents)
  }
  collectTargetIdents(target)
  const existingImportByKey = new Map<string, string>()
  const existingDefaultImportByModule = new Map<string, string>()
  const existingNamespaceImportByModule = new Map<string, string>()
  const targetImportedNames = new Set<string>()
  const targetTypeOnlyImportedNames = new Set<string>()
  for (const imp of target.statements.filter(ts.isImportDeclaration)) {
    if (!ts.isStringLiteral(imp.moduleSpecifier)) continue
    const spec = imp.moduleSpecifier.text
    const clause = imp.importClause
    if (!clause) continue
    if (clause.isTypeOnly) {
      if (clause.name) targetTypeOnlyImportedNames.add(clause.name.text)
      const nb = clause.namedBindings
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) targetTypeOnlyImportedNames.add(el.name.text)
      } else if (nb && ts.isNamespaceImport(nb)) {
        targetTypeOnlyImportedNames.add(nb.name.text)
      }
      continue
    }
    if (clause.name) {
      existingDefaultImportByModule.set(spec, clause.name.text)
      targetImportedNames.add(clause.name.text)
    }
    const nb = clause.namedBindings
    if (nb && ts.isNamedImports(nb)) {
      for (const el of nb.elements) {
        if (el.isTypeOnly) {
          targetTypeOnlyImportedNames.add(el.name.text)
          continue
        }
        const orig = (el.propertyName ?? el.name).text
        existingImportByKey.set(`${spec}\0${orig}`, el.name.text)
        targetImportedNames.add(el.name.text)
      }
    } else if (nb && ts.isNamespaceImport(nb)) {
      existingNamespaceImportByModule.set(spec, nb.name.text)
      targetImportedNames.add(nb.name.text)
    }
  }
  // Also recognize top-level AWAITED dynamic `await import('<spec>')` bindings (including
  // two-step `const p = import('<spec>'); const { createWidgetRouter } = await p`) so reinjection
  // reuses them instead of emitting duplicate static imports (zero TS2440) while NEVER treating
  // an un-awaited Promise `const p = import('<spec>')` as a module namespace (zero TS2339)!
  const pendingImportPromises = new Map<string, string>()
  for (const stmt of target.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
      const rawSpec = extractRawDynamicImportCallSpec(decl.initializer)
      if (rawSpec) pendingImportPromises.set(decl.name.text, rawSpec)
    }
  }
  const extractAwaitedDynamicImportSpec = (expr: ts.Expression | undefined): string | null => {
    if (!expr) return null
    const u = unwrapRouterExpr(expr)
    if (!ts.isAwaitExpression(u)) return null
    const inner = unwrapRouterExpr(u.expression)
    const directSpec = extractRawDynamicImportCallSpec(inner)
    if (directSpec) return directSpec
    if (ts.isIdentifier(inner)) return pendingImportPromises.get(inner.text) ?? null
    return null
  }
  for (const stmt of target.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      const dynSpec = extractAwaitedDynamicImportSpec(decl.initializer)
      if (!dynSpec) continue
      if (ts.isIdentifier(decl.name)) {
        if (!existingNamespaceImportByModule.has(dynSpec)) {
          existingNamespaceImportByModule.set(dynSpec, decl.name.text)
        }
        targetImportedNames.add(decl.name.text)
      } else if (ts.isObjectBindingPattern(decl.name)) {
        for (const el of decl.name.elements) {
          if (el.dotDotDotToken || !ts.isIdentifier(el.name)) continue
          const orig = bindingElementKey(el)
          if (!orig) continue
          if (orig === 'default') {
            if (!existingDefaultImportByModule.has(dynSpec)) {
              existingDefaultImportByModule.set(dynSpec, el.name.text)
            }
          } else if (!existingImportByKey.has(`${dynSpec}\0${orig}`)) {
            existingImportByKey.set(`${dynSpec}\0${orig}`, el.name.text)
          }
          targetImportedNames.add(el.name.text)
        }
      }
    }
  }
  const isShadowedOrOccupied = (name: string): boolean =>
    targetLocalDecls.has(name) ||
    targetNestedDecls.has(name) ||
    targetImportedNames.has(name) ||
    targetTypeOnlyImportedNames.has(name)
  const sourceImportRenames = new Map<string, string>()
  const alreadySatisfiedSourceImports = new Set<string>()
  const freshImportAliasBySourceName = new Map<string, string>()
  const pickFreshAlias = (base: string): string => {
    const cap = base.charAt(0).toUpperCase() + base.slice(1)
    let candidate = `__mlcl${cap}`
    let n = 2
    while (allTargetIdents.has(candidate)) candidate = `__mlcl${cap}${n++}`
    allTargetIdents.add(candidate)
    return candidate
  }
  const importSourceFiles = legacyFile ? [file, legacyFile] : [file]
  for (const importSrcFile of importSourceFiles) {
    for (const srcImp of importSrcFile.statements.filter(ts.isImportDeclaration)) {
      if (srcImp.importClause?.isTypeOnly || !ts.isStringLiteral(srcImp.moduleSpecifier)) continue
      const spec = srcImp.moduleSpecifier.text
      const clause = srcImp.importClause
      if (!clause) continue
      if (clause.name) {
        const srcLocal = clause.name.text
        if (!alreadySatisfiedSourceImports.has(srcLocal) && !sourceImportRenames.has(srcLocal)) {
          const existingLocal = existingDefaultImportByModule.get(spec)
          if (existingLocal && !targetNestedDecls.has(existingLocal)) {
            alreadySatisfiedSourceImports.add(srcLocal)
            if (existingLocal !== srcLocal) sourceImportRenames.set(srcLocal, existingLocal)
          } else if (existingLocal || isShadowedOrOccupied(srcLocal)) {
            const fresh = pickFreshAlias(srcLocal)
            sourceImportRenames.set(srcLocal, fresh)
            freshImportAliasBySourceName.set(srcLocal, fresh)
          }
        }
      }
      const nb = clause.namedBindings
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          if (el.isTypeOnly) continue
          const srcLocal = el.name.text
          if (alreadySatisfiedSourceImports.has(srcLocal) || sourceImportRenames.has(srcLocal)) {
            continue
          }
          const orig = (el.propertyName ?? el.name).text
          const existingLocal = existingImportByKey.get(`${spec}\0${orig}`)
          const existingNs = existingNamespaceImportByModule.get(spec)
          if (existingLocal && !targetNestedDecls.has(existingLocal)) {
            alreadySatisfiedSourceImports.add(srcLocal)
            if (existingLocal !== srcLocal) sourceImportRenames.set(srcLocal, existingLocal)
          } else if (existingNs && !targetNestedDecls.has(existingNs)) {
            alreadySatisfiedSourceImports.add(srcLocal)
            sourceImportRenames.set(srcLocal, `${existingNs}.${orig}`)
          } else if (existingLocal || existingNs || isShadowedOrOccupied(srcLocal)) {
            const fresh = pickFreshAlias(srcLocal)
            sourceImportRenames.set(srcLocal, fresh)
            freshImportAliasBySourceName.set(srcLocal, fresh)
          }
        }
      } else if (nb && ts.isNamespaceImport(nb)) {
        const srcLocal = nb.name.text
        if (!alreadySatisfiedSourceImports.has(srcLocal) && !sourceImportRenames.has(srcLocal)) {
          const existingNs = existingNamespaceImportByModule.get(spec)
          if (existingNs && !targetNestedDecls.has(existingNs)) {
            alreadySatisfiedSourceImports.add(srcLocal)
            if (existingNs !== srcLocal) sourceImportRenames.set(srcLocal, existingNs)
          } else if (existingNs || isShadowedOrOccupied(srcLocal)) {
            const fresh = pickFreshAlias(srcLocal)
            sourceImportRenames.set(srcLocal, fresh)
            freshImportAliasBySourceName.set(srcLocal, fresh)
          }
        }
      }
    }
  }
  const mergeWithSourceImportRenames = (
    paramRenames: ReadonlyMap<string, string>,
  ): ReadonlyMap<string, string> => {
    if (sourceImportRenames.size === 0) return paramRenames
    const merged = new Map(sourceImportRenames)
    for (const [k, v] of paramRenames) merged.set(k, v)
    return merged
  }

  const neededIdentifiers = new Set<string>()
  const unplaceableFeatures = new Set<string>()
  const propEdits: Array<{ start: number; end: number; text: string }> = []
  const restoredByTargetObj = new Map<
    ts.ObjectLiteralExpression | ts.CallExpression,
    {
      targetObj: ts.ObjectLiteralExpression | null
      emptyCall?: ts.CallExpression
      entries: Array<{
        entry: OptionalPropertyMatch
        srcFile: ts.SourceFile
        paramRenames?: ReadonlyMap<string, string>
      }>
    }
  >()

  for (const entry of optionalPropsToRestore) {
    const key = propertyKeyName(entry.node)
    if (!key) continue
    const matched = findMatchingTargetObject(entry.objectLiteral, file, target, entry.node)
    if (!matched) {
      // Generic cross-format bridging when `existing` does not call the factory from `source`:
      // 1) Try matching optional properties from `options.legacySource` (if supplied).
      let bridged = false
      if (legacyFile) {
        const legacyEntries = legacyOptionalProps.filter((le) => le.feature === entry.feature)
        for (const legacyEntry of legacyEntries) {
          const legacyKey = propertyKeyName(legacyEntry.node)
          if (!legacyKey) continue
          const legacyMatched = findMatchingTargetObject(
            legacyEntry.objectLiteral,
            legacyFile,
            target,
            legacyEntry.node,
          )
          if (legacyMatched?.obj) {
            const existingKeys = new Set(
              legacyMatched.obj.properties
                .map(propertyKeyName)
                .filter((k): k is string => k !== null),
            )
            bridged = true
            if (existingKeys.has(legacyKey)) continue
            const paramRenames = buildParamRenameMap(legacyEntry.node, legacyMatched.obj)
            const effectiveRenames = mergeWithSourceImportRenames(paramRenames)
            const bucket = restoredByTargetObj.get(legacyMatched.obj) ?? {
              targetObj: legacyMatched.obj,
              entries: [],
            }
            bucket.entries.push({
              entry: legacyEntry,
              srcFile: legacyFile,
              paramRenames: effectiveRenames,
            })
            restoredByTargetObj.set(legacyMatched.obj, bucket)
            for (const id of referencedNames(legacyEntry.node)) {
              if (!paramRenames.has(id) && !alreadySatisfiedSourceImports.has(id)) {
                neededIdentifiers.add(id)
              }
            }
          } else if (legacyMatched?.emptyCall) {
            bridged = true
            const paramRenames = buildParamRenameMap(legacyEntry.node, legacyMatched.emptyCall)
            const effectiveRenames = mergeWithSourceImportRenames(paramRenames)
            const bucket = restoredByTargetObj.get(legacyMatched.emptyCall) ?? {
              targetObj: null,
              emptyCall: legacyMatched.emptyCall,
              entries: [],
            }
            bucket.entries.push({
              entry: legacyEntry,
              srcFile: legacyFile,
              paramRenames: effectiveRenames,
            })
            restoredByTargetObj.set(legacyMatched.emptyCall, bucket)
            for (const id of referencedNames(legacyEntry.node)) {
              if (!paramRenames.has(id) && !alreadySatisfiedSourceImports.has(id)) {
                neededIdentifiers.add(id)
              }
            }
          }
        }
      }
      // 2) Try declaration-driven query-filter bridging (`?param=` + documented route in
      //    `options.routerDeclarations`), reading the target handler's ACTUAL request parameter
      //    and query helper directly from the AST.
      if (!bridged && options?.routerDeclarations) {
        const queryTarget = extractDocumentedQueryTarget(options.routerDeclarations, key)
        let entryRouterId = 'default'
        let outerObj: ts.ObjectLiteralExpression = entry.objectLiteral
        while (
          ts.isPropertyAssignment(outerObj.parent) &&
          ts.isObjectLiteralExpression(outerObj.parent.parent)
        ) {
          outerObj = outerObj.parent.parent
        }
        let srcLocalRouterCount = 0
        if (ts.isCallExpression(outerObj.parent)) {
          const varDecl = enclosingVarDeclForExpr(outerObj.parent)
          const ownerId =
            varDecl && ts.isIdentifier(varDecl.name)
              ? routerExportIdentity(varDecl.name, file)
              : routerExportIdentity(outerObj.parent, file)
          if (ownerId) entryRouterId = ownerId
          if (entryRouterId.startsWith('local:')) {
            const countLocalInSrc = (n: ts.Node): void => {
              if (isLocalRouterOriginNode(n)) srcLocalRouterCount++
              ts.forEachChild(n, countLocalInSrc)
            }
            countLocalInSrc(file)
          }
        }
        const inlineTarget = queryTarget
          ? findInlineQueryListTarget(target, queryTarget, entryRouterId, srcLocalRouterCount)
          : null
        if (queryTarget && inlineTarget) {
          bridged = true
          if (!inlineTarget.existingKeys.has(queryTarget.param)) {
            const valueExpr = inlineTarget.queryHelper
              ? `${inlineTarget.queryHelper}(${inlineTarget.requestParam}.query.${queryTarget.param})`
              : `typeof ${inlineTarget.requestParam}.query.${queryTarget.param} === 'string' && ${inlineTarget.requestParam}.query.${queryTarget.param} ? ${inlineTarget.requestParam}.query.${queryTarget.param} : undefined`
            const syntheticSource = [
              'const _ = list({',
              `  // optional: ${entry.feature}`,
              `  ${queryTarget.param}: ${valueExpr},`,
              '})',
            ].join('\n')
            const syntheticFile = ts.createSourceFile(
              'bridged-query.ts',
              syntheticSource,
              ts.ScriptTarget.Latest,
              true,
            )
            const syntheticMatch = collectOptionalProperties(syntheticFile, syntheticSource, [
              entry.feature,
            ])[0]
            if (syntheticMatch) {
              if (inlineTarget.obj) {
                const bucket = restoredByTargetObj.get(inlineTarget.obj) ?? {
                  targetObj: inlineTarget.obj,
                  entries: [],
                }
                bucket.entries.push({ entry: syntheticMatch, srcFile: syntheticFile })
                restoredByTargetObj.set(inlineTarget.obj, bucket)
              } else if (inlineTarget.emptyCall) {
                const bucket = restoredByTargetObj.get(inlineTarget.emptyCall) ?? {
                  targetObj: null,
                  emptyCall: inlineTarget.emptyCall,
                  entries: [],
                }
                bucket.entries.push({ entry: syntheticMatch, srcFile: syntheticFile })
                restoredByTargetObj.set(inlineTarget.emptyCall, bucket)
              }
            }
          }
        }
      }
      if (!bridged) {
        unplaceableFeatures.add(entry.feature)
      }
      continue
    }
    if (matched.obj) {
      const existingKeys = new Set(
        matched.obj.properties.map(propertyKeyName).filter((k): k is string => k !== null),
      )
      if (existingKeys.has(key)) continue
      const paramRenames = buildParamRenameMap(entry.node, matched.obj)
      const effectiveRenames = mergeWithSourceImportRenames(paramRenames)
      const bucket = restoredByTargetObj.get(matched.obj) ?? {
        targetObj: matched.obj,
        entries: [],
      }
      bucket.entries.push({ entry, srcFile: file, paramRenames: effectiveRenames })
      restoredByTargetObj.set(matched.obj, bucket)
      for (const id of referencedNames(entry.node)) {
        if (!paramRenames.has(id) && !alreadySatisfiedSourceImports.has(id)) {
          neededIdentifiers.add(id)
        }
      }
    } else if (matched.emptyCall) {
      const paramRenames = buildParamRenameMap(entry.node, matched.emptyCall)
      const effectiveRenames = mergeWithSourceImportRenames(paramRenames)
      const bucket = restoredByTargetObj.get(matched.emptyCall) ?? {
        targetObj: null,
        emptyCall: matched.emptyCall,
        entries: [],
      }
      bucket.entries.push({ entry, srcFile: file, paramRenames: effectiveRenames })
      restoredByTargetObj.set(matched.emptyCall, bucket)
      for (const id of referencedNames(entry.node)) {
        if (!paramRenames.has(id) && !alreadySatisfiedSourceImports.has(id)) {
          neededIdentifiers.add(id)
        }
      }
    }
  }

  const add: string[] = []
  for (const [feature, block] of blocks) {
    if (!enabled.has(feature) || hasExportedFeatureRouter(feature)) continue
    // Do not inject a feature router block when its required companion optional property could
    // not be placed in `existing` (prevents silently dropping feature options on incompatible routers).
    if (unplaceableFeatures.has(feature)) continue
    // Each statement keeps the spacing above it in the source; the block starts at its first.
    const stmts = file.statements.filter((_statement, index) => block.has(index))
    for (const stmt of stmts) {
      for (const id of referencedNames(stmt)) {
        if (!alreadySatisfiedSourceImports.has(id)) neededIdentifiers.add(id)
      }
    }
    const canonicalName = featureRouterName(feature)
    const blockRenames = new Map(sourceImportRenames)
    const blockDeclRenames = new Set<string>()
    if (occupiedNames.has(canonicalName)) {
      const base = featureRouterFallbackBase(canonicalName)
      let candidate = base
      let suffix = 2
      while (occupiedNames.has(candidate)) candidate = `${base}${suffix++}`
      occupiedNames.add(candidate)
      blockRenames.set(canonicalName, candidate)
      blockDeclRenames.add(canonicalName)
    } else {
      occupiedNames.add(canonicalName)
    }
    const text = stmts
      .map((statement) =>
        blockRenames.size > 0
          ? renderNodeTextWithIdentifierRenames(
              statement,
              file,
              blockRenames,
              true,
              blockDeclRenames.size > 0 ? blockDeclRenames : undefined,
            )
          : statement.getFullText(file),
      )
      .join('')
    add.push(text.replace(/^\s+/, '').trimEnd())
  }

  for (const bucket of restoredByTargetObj.values()) {
    if (bucket.emptyCall && !bucket.targetObj) {
      const callIndent = lineIndentAt(existing, bucket.emptyCall.getStart(target))
      const propIndent = `${callIndent}  `
      const lines = bucket.entries.map(({ entry, srcFile, paramRenames }) =>
        formatOptionalPropLine(entry, srcFile, propIndent, paramRenames),
      )
      const closeParen = bucket.emptyCall.getEnd() - 1
      propEdits.push({
        start: closeParen,
        end: closeParen,
        text: `{\n${lines.join('\n')}\n${callIndent}}`,
      })
      continue
    }
    const targetObj = bucket.targetObj!
    const objStart = targetObj.getStart(target)
    const objEnd = targetObj.getEnd()
    const objCloseBrace = objEnd - 1
    const objIndent = lineIndentAt(existing, objStart)

    if (targetObj.properties.length === 0) {
      const propIndent = `${objIndent}  `
      const lines = bucket.entries.map(({ entry, srcFile, paramRenames }) =>
        formatOptionalPropLine(entry, srcFile, propIndent, paramRenames),
      )
      propEdits.push({
        start: objStart,
        end: objEnd,
        text: `{\n${lines.join('\n')}\n${objIndent}}`,
      })
      continue
    }

    // Single-line object literals (e.g. `createRouter({ rateLimit: false, bookmarks: { enabled: true } })`)
    // MUST expand via disjoint gap edits strictly OUTSIDE existing property spans so simultaneous
    // outer + nested object restorations NEVER overlap or corrupt TypeScript.
    const isMultilineObj = targetObj.getText(target).includes('\n')
    if (!isMultilineObj) {
      const propIndent = `${objIndent}  `
      const props = [...targetObj.properties]
      const keys: Array<string | null> = props.map((prop) => propertyKeyName(prop))
      const insertsBeforeIdx = new Map<number, string[]>()
      const pushInsert = (idx: number, formatted: string): void => {
        const list = insertsBeforeIdx.get(idx) ?? []
        list.push(formatted)
        insertsBeforeIdx.set(idx, list)
      }
      for (const { entry, srcFile, paramRenames } of bucket.entries) {
        const srcProps = entry.objectLiteral.properties
        const srcIdx = srcProps.indexOf(entry.node)
        let insertIdx = props.length
        for (let i = srcIdx - 1; i >= 0; i--) {
          const prevKey = propertyKeyName(srcProps[i]!)
          const foundIdx = prevKey ? keys.indexOf(prevKey) : -1
          if (foundIdx >= 0) {
            insertIdx = foundIdx + 1
            break
          }
        }
        if (insertIdx === props.length) {
          for (let i = srcIdx + 1; i < srcProps.length; i++) {
            const nextKey = propertyKeyName(srcProps[i]!)
            const foundIdx = nextKey ? keys.indexOf(nextKey) : -1
            if (foundIdx >= 0) {
              insertIdx = foundIdx
              break
            }
          }
        }
        pushInsert(insertIdx, formatOptionalPropLine(entry, srcFile, propIndent, paramRenames))
      }

      // Opening gap `{` -> first property (preserve any comment inside the gap).
      const firstStart = props[0]!.getStart(target)
      let openWsEnd = objStart + 1
      while (
        openWsEnd < firstStart &&
        (existing[openWsEnd] === ' ' || existing[openWsEnd] === '\t')
      ) {
        openWsEnd++
      }
      const leadingNew = insertsBeforeIdx.get(0)
      propEdits.push({
        start: objStart + 1,
        end: openWsEnd,
        text: leadingNew ? `\n${leadingNew.join('\n')}\n${propIndent}` : `\n${propIndent}`,
      })

      // Inter-property gaps between `props[i]` and `props[i + 1]`.
      for (let i = 0; i < props.length - 1; i++) {
        const curEnd = props[i]!.getEnd()
        const nextStart = props[i + 1]!.getStart(target)
        const commaEnd = findTrailingCommaEnd(existing, curEnd, nextStart)
        const gapStart = commaEnd ?? curEnd
        let gapWsEnd = gapStart
        while (
          gapWsEnd < nextStart &&
          (existing[gapWsEnd] === ' ' || existing[gapWsEnd] === '\t')
        ) {
          gapWsEnd++
        }
        const midNew = insertsBeforeIdx.get(i + 1)
        const commaPrefix = commaEnd !== null ? '' : ','
        propEdits.push({
          start: gapStart,
          end: gapWsEnd,
          text: midNew
            ? `${commaPrefix}\n${midNew.join('\n')}\n${propIndent}`
            : `${commaPrefix}\n${propIndent}`,
        })
      }

      // Closing gap after `props[last]` -> `}`.
      const lastEnd = props[props.length - 1]!.getEnd()
      const lastCommaEnd = findTrailingCommaEnd(existing, lastEnd, objCloseBrace)
      const closeGapStart = lastCommaEnd ?? lastEnd
      let closeWsEnd = closeGapStart
      while (
        closeWsEnd < objCloseBrace &&
        (existing[closeWsEnd] === ' ' || existing[closeWsEnd] === '\t')
      ) {
        closeWsEnd++
      }
      const trailingNew = insertsBeforeIdx.get(props.length)
      const trailingCommaPrefix = lastCommaEnd !== null ? '' : ','
      propEdits.push({
        start: closeGapStart,
        end: closeWsEnd,
        text: trailingNew
          ? `${trailingCommaPrefix}\n${trailingNew.join('\n')}\n${objIndent}`
          : `${trailingCommaPrefix}\n${objIndent}`,
      })
      continue
    }

    const firstPropStart = targetObj.properties[0]!.getStart(target)
    const firstPropIndent = lineIndentAt(existing, firstPropStart)
    const propIndent =
      existing.slice(objStart + 1, firstPropStart).includes('\n') && firstPropIndent.length > 0
        ? firstPropIndent
        : `${objIndent}  `
    const targetPropsByName = new Map<string, ts.ObjectLiteralElementLike>()
    for (const prop of targetObj.properties) {
      const key = propertyKeyName(prop)
      if (key) targetPropsByName.set(key, prop)
    }

    // Group insertions by insertion offset so multiple adjacent optional properties stay in order.
    const insertsAtOffset = new Map<
      number,
      {
        commaAt?: number
        lines: string[]
        before: boolean
        trailingIndent?: string
      }
    >()
    const scanTrailingTriviaEnd = (startPos: number, limit: number): number => {
      const triviaScanner = ts.createScanner(
        ts.ScriptTarget.Latest,
        false,
        ts.LanguageVariant.Standard,
        existing,
      )
      let pos = startPos
      triviaScanner.setTextPos(pos)
      for (;;) {
        const tok = triviaScanner.scan()
        const tokEnd = triviaScanner.getTextPos()
        if (tokEnd > limit) break
        if (
          tok === ts.SyntaxKind.WhitespaceTrivia ||
          tok === ts.SyntaxKind.SingleLineCommentTrivia ||
          tok === ts.SyntaxKind.MultiLineCommentTrivia
        ) {
          pos = tokEnd
          if (tok === ts.SyntaxKind.SingleLineCommentTrivia) break
          continue
        }
        break
      }
      return pos
    }
    const appendAfterProp = (anchor: ts.ObjectLiteralElementLike, formatted: string): void => {
      // Follow any contiguous same-line sibling chain (`limit: 20, tag: String(\n  'foo'\n)` OR
      // leading-comma `limit: 20\n  , tag: String(\n  'foo'\n)`) to the FINAL sibling's actual
      // AST `getEnd()` so insertions NEVER land inside a multiline sibling expression or omit a
      // comma after the final sibling.
      let effectiveAnchor = anchor
      for (;;) {
        const nextCommaEnd = findTrailingCommaEnd(existing, effectiveAnchor.getEnd(), objCloseBrace)
        const scanFrom = nextCommaEnd ?? effectiveAnchor.getEnd()
        let scanLineEnd = scanFrom
        while (
          scanLineEnd < objCloseBrace &&
          existing[scanLineEnd] !== '\n' &&
          existing[scanLineEnd] !== '\r'
        ) {
          scanLineEnd++
        }
        const sameLineNext = targetObj.properties.find(
          (prop) => prop.getStart(target) >= scanFrom && prop.getStart(target) < scanLineEnd,
        )
        if (!sameLineNext) break
        effectiveAnchor = sameLineNext
      }
      const anchorEnd = effectiveAnchor.getEnd()
      const commaEnd = findTrailingCommaEnd(existing, anchorEnd, objCloseBrace)
      const hasComma = commaEnd !== null
      // Advance past trailing whitespace and comments (including multiline `/* ... */` block
      // comments) using the TypeScript scanner so `insertAt` NEVER lands inside a block comment!
      const insertAt = scanTrailingTriviaEnd(hasComma ? commaEnd : anchorEnd, objCloseBrace)
      const trailingIndent =
        insertAt === objCloseBrace
          ? objIndent
          : existing[insertAt] !== '\n' && existing[insertAt] !== '\r'
            ? propIndent
            : undefined
      const slot = insertsAtOffset.get(insertAt) ?? {
        ...(hasComma ? {} : { commaAt: anchorEnd }),
        lines: [],
        before: false,
        ...(trailingIndent !== undefined ? { trailingIndent } : {}),
      }
      slot.lines.push(formatted)
      insertsAtOffset.set(insertAt, slot)
    }

    for (const { entry, srcFile, paramRenames } of bucket.entries) {
      const srcProps = entry.objectLiteral.properties
      const srcIdx = srcProps.indexOf(entry.node)
      let prevAnchor: ts.ObjectLiteralElementLike | undefined
      for (let i = srcIdx - 1; i >= 0; i--) {
        const key = propertyKeyName(srcProps[i]!)
        if (key && targetPropsByName.has(key)) {
          prevAnchor = targetPropsByName.get(key)
          break
        }
      }
      let nextAnchor: ts.ObjectLiteralElementLike | undefined
      if (!prevAnchor) {
        for (let i = srcIdx + 1; i < srcProps.length; i++) {
          const key = propertyKeyName(srcProps[i]!)
          if (key && targetPropsByName.has(key)) {
            nextAnchor = targetPropsByName.get(key)
            break
          }
        }
      }

      const formatted = formatOptionalPropLine(entry, srcFile, propIndent, paramRenames)
      if (prevAnchor) {
        appendAfterProp(prevAnchor, formatted)
      } else if (nextAnchor) {
        const nextIdx = targetObj.properties.indexOf(nextAnchor)
        const prevProp = nextIdx > 0 ? targetObj.properties[nextIdx - 1] : undefined
        const nextStart = nextAnchor.getStart(target)
        if (prevProp) {
          // Anchor cleanly right after `prevProp`'s trailing comma and any trailing comment
          // (never splitting a leading comma on `nextAnchor`'s line or landing inside a comment).
          const prevEnd = prevProp.getEnd()
          const commaEnd = findTrailingCommaEnd(existing, prevEnd, nextStart)
          const hasComma = commaEnd !== null
          const insertAt = scanTrailingTriviaEnd(hasComma ? commaEnd : prevEnd, nextStart)
          const trailingIndent =
            existing[insertAt] !== '\n' && existing[insertAt] !== '\r' ? propIndent : undefined
          const slot = insertsAtOffset.get(insertAt) ?? {
            ...(hasComma ? {} : { commaAt: prevEnd }),
            lines: [],
            before: false,
            ...(trailingIndent !== undefined ? { trailingIndent } : {}),
          }
          slot.lines.push(formatted)
          insertsAtOffset.set(insertAt, slot)
        } else {
          // Insert directly before the first property (after any opening block comment).
          const slot = insertsAtOffset.get(nextStart) ?? {
            lines: [],
            before: true,
            trailingIndent: propIndent,
          }
          slot.lines.push(formatted)
          insertsAtOffset.set(nextStart, slot)
        }
      } else {
        const lastProp = targetObj.properties[targetObj.properties.length - 1]!
        appendAfterProp(lastProp, formatted)
      }
    }

    for (const [offset, slot] of insertsAtOffset) {
      if (slot.before) {
        // When inserting at a property's start offset, add a leading newline only if a non-whitespace
        // character (like `{` or `*/`) precedes it on the same line, and restore indentation before
        // the anchored property.
        let lineStart = offset
        while (lineStart > objStart && existing[lineStart - 1] !== '\n') lineStart--
        const leadingOnLine = existing.slice(lineStart, offset)
        const onlyWsBefore = /^[ \t]*$/.test(leadingOnLine)
        const text = onlyWsBefore
          ? `${slot.lines.map((line) => line.trimStart()).join(`\n${propIndent}`)}\n${leadingOnLine}`
          : `\n${slot.lines.join('\n')}\n${slot.trailingIndent ?? propIndent}`
        propEdits.push({ start: offset, end: offset, text })
      } else if (slot.commaAt !== undefined && slot.commaAt !== offset) {
        const suffix = slot.trailingIndent !== undefined ? `\n${slot.trailingIndent}` : ''
        propEdits.push({ start: slot.commaAt, end: slot.commaAt, text: ',' })
        propEdits.push({
          start: offset,
          end: offset,
          text: `\n${slot.lines.join('\n')}${suffix}`,
        })
      } else {
        const suffix = slot.trailingIndent !== undefined ? `\n${slot.trailingIndent}` : ''
        propEdits.push({
          start: offset,
          end: offset,
          text: `${slot.commaAt !== undefined ? ',' : ''}\n${slot.lines.join('\n')}${suffix}`,
        })
      }
    }
  }

  if (add.length === 0 && propEdits.length === 0) return undefined

  // Pass 1: apply disjoint optional property restorations in descending offset order.
  let withProps = existing
  const sortedPropEdits = [...propEdits].sort((a, b) => b.start - a.start || b.end - a.end)
  for (const edit of sortedPropEdits) {
    withProps = `${withProps.slice(0, edit.start)}${edit.text}${withProps.slice(edit.end)}`
  }

  // Pass 2: re-add any runtime value imports from `source` / `legacySource` that were pruned at
  // scaffold time and are referenced by the newly added feature block(s) or restored properties.
  // Skip type-only imports (`import type ...` / `import { type X }`) so a type-only import never
  // suppresses adding the runtime value import (zero TS1361).
  const propTarget = ts.createSourceFile('router.ts', withProps, ts.ScriptTarget.Latest, true)
  const existingImports = propTarget.statements.filter(ts.isImportDeclaration)
  const importedByExisting = new Set<string>()
  for (const imp of existingImports) {
    if (imp.importClause?.isTypeOnly) continue
    if (imp.importClause?.name) importedByExisting.add(imp.importClause.name.text)
    const nb = imp.importClause?.namedBindings
    if (nb && ts.isNamedImports(nb)) {
      for (const el of nb.elements) {
        if (!el.isTypeOnly) importedByExisting.add(el.name.text)
      }
    } else if (nb && ts.isNamespaceImport(nb)) {
      importedByExisting.add(nb.name.text)
    }
  }
  const importEdits: Array<{ at: number; text: string }> = []
  const newImportLines: string[] = []
  for (const importSrcFile of importSourceFiles) {
    for (const srcImp of importSrcFile.statements.filter(ts.isImportDeclaration)) {
      if (!ts.isStringLiteral(srcImp.moduleSpecifier)) continue
      const spec = srcImp.moduleSpecifier.text
      const clause = srcImp.importClause
      if (!clause) continue
      const defaultLocal = clause.name
        ? (freshImportAliasBySourceName.get(clause.name.text) ?? clause.name.text)
        : undefined
      const missingDefault =
        clause.name &&
        defaultLocal &&
        neededIdentifiers.has(clause.name.text) &&
        !alreadySatisfiedSourceImports.has(clause.name.text) &&
        !importedByExisting.has(defaultLocal)
          ? defaultLocal
          : undefined
      const nb = clause.namedBindings
      const missingNamed =
        nb && ts.isNamedImports(nb)
          ? nb.elements.filter((el) => {
              const targetLocal = freshImportAliasBySourceName.get(el.name.text) ?? el.name.text
              return (
                neededIdentifiers.has(el.name.text) &&
                !alreadySatisfiedSourceImports.has(el.name.text) &&
                !importedByExisting.has(targetLocal)
              )
            })
          : []
      const nsLocal =
        nb && ts.isNamespaceImport(nb)
          ? (freshImportAliasBySourceName.get(nb.name.text) ?? nb.name.text)
          : undefined
      const missingNamespace =
        nb &&
        ts.isNamespaceImport(nb) &&
        nsLocal &&
        neededIdentifiers.has(nb.name.text) &&
        !alreadySatisfiedSourceImports.has(nb.name.text) &&
        !importedByExisting.has(nsLocal)
          ? nsLocal
          : undefined
      if (!missingDefault && missingNamed.length === 0 && !missingNamespace) continue

      if (missingDefault) importedByExisting.add(missingDefault)
      for (const el of missingNamed) {
        importedByExisting.add(freshImportAliasBySourceName.get(el.name.text) ?? el.name.text)
      }
      if (missingNamespace) importedByExisting.add(missingNamespace)

      const renderNamedSpec = (el: ts.ImportSpecifier): string => {
        const freshAlias = freshImportAliasBySourceName.get(el.name.text)
        if (!freshAlias) return el.getText(importSrcFile)
        const orig = (el.propertyName ?? el.name).text
        return `${orig} as ${freshAlias}`
      }

      const prior = existingImports.find(
        (imp) =>
          ts.isStringLiteral(imp.moduleSpecifier) &&
          imp.moduleSpecifier.text === spec &&
          !imp.importClause?.isTypeOnly,
      )
      if (prior && missingNamed.length > 0 && !missingDefault && !missingNamespace) {
        const priorBindings = prior.importClause?.namedBindings
        const names = missingNamed.map(renderNamedSpec).join(', ')
        if (priorBindings && ts.isNamedImports(priorBindings)) {
          const last = priorBindings.elements.at(-1)
          const at = last ? last.end : priorBindings.getStart(propTarget) + 1
          const multiline = priorBindings.getText(propTarget).includes('\n')
          const sep = multiline ? ',\n  ' : ', '
          const joined = missingNamed.map(renderNamedSpec).join(sep)
          importEdits.push({ at, text: `${last ? sep : ''}${joined}` })
          continue
        }
        if (!priorBindings && prior.importClause?.name) {
          importEdits.push({ at: prior.importClause.name.end, text: `, { ${names} }` })
          continue
        }
      }
      const parts: string[] = []
      if (missingDefault) parts.push(missingDefault)
      if (missingNamespace) parts.push(`* as ${missingNamespace}`)
      else if (missingNamed.length > 0) {
        parts.push(`{ ${missingNamed.map(renderNamedSpec).join(', ')} }`)
      }
      newImportLines.push(`import ${parts.join(', ')} from '${spec}'`)
    }
  }

  let withImports = withProps
  for (const edit of importEdits.sort((a, b) => b.at - a.at)) {
    withImports = `${withImports.slice(0, edit.at)}${edit.text}${withImports.slice(edit.at)}`
  }
  if (newImportLines.length > 0) {
    const lastImp = existingImports.at(-1)
    if (lastImp) {
      const delta = withImports.length - withProps.length
      const insertAt = lastImp.getEnd() + delta
      const afterInsert = withImports.slice(insertAt)
      const trailingSep = /^[ \t]*(?:\r?\n|$)/.test(afterInsert) ? '' : '\n'
      withImports = `${withImports.slice(0, insertAt)}\n${newImportLines.join('\n')}${trailingSep}${afterInsert}`
    } else {
      withImports = `${newImportLines.join('\n')}\n\n${withImports}`
    }
  }

  if (add.length === 0) return withImports

  const updatedTarget = ts.createSourceFile('router.ts', withImports, ts.ScriptTarget.Latest, true)
  const block = `${add.join('\n\n')}\n`
  const exported = updatedTarget.statements.find(ts.isExportAssignment)
  if (!exported) return `${withImports.trimEnd()}\n\n${block}`
  const at = exported.getFullStart()
  return `${withImports.slice(0, at).trimEnd()}\n\n${block}\n${withImports.slice(at).replace(/^\s*\n/, '')}`
}
