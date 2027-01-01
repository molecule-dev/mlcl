/**
 * Fast, general static quality checks run alongside `mlcl check` lint steps.
 *
 * Catches concrete defect classes that TypeScript and ESLint alone allow:
 * - Hardcoded Tailwind palette / hex colors in ClassMap apps (breaks dark mode)
 * - Loose HTTP status assertions (`res.ok === false`, `>= 400`, `[403, 404]`) that pass on 500s
 * - Flaky `setTimeout` sleep loops or `any`/`eslint-disable` in tests
 * - Static query `principal` strings that leak cached data across accounts
 * - Invalid nested `<Link><Button>` or `<Button onClick={navigate}>` patterns
 * - `aria-label` on roleless `<div>`/`<li>`, missing `*` 404 route, >150-line parallel CSS
 * - Seed `INSERT INTO` rows inside schema migrations
 * - Module-global `indexReady` / `resetSearchIndexCache` latches (`@molecule/api-search-sqlite`
 *   already memoizes `createIndex()` per active DB pool and auto-resets on pool swap)
 *
 * @module
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CLI_COMMAND } from '#cli-command'
import { ts } from 'ts-morph'

import {
  CORE_EXPORT_PROVIDER_METADATA,
  type CoreExportProviderRequirement,
  type CoreProviderUsageVerdict,
  evaluateCoreProviderUsage,
  findUnbondedCores,
  resolveCoreExportProviderRequirement,
} from './capability-map.js'
import { analyzeAppCssPolicy, type CssPolicyFileInput } from './check-css-policy.js'
import { requiredMoleculePeers } from './peer-closure.js'
import { getRawRegistry } from './registry.js'
import { analyzeUnusedMoleculePackages } from './remove-package.js'

export {
  CORE_EXPORT_PROVIDER_METADATA,
  type CoreExportProviderRequirement,
  type CoreProviderUsageVerdict,
  evaluateCoreProviderUsage,
  resolveCoreExportProviderRequirement,
}

const IGNORED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.svelte-kit',
  '.vite',
  '.next',
  '.astro',
  '.nuxt',
  '.output',
  'coverage',
  '.git',
])
const NODE_BUILTINS = new Set(builtinModules)

const NON_HTTP_DELETE_RECEIVERS = new Set([
  'searchparams',
  'params',
  'query',
  'urlparams',
  'queryparams',
  'headers',
  'cookies',
  'cache',
  'store',
  'map',
  'set',
  'draft',
  'refs',
  'timers',
  'entries',
  'urlsearchparams',
  'formdata',
])

const NON_HTTP_DELETE_RECEIVER_SUFFIX_RE =
  /(?:searchparams|urlparams|queryparams|params|headers|cookies|cache|store|map|set|draft|refs|timers|entries|formdata)$/i

function isNonHttpDeleteReceiver(beforeDot: string): boolean {
  const trimmed = beforeDot.trimEnd()
  if (/\bnew\s+URLSearchParams\s*\([^)]*\)\s*$/i.test(trimmed)) return true
  const identMatch = /([A-Za-z_$][\w$]*)\s*$/.exec(trimmed)
  if (!identMatch) return false
  const ident = identMatch[1]!
  const lower = ident.toLowerCase()
  if (NON_HTTP_DELETE_RECEIVERS.has(lower)) return true
  if (
    lower === 'http' ||
    lower === 'httpclient' ||
    lower === 'client' ||
    lower === 'api' ||
    lower === 'axios'
  ) {
    return false
  }
  return NON_HTTP_DELETE_RECEIVER_SUFFIX_RE.test(ident)
}

/**
 * True when source text invokes a real HTTP DELETE request (`method: 'DELETE'` or an HTTP
 * client `.delete('/...')` / `.delete(\`/...\`)` call), excluding non-HTTP receivers such as
 * `URLSearchParams`, `searchParams`, `params`, `headers`, `cookies`, `cache`, `map`, and `set`.
 */
function hasRealHttpDeleteCall(src: string): boolean {
  if (/\bmethod\s*:\s*['"]DELETE['"]/i.test(src)) return true
  const deleteCallRe = /\.delete\s*(?:<[^>]*>)?\s*\(\s*/g
  let m: RegExpExecArray | null
  while ((m = deleteCallRe.exec(src)) !== null) {
    const before = src.slice(Math.max(0, m.index - 80), m.index)
    if (isNonHttpDeleteReceiver(before)) continue
    const after = src.slice(m.index + m[0].length, m.index + m[0].length + 120)
    if (/^(?:['"`]\/|`\$\{[^}]+\}\/)/.test(after)) return true
  }
  return false
}

/**
 * Collect Playwright E2E spec sources under `e2e/` (root and package dir) so UI behavioral
 * coverage checks unify Vitest unit tests and real browser E2E specs.
 */
function collectPlaywrightE2eSources(
  root: string,
  dir: string,
): { files: string[]; combined: string } {
  const candidateDirs = [
    join(root, 'e2e'),
    join(dir, 'e2e'),
    join(root, 'tests', 'e2e'),
    join(dir, 'tests', 'e2e'),
  ]
  const seenDirs = new Set<string>()
  const files: string[] = []
  const seenFiles = new Set<string>()
  for (const candidate of candidateDirs) {
    const resolvedDir = resolve(candidate)
    if (seenDirs.has(resolvedDir) || !existsSync(resolvedDir)) continue
    seenDirs.add(resolvedDir)
    for (const f of walkFiles(resolvedDir, (_, name) =>
      /\.(?:spec|test)\.[cm]?[jt]sx?$/.test(name),
    )) {
      const rf = resolve(f)
      if (!seenFiles.has(rf)) {
        seenFiles.add(rf)
        files.push(f)
      }
    }
  }
  const combined = files
    .map((f) => stripCommentsPreservingLines(readFileSync(f, 'utf8')))
    .join('\n')
  return { files, combined }
}

/** Extract npm package name from a module specifier, or null for relative/builtin/virtual paths. */
function barePackageName(specifier: string): string | null {
  if (!specifier || specifier.startsWith('.') || specifier.startsWith('/')) return null
  if (
    specifier.startsWith('node:') ||
    specifier.startsWith('#') ||
    specifier.startsWith('$') ||
    specifier.startsWith('~') ||
    specifier.startsWith('@/')
  ) {
    return null
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(specifier)) return null
  const parts = specifier.split('/')
  const name = specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
  if (!name || NODE_BUILTINS.has(name)) return null
  return name
}

interface GitScopeContext {
  scoped: Set<string> | null
  top: string | null
  /** Git ref for baseline comparisons (`<sha>`, `'HEAD'`, or `''` for staged index), or `null`. */
  baselineRef: string | null
}

/**
 * Resolve both the changed-file scope and the baseline git ref (when inside a git repo).
 *
 * When a repo has an uncommitted staged baseline (`git init && git add .`) plus
 * newer working-tree edits, scopes to the working-tree edits so untouched baseline
 * files are not re-flagged.
 */
const MOLECULE_SEARCH_QUERY_OPS = new Set(['search', 'suggest'])
const MOLECULE_SEARCH_PROVIDER_QUERY_METHODS = new Set(['search', 'suggest'])
const HTTP_ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete'])
const SEARCH_ROUTE_SEGMENT_RE = /(?:^|\/)(?:search|suggest|autocomplete|typeahead)(?:\/|$)/i
const SEARCH_FN_NAME_RE = /^(?:search|suggest|autocomplete|typeahead)/i
const SEARCH_QUERY_PARAM_NAMES = new Set(['q', 'search', 'query', 'keyword', 'term'])
const SQL_LIKE_RE =
  /\b(?:WHERE|AND|OR)\b[\s\S]{0,240}\bI?LIKE\b|\bLOWER\s*\([^)]+\)\s+(?:NOT\s+)?I?LIKE\b|\bI?LIKE\s+(?:\?|\$\d+|:\w+|['"]?\s*%)/i

interface LocalImportTarget {
  targetKey: string
  /** Exported symbol name, `'default'`, or `'*'` for namespace imports. */
  exportedName: string
}

interface ModuleSearchBindings {
  /** Local identifiers bound to `search` or `suggest` from `@molecule/api-search`. */
  queryOps: Set<string>
  /** Local identifiers bound to `getProvider` from `@molecule/api-search`. */
  providerGetters: Set<string>
  /** Local namespace/default identifiers bound to `@molecule/api-search`. */
  namespaces: Set<string>
}

interface ParsedApiModule {
  file: string
  key: string
  sf: ts.SourceFile
  searchBindings: ModuleSearchBindings
  functions: Map<string, ts.FunctionLikeDeclarationBase>
  objectMethods: Map<string, Map<string, ts.FunctionLikeDeclarationBase>>
  exportedLocals: Map<string, string>
  reExports: Map<string, LocalImportTarget>
  starReExports: string[]
  localImports: Map<string, LocalImportTarget>
  varInitializers: Map<string, ts.Expression>
}

type OutgoingCallRef =
  { kind: 'ident'; name: string } | { kind: 'member'; object: string; property: string }

interface ApiHandlerUnit {
  label: string
  line: number
  hasRouteSearchSignal: boolean
  inlineFns: ts.FunctionLikeDeclarationBase[]
  calleeRefs: OutgoingCallRef[]
}

interface FunctionSearchAnalysis {
  callsMoleculeSearch: boolean
  hasSearchSignal: boolean
  outgoingCalls: OutgoingCallRef[]
}

function parseCodeSourceFile(file: string, source: string): ts.SourceFile {
  const kind = /\.tsx$/i.test(file)
    ? ts.ScriptKind.TSX
    : /\.jsx$/i.test(file)
      ? ts.ScriptKind.JSX
      : /\.[cm]?js$/i.test(file)
        ? ts.ScriptKind.JS
        : ts.ScriptKind.TS
  return ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind)
}

function normalizeApiModuleKey(filePath: string): string {
  return resolve(filePath).replace(/\.[cm]?[jt]sx?$/i, '')
}

function hasExportModifier(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false
  const mods = ts.getModifiers(node)
  return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
}

function hasDefaultModifier(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false
  const mods = ts.getModifiers(node)
  return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword))
}

function stringLiteralValue(expr: ts.Expression): string | null {
  const unwrapped = unwrapParens(expr)
  if (ts.isStringLiteral(unwrapped) || ts.isNoSubstitutionTemplateLiteral(unwrapped)) {
    return unwrapped.text
  }
  return null
}

function extractObjectLiteralMethods(
  obj: ts.ObjectLiteralExpression,
): Map<string, ts.FunctionLikeDeclarationBase> {
  const methods = new Map<string, ts.FunctionLikeDeclarationBase>()
  for (const prop of obj.properties) {
    if (ts.isMethodDeclaration(prop)) {
      const name =
        ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
      if (name) methods.set(name, prop)
    } else if (ts.isPropertyAssignment(prop)) {
      const name =
        ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
      if (!name) continue
      const init = unwrapParens(prop.initializer)
      if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
        methods.set(name, init)
      }
    }
  }
  return methods
}

function getInstalledNonUserResourcePackages(deps?: ReadonlySet<string>): Set<string> {
  const out = new Set<string>()
  if (!deps) return out
  for (const d of deps) {
    if (d.startsWith('@molecule/api-resource-') && d !== '@molecule/api-resource-user') {
      out.add(d)
    }
  }
  return out
}

function isCustomHttpRouteRegistration(node: ts.CallExpression): boolean {
  // Route registrations (`router.get(...)`) are synchronous setup calls, never `await`ed HTTP client calls.
  if (node.parent && ts.isAwaitExpression(node.parent)) return false
  const callee = unwrapParens(node.expression)
  if (!ts.isPropertyAccessExpression(callee)) return false
  const methodName = callee.name.text.toLowerCase()
  if (!HTTP_ROUTE_METHODS.has(methodName)) return false

  const hasValidRouteHandlerArg = (args: readonly ts.Expression[]): boolean =>
    args.some((rawArg) => {
      const arg = unwrapParens(rawArg)
      return (
        ts.isArrowFunction(arg) ||
        ts.isFunctionExpression(arg) ||
        ts.isIdentifier(arg) ||
        ts.isPropertyAccessExpression(arg) ||
        ts.isCallExpression(arg)
      )
    })

  // Chained `router.route('/path').get(handler)`
  const recv = unwrapParens(callee.expression)
  if (
    ts.isCallExpression(recv) &&
    ts.isPropertyAccessExpression(recv.expression) &&
    recv.expression.name.text === 'route' &&
    recv.arguments.length >= 1
  ) {
    const routeArg = stringLiteralValue(recv.arguments[0]!)
    if (
      routeArg !== null &&
      routeArg.startsWith('/') &&
      node.arguments.length >= 1 &&
      hasValidRouteHandlerArg(node.arguments)
    ) {
      return true
    }
  }

  // Standard `router.get('/path', ...handlers)`
  if (node.arguments.length < 2) return false
  const pathArg = stringLiteralValue(node.arguments[0]!)
  return (
    pathArg !== null &&
    (pathArg.startsWith('/') || pathArg === '*') &&
    hasValidRouteHandlerArg(node.arguments.slice(1))
  )
}

/**
 * Return `true` only when a handler file genuinely wraps/delegates to an installed
 * non-user `@molecule/api-resource-*` package without defining custom HTTP routes.
 *
 * Uses the TypeScript AST so comments, string literals, type-only imports, and
 * `@molecule/api-resource-user` helper imports (`getPublicProfiles`, `authorizers`)
 * never falsely classify a custom domain handler as package-backed. When
 * `installedDeps` is provided, also verifies the imported resource package is
 * declared in `package.json`.
 */
const RESOURCE_MOUNT_NAME_RE =
  /^(?:create[A-Z]\w*(?:Router|Handlers?)|[a-z]\w*(?:Router|Routes|Handlers?)|router|routes|handlers)$/

function isResourcePackageWrapperHandler(
  file: string,
  installedDeps?: ReadonlySet<string>,
): boolean {
  const raw = readFileSync(file, 'utf8')
  const sf = parseCodeSourceFile(file, raw)
  const installed =
    installedDeps && installedDeps.size > 0
      ? getInstalledNonUserResourcePackages(installedDeps)
      : null
  let hasReExportFromResource = false
  const resourceBindings = new Set<string>()
  const mountBindings = new Set<string>()
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) {
      if (stmt.importClause?.isTypeOnly) continue
      if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue
      const spec = stmt.moduleSpecifier.text
      const match = /^(@molecule\/api-resource-(?!user\b)[a-z0-9-]+)(?:\/|$)/.exec(spec)
      if (!match) continue
      if (installed && !installed.has(match[1]!)) continue
      const isExpressSubpath = /\/express(?:\.js)?$/.test(spec)
      if (stmt.importClause?.name) {
        resourceBindings.add(stmt.importClause.name.text)
        mountBindings.add(stmt.importClause.name.text)
      }
      const nb = stmt.importClause?.namedBindings
      if (nb && ts.isNamespaceImport(nb)) {
        resourceBindings.add(nb.name.text)
        if (isExpressSubpath) mountBindings.add(nb.name.text)
      } else if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          if (el.isTypeOnly) continue
          resourceBindings.add(el.name.text)
          const importedName = el.propertyName ? el.propertyName.text : el.name.text
          if (isExpressSubpath || RESOURCE_MOUNT_NAME_RE.test(importedName)) {
            mountBindings.add(el.name.text)
          }
        }
      }
    } else if (ts.isExportDeclaration(stmt)) {
      if (stmt.isTypeOnly) continue
      if (!stmt.moduleSpecifier || !ts.isStringLiteral(stmt.moduleSpecifier)) continue
      const match = /^(@molecule\/api-resource-(?!user\b)[a-z0-9-]+)(?:\/|$)/.exec(
        stmt.moduleSpecifier.text,
      )
      if (!match) continue
      if (installed && !installed.has(match[1]!)) continue
      hasReExportFromResource = true
    }
  }
  if (!hasReExportFromResource && resourceBindings.size === 0) return false

  let definesOwnHttpRoutes = false
  let hasRawSearch = false
  let usesResourceBinding = hasReExportFromResource
  const localFnDecls = new Map<string, ts.Node>()
  const exportedFnNodes: ts.Node[] = []
  const separatelyExportedNames = new Set<string>()
  const hasExportModifier = (node: ts.Node): boolean =>
    ts.canHaveModifiers(node) &&
    (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)

  const fnRefsMountBinding = (fnNode: ts.Node): boolean => {
    let found = false
    const scan = (n: ts.Node): void => {
      if (found) return
      if (ts.isIdentifier(n) && mountBindings.has(n.text)) {
        found = true
        return
      }
      ts.forEachChild(n, scan)
    }
    scan(fnNode)
    return found
  }

  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.body) {
      if (stmt.name) localFnDecls.set(stmt.name.text, stmt.body)
      if (hasExportModifier(stmt)) exportedFnNodes.push(stmt.body)
    } else if (ts.isVariableStatement(stmt)) {
      const isExp = hasExportModifier(stmt)
      for (const decl of stmt.declarationList.declarations) {
        if (!decl.initializer) continue
        const init = unwrapParens(decl.initializer)
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
          if (ts.isIdentifier(decl.name)) localFnDecls.set(decl.name.text, init.body)
          if (isExp) exportedFnNodes.push(init.body)
        }
      }
    } else if (ts.isExportDeclaration(stmt) && !stmt.moduleSpecifier && stmt.exportClause) {
      if (ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          if (el.isTypeOnly) continue
          const localName = el.propertyName ? el.propertyName.text : el.name.text
          separatelyExportedNames.add(localName)
        }
      }
    } else if (ts.isExportAssignment(stmt)) {
      const expr = unwrapParens(stmt.expression)
      if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
        exportedFnNodes.push(expr.body)
      } else if (ts.isIdentifier(expr)) {
        separatelyExportedNames.add(expr.text)
      }
    }
  }
  for (const name of separatelyExportedNames) {
    const body = localFnDecls.get(name)
    if (body) exportedFnNodes.push(body)
  }

  const visit = (node: ts.Node): void => {
    if (definesOwnHttpRoutes || hasRawSearch) return
    if (ts.isImportDeclaration(node)) return
    if (ts.isIdentifier(node) && resourceBindings.has(node.text)) {
      usesResourceBinding = true
    }
    if (ts.isCallExpression(node)) {
      if (isCustomHttpRouteRegistration(node)) {
        definesOwnHttpRoutes = true
        return
      }
      const callee = unwrapParens(node.expression)
      if (
        (ts.isIdentifier(callee) && /^i?like$/i.test(callee.text)) ||
        (ts.isPropertyAccessExpression(callee) && /^i?like$/i.test(callee.name.text))
      ) {
        hasRawSearch = true
        return
      }
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (SQL_LIKE_RE.test(node.text)) {
        hasRawSearch = true
        return
      }
    } else if (ts.isTemplateExpression(node)) {
      let txt = node.head.text
      for (const sp of node.templateSpans) txt += ` ? ${sp.literal.text}`
      if (SQL_LIKE_RE.test(txt)) {
        hasRawSearch = true
        return
      }
    } else if (ts.isPropertyAssignment(node)) {
      const pn = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null
      if (pn === 'operator') {
        const ov = stringLiteralValue(node.initializer)
        if (ov && /^i?like$/i.test(ov)) {
          hasRawSearch = true
          return
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  if (definesOwnHttpRoutes || hasRawSearch || !usesResourceBinding) return false
  for (const fnBody of exportedFnNodes) {
    if (!fnRefsMountBinding(fnBody)) return false
  }
  return true
}

function parseApiModule(file: string): ParsedApiModule {
  const raw = readFileSync(file, 'utf8')
  const sf = parseCodeSourceFile(file, raw)
  const searchBindings: ModuleSearchBindings = {
    queryOps: new Set(),
    providerGetters: new Set(),
    namespaces: new Set(),
  }
  const functions = new Map<string, ts.FunctionLikeDeclarationBase>()
  const objectMethods = new Map<string, Map<string, ts.FunctionLikeDeclarationBase>>()
  const exportedLocals = new Map<string, string>()
  const reExports = new Map<string, LocalImportTarget>()
  const starReExports: string[] = []
  const localImports = new Map<string, LocalImportTarget>()
  const varInitializers = new Map<string, ts.Expression>()

  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) {
      if (stmt.importClause?.isTypeOnly) continue
      if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue
      const spec = stmt.moduleSpecifier.text
      const clause = stmt.importClause
      if (!clause) continue

      if (spec === '@molecule/api-search' || spec.startsWith('@molecule/api-search/')) {
        if (clause.name) searchBindings.namespaces.add(clause.name.text)
        const nb = clause.namedBindings
        if (nb) {
          if (ts.isNamespaceImport(nb)) {
            searchBindings.namespaces.add(nb.name.text)
          } else if (ts.isNamedImports(nb)) {
            for (const el of nb.elements) {
              if (el.isTypeOnly) continue
              const orig = (el.propertyName ?? el.name).text
              const local = el.name.text
              if (MOLECULE_SEARCH_QUERY_OPS.has(orig)) {
                searchBindings.queryOps.add(local)
              } else if (orig === 'getProvider') {
                searchBindings.providerGetters.add(local)
              }
            }
          }
        }
      } else if (spec.startsWith('./') || spec.startsWith('../')) {
        const targetKey = normalizeApiModuleKey(resolve(dirname(file), spec))
        if (clause.name) {
          localImports.set(clause.name.text, { targetKey, exportedName: 'default' })
        }
        const nb = clause.namedBindings
        if (nb) {
          if (ts.isNamespaceImport(nb)) {
            localImports.set(nb.name.text, { targetKey, exportedName: '*' })
          } else if (ts.isNamedImports(nb)) {
            for (const el of nb.elements) {
              if (el.isTypeOnly) continue
              const orig = (el.propertyName ?? el.name).text
              localImports.set(el.name.text, { targetKey, exportedName: orig })
            }
          }
        }
      }
      continue
    }

    if (ts.isExportDeclaration(stmt)) {
      if (stmt.isTypeOnly) continue
      if (stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
        const spec = stmt.moduleSpecifier.text
        if (spec.startsWith('./') || spec.startsWith('../')) {
          const targetKey = normalizeApiModuleKey(resolve(dirname(file), spec))
          if (!stmt.exportClause) {
            starReExports.push(targetKey)
          } else if (ts.isNamedExports(stmt.exportClause)) {
            for (const el of stmt.exportClause.elements) {
              if (el.isTypeOnly) continue
              const orig = (el.propertyName ?? el.name).text
              reExports.set(el.name.text, { targetKey, exportedName: orig })
            }
          }
        }
      } else if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          if (el.isTypeOnly) continue
          const orig = (el.propertyName ?? el.name).text
          exportedLocals.set(el.name.text, orig)
        }
      }
      continue
    }

    if (ts.isExportAssignment(stmt) && !stmt.isExportEquals) {
      const expr = unwrapParens(stmt.expression)
      if (ts.isIdentifier(expr)) {
        exportedLocals.set('default', expr.text)
      } else if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
        functions.set('__default__', expr)
        exportedLocals.set('default', '__default__')
      } else if (ts.isObjectLiteralExpression(expr)) {
        const methods = extractObjectLiteralMethods(expr)
        if (methods.size > 0) {
          objectMethods.set('__default__', methods)
          exportedLocals.set('default', '__default__')
        }
      }
      continue
    }

    if (ts.isFunctionDeclaration(stmt) && stmt.body) {
      const name = stmt.name?.text ?? '__default__'
      functions.set(name, stmt)
      if (hasExportModifier(stmt)) {
        exportedLocals.set(hasDefaultModifier(stmt) ? 'default' : name, name)
      }
      continue
    }

    if (ts.isVariableStatement(stmt)) {
      const isExported = hasExportModifier(stmt)
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
        const init = unwrapParens(decl.initializer)
        varInitializers.set(decl.name.text, init)
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
          functions.set(decl.name.text, init)
          if (isExported) exportedLocals.set(decl.name.text, decl.name.text)
        } else if (ts.isObjectLiteralExpression(init)) {
          const methods = extractObjectLiteralMethods(init)
          if (methods.size > 0) {
            objectMethods.set(decl.name.text, methods)
            if (isExported) exportedLocals.set(decl.name.text, decl.name.text)
          }
        }
      }
    }
  }

  return {
    file,
    key: normalizeApiModuleKey(file),
    sf,
    searchBindings,
    functions,
    objectMethods,
    exportedLocals,
    reExports,
    starReExports,
    localImports,
    varInitializers,
  }
}

function isDynamicSearchImportExpr(expr: ts.Expression): boolean {
  const unwrapped = unwrapParens(expr)
  if (
    ts.isCallExpression(unwrapped) &&
    unwrapped.expression.kind === ts.SyntaxKind.ImportKeyword &&
    unwrapped.arguments.length >= 1
  ) {
    const spec = stringLiteralValue(unwrapped.arguments[0]!)
    return Boolean(
      spec && (spec === '@molecule/api-search' || spec.startsWith('@molecule/api-search/')),
    )
  }
  return false
}

function isSearchProviderGetterCall(
  call: ts.CallExpression,
  mod: ParsedApiModule,
  shadowed: ReadonlySet<string>,
  dynamicNamespaces: ReadonlySet<string>,
): boolean {
  const callee = unwrapParens(call.expression)
  if (ts.isIdentifier(callee)) {
    return mod.searchBindings.providerGetters.has(callee.text) && !shadowed.has(callee.text)
  }
  if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'getProvider') {
    const recv = unwrapParens(callee.expression)
    if (ts.isIdentifier(recv)) {
      return (
        (mod.searchBindings.namespaces.has(recv.text) && !shadowed.has(recv.text)) ||
        dynamicNamespaces.has(recv.text)
      )
    }
    if (ts.isAwaitExpression(recv) && isDynamicSearchImportExpr(recv.expression)) {
      return true
    }
  }
  return false
}

function exprDefinesSearchQueryField(
  expr: ts.Expression,
  mod: ParsedApiModule,
  depth = 0,
): boolean {
  if (depth > 4) return false
  const unwrapped = unwrapParens(expr)
  if (ts.isIdentifier(unwrapped)) {
    const init = mod.varInitializers.get(unwrapped.text)
    return init ? exprDefinesSearchQueryField(init, mod, depth + 1) : false
  }
  if (ts.isObjectLiteralExpression(unwrapped)) {
    for (const prop of unwrapped.properties) {
      if (ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop)) {
        const name =
          ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
        if (name && SEARCH_QUERY_PARAM_NAMES.has(name)) return true
      }
    }
    return false
  }
  if (ts.isCallExpression(unwrapped)) {
    for (const arg of unwrapped.arguments) {
      if (exprDefinesSearchQueryField(arg, mod, depth + 1)) return true
    }
    if (ts.isPropertyAccessExpression(unwrapped.expression)) {
      return exprDefinesSearchQueryField(unwrapped.expression.expression, mod, depth + 1)
    }
  }
  return false
}

function isRequestQueryExpr(expr: ts.Expression): boolean {
  const unwrapped = unwrapParens(expr)
  return ts.isPropertyAccessExpression(unwrapped) && unwrapped.name.text === 'query'
}

function sqlTemplateText(node: ts.TemplateExpression): string {
  let out = node.head.text
  for (const span of node.templateSpans) {
    out += ' ? ' + span.literal.text
  }
  return out
}

/**
 * Analyze a single function body with lexical scope tracking:
 * - detects calls to actually imported `@molecule/api-search` query bindings
 *   (named, aliased, namespace, `getProvider().search()`, and dynamic imports)
 *   while rejecting unused imports, shadowed locals, and unrelated `.search()` calls
 * - detects search signals (`req.query.q`, `validateQuery`, SQL `LIKE`/`ILIKE`, DataStore `ilike`)
 * - collects outgoing helper/service/repository calls invoked by this function
 */
function analyzeFunctionSearchBody(
  mod: ParsedApiModule,
  fnNode: ts.FunctionLikeDeclarationBase,
): FunctionSearchAnalysis {
  let callsMoleculeSearch = false
  let hasSearchSignal = false
  const outgoingCalls: OutgoingCallRef[] = []

  const rootShadowed = new Set<string>()
  for (const param of fnNode.parameters) {
    for (const b of bindingNamesInPattern(param.name)) rootShadowed.add(b.name)
  }

  interface ScopeState {
    shadowed: Set<string>
    providerVars: Set<string>
    destructuredQueryOps: Set<string>
    dynamicNamespaces: Set<string>
    queryVars: Set<string>
    innerFns: Map<string, ts.FunctionLikeDeclarationBase>
  }

  const cloneScope = (parent: ScopeState): ScopeState => ({
    shadowed: new Set(parent.shadowed),
    providerVars: new Set(parent.providerVars),
    destructuredQueryOps: new Set(parent.destructuredQueryOps),
    dynamicNamespaces: new Set(parent.dynamicNamespaces),
    queryVars: new Set(parent.queryVars),
    innerFns: new Map(parent.innerFns),
  })

  const isQueryObjectExpr = (expr: ts.Expression, scope: ScopeState): boolean => {
    const unwrapped = unwrapParens(expr)
    return (
      isRequestQueryExpr(unwrapped) ||
      (ts.isIdentifier(unwrapped) && scope.queryVars.has(unwrapped.text))
    )
  }

  const visitedInnerFns = new Set<ts.FunctionLikeDeclarationBase>()

  const checkDirectSearchCall = (call: ts.CallExpression, scope: ScopeState): boolean => {
    const callee = unwrapParens(call.expression)
    if (ts.isIdentifier(callee)) {
      if (
        (mod.searchBindings.queryOps.has(callee.text) && !scope.shadowed.has(callee.text)) ||
        scope.destructuredQueryOps.has(callee.text)
      ) {
        return true
      }
      return false
    }
    if (ts.isPropertyAccessExpression(callee)) {
      const prop = callee.name.text
      const recv = unwrapParens(callee.expression)
      if (ts.isIdentifier(recv)) {
        const isNs =
          (mod.searchBindings.namespaces.has(recv.text) && !scope.shadowed.has(recv.text)) ||
          scope.dynamicNamespaces.has(recv.text)
        if (isNs && MOLECULE_SEARCH_QUERY_OPS.has(prop)) return true
        if (scope.providerVars.has(recv.text) && MOLECULE_SEARCH_PROVIDER_QUERY_METHODS.has(prop)) {
          return true
        }
      } else if (ts.isCallExpression(recv)) {
        if (
          isSearchProviderGetterCall(recv, mod, scope.shadowed, scope.dynamicNamespaces) &&
          MOLECULE_SEARCH_PROVIDER_QUERY_METHODS.has(prop)
        ) {
          return true
        }
      } else if (ts.isAwaitExpression(recv) && isDynamicSearchImportExpr(recv.expression)) {
        if (MOLECULE_SEARCH_QUERY_OPS.has(prop)) return true
      }
      return false
    }
    if (ts.isElementAccessExpression(callee) && callee.argumentExpression) {
      const prop = stringLiteralValue(callee.argumentExpression)
      if (!prop) return false
      const recv = unwrapParens(callee.expression)
      if (ts.isIdentifier(recv)) {
        const isNs =
          (mod.searchBindings.namespaces.has(recv.text) && !scope.shadowed.has(recv.text)) ||
          scope.dynamicNamespaces.has(recv.text)
        if (isNs && MOLECULE_SEARCH_QUERY_OPS.has(prop)) return true
        if (scope.providerVars.has(recv.text) && MOLECULE_SEARCH_PROVIDER_QUERY_METHODS.has(prop)) {
          return true
        }
      }
    }
    return false
  }

  const walkNode = (node: ts.Node, scope: ScopeState): void => {
    if (ts.isBlock(node)) {
      const blockScope = cloneScope(scope)
      for (const stmt of node.statements) {
        if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) {
          blockScope.shadowed.add(stmt.name.text)
          blockScope.destructuredQueryOps.delete(stmt.name.text)
          blockScope.providerVars.delete(stmt.name.text)
          blockScope.dynamicNamespaces.delete(stmt.name.text)
          blockScope.queryVars.delete(stmt.name.text)
          blockScope.innerFns.set(stmt.name.text, stmt)
        } else if (ts.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            for (const b of bindingNamesInPattern(decl.name)) {
              blockScope.shadowed.add(b.name)
              blockScope.destructuredQueryOps.delete(b.name)
              blockScope.providerVars.delete(b.name)
              blockScope.dynamicNamespaces.delete(b.name)
              blockScope.queryVars.delete(b.name)
            }
            if (ts.isIdentifier(decl.name) && decl.initializer) {
              const init = unwrapParens(decl.initializer)
              if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
                blockScope.innerFns.set(decl.name.text, init)
              }
            }
          }
        }
      }
      for (const stmt of node.statements) {
        // Defer walking named inner function declarations until they are actually called.
        if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) continue
        walkNode(stmt, blockScope)
      }
      return
    }

    if (ts.isVariableDeclaration(node) && node.initializer) {
      const init = unwrapParens(node.initializer)
      // Defer walking named inner arrow/function expressions until actually called.
      if (
        ts.isIdentifier(node.name) &&
        (ts.isArrowFunction(init) || ts.isFunctionExpression(init))
      ) {
        return
      }
      // Track `const { q } = req.query` (or aliased `const params = req.query; const { q } = params`)
      if (ts.isObjectBindingPattern(node.name) && isQueryObjectExpr(init, scope)) {
        for (const el of node.name.elements) {
          const propName = el.propertyName
            ? ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName)
              ? el.propertyName.text
              : null
            : ts.isIdentifier(el.name)
              ? el.name.text
              : null
          if (propName && SEARCH_QUERY_PARAM_NAMES.has(propName)) {
            hasSearchSignal = true
          }
        }
      }
      // Track `const provider = getProvider()`, dynamic imports, `req.query` aliases, and `const fn = search`
      if (ts.isIdentifier(node.name)) {
        if (isQueryObjectExpr(init, scope)) {
          scope.queryVars.add(node.name.text)
        } else if (
          ts.isCallExpression(init) &&
          isSearchProviderGetterCall(init, mod, scope.shadowed, scope.dynamicNamespaces)
        ) {
          scope.providerVars.add(node.name.text)
        } else if (ts.isAwaitExpression(init) && isDynamicSearchImportExpr(init.expression)) {
          scope.dynamicNamespaces.add(node.name.text)
        } else if (ts.isIdentifier(init)) {
          if (
            (mod.searchBindings.queryOps.has(init.text) && !scope.shadowed.has(init.text)) ||
            scope.destructuredQueryOps.has(init.text)
          ) {
            scope.destructuredQueryOps.add(node.name.text)
          } else if (
            (mod.searchBindings.namespaces.has(init.text) && !scope.shadowed.has(init.text)) ||
            scope.dynamicNamespaces.has(init.text)
          ) {
            scope.dynamicNamespaces.add(node.name.text)
          } else if (scope.providerVars.has(init.text)) {
            scope.providerVars.add(node.name.text)
          }
        }
      }
      // Track `const { search: run } = searchApi` or `const { search: run } = await import('@molecule/api-search')`
      if (ts.isObjectBindingPattern(node.name)) {
        const isFromSearchNs =
          (ts.isIdentifier(init) &&
            ((mod.searchBindings.namespaces.has(init.text) && !scope.shadowed.has(init.text)) ||
              scope.dynamicNamespaces.has(init.text))) ||
          (ts.isAwaitExpression(init) && isDynamicSearchImportExpr(init.expression))
        if (isFromSearchNs) {
          for (const el of node.name.elements) {
            if (!ts.isIdentifier(el.name)) continue
            const orig = el.propertyName
              ? ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName)
                ? el.propertyName.text
                : null
              : el.name.text
            if (orig && MOLECULE_SEARCH_QUERY_OPS.has(orig)) {
              scope.destructuredQueryOps.add(el.name.text)
            }
          }
        }
      }
      walkNode(node.initializer, scope)
      return
    }

    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
      const fnScope = cloneScope(scope)
      for (const param of node.parameters) {
        for (const b of bindingNamesInPattern(param.name)) fnScope.shadowed.add(b.name)
      }
      walkNode(node.body, fnScope)
      return
    }

    if (ts.isCatchClause(node)) {
      const catchScope = cloneScope(scope)
      if (node.variableDeclaration) {
        for (const b of bindingNamesInPattern(node.variableDeclaration.name)) {
          catchScope.shadowed.add(b.name)
        }
      }
      walkNode(node.block, catchScope)
      return
    }

    // Search query parameter reads: `req.query.q`, `req.query['search']`
    if (ts.isPropertyAccessExpression(node)) {
      if (
        SEARCH_QUERY_PARAM_NAMES.has(node.name.text) &&
        isQueryObjectExpr(node.expression, scope)
      ) {
        hasSearchSignal = true
      }
    } else if (ts.isElementAccessExpression(node) && node.argumentExpression) {
      const prop = stringLiteralValue(node.argumentExpression)
      if (prop && SEARCH_QUERY_PARAM_NAMES.has(prop) && isQueryObjectExpr(node.expression, scope)) {
        hasSearchSignal = true
      }
    }

    // SQL `LIKE` / `ILIKE` inside strings or template literals
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (SQL_LIKE_RE.test(node.text)) hasSearchSignal = true
    } else if (ts.isTemplateExpression(node)) {
      if (SQL_LIKE_RE.test(sqlTemplateText(node))) hasSearchSignal = true
    }

    // DataStore `{ operator: 'ilike' | 'like' }`
    if (ts.isPropertyAssignment(node)) {
      const propName =
        ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null
      if (propName === 'operator') {
        const val = stringLiteralValue(node.initializer)
        if (val && /^i?like$/i.test(val)) hasSearchSignal = true
      }
    }

    if (ts.isCallExpression(node)) {
      if (checkDirectSearchCall(node, scope)) {
        callsMoleculeSearch = true
      }
      const callee = unwrapParens(node.expression)
      // `url.searchParams.get('q')`
      if (
        ts.isPropertyAccessExpression(callee) &&
        callee.name.text === 'get' &&
        ts.isPropertyAccessExpression(callee.expression) &&
        callee.expression.name.text === 'searchParams' &&
        node.arguments.length >= 1
      ) {
        const argVal = stringLiteralValue(node.arguments[0]!)
        if (argVal && SEARCH_QUERY_PARAM_NAMES.has(argVal)) hasSearchSignal = true
      }
      // `schema.safeParse(req.query)` / `schema.parse(req.query)`
      if (
        ts.isPropertyAccessExpression(callee) &&
        (callee.name.text === 'safeParse' || callee.name.text === 'parse') &&
        node.arguments.length >= 1 &&
        isQueryObjectExpr(node.arguments[0]!, scope)
      ) {
        if (exprDefinesSearchQueryField(callee.expression, mod)) {
          hasSearchSignal = true
        }
      }
      // Follow called inner functions or record outgoing module/imported calls
      if (ts.isIdentifier(callee)) {
        const inner = scope.innerFns.get(callee.text)
        if (inner && !visitedInnerFns.has(inner)) {
          visitedInnerFns.add(inner)
          const innerScope = cloneScope(scope)
          for (const p of inner.parameters) {
            for (const b of bindingNamesInPattern(p.name)) innerScope.shadowed.add(b.name)
          }
          if (inner.body) walkNode(inner.body, innerScope)
        } else if (!scope.shadowed.has(callee.text)) {
          outgoingCalls.push({ kind: 'ident', name: callee.text })
        }
      } else if (
        ts.isPropertyAccessExpression(callee) &&
        ts.isIdentifier(callee.expression) &&
        !scope.shadowed.has(callee.expression.text)
      ) {
        outgoingCalls.push({
          kind: 'member',
          object: callee.expression.text,
          property: callee.name.text,
        })
      }
    }

    ts.forEachChild(node, (child) => walkNode(child, scope))
  }

  if (fnNode.body) {
    walkNode(fnNode.body, {
      shadowed: rootShadowed,
      providerVars: new Set(),
      destructuredQueryOps: new Set(),
      dynamicNamespaces: new Set(),
      queryVars: new Set(),
      innerFns: new Map(),
    })
  }

  return { callsMoleculeSearch, hasSearchSignal, outgoingCalls }
}

function extractHandlerUnits(mod: ParsedApiModule): ApiHandlerUnit[] {
  const units: ApiHandlerUnit[] = []
  const fileStem = basename(mod.file).replace(/\.[cm]?[jt]s$/i, '')
  const isSearchNamedFile = /^(?:search|suggest|autocomplete|typeahead)$/i.test(fileStem)

  const collectRouteArg = (
    rawArg: ts.Expression,
    inlineFns: ts.FunctionLikeDeclarationBase[],
    calleeRefs: OutgoingCallRef[],
    onQuerySchema: (expr: ts.Expression) => void,
  ): void => {
    const arg = unwrapParens(rawArg)
    if (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) {
      inlineFns.push(arg)
      return
    }
    if (ts.isIdentifier(arg)) {
      calleeRefs.push({ kind: 'ident', name: arg.text })
      return
    }
    if (ts.isPropertyAccessExpression(arg) && ts.isIdentifier(arg.expression)) {
      calleeRefs.push({ kind: 'member', object: arg.expression.text, property: arg.name.text })
      return
    }
    if (ts.isCallExpression(arg)) {
      const callee = unwrapParens(arg.expression)
      const calleeName = ts.isIdentifier(callee)
        ? callee.text
        : ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : ''
      if (calleeName === 'validateQuery' && arg.arguments.length >= 1) {
        onQuerySchema(arg.arguments[0]!)
        return
      }
      // Support wrapper middlewares like `asyncHandler(async (req, res) => ...)`
      for (const innerArg of arg.arguments) {
        const unwrappedInner = unwrapParens(innerArg)
        if (ts.isArrowFunction(unwrappedInner) || ts.isFunctionExpression(unwrappedInner)) {
          inlineFns.push(unwrappedInner)
        } else if (ts.isIdentifier(unwrappedInner) && /^(?:async|catch|wrap)/i.test(calleeName)) {
          calleeRefs.push({ kind: 'ident', name: unwrappedInner.text })
        }
      }
    }
  }

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && isCustomHttpRouteRegistration(node)) {
      const callee = unwrapParens(node.expression) as ts.PropertyAccessExpression
      const method = callee.name.text.toUpperCase()
      const recv = unwrapParens(callee.expression)
      let routePath: string
      let handlerArgs: readonly ts.Expression[]
      if (
        ts.isCallExpression(recv) &&
        ts.isPropertyAccessExpression(recv.expression) &&
        recv.expression.name.text === 'route' &&
        recv.arguments.length >= 1
      ) {
        routePath = stringLiteralValue(recv.arguments[0]!) ?? ''
        handlerArgs = node.arguments
      } else {
        routePath = stringLiteralValue(node.arguments[0]!) ?? ''
        handlerArgs = node.arguments.slice(1)
      }
      const inlineFns: ts.FunctionLikeDeclarationBase[] = []
      const calleeRefs: OutgoingCallRef[] = []
      let hasSchemaSearchField = false
      for (const arg of handlerArgs) {
        collectRouteArg(arg, inlineFns, calleeRefs, (schemaExpr) => {
          if (exprDefinesSearchQueryField(schemaExpr, mod)) {
            hasSchemaSearchField = true
          }
        })
      }
      const line = mod.sf.getLineAndCharacterOfPosition(node.getStart(mod.sf)).line + 1
      const hasRouteSearchSignal =
        SEARCH_ROUTE_SEGMENT_RE.test(routePath) ||
        (isSearchNamedFile && method === 'GET' && routePath === '/') ||
        hasSchemaSearchField
      units.push({
        label: `${method} ${routePath}`,
        line,
        hasRouteSearchSignal,
        inlineFns,
        calleeRefs,
      })
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(mod.sf)

  // Standalone exported handler files without explicit Express router registrations.
  if (units.length === 0) {
    for (const [exportName, localName] of mod.exportedLocals) {
      const fn = mod.functions.get(localName)
      if (!fn) continue
      const line = mod.sf.getLineAndCharacterOfPosition(fn.getStart(mod.sf)).line + 1
      units.push({
        label: exportName === 'default' ? 'default handler' : `handler ${exportName}`,
        line,
        hasRouteSearchSignal: SEARCH_FN_NAME_RE.test(exportName) || isSearchNamedFile,
        inlineFns: [fn],
        calleeRefs: [],
      })
    }
  }

  return units
}

function resolveExportedFunctionFromModule(
  targetMod: ParsedApiModule,
  exportedName: string,
  moduleMap: ReadonlyMap<string, ParsedApiModule>,
  visitedModules = new Set<string>(),
): { mod: ParsedApiModule; fn: ts.FunctionLikeDeclarationBase; fnKey: string } | null {
  const visitKey = `${targetMod.key}#${exportedName}`
  if (visitedModules.has(visitKey)) return null
  visitedModules.add(visitKey)

  const localName = targetMod.exportedLocals.get(exportedName)
  if (localName) {
    const fn = targetMod.functions.get(localName)
    if (fn) return { mod: targetMod, fn, fnKey: `${targetMod.key}#${localName}` }
  }
  const reExp = targetMod.reExports.get(exportedName)
  if (reExp) {
    const nextMod = moduleMap.get(reExp.targetKey) ?? moduleMap.get(`${reExp.targetKey}/index`)
    if (nextMod) {
      return resolveExportedFunctionFromModule(
        nextMod,
        reExp.exportedName,
        moduleMap,
        visitedModules,
      )
    }
  }
  for (const starKey of targetMod.starReExports) {
    const nextMod = moduleMap.get(starKey) ?? moduleMap.get(`${starKey}/index`)
    if (!nextMod) continue
    const found = resolveExportedFunctionFromModule(
      nextMod,
      exportedName,
      moduleMap,
      visitedModules,
    )
    if (found) return found
  }
  return null
}

function resolveExportedObjectMethodFromModule(
  targetMod: ParsedApiModule,
  exportedObjName: string,
  methodName: string,
  moduleMap: ReadonlyMap<string, ParsedApiModule>,
  visitedModules = new Set<string>(),
): { mod: ParsedApiModule; fn: ts.FunctionLikeDeclarationBase; fnKey: string } | null {
  const visitKey = `${targetMod.key}#${exportedObjName}.${methodName}`
  if (visitedModules.has(visitKey)) return null
  visitedModules.add(visitKey)

  if (exportedObjName === '*') {
    return resolveExportedFunctionFromModule(targetMod, methodName, moduleMap)
  }
  const localObj = targetMod.exportedLocals.get(exportedObjName)
  if (localObj) {
    const fn = targetMod.objectMethods.get(localObj)?.get(methodName)
    if (fn) return { mod: targetMod, fn, fnKey: `${targetMod.key}#${localObj}.${methodName}` }
  }
  const reExp = targetMod.reExports.get(exportedObjName)
  if (reExp) {
    const nextMod = moduleMap.get(reExp.targetKey) ?? moduleMap.get(`${reExp.targetKey}/index`)
    if (nextMod) {
      return resolveExportedObjectMethodFromModule(
        nextMod,
        reExp.exportedName,
        methodName,
        moduleMap,
        visitedModules,
      )
    }
  }
  for (const starKey of targetMod.starReExports) {
    const nextMod = moduleMap.get(starKey) ?? moduleMap.get(`${starKey}/index`)
    if (!nextMod) continue
    const found = resolveExportedObjectMethodFromModule(
      nextMod,
      exportedObjName,
      methodName,
      moduleMap,
      visitedModules,
    )
    if (found) return found
  }
  return null
}

function evaluateHandlerUnitSearchUsage(
  rootMod: ParsedApiModule,
  unit: ApiHandlerUnit,
  moduleMap: ReadonlyMap<string, ParsedApiModule>,
): { isSearchHandler: boolean; usesMoleculeSearch: boolean } {
  let isSearchHandler = unit.hasRouteSearchSignal
  let usesMoleculeSearch = false
  const visitedFns = new Set<string>()
  const queue: Array<{ mod: ParsedApiModule; fn: ts.FunctionLikeDeclarationBase; depth: number }> =
    []

  const enqueueRef = (mod: ParsedApiModule, ref: OutgoingCallRef, depth: number): void => {
    if (depth > 12) return
    if (ref.kind === 'ident') {
      const localFn = mod.functions.get(ref.name)
      if (localFn) {
        const fnKey = `${mod.key}#${ref.name}`
        if (!visitedFns.has(fnKey)) {
          visitedFns.add(fnKey)
          queue.push({ mod, fn: localFn, depth })
        }
        return
      }
      const imp = mod.localImports.get(ref.name)
      if (imp) {
        const targetMod = moduleMap.get(imp.targetKey) ?? moduleMap.get(`${imp.targetKey}/index`)
        if (targetMod) {
          const resolved = resolveExportedFunctionFromModule(targetMod, imp.exportedName, moduleMap)
          if (resolved && !visitedFns.has(resolved.fnKey)) {
            visitedFns.add(resolved.fnKey)
            queue.push({ mod: resolved.mod, fn: resolved.fn, depth })
          }
        }
      }
    } else {
      const localMethod = mod.objectMethods.get(ref.object)?.get(ref.property)
      if (localMethod) {
        const fnKey = `${mod.key}#${ref.object}.${ref.property}`
        if (!visitedFns.has(fnKey)) {
          visitedFns.add(fnKey)
          queue.push({ mod, fn: localMethod, depth })
        }
        return
      }
      const imp = mod.localImports.get(ref.object)
      if (imp) {
        const targetMod = moduleMap.get(imp.targetKey) ?? moduleMap.get(`${imp.targetKey}/index`)
        if (targetMod) {
          const resolved = resolveExportedObjectMethodFromModule(
            targetMod,
            imp.exportedName,
            ref.property,
            moduleMap,
          )
          if (resolved && !visitedFns.has(resolved.fnKey)) {
            visitedFns.add(resolved.fnKey)
            queue.push({ mod: resolved.mod, fn: resolved.fn, depth })
          }
        }
      }
    }
  }

  for (const fn of unit.inlineFns) {
    queue.push({ mod: rootMod, fn, depth: 0 })
  }
  for (const ref of unit.calleeRefs) {
    enqueueRef(rootMod, ref, 1)
  }

  while (queue.length > 0) {
    const { mod, fn, depth } = queue.shift()!
    const analysis = analyzeFunctionSearchBody(mod, fn)
    if (analysis.hasSearchSignal) isSearchHandler = true
    if (analysis.callsMoleculeSearch) usesMoleculeSearch = true
    for (const ref of analysis.outgoingCalls) {
      enqueueRef(mod, ref, depth + 1)
    }
  }

  return { isSearchHandler, usesMoleculeSearch }
}

function resolveGitScopeContext(dir: string): GitScopeContext {
  try {
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (!top) return { scoped: null, top: null, baselineRef: null }
    let hasHead = false
    try {
      execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
        cwd: dir,
        stdio: ['ignore', 'ignore', 'ignore'],
      })
      hasHead = true
    } catch (_error) {
      hasHead = false
    }
    if (hasHead) {
      // When the repo carries a scaffold/agent baseline commit, scope strictly to
      // files changed or added since that baseline (including committed edits) so
      // untouched flagship templates return an empty scope instead of scanning the
      // whole pre-existing app.
      let scaffoldBase: string | null = null
      try {
        const log = execFileSync('git', ['log', '--format=%H\t%s', '-n', '50'], {
          cwd: top,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        })
        for (const line of log.split('\n')) {
          const tab = line.indexOf('\t')
          if (tab === -1) continue
          const sha = line.slice(0, tab).trim()
          const subj = line.slice(tab + 1).trim()
          if (/^(?:Initial scaffold|chore:\s*(?:workspace )?agent configuration)\b/i.test(subj)) {
            scaffoldBase = sha
            break
          }
        }
      } catch (_error) {
        scaffoldBase = null
      }
      if (scaffoldBase) {
        const changedSinceBase = new Set<string>()
        const diffRaw = execFileSync('git', ['diff', '--name-only', '-z', scaffoldBase], {
          cwd: top,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        })
        for (const relPath of diffRaw.split('\0').filter(Boolean)) {
          changedSinceBase.add(resolve(top, relPath))
        }
        const untrackedRaw = execFileSync(
          'git',
          ['ls-files', '--others', '--exclude-standard', '-z'],
          {
            cwd: top,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
          },
        )
        for (const relPath of untrackedRaw.split('\0').filter(Boolean)) {
          changedSinceBase.add(resolve(top, relPath))
        }
        return { scoped: changedSinceBase, top, baselineRef: scaffoldBase }
      }
    }
    const raw = execFileSync(
      'git',
      ['status', '--porcelain', '--untracked-files=all', '-z', '--', '.'],
      {
        cwd: dir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    )
    if (!raw) return { scoped: null, top, baselineRef: hasHead ? 'HEAD' : null }
    const entries = raw.split('\0').filter(Boolean)
    const allChanged = new Set<string>()
    const worktreeChanged = new Set<string>()
    let hasStagedOnly = false
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      const x = entry[0]
      const y = entry[1]
      const relPath = entry.slice(3)
      if (x === 'R' || x === 'C' || y === 'R' || y === 'C') i++
      const abs = resolve(top, relPath)
      allChanged.add(abs)
      if (y !== ' ') worktreeChanged.add(abs)
      else if (x !== ' ' && x !== '?') hasStagedOnly = true
    }
    if (!hasHead && hasStagedOnly && worktreeChanged.size > 0) {
      return { scoped: worktreeChanged, top, baselineRef: '' }
    }
    return { scoped: allChanged, top, baselineRef: hasHead ? 'HEAD' : null }
  } catch (_error) {
    return { scoped: null, top: null, baselineRef: null }
  }
}

function gitScopedFiles(dir: string): Set<string> | null {
  return resolveGitScopeContext(dir).scoped
}

function readGitBaselineFile(ctx: GitScopeContext, file: string): string | undefined {
  if (!ctx.top || ctx.baselineRef === null) return undefined
  const rel = relative(ctx.top, resolve(file)).replace(/\\/g, '/')
  if (!rel || rel.startsWith('..')) return undefined
  try {
    return execFileSync('git', ['show', `${ctx.baselineRef}:${rel}`], {
      cwd: ctx.top,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch (_error) {
    return undefined
  }
}

let cachedShippedTemplateCssHashes: Set<string> | null = null

/**
 * Exact SHA-256 digests of unmodified shipped flagship template `index.css` / `theme.css` files.
 * Prevents false positives when `mlcl check` runs on an untouched `--template <slug>` scaffold
 * before `git init`, while immediately catching any newly appended or edited custom CSS.
 */
function canonicalTemplateCssDigest(relPath: string, content: string): string {
  // Normalize scaffold-injected header comments, relocated `@source` node_modules paths,
  // and the scaffolded `@import './supplied-styles/entry.css';` slot so an untouched
  // `--template <slug>` copy matches its shipped template digest verbatim while any
  // added or edited CSS rule produces a completely different SHA-256.
  const normalized = content
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/^\s*@source\s+['"][^'"]*node_modules\/[^'"]*['"]\s*;/gm, '')
    .replace(/^\s*@import\s+['"]\.\/supplied-styles\/entry\.css['"]\s*;/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  return `${relPath}:${createHash('sha256').update(normalized).digest('hex')}`
}

function getShippedTemplateCssHashes(): Set<string> {
  if (cachedShippedTemplateCssHashes) return cachedShippedTemplateCssHashes
  const hashes = new Set<string>()
  try {
    const appsDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'templates', 'apps')
    if (existsSync(appsDir)) {
      for (const entry of readdirSync(appsDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        for (const name of ['index.css', 'theme.css']) {
          const cssPath = join(appsDir, entry.name, 'app', 'src', name)
          if (!existsSync(cssPath)) continue
          const content = readFileSync(cssPath, 'utf8')
          hashes.add(canonicalTemplateCssDigest(name, content))
        }
      }
    }
  } catch (_error) {
    // Non-fatal: fall back to empty digest set when templates directory is absent.
  }
  cachedShippedTemplateCssHashes = hashes
  return hashes
}

function isExactShippedTemplateCss(relPath: string, content: string): boolean {
  if (relPath !== 'index.css' && relPath !== 'theme.css') return false
  return getShippedTemplateCssHashes().has(canonicalTemplateCssDigest(relPath, content))
}

/** Recursively list files under `dir` matching `predicate`. */
function walkFiles(dir: string, predicate: (rel: string, name: string) => boolean): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  const visit = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) visit(join(current, entry.name))
      } else if (entry.isFile()) {
        const full = join(current, entry.name)
        const rel = relative(dir, full).replace(/\\/g, '/')
        if (predicate(rel, entry.name)) out.push(full)
      }
    }
  }
  visit(dir)
  return out.sort()
}

const LABELABLE_INTRINSIC_TAGS = new Set([
  'button',
  'input',
  'meter',
  'output',
  'progress',
  'select',
  'textarea',
])

function parseTsxSourceFile(file: string, source: string): ts.SourceFile {
  const kind = /\.jsx$/i.test(file) ? ts.ScriptKind.JSX : ts.ScriptKind.TSX
  return ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind)
}

function jsxTagNameText(tagName: ts.JsxTagNameExpression): string | null {
  if (ts.isIdentifier(tagName)) return tagName.text
  if (ts.isPropertyAccessExpression(tagName)) {
    const left = jsxTagNameText(tagName.expression)
    return left ? `${left}.${tagName.name.text}` : null
  }
  return null
}

function findJsxAttribute(attrs: ts.JsxAttributes, attrName: string): ts.JsxAttribute | undefined {
  for (const prop of attrs.properties) {
    if (ts.isJsxAttribute(prop) && ts.isIdentifier(prop.name) && prop.name.text === attrName) {
      return prop
    }
  }
  return undefined
}

function unwrapParens(expr: ts.Expression): ts.Expression {
  let current = expr
  for (;;) {
    if (ts.isParenthesizedExpression(current)) current = current.expression
    else if (ts.isAsExpression(current)) current = current.expression
    else if (ts.isSatisfiesExpression(current)) current = current.expression
    else if (ts.isTypeAssertionExpression(current)) current = current.expression
    else if (ts.isNonNullExpression(current)) current = current.expression
    else return current
  }
}

function decodeJsxEntityText(raw: string): string {
  return raw.replace(
    /&(?:#(\d+)|#x([0-9a-fA-F]+)|([a-zA-Z]+));/g,
    (full, dec?: string, hex?: string, named?: string) => {
      if (dec) {
        const cp = Number.parseInt(dec, 10)
        return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full
      }
      if (hex) {
        const cp = Number.parseInt(hex, 16)
        return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full
      }
      const lower = (named ?? '').toLowerCase()
      if (
        lower === 'nbsp' ||
        lower === 'tab' ||
        lower === 'newline' ||
        lower === 'ensp' ||
        lower === 'emsp' ||
        lower === 'thinsp'
      ) {
        return ' '
      }
      return full
    },
  )
}

function isNonEmptyJsxPropValue(attr: ts.JsxAttribute | undefined): boolean {
  if (!attr || !attr.initializer) return false
  if (ts.isStringLiteral(attr.initializer)) {
    return decodeJsxEntityText(attr.initializer.text).trim().length > 0
  }
  if (ts.isJsxExpression(attr.initializer)) {
    if (!attr.initializer.expression) return false
    const expr = unwrapParens(attr.initializer.expression)
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      return expr.text.trim().length > 0
    }
    if (
      expr.kind === ts.SyntaxKind.UndefinedKeyword ||
      expr.kind === ts.SyntaxKind.NullKeyword ||
      expr.kind === ts.SyntaxKind.FalseKeyword ||
      expr.kind === ts.SyntaxKind.TrueKeyword
    ) {
      return false
    }
    if (ts.isIdentifier(expr) && expr.text === 'undefined') return false
    if (ts.isNumericLiteral(expr) && Number(expr.text) === 0) return false
    if (ts.isJsxElement(expr) || ts.isJsxSelfClosingElement(expr) || ts.isJsxFragment(expr)) {
      return jsxNodeProvidesAccessibleText(expr)
    }
    return true
  }
  return false
}

function meaningfulJsxChildren(children: ts.NodeArray<ts.JsxChild>): ts.JsxChild[] {
  return children.filter((child) => {
    if (ts.isJsxText(child)) {
      return (
        !child.containsOnlyTriviaWhiteSpaces && decodeJsxEntityText(child.text).trim().length > 0
      )
    }
    if (ts.isJsxExpression(child) && !child.expression) {
      return false
    }
    return true
  })
}

/**
 * Match `Form.tsx` `connectField` single-child association: `<TagInput>` receives the
 * `<FormField>` label's `htmlFor` ID only when it is the sole meaningful JSX child
 * (directly or through a single-child Fragment or non-labelable intrinsic wrapper) of a
 * `<FormField>` whose own `label` prop is present and non-empty. A bare `<label>` wrapper
 * is rejected because `<TagInput>` renders chip remove `<button>` elements before its `<input>`.
 */
function isConnectedToLabeledFormField(
  tagNode: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
): boolean {
  let current: ts.Node = ts.isJsxOpeningElement(tagNode) ? tagNode.parent : tagNode
  while (current.parent) {
    const parent = current.parent
    if (ts.isParenthesizedExpression(parent)) {
      current = parent
      continue
    }
    if (ts.isJsxExpression(parent) && parent.expression === current) {
      current = parent
      continue
    }
    if (ts.isBinaryExpression(parent)) {
      const op = parent.operatorToken.kind
      if (
        (op === ts.SyntaxKind.AmpersandAmpersandToken && parent.right === current) ||
        ((op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) &&
          (parent.left === current || parent.right === current))
      ) {
        current = parent
        continue
      }
      return false
    }
    if (
      ts.isConditionalExpression(parent) &&
      (parent.whenTrue === current || parent.whenFalse === current)
    ) {
      current = parent
      continue
    }
    if (ts.isJsxElement(parent)) {
      const meaningful = meaningfulJsxChildren(parent.children)
      if (meaningful.length !== 1 || meaningful[0] !== current) return false
      const parentTag = jsxTagNameText(parent.openingElement.tagName)
      if (parentTag === 'FormField' || Boolean(parentTag?.endsWith('.FormField'))) {
        const labelAttr = findJsxAttribute(parent.openingElement.attributes, 'label')
        return isNonEmptyJsxPropValue(labelAttr)
      }
      const isFragment = parentTag === 'Fragment' || parentTag === 'React.Fragment'
      const isNonLabelableIntrinsic =
        parentTag !== null &&
        /^[a-z]/.test(parentTag) &&
        parentTag !== 'label' &&
        !LABELABLE_INTRINSIC_TAGS.has(parentTag)
      if (isFragment || isNonLabelableIntrinsic) {
        current = parent
        continue
      }
      return false
    }
    if (ts.isJsxFragment(parent)) {
      const meaningful = meaningfulJsxChildren(parent.children)
      if (meaningful.length !== 1 || meaningful[0] !== current) return false
      current = parent
      continue
    }
    return false
  }
  return false
}

function bindingNamesInPattern(pattern: ts.BindingName): Array<{ name: string; pos: number }> {
  if (ts.isIdentifier(pattern)) return [{ name: pattern.text, pos: pattern.pos }]
  const out: Array<{ name: string; pos: number }> = []
  for (const el of pattern.elements) {
    if (ts.isOmittedExpression(el)) continue
    out.push(...bindingNamesInPattern(el.name))
  }
  return out
}

/**
 * Resolve the lexical binding declaration position for an identifier at `refNode`, so two
 * separate components or shadowed scopes declaring their own `const id = useId()` never match.
 */
function resolveLexicalBindingPos(refNode: ts.Node, identName: string): number | null {
  let current: ts.Node | undefined = refNode
  while (current) {
    if (ts.isBlock(current) || ts.isSourceFile(current)) {
      for (const stmt of current.statements) {
        if (ts.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            for (const bound of bindingNamesInPattern(decl.name)) {
              if (bound.name === identName) return bound.pos
            }
          }
        } else if (ts.isFunctionDeclaration(stmt) && stmt.name?.text === identName) {
          return stmt.name.pos
        } else if (ts.isImportDeclaration(stmt) && stmt.importClause) {
          if (stmt.importClause.name?.text === identName) return stmt.importClause.name.pos
          const nb = stmt.importClause.namedBindings
          if (nb && ts.isNamespaceImport(nb) && nb.name.text === identName) return nb.name.pos
          if (nb && ts.isNamedImports(nb)) {
            for (const spec of nb.elements) {
              if (spec.name.text === identName) return spec.name.pos
            }
          }
        }
      }
    } else if (
      ts.isFunctionDeclaration(current) ||
      ts.isFunctionExpression(current) ||
      ts.isArrowFunction(current) ||
      ts.isMethodDeclaration(current)
    ) {
      for (const param of current.parameters) {
        for (const bound of bindingNamesInPattern(param.name)) {
          if (bound.name === identName) return bound.pos
        }
      }
    }
    current = current.parent
  }
  return null
}

function isReactComponentWrapperCall(node: ts.Node): node is ts.CallExpression {
  if (!ts.isCallExpression(node)) return false
  const callee = node.expression
  if (ts.isIdentifier(callee)) {
    return callee.text === 'memo' || callee.text === 'forwardRef'
  }
  if (
    ts.isPropertyAccessExpression(callee) &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === 'React'
  ) {
    return callee.name.text === 'memo' || callee.name.text === 'forwardRef'
  }
  return false
}

function resolveLexicalBindingDecl(
  fromNode: ts.Node,
  identName: string,
): ts.FunctionDeclaration | ts.VariableDeclaration | null {
  let current: ts.Node | undefined = fromNode.parent
  while (current) {
    if (ts.isBlock(current) || ts.isSourceFile(current) || ts.isModuleBlock(current)) {
      for (const stmt of current.statements) {
        if (ts.isFunctionDeclaration(stmt) && stmt.name?.text === identName) {
          return stmt
        }
        if (ts.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            if (ts.isIdentifier(decl.name) && decl.name.text === identName) {
              return decl
            }
          }
        }
      }
    }
    current = current.parent
  }
  return null
}

const memoizedComponentPositionsCache = new WeakMap<ts.SourceFile, Set<number>>()

/**
 * Collect AST start positions of functions/variables passed as the first argument to
 * `memo(...)` / `React.memo(...)` / `forwardRef(...)` / `React.forwardRef(...)` (including
 * lowercase callbacks like `memo(renderLabel as FC)` and nested `memo(forwardRef(...))`)
 * so they always form isolated component scope boundaries.
 */
function getMemoizedComponentPositions(sf: ts.SourceFile): Set<number> {
  const cached = memoizedComponentPositionsCache.get(sf)
  if (cached) return cached
  const positions = new Set<number>()
  const markArg = (arg: ts.Expression, depth = 0): void => {
    if (depth > 6) return
    const expr = unwrapParens(arg)
    if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
      positions.add(expr.pos)
      return
    }
    if (isReactComponentWrapperCall(expr) && expr.arguments.length > 0) {
      markArg(expr.arguments[0]!, depth + 1)
      return
    }
    if (ts.isIdentifier(expr)) {
      const decl = resolveLexicalBindingDecl(expr, expr.text)
      if (!decl) return
      positions.add(decl.pos)
      if (ts.isVariableDeclaration(decl) && decl.initializer) {
        const init = unwrapParens(decl.initializer)
        if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
          positions.add(init.pos)
        } else if (ts.isIdentifier(init) || isReactComponentWrapperCall(init)) {
          markArg(init, depth + 1)
        }
      }
    }
  }
  const visit = (node: ts.Node): void => {
    if (isReactComponentWrapperCall(node) && node.arguments.length > 0) {
      markArg(node.arguments[0]!)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  memoizedComponentPositionsCache.set(sf, positions)
  return positions
}

/**
 * Identify the enclosing React component scope (outermost function inside module scope, a
 * capitalized nested component function, or any component wrapped in `memo(...)` /
 * `forwardRef(...)` - inline or passed by reference, uppercase or lowercase) so label `htmlFor`
 * targets do not bleed across independent components in the same file.
 */
function enclosingComponentScopePos(node: ts.Node, sf: ts.SourceFile): number {
  const memoizedPositions = getMemoizedComponentPositions(sf)
  let current: ts.Node | undefined = node.parent
  let outermostFnPos: number | null = null
  while (current) {
    if (ts.isFunctionDeclaration(current) || ts.isMethodDeclaration(current)) {
      if (
        memoizedPositions.has(current.pos) ||
        (current.name && ts.isIdentifier(current.name) && /^[A-Z]/.test(current.name.text))
      ) {
        return current.pos
      }
      outermostFnPos = current.pos
    } else if (ts.isArrowFunction(current) || ts.isFunctionExpression(current)) {
      if (memoizedPositions.has(current.pos)) return current.pos
      let container: ts.Node = current
      let wrappedInComponentHoc = false
      while (container.parent) {
        if (
          ts.isParenthesizedExpression(container.parent) ||
          ts.isAsExpression(container.parent) ||
          ts.isSatisfiesExpression(container.parent) ||
          ts.isTypeAssertionExpression(container.parent) ||
          ts.isNonNullExpression(container.parent)
        ) {
          container = container.parent
          continue
        }
        if (isReactComponentWrapperCall(container.parent)) {
          wrappedInComponentHoc = true
          container = container.parent
          continue
        }
        break
      }
      if (wrappedInComponentHoc) return current.pos
      const parent = container.parent
      if (
        ts.isVariableDeclaration(parent) &&
        (memoizedPositions.has(parent.pos) ||
          (ts.isIdentifier(parent.name) && /^[A-Z]/.test(parent.name.text)))
      ) {
        return current.pos
      }
      outermostFnPos = current.pos
    }
    current = current.parent
  }
  return outermostFnPos ?? 0
}

function extractScopedJsxIdKey(
  attr: ts.JsxAttribute | undefined,
  ownerNode: ts.Node,
  sf: ts.SourceFile,
): string | null {
  if (!attr || !attr.initializer) return null
  const scopePos = enclosingComponentScopePos(ownerNode, sf)
  if (ts.isStringLiteral(attr.initializer)) {
    const val = attr.initializer.text.trim()
    return val ? `scope:${scopePos}:lit:${val}` : null
  }
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    const expr = unwrapParens(attr.initializer.expression)
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      const val = expr.text.trim()
      return val ? `scope:${scopePos}:lit:${val}` : null
    }
    if (ts.isIdentifier(expr)) {
      if (expr.text === 'undefined') return null
      const declPos = resolveLexicalBindingPos(expr, expr.text)
      return declPos !== null
        ? `scope:${scopePos}:decl:${declPos}:id:${expr.text}`
        : `scope:${scopePos}:id:${expr.text}`
    }
    if (ts.isPropertyAccessExpression(expr) || ts.isElementAccessExpression(expr)) {
      let root: ts.Expression = expr
      while (ts.isPropertyAccessExpression(root) || ts.isElementAccessExpression(root)) {
        root = unwrapParens(root.expression)
      }
      const rootDecl = ts.isIdentifier(root)
        ? (resolveLexicalBindingPos(root, root.text) ?? scopePos)
        : scopePos
      return `scope:${scopePos}:decl:${rootDecl}:expr:${expr.getText(sf).replace(/\s+/g, '')}`
    }
    if (
      ts.isTemplateExpression(expr) ||
      (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.PlusToken)
    ) {
      const refs: string[] = []
      const seenRefs = new Set<string>()
      const collectRefs = (node: ts.Node): void => {
        if (ts.isIdentifier(node)) {
          const parent = node.parent
          if (
            parent &&
            ((ts.isPropertyAccessExpression(parent) && parent.name === node) ||
              (ts.isPropertyAssignment(parent) && parent.name === node))
          ) {
            return
          }
          const declPos = resolveLexicalBindingPos(node, node.text) ?? scopePos
          const refKey = `${node.text}@${declPos}`
          if (!seenRefs.has(refKey)) {
            seenRefs.add(refKey)
            refs.push(refKey)
          }
          return
        }
        ts.forEachChild(node, collectRefs)
      }
      collectRefs(expr)
      refs.sort()
      return `scope:${scopePos}:dyn:${expr.getText(sf).replace(/\s+/g, '')}:refs:${refs.join(',')}`
    }
  }
  return null
}

/** Whether a JSX attribute container explicitly hides the element from assistive technologies. */
function isAriaHiddenJsx(attrs: ts.JsxAttributes): boolean {
  const attr = findJsxAttribute(attrs, 'aria-hidden')
  if (!attr) return false
  if (!attr.initializer) return true
  if (ts.isStringLiteral(attr.initializer)) {
    return attr.initializer.text.trim().toLowerCase() === 'true'
  }
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    const expr = unwrapParens(attr.initializer.expression)
    if (expr.kind === ts.SyntaxKind.TrueKeyword) return true
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      return expr.text.trim().toLowerCase() === 'true'
    }
  }
  return false
}

/** Whether a JSX `children` prop supplies non-empty accessible text (rejecting empty/aria-hidden elements). */
function hasAccessibleChildrenProp(attrs: ts.JsxAttributes): boolean {
  const attr = findJsxAttribute(attrs, 'children')
  if (!attr || !attr.initializer) return false
  if (ts.isStringLiteral(attr.initializer)) {
    return decodeJsxEntityText(attr.initializer.text).trim().length > 0
  }
  if (ts.isJsxExpression(attr.initializer)) {
    return attr.initializer.expression
      ? jsxExprProvidesAccessibleText(attr.initializer.expression)
      : false
  }
  return false
}

/** Whether a JSX attribute container provides an explicit non-empty accessible text attribute. */
function hasExplicitAccessibleTextProp(attrs: ts.JsxAttributes): boolean {
  return (
    isNonEmptyJsxPropValue(findJsxAttribute(attrs, 'aria-label')) ||
    isNonEmptyJsxPropValue(findJsxAttribute(attrs, 'aria-labelledby')) ||
    isNonEmptyJsxPropValue(findJsxAttribute(attrs, 'alt')) ||
    isNonEmptyJsxPropValue(findJsxAttribute(attrs, 'title')) ||
    hasAccessibleChildrenProp(attrs)
  )
}

function staticJsxBoolTruth(expr: ts.Expression): 'true' | 'false' | 'unknown' {
  const node = unwrapParens(expr)
  if (
    node.kind === ts.SyntaxKind.FalseKeyword ||
    node.kind === ts.SyntaxKind.NullKeyword ||
    node.kind === ts.SyntaxKind.UndefinedKeyword ||
    ts.isVoidExpression(node) ||
    (ts.isIdentifier(node) && node.text === 'undefined')
  ) {
    return 'false'
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return 'true'
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text.length > 0 ? 'true' : 'false'
  }
  if (ts.isNumericLiteral(node)) {
    return Number(node.text) !== 0 ? 'true' : 'false'
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const inner = staticJsxBoolTruth(node.operand)
    return inner === 'true' ? 'false' : inner === 'false' ? 'true' : 'unknown'
  }
  return 'unknown'
}

/** Whether a JSX expression evaluates to something that can render visible/accessible text. */
function jsxExprProvidesAccessibleText(expr: ts.Expression): boolean {
  const node = unwrapParens(expr)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text.trim().length > 0
  }
  if (
    node.kind === ts.SyntaxKind.UndefinedKeyword ||
    node.kind === ts.SyntaxKind.NullKeyword ||
    node.kind === ts.SyntaxKind.FalseKeyword ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    ts.isVoidExpression(node) ||
    (ts.isIdentifier(node) && node.text === 'undefined')
  ) {
    return false
  }
  if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) {
    return jsxNodeProvidesAccessibleText(node)
  }
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
      if (staticJsxBoolTruth(node.left) === 'false') return false
      return jsxExprProvidesAccessibleText(node.right)
    }
    if (op === ts.SyntaxKind.BarBarToken) {
      const leftTruth = staticJsxBoolTruth(node.left)
      if (leftTruth === 'true') return jsxExprProvidesAccessibleText(node.left)
      if (leftTruth === 'false') return jsxExprProvidesAccessibleText(node.right)
      return jsxExprProvidesAccessibleText(node.left) || jsxExprProvidesAccessibleText(node.right)
    }
    if (op === ts.SyntaxKind.QuestionQuestionToken) {
      const left = unwrapParens(node.left)
      const isNullish =
        left.kind === ts.SyntaxKind.NullKeyword ||
        left.kind === ts.SyntaxKind.UndefinedKeyword ||
        ts.isVoidExpression(left) ||
        (ts.isIdentifier(left) && left.text === 'undefined')
      if (isNullish) return jsxExprProvidesAccessibleText(node.right)
      const isNonNullish =
        left.kind === ts.SyntaxKind.FalseKeyword ||
        left.kind === ts.SyntaxKind.TrueKeyword ||
        ts.isStringLiteral(left) ||
        ts.isNoSubstitutionTemplateLiteral(left) ||
        ts.isNumericLiteral(left) ||
        ts.isJsxElement(left) ||
        ts.isJsxSelfClosingElement(left) ||
        ts.isJsxFragment(left)
      if (isNonNullish) return jsxExprProvidesAccessibleText(node.left)
      return jsxExprProvidesAccessibleText(node.left) || jsxExprProvidesAccessibleText(node.right)
    }
  }
  if (ts.isConditionalExpression(node)) {
    const cond = staticJsxBoolTruth(node.condition)
    if (cond === 'true') return jsxExprProvidesAccessibleText(node.whenTrue)
    if (cond === 'false') return jsxExprProvidesAccessibleText(node.whenFalse)
    return (
      jsxExprProvidesAccessibleText(node.whenTrue) || jsxExprProvidesAccessibleText(node.whenFalse)
    )
  }
  return true
}

/** Whether a JSX child node supplies non-empty accessible text (rejecting empty or aria-hidden elements). */
function jsxNodeProvidesAccessibleText(node: ts.Node): boolean {
  if (ts.isJsxText(node)) return decodeJsxEntityText(node.text).trim().length > 0
  if (ts.isJsxExpression(node)) {
    return node.expression ? jsxExprProvidesAccessibleText(node.expression) : false
  }
  if (ts.isJsxSelfClosingElement(node)) {
    if (isAriaHiddenJsx(node.attributes)) return false
    return hasExplicitAccessibleTextProp(node.attributes)
  }
  if (ts.isJsxElement(node)) {
    if (isAriaHiddenJsx(node.openingElement.attributes)) return false
    if (hasExplicitAccessibleTextProp(node.openingElement.attributes)) return true
    return meaningfulJsxChildren(node.children).some(jsxNodeProvidesAccessibleText)
  }
  if (ts.isJsxFragment(node)) {
    return meaningfulJsxChildren(node.children).some(jsxNodeProvidesAccessibleText)
  }
  return false
}

/** Whether a `<label>` or `<Label>` element supplies a non-empty accessible name. */
function hasNonEmptyLabelContent(node: ts.JsxOpeningElement | ts.JsxSelfClosingElement): boolean {
  if (isAriaHiddenJsx(node.attributes)) return false
  if (
    isNonEmptyJsxPropValue(findJsxAttribute(node.attributes, 'aria-label')) ||
    isNonEmptyJsxPropValue(findJsxAttribute(node.attributes, 'aria-labelledby')) ||
    hasAccessibleChildrenProp(node.attributes)
  ) {
    return true
  }
  if (!ts.isJsxOpeningElement(node) || !ts.isJsxElement(node.parent)) return false
  return meaningfulJsxChildren(node.parent.children).some(jsxNodeProvidesAccessibleText)
}

/** Return 1-based line numbers of every `<TagInput>` in `sf` that lacks an accessible label. */
function findUnlabeledTagInputLines(sf: ts.SourceFile): number[] {
  const htmlForKeys = new Set<string>()
  const tagInputs: Array<ts.JsxOpeningElement | ts.JsxSelfClosingElement> = []

  const visit = (node: ts.Node): void => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = jsxTagNameText(node.tagName)
      if (name === 'label' || name === 'Label' || Boolean(name?.endsWith('.Label'))) {
        if (hasNonEmptyLabelContent(node)) {
          const key = extractScopedJsxIdKey(findJsxAttribute(node.attributes, 'htmlFor'), node, sf)
          if (key) htmlForKeys.add(key)
        }
      } else if (name === 'TagInput' || Boolean(name?.endsWith('.TagInput'))) {
        tagInputs.push(node)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  const lines: number[] = []
  for (const tagInput of tagInputs) {
    const hasAriaLabel =
      isNonEmptyJsxPropValue(findJsxAttribute(tagInput.attributes, 'aria-label')) ||
      isNonEmptyJsxPropValue(findJsxAttribute(tagInput.attributes, 'aria-labelledby'))
    if (hasAriaLabel) continue
    const idKey = extractScopedJsxIdKey(findJsxAttribute(tagInput.attributes, 'id'), tagInput, sf)
    if (idKey && htmlForKeys.has(idKey)) continue
    if (isConnectedToLabeledFormField(tagInput)) continue
    lines.push(sf.getLineAndCharacterOfPosition(tagInput.getStart(sf)).line + 1)
  }
  return lines
}

const ROW_ACTION_BUTTON_LABEL_RE =
  /\b(?:edit|delete|remove|approve|decline|cancel|publish|unpublish|revoke)\b/i

interface RepeatedMapButtonHit {
  kind: 'button' | 'confirm-button'
  line: number
}

function isSubmitTypeJsxAttr(attrs: ts.JsxAttributes): boolean {
  const typeAttr = findJsxAttribute(attrs, 'type')
  if (!typeAttr?.initializer) return false
  if (ts.isStringLiteral(typeAttr.initializer)) {
    return typeAttr.initializer.text.trim().toLowerCase() === 'submit'
  }
  if (ts.isJsxExpression(typeAttr.initializer) && typeAttr.initializer.expression) {
    const expr = unwrapParens(typeAttr.initializer.expression)
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      return expr.text.trim().toLowerCase() === 'submit'
    }
  }
  return false
}

function collectJsxBodyActionText(children: ts.NodeArray<ts.JsxChild>, sf: ts.SourceFile): string {
  const parts: string[] = []
  for (const child of children) {
    if (ts.isJsxText(child)) {
      const trimmed = decodeJsxEntityText(child.text).trim()
      if (trimmed) parts.push(trimmed)
    } else if (ts.isJsxExpression(child)) {
      if (child.expression) {
        const cleaned = stripCommentsPreservingLines(child.expression.getText(sf)).trim()
        if (cleaned) parts.push(cleaned)
      }
    } else if (ts.isJsxElement(child)) {
      const nested = collectJsxBodyActionText(child.children, sf)
      if (nested) parts.push(nested)
    } else if (ts.isJsxFragment(child)) {
      const nested = collectJsxBodyActionText(child.children, sf)
      if (nested) parts.push(nested)
    }
  }
  return parts.join(' ')
}

function isMapCallExpression(node: ts.CallExpression): boolean {
  const callee = unwrapParens(node.expression)
  if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'map') return true
  if (
    ts.isElementAccessExpression(callee) &&
    (ts.isStringLiteral(callee.argumentExpression) ||
      ts.isNoSubstitutionTemplateLiteral(callee.argumentExpression)) &&
    callee.argumentExpression.text === 'map'
  ) {
    return true
  }
  return false
}

/**
 * Inspect only JSX action buttons returned from `.map()` callback bodies using
 * the TypeScript JSX AST, avoiding false positives on unrelated buttons that
 * appear later in the same file.
 */
function findUnlabeledRepeatedMapButtons(sf: ts.SourceFile): RepeatedMapButtonHit[] {
  const reportedByPos = new Map<number, RepeatedMapButtonHit>()

  const checkJsxControl = (node: ts.JsxElement | ts.JsxSelfClosingElement): void => {
    const opening = ts.isJsxElement(node) ? node.openingElement : node
    const tag = jsxTagNameText(opening.tagName)
    if (!tag) return
    const isButton = tag === 'Button' || tag.endsWith('.Button')
    const isConfirmButton = tag === 'ConfirmButton' || tag.endsWith('.ConfirmButton')
    if (!isButton && !isConfirmButton) return

    const attrs = opening.attributes
    const hasAriaLabel =
      isNonEmptyJsxPropValue(findJsxAttribute(attrs, 'aria-label')) ||
      isNonEmptyJsxPropValue(findJsxAttribute(attrs, 'aria-labelledby'))
    if (hasAriaLabel) return

    const pos = opening.getStart(sf)
    if (reportedByPos.has(pos)) return
    const line = sf.getLineAndCharacterOfPosition(pos).line + 1

    if (ts.isJsxSelfClosingElement(node)) {
      if (isConfirmButton) {
        reportedByPos.set(pos, { kind: 'confirm-button', line })
      }
      return
    }

    if (isSubmitTypeJsxAttr(attrs)) return
    const bodyText = collectJsxBodyActionText(node.children, sf)
    if (ROW_ACTION_BUTTON_LABEL_RE.test(bodyText)) {
      reportedByPos.set(pos, { kind: 'button', line })
    }
  }

  const collectFunctionReturnedContext = (
    fn: ts.ArrowFunction | ts.FunctionExpression,
  ): {
    roots: ts.Expression[]
    localBindings: Map<string, ts.Expression[]>
  } => {
    const localBindings = new Map<string, ts.Expression[]>()
    if (!ts.isBlock(fn.body)) {
      return { roots: [fn.body], localBindings }
    }
    const roots: ts.Expression[] = []
    const addBinding = (name: string, expr: ts.Expression): void => {
      const list = localBindings.get(name) ?? []
      list.push(expr)
      localBindings.set(name, list)
    }
    const scanStatements = (node: ts.Node): void => {
      if (node !== fn.body && (ts.isFunctionLike(node) || ts.isClassLike(node))) {
        return
      }
      if (ts.isReturnStatement(node) && node.expression) {
        roots.push(node.expression)
        return
      }
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        addBinding(node.name.text, node.initializer)
        return
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isIdentifier(node.left)
      ) {
        addBinding(node.left.text, node.right)
        return
      }
      ts.forEachChild(node, scanStatements)
    }
    scanStatements(fn.body)
    return { roots, localBindings }
  }

  const inspectFunctionBody = (fn: ts.ArrowFunction | ts.FunctionExpression): void => {
    const { roots, localBindings } = collectFunctionReturnedContext(fn)
    const expandedIds = new Set<string>()
    for (const root of roots) {
      inspectRenderedExpr(root, localBindings, expandedIds)
    }
  }

  const inspectJsxAttributes = (
    attrs: ts.JsxAttributes,
    localBindings: Map<string, ts.Expression[]>,
    expandedIds: Set<string>,
  ): void => {
    for (const prop of attrs.properties) {
      if (!ts.isJsxAttribute(prop) || !prop.initializer) continue
      const attrName = ts.isIdentifier(prop.name) ? prop.name.text : ''
      if (/^on[A-Z]/.test(attrName)) continue
      if (ts.isJsxExpression(prop.initializer) && prop.initializer.expression) {
        inspectRenderedExpr(prop.initializer.expression, localBindings, expandedIds)
      }
    }
  }

  const inspectRenderedExpr = (
    node: ts.Node,
    localBindings: Map<string, ts.Expression[]>,
    expandedIds: Set<string>,
  ): void => {
    if (ts.isJsxElement(node)) {
      checkJsxControl(node)
      inspectJsxAttributes(node.openingElement.attributes, localBindings, expandedIds)
      for (const child of node.children) {
        inspectRenderedExpr(child, localBindings, expandedIds)
      }
      return
    }
    if (ts.isJsxSelfClosingElement(node)) {
      checkJsxControl(node)
      inspectJsxAttributes(node.attributes, localBindings, expandedIds)
      return
    }
    if (ts.isJsxFragment(node)) {
      for (const child of node.children) {
        inspectRenderedExpr(child, localBindings, expandedIds)
      }
      return
    }
    if (ts.isJsxExpression(node)) {
      if (node.expression) {
        inspectRenderedExpr(node.expression, localBindings, expandedIds)
      }
      return
    }
    if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) ||
      ts.isTypeAssertionExpression(node) ||
      ts.isNonNullExpression(node)
    ) {
      inspectRenderedExpr(node.expression, localBindings, expandedIds)
      return
    }
    if (ts.isConditionalExpression(node)) {
      inspectRenderedExpr(node.whenTrue, localBindings, expandedIds)
      inspectRenderedExpr(node.whenFalse, localBindings, expandedIds)
      return
    }
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind
      if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.CommaToken) {
        inspectRenderedExpr(node.right, localBindings, expandedIds)
      } else if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
        inspectRenderedExpr(node.left, localBindings, expandedIds)
        inspectRenderedExpr(node.right, localBindings, expandedIds)
      }
      return
    }
    if (ts.isArrayLiteralExpression(node)) {
      for (const elem of node.elements) {
        const expr = ts.isSpreadElement(elem) ? elem.expression : elem
        inspectRenderedExpr(expr, localBindings, expandedIds)
      }
      return
    }
    if (ts.isIdentifier(node)) {
      if (localBindings.has(node.text) && !expandedIds.has(node.text)) {
        expandedIds.add(node.text)
        for (const bound of localBindings.get(node.text)!) {
          inspectRenderedExpr(bound, localBindings, expandedIds)
        }
      }
      return
    }
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
      inspectFunctionBody(node)
      return
    }
    if (ts.isCallExpression(node)) {
      const callee = unwrapParens(node.expression)
      if (ts.isArrowFunction(callee) || ts.isFunctionExpression(callee)) {
        inspectFunctionBody(callee)
        return
      }
      if (
        ts.isIdentifier(callee) &&
        localBindings.has(callee.text) &&
        !expandedIds.has(callee.text)
      ) {
        expandedIds.add(callee.text)
        for (const bound of localBindings.get(callee.text)!) {
          const unwrapped = unwrapParens(bound)
          if (ts.isArrowFunction(unwrapped) || ts.isFunctionExpression(unwrapped)) {
            inspectFunctionBody(unwrapped)
          }
        }
      }
      for (const arg of node.arguments) {
        const expr = ts.isSpreadElement(arg) ? arg.expression : arg
        inspectRenderedExpr(expr, localBindings, expandedIds)
      }
    }
  }

  const walk = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && isMapCallExpression(node) && node.arguments.length >= 1) {
      const callback = unwrapParens(node.arguments[0]!)
      if (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) {
        inspectFunctionBody(callback)
      }
    }
    ts.forEachChild(node, walk)
  }
  walk(sf)

  return [...reportedByPos.entries()].sort(([a], [b]) => a - b).map(([, hit]) => hit)
}

function isLengthAccessExpr(expr: ts.Expression): boolean {
  const node = unwrapParens(expr)
  if (ts.isPropertyAccessExpression(node) && node.name.text === 'length') return true
  if (
    ts.isElementAccessExpression(node) &&
    (ts.isStringLiteral(node.argumentExpression) ||
      ts.isNoSubstitutionTemplateLiteral(node.argumentExpression)) &&
    node.argumentExpression.text === 'length'
  ) {
    return true
  }
  return false
}

function isNumericValue(expr: ts.Expression, expected: number): boolean {
  const node = unwrapParens(expr)
  return ts.isNumericLiteral(node) && Number(node.text) === expected
}

type KleeneTruth = 'true' | 'false' | 'unknown'

function isOffsetExpr(expr: ts.Expression): boolean {
  const node = unwrapParens(expr)
  if (ts.isIdentifier(node)) {
    const lower = node.text.toLowerCase()
    return lower === 'offset' || lower === 'currentoffset'
  }
  if (ts.isPropertyAccessExpression(node)) {
    const lower = node.name.text.toLowerCase()
    return lower === 'offset' || lower === 'currentoffset'
  }
  return false
}

function isHasPrevFlagExpr(expr: ts.Expression): boolean {
  const node = unwrapParens(expr)
  const name = ts.isIdentifier(node)
    ? node.text
    : ts.isPropertyAccessExpression(node)
      ? node.name.text
      : null
  return name !== null && /^(?:hasPrev|hasPrevious|hasPreviousPage|canPrev|canGoPrev)$/i.test(name)
}

function containsLengthCheck(expr: ts.Expression): boolean {
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (ts.isExpression(node) && isLengthAccessExpr(node)) {
      found = true
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(expr)
  return found
}

/**
 * Evaluate `expr` in Kleene 3-valued logic (`'true' | 'false' | 'unknown'`) under the empty
 * Page 2+ state (`collection.length === 0`, `page > 1`, `offset > 0`, `hasPrev === true`, while
 * unrelated state such as `loading` or `ready` remains `'unknown'`).
 *
 * Examples:
 * - `xs.length > 0 && ready` -> `'false'` (traps empty Page 2+)
 * - `xs.length > 0 || page > 1` -> `'true'` (rescues empty Page 2+)
 * - `xs.length === 0 && page === 1` -> `'false'` (only shows `<Empty />` on page 1, safe)
 * - `xs.length === 0 && page > 1` -> `'true'` (shows `<Empty />` on page 2+, traps Pagination!)
 * - `loading || xs.length === 0` -> `'true'` (shows `<Empty />` on empty Page 2+, traps Pagination!)
 */
function evalConditionOnEmptyPage2(expr: ts.Expression): KleeneTruth {
  const node = unwrapParens(expr)
  if (isLengthAccessExpr(node)) return 'false'
  if (isHasPrevFlagExpr(node)) return 'true'
  if (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'Boolean' &&
    node.arguments.length === 1
  ) {
    return evalConditionOnEmptyPage2(node.arguments[0]!)
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const inner = evalConditionOnEmptyPage2(node.operand)
    return inner === 'true' ? 'false' : inner === 'false' ? 'true' : 'unknown'
  }
  if (!ts.isBinaryExpression(node)) return 'unknown'
  const op = node.operatorToken.kind
  if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
    const l = evalConditionOnEmptyPage2(node.left)
    const r = evalConditionOnEmptyPage2(node.right)
    if (l === 'false' || r === 'false') return 'false'
    if (l === 'true' && r === 'true') return 'true'
    return 'unknown'
  }
  if (op === ts.SyntaxKind.BarBarToken) {
    const l = evalConditionOnEmptyPage2(node.left)
    const r = evalConditionOnEmptyPage2(node.right)
    if (l === 'true' || r === 'true') return 'true'
    if (l === 'false' && r === 'false') return 'false'
    return 'unknown'
  }

  // Length comparisons against 0 / 1 (where length === 0).
  if (
    (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken) &&
    ((isLengthAccessExpr(node.left) && isNumericValue(node.right, 0)) ||
      (isNumericValue(node.left, 0) && isLengthAccessExpr(node.right)))
  ) {
    return 'true'
  }
  if (
    (op === ts.SyntaxKind.LessThanEqualsToken &&
      isLengthAccessExpr(node.left) &&
      isNumericValue(node.right, 0)) ||
    (op === ts.SyntaxKind.GreaterThanEqualsToken &&
      isNumericValue(node.left, 0) &&
      isLengthAccessExpr(node.right)) ||
    (op === ts.SyntaxKind.LessThanToken &&
      isLengthAccessExpr(node.left) &&
      isNumericValue(node.right, 1)) ||
    (op === ts.SyntaxKind.GreaterThanToken &&
      isNumericValue(node.left, 1) &&
      isLengthAccessExpr(node.right))
  ) {
    return 'true'
  }
  if (
    (op === ts.SyntaxKind.GreaterThanToken &&
      isLengthAccessExpr(node.left) &&
      isNumericValue(node.right, 0)) ||
    (op === ts.SyntaxKind.LessThanToken &&
      isNumericValue(node.left, 0) &&
      isLengthAccessExpr(node.right)) ||
    (op === ts.SyntaxKind.GreaterThanEqualsToken &&
      isLengthAccessExpr(node.left) &&
      isNumericValue(node.right, 1)) ||
    (op === ts.SyntaxKind.LessThanEqualsToken &&
      isNumericValue(node.left, 1) &&
      isLengthAccessExpr(node.right)) ||
    ((op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsToken) &&
      ((isLengthAccessExpr(node.left) && isNumericValue(node.right, 0)) ||
        (isNumericValue(node.left, 0) && isLengthAccessExpr(node.right))))
  ) {
    return 'false'
  }

  // Page comparisons (where page >= 2) and offset comparisons (where offset > 0).
  if (isPageGt1Comparison(node)) return 'true'
  if (
    (op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsToken) &&
    ((isPageNumberExpr(node.left) && isNumericValue(node.right, 1)) ||
      (isNumericValue(node.left, 1) && isPageNumberExpr(node.right)))
  ) {
    return 'true'
  }
  if (
    ((op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken) &&
      ((isPageNumberExpr(node.left) && isNumericValue(node.right, 1)) ||
        (isNumericValue(node.left, 1) && isPageNumberExpr(node.right)))) ||
    (op === ts.SyntaxKind.LessThanEqualsToken &&
      isPageNumberExpr(node.left) &&
      isNumericValue(node.right, 1)) ||
    (op === ts.SyntaxKind.GreaterThanEqualsToken &&
      isNumericValue(node.left, 1) &&
      isPageNumberExpr(node.right)) ||
    (op === ts.SyntaxKind.LessThanToken &&
      isPageNumberExpr(node.left) &&
      isNumericValue(node.right, 2)) ||
    (op === ts.SyntaxKind.GreaterThanToken &&
      isNumericValue(node.left, 2) &&
      isPageNumberExpr(node.right))
  ) {
    return 'false'
  }
  if (
    (op === ts.SyntaxKind.GreaterThanToken &&
      isOffsetExpr(node.left) &&
      isNumericValue(node.right, 0)) ||
    (op === ts.SyntaxKind.LessThanToken &&
      isNumericValue(node.left, 0) &&
      isOffsetExpr(node.right)) ||
    (op === ts.SyntaxKind.GreaterThanEqualsToken &&
      isOffsetExpr(node.left) &&
      isNumericValue(node.right, 1)) ||
    ((op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsToken) &&
      ((isOffsetExpr(node.left) && isNumericValue(node.right, 0)) ||
        (isNumericValue(node.left, 0) && isOffsetExpr(node.right))))
  ) {
    return 'true'
  }
  if (
    ((op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken) &&
      ((isOffsetExpr(node.left) && isNumericValue(node.right, 0)) ||
        (isNumericValue(node.left, 0) && isOffsetExpr(node.right)))) ||
    (op === ts.SyntaxKind.LessThanEqualsToken &&
      isOffsetExpr(node.left) &&
      isNumericValue(node.right, 0)) ||
    (op === ts.SyntaxKind.LessThanToken && isOffsetExpr(node.left) && isNumericValue(node.right, 1))
  ) {
    return 'false'
  }

  return 'unknown'
}

function isLengthTrappedWhenTrue(expr: ts.Expression): boolean {
  return containsLengthCheck(expr) && evalConditionOnEmptyPage2(expr) === 'false'
}

function isLengthTrappedWhenFalse(expr: ts.Expression): boolean {
  return containsLengthCheck(expr) && evalConditionOnEmptyPage2(expr) === 'true'
}

const INTERACTIVE_PAGINATION_TAGS = new Set([
  'a',
  'button',
  'nav',
  'Link',
  'SafeLink',
  'Button',
  'Pagination',
])

const DIRECT_PREVIOUS_CONTROL_TAGS = new Set(['a', 'button', 'Link', 'SafeLink', 'Button'])
const NON_PAGINATION_PREV_RE =
  /\b(?:slides?|carousel|wizard|steps?|photos?|images?|tracks?|songs?|chapters?|tabs?|banners?)\b/i
const PAGINATION_SIGNAL_RE =
  /\b(?:page|pages|offset|cursor|setPage|setCurrentPage|setOffset|prevPage|previousPage|goToPage|hasPrev|totalPages|pageCount|pagination|useListRoute)\b/i

const PAGINATION_VISIBLE_LABEL_RE =
  /^(?:[←→‹›«»<>\s]*(?:prev(?:ious)?|next|back|first|last|older|newer)(?:\s+page)?[←→‹›«»<>\s]*|[←→‹›«»]|&larr;|&rarr;|&lsaquo;|&rsaquo;|go\s+to\s+(?:prev(?:ious)?|next|first|last)\s+page|page\s*\d+|(?:[\w-]+\.)*(?:pagination|pager|nav|common|list)\.(?:prev(?:ious)?|next|back|first|older|newer))$/i

const PREVIOUS_STANDALONE_LABEL_RE =
  /^(?:[←‹«<\s]*(?:prev(?:ious)?|back|older)(?:\s+page)?[←‹«<\s]*|[←‹«]|&larr;|&lsaquo;|go\s+to\s+prev(?:ious)?\s+page|(?:[\w-]+\.)*(?:pagination|pager|nav|common|list)\.(?:prev(?:ious)?|back|older))$/i

function normalizeLabelAttrText(attr: ts.JsxAttribute): string {
  if (!attr.initializer) return ''
  if (ts.isStringLiteral(attr.initializer)) return decodeJsxEntityText(attr.initializer.text).trim()
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    const expr = unwrapParens(attr.initializer.expression)
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      return expr.text.trim()
    }
    return expr.getText().trim()
  }
  return ''
}

function elementHasMatchingVisibleLabel(root: ts.Node, pattern: RegExp): boolean {
  const ownAttrLabels: string[] = []
  const textParts: string[] = []
  const scan = (node: ts.Node): void => {
    if (ts.isJsxSelfClosingElement(node)) {
      if (isAriaHiddenJsx(node.attributes)) return
      for (const name of ['aria-label', 'title'] as const) {
        const attr = findJsxAttribute(node.attributes, name)
        if (attr) {
          const val = normalizeLabelAttrText(attr)
          if (val) ownAttrLabels.push(val)
        }
      }
      return
    }
    if (ts.isJsxElement(node)) {
      if (isAriaHiddenJsx(node.openingElement.attributes)) return
      for (const name of ['aria-label', 'title'] as const) {
        const attr = findJsxAttribute(node.openingElement.attributes, name)
        if (attr) {
          const val = normalizeLabelAttrText(attr)
          if (val) ownAttrLabels.push(val)
        }
      }
      for (const child of node.children) scan(child)
      return
    }
    if (ts.isJsxText(node)) {
      const trimmed = node.text.trim()
      if (trimmed) textParts.push(trimmed)
      return
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const trimmed = node.text.trim()
      if (trimmed) textParts.push(trimmed)
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(root)
  if (ownAttrLabels.some((label) => pattern.test(label))) return true
  const joined = textParts.join(' ').replace(/\s+/g, ' ').trim()
  return joined.length > 0 && pattern.test(joined)
}

const PAGINATION_MUTATOR_IDENT_RE =
  /^(?:setPage|setCurrentPage|setOffset|setCursor|onPageChange|handlePageChange|goToPage|gotoPage|changePage|prevPage|previousPage|nextPage|goPrev|goBack|handlePrev|handlePrevious|onPrev|onPrevious|paginate)$/i

const PAGINATION_URL_QUERY_RE = /(?:[?&]|['"`])(?:page|offset|cursor)(?:=|['"`])/i

const BACKWARD_HANDLER_IDENT_RE =
  /^(?:prevPage|previousPage|goPrev|goBack|handlePrev|handlePrevious|onPrev|onPrevious)$/i

const ROUTER_OR_HISTORY_RECEIVER_RE = /\b(?:router|history|nav|navigation|location)\b/i

const HISTORY_BACK_CALL_RE = /^(?:back|goBack)$/i

const TELEMETRY_CALLEE_RE =
  /^(?:log|info|warn|error|debug|trace|track|report|record|measure|metric|metrics|analytics|beacon|telemetry|ping|noop|noOp)$/i

function calleeIdentName(expr: ts.Expression): string | null {
  const u = unwrapParens(expr)
  if (ts.isIdentifier(u)) return u.text
  if (ts.isPropertyAccessExpression(u)) return u.name.text
  return null
}

/**
 * Whether a call targets a genuine router/history/location/search-params navigation API
 * (`navigate(...)`, `setSearchParams(...)`, `router.push(...)`, `history.replace(...)`,
 * `window.location.assign(...)`), NEVER unrelated methods like `dataLayer.push(...)`,
 * `Object.assign(...)`, or `str.replace(...)`.
 */
function isRouterNavCall(call: ts.CallExpression, sf: ts.SourceFile): boolean {
  const callee = unwrapParens(call.expression)
  if (ts.isIdentifier(callee)) {
    return /^(?:navigate|setSearchParams|setParams|setQuery|updateQuery)$/i.test(callee.text)
  }
  if (ts.isPropertyAccessExpression(callee)) {
    const method = callee.name.text
    const recvText = callee.expression.getText(sf)
    if (/^(?:navigate|setSearchParams|setParams|setQuery|updateQuery)$/i.test(method)) {
      return true
    }
    if (/^(?:push|replace)$/i.test(method)) {
      return ROUTER_OR_HISTORY_RECEIVER_RE.test(recvText)
    }
    if (/^assign$/i.test(method)) {
      return /\blocation\b/i.test(recvText)
    }
  }
  return false
}

/**
 * Whether a click expression invokes a route/history navigation call (such as `navigate('/posts')`,
 * `router.push('/posts')`, `router.back()`, `history.back()`, or `history.go(-1)`) as opposed to
 * a telemetry/logging call such as `dataLayer.push({ prevPage: page })`.
 */
function exprPerformsRouteNavigation(expr: ts.Expression, sf: ts.SourceFile): boolean {
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (ts.isCallExpression(node)) {
      if (isRouterNavCall(node, sf) && node.arguments.length >= 1) {
        found = true
        return
      }
      const callee = unwrapParens(node.expression)
      if (ts.isIdentifier(callee) && callee.text === 'goBack') {
        found = true
        return
      }
      if (ts.isPropertyAccessExpression(callee)) {
        const method = callee.name.text
        const recvText = callee.expression.getText(sf)
        if (HISTORY_BACK_CALL_RE.test(method) && ROUTER_OR_HISTORY_RECEIVER_RE.test(recvText)) {
          found = true
          return
        }
        if (
          method === 'go' &&
          ROUTER_OR_HISTORY_RECEIVER_RE.test(recvText) &&
          node.arguments.length >= 1 &&
          ts.isPrefixUnaryExpression(unwrapParens(node.arguments[0]!)) &&
          (unwrapParens(node.arguments[0]!) as ts.PrefixUnaryExpression).operator ===
            ts.SyntaxKind.MinusToken
        ) {
          found = true
          return
        }
      }
    }
    ts.forEachChild(node, scan)
  }
  scan(expr)
  return found
}

const SEARCH_PARAMS_RECEIVER_RE = /^(?:searchParams|urlSearchParams|queryParams|qs)$/i

const NON_NAV_COLLECTION_CTORS = new Set(['Map', 'WeakMap', 'Headers', 'FormData'])

function receiverInitKind(
  identName: string,
  sf: ts.SourceFile,
): 'non-nav' | 'url-search-params' | 'unknown' {
  let result: 'non-nav' | 'url-search-params' | 'unknown' = 'unknown'
  const scan = (n: ts.Node): void => {
    if (result === 'non-nav') return
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      n.name.text === identName &&
      n.initializer
    ) {
      const init = unwrapParens(n.initializer)
      if (ts.isNewExpression(init) && ts.isIdentifier(init.expression)) {
        if (NON_NAV_COLLECTION_CTORS.has(init.expression.text)) {
          result = 'non-nav'
          return
        }
        if (init.expression.text === 'URLSearchParams') {
          result = 'url-search-params'
        }
      }
    }
    ts.forEachChild(n, scan)
  }
  scan(sf)
  return result
}

function exprCommitsNavigation(expr: ts.Expression, sf: ts.SourceFile): boolean {
  let commits = false
  const scan = (node: ts.Node): void => {
    if (commits) return
    if (ts.isCallExpression(node)) {
      if (isRouterNavCall(node, sf)) {
        commits = true
        return
      }
      const callee = unwrapParens(node.expression)
      if (
        ts.isPropertyAccessExpression(callee) &&
        /^(?:pushState|replaceState)$/i.test(callee.name.text) &&
        /\bhistory\b/i.test(callee.expression.getText(sf))
      ) {
        commits = true
        return
      }
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isPropertyAccessExpression(node.left) &&
      /^(?:href|search)$/i.test(node.left.name.text) &&
      /\blocation\b/i.test(node.left.expression.getText(sf))
    ) {
      commits = true
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(expr)
  return commits
}

/**
 * Whether a `.set('page' | 'offset' | 'cursor', ...)` call targets a live search-params / query
 * object rather than an unrelated `Map`/`Headers`/`FormData` (`const meta = new Map()`) or a dead
 * local `new URLSearchParams()` that is never committed to router/history/location.
 */
function isLiveSearchParamsSetCall(
  call: ts.CallExpression,
  clickRoot: ts.Expression,
  sf: ts.SourceFile,
): boolean {
  if (
    !ts.isPropertyAccessExpression(call.expression) ||
    call.expression.name.text !== 'set' ||
    call.arguments.length < 1
  ) {
    return false
  }
  const firstArg = unwrapParens(call.arguments[0]!)
  if (!ts.isStringLiteral(firstArg) || !/^(?:page|offset|cursor)$/i.test(firstArg.text)) {
    return false
  }
  const recv = unwrapParens(call.expression.expression)
  if (ts.isIdentifier(recv)) {
    const kind = receiverInitKind(recv.text, sf)
    if (kind === 'non-nav') return false
    if (kind === 'url-search-params') return exprCommitsNavigation(clickRoot, sf)
    return SEARCH_PARAMS_RECEIVER_RE.test(recv.text)
  }
  if (ts.isPropertyAccessExpression(recv)) {
    return SEARCH_PARAMS_RECEIVER_RE.test(recv.name.text) && exprCommitsNavigation(clickRoot, sf)
  }
  return false
}

/**
 * Classify a Molecule `useListRoute`-style href builder call (`list.href({ page: 1 })`,
 * `list.href({ page: page - 1 })`, `list.href({ offset: 0 })`, or non-backward `list.href({ page: 2 })`).
 */
function analyzeHrefObjectPagination(
  expr: ts.Expression,
): 'backward' | 'forward' | 'noop' | 'none' {
  const u = unwrapParens(expr)
  if (!ts.isCallExpression(u) || u.arguments.length < 1) return 'none'
  const calleeName = calleeIdentName(u.expression)
  if (!calleeName || !/^(?:href|pageHref|buildHref|buildUrl)$/i.test(calleeName)) return 'none'
  const firstArg = unwrapParens(u.arguments[0]!)
  if (!ts.isObjectLiteralExpression(firstArg)) return 'none'
  for (const prop of firstArg.properties) {
    if (!ts.isPropertyAssignment(prop)) continue
    const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
    if (!key || !/^(?:page|currentPage|offset)$/i.test(key)) continue
    const isOff = /^offset$/i.test(key)
    const val = unwrapParens(prop.initializer)
    if (ts.isNumericLiteral(val)) {
      const num = Number(val.text)
      if (isOff) return num <= 0 ? 'backward' : 'forward'
      return num <= 1 ? 'backward' : 'forward'
    }
    if (isPageNumberExpr(val) || isOffsetExpr(val)) return 'noop'
    if (ts.isBinaryExpression(val)) {
      const op = val.operatorToken.kind
      if (
        op === ts.SyntaxKind.MinusToken &&
        (isPageNumberExpr(val.left) || isOffsetExpr(val.left))
      ) {
        const r = unwrapParens(val.right)
        if (ts.isNumericLiteral(r)) return Number(r.text) > 0 ? 'backward' : 'noop'
        return 'backward'
      }
      if (op === ts.SyntaxKind.PlusToken) {
        const l = unwrapParens(val.left)
        const r = unwrapParens(val.right)
        if (isPageNumberExpr(l) || isOffsetExpr(l)) {
          if (ts.isNumericLiteral(r)) return Number(r.text) > 0 ? 'forward' : 'noop'
        }
        if (isPageNumberExpr(r) || isOffsetExpr(r)) {
          if (ts.isNumericLiteral(l)) return Number(l.text) > 0 ? 'forward' : 'noop'
        }
      }
    }
    if (ts.isCallExpression(val)) {
      const valText = val.getText()
      if (BACKWARD_PAGINATION_EXPR_RE.test(valText)) return 'backward'
      if (FORWARD_ONLY_PAGINATION_EXPR_RE.test(valText)) return 'forward'
    }
  }
  return 'none'
}

/**
 * Whether an event handler or navigation expression actually mutates or navigates pagination
 * state (e.g. `onClick={prevPage}`, `setPage(page - 1)`, `onPageChange(...)`, `prevPage()`,
 * `searchParams.set('page', ...)`), NEVER merely referencing a property key or argument payload
 * like `track({ previousPage: page })`, `dataLayer.push({ prevPage: page })`, or `downloadCsv(page)`.
 */
function exprPerformsPaginationNavigation(expr: ts.Expression, sf: ts.SourceFile): boolean {
  const top = unwrapParens(expr)
  // Direct handler reference: `onClick={prevPage}` / `onClick={pager.goBack}` / `onClick={goPrev.bind(null)}`.
  const topName = calleeIdentName(top)
  if (topName && PAGINATION_MUTATOR_IDENT_RE.test(topName)) return true
  if (
    ts.isCallExpression(top) &&
    ts.isPropertyAccessExpression(top.expression) &&
    top.expression.name.text === 'bind'
  ) {
    const boundName = calleeIdentName(top.expression.expression)
    if (boundName && PAGINATION_MUTATOR_IDENT_RE.test(boundName)) return true
  }
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind
      if (
        (op === ts.SyntaxKind.EqualsToken ||
          op === ts.SyntaxKind.MinusEqualsToken ||
          op === ts.SyntaxKind.PlusEqualsToken) &&
        (isPageNumberExpr(node.left) || isOffsetExpr(node.left))
      ) {
        found = true
        return
      }
      if (
        op === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left) &&
        /^(?:href|search)$/i.test(node.left.name.text) &&
        /location/i.test(node.left.expression.getText(sf)) &&
        PAGINATION_SIGNAL_RE.test(node.right.getText(sf))
      ) {
        found = true
        return
      }
    }
    if (
      (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
      (node.operator === ts.SyntaxKind.PlusPlusToken ||
        node.operator === ts.SyntaxKind.MinusMinusToken) &&
      (isPageNumberExpr(node.operand) || isOffsetExpr(node.operand))
    ) {
      found = true
      return
    }
    if (ts.isCallExpression(node)) {
      if (isLiveSearchParamsSetCall(node, expr, sf)) {
        found = true
        return
      }
      const calleeName = calleeIdentName(node.expression)
      if (calleeName && PAGINATION_MUTATOR_IDENT_RE.test(calleeName)) {
        found = true
        return
      }
      if (isRouterNavCall(node, sf) && PAGINATION_SIGNAL_RE.test(node.getText(sf))) {
        found = true
        return
      }
    }
    ts.forEachChild(node, scan)
  }
  scan(expr)
  return found
}

/**
 * Whether a click expression invokes an actual backward pagination handler or setter (evaluating
 * `BACKWARD_PAGINATION_EXPR_RE` ONLY inside genuine pagination calls/assignments or direct
 * handler refs, never on unrelated payloads like `track({ previousPage: page })` or
 * `dataLayer.push({ prevPage: page })`).
 */
function exprHasBackwardPaginationCall(expr: ts.Expression, sf: ts.SourceFile): boolean {
  const top = unwrapParens(expr)
  const topName = calleeIdentName(top)
  if (topName && BACKWARD_HANDLER_IDENT_RE.test(topName)) return true
  if (
    ts.isCallExpression(top) &&
    ts.isPropertyAccessExpression(top.expression) &&
    top.expression.name.text === 'bind'
  ) {
    const boundName = calleeIdentName(top.expression.expression)
    if (boundName && BACKWARD_HANDLER_IDENT_RE.test(boundName)) return true
  }
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (ts.isCallExpression(node)) {
      const calleeName = calleeIdentName(node.expression)
      if (calleeName && BACKWARD_HANDLER_IDENT_RE.test(calleeName)) {
        found = true
        return
      }
      if (
        ((calleeName && PAGINATION_MUTATOR_IDENT_RE.test(calleeName)) ||
          isRouterNavCall(node, sf)) &&
        BACKWARD_PAGINATION_EXPR_RE.test(node.getText(sf))
      ) {
        found = true
        return
      }
      if (
        isLiveSearchParamsSetCall(node, expr, sf) &&
        node.arguments.length >= 2 &&
        BACKWARD_PAGINATION_EXPR_RE.test(node.getText(sf))
      ) {
        found = true
        return
      }
    } else if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind
      if (
        (op === ts.SyntaxKind.EqualsToken || op === ts.SyntaxKind.MinusEqualsToken) &&
        (isPageNumberExpr(node.left) || isOffsetExpr(node.left)) &&
        BACKWARD_PAGINATION_EXPR_RE.test(node.getText(sf))
      ) {
        found = true
        return
      }
      if (
        op === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left) &&
        /^(?:href|search)$/i.test(node.left.name.text) &&
        /location/i.test(node.left.expression.getText(sf)) &&
        BACKWARD_PAGINATION_EXPR_RE.test(node.right.getText(sf))
      ) {
        found = true
        return
      }
    } else if (
      ts.isPrefixUnaryExpression(node) &&
      node.operator === ts.SyntaxKind.MinusMinusToken &&
      (isPageNumberExpr(node.operand) || isOffsetExpr(node.operand))
    ) {
      found = true
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(expr)
  return found
}

/**
 * Whether a JSX/expression branch actually renders an interactive pagination or previous-page
 * navigation control (rejecting unrelated actions such as `<button onClick={() => downloadCsv(page)}>Download</button>`).
 */
function containsInteractivePaginationControl(branch: ts.Node, sf: ts.SourceFile): boolean {
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = jsxTagNameText(node.tagName)
      const elementNode =
        ts.isJsxOpeningElement(node) && ts.isJsxElement(node.parent) ? node.parent : node
      if (tag === 'Pagination' || Boolean(tag?.endsWith('.Pagination'))) {
        found = true
        return
      }
      if (tag === 'nav') {
        const navText = node.getText(sf)
        if (!NON_PAGINATION_PREV_RE.test(navText) || PAGINATION_SIGNAL_RE.test(navText)) {
          found = true
          return
        }
      }
      const hrefAttr =
        findJsxAttribute(node.attributes, 'href') ?? findJsxAttribute(node.attributes, 'to')
      const clickAttr =
        findJsxAttribute(node.attributes, 'onClick') ?? findJsxAttribute(node.attributes, 'onPress')
      const isInteractive =
        (tag !== null && INTERACTIVE_PAGINATION_TAGS.has(tag)) || Boolean(hrefAttr || clickAttr)
      if (isInteractive) {
        const text = elementNode.getText(sf)
        const hasPaginationLabel = elementHasMatchingVisibleLabel(
          elementNode,
          PAGINATION_VISIBLE_LABEL_RE,
        )
        const hasPaginationClick = Boolean(
          clickAttr?.initializer &&
          ts.isJsxExpression(clickAttr.initializer) &&
          clickAttr.initializer.expression &&
          exprPerformsPaginationNavigation(clickAttr.initializer.expression, sf),
        )
        const hasPaginationHref = Boolean(
          hrefAttr?.initializer &&
          (PAGINATION_URL_QUERY_RE.test(hrefAttr.initializer.getText(sf)) ||
            (ts.isJsxExpression(hrefAttr.initializer) &&
              hrefAttr.initializer.expression &&
              exprPerformsPaginationNavigation(hrefAttr.initializer.expression, sf))),
        )
        const looksLikeNonPagination =
          NON_PAGINATION_PREV_RE.test(text) && !hasPaginationClick && !hasPaginationHref
        if (
          !looksLikeNonPagination &&
          (hasPaginationLabel || hasPaginationClick || hasPaginationHref)
        ) {
          found = true
          return
        }
      }
    }
    ts.forEachChild(node, scan)
  }
  scan(branch)
  return found
}

function isPageNumberExpr(expr: ts.Expression): boolean {
  const node = unwrapParens(expr)
  if (ts.isIdentifier(node)) {
    const lower = node.text.toLowerCase()
    return lower === 'page' || lower === 'currentpage'
  }
  if (ts.isPropertyAccessExpression(node)) {
    const lower = node.name.text.toLowerCase()
    return lower === 'page' || lower === 'currentpage'
  }
  return false
}

function isPageGt1Comparison(node: ts.BinaryExpression): boolean {
  const op = node.operatorToken.kind
  return (
    (op === ts.SyntaxKind.GreaterThanToken &&
      isPageNumberExpr(node.left) &&
      isNumericValue(node.right, 1)) ||
    (op === ts.SyntaxKind.LessThanToken &&
      isNumericValue(node.left, 1) &&
      isPageNumberExpr(node.right)) ||
    (op === ts.SyntaxKind.GreaterThanEqualsToken &&
      isPageNumberExpr(node.left) &&
      isNumericValue(node.right, 2)) ||
    (op === ts.SyntaxKind.LessThanEqualsToken &&
      isNumericValue(node.left, 2) &&
      isPageNumberExpr(node.right))
  )
}

function containsJsxNode(branch: ts.Node): boolean {
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node)) {
      found = true
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(branch)
  return found
}

/**
 * Whether a `page > 1` / `*.page > 1` expression gates an actual interactive Previous-page
 * navigation control (including unparenthesized left-associative chains such as
 * `items.length > 0 && list.page > 1 && <button>Previous</button>`), while ignoring unrelated
 * non-interactive display captions such as `<span>Page {list.page}</span>`.
 */
function isPreviousPageControlCondition(node: ts.BinaryExpression, sf: ts.SourceFile): boolean {
  let cur: ts.Node = node
  while (cur.parent) {
    if (ts.isParenthesizedExpression(cur.parent)) {
      cur = cur.parent
      continue
    }
    if (ts.isConditionalExpression(cur.parent) && cur.parent.condition === cur) {
      return containsInteractivePaginationControl(cur.parent.whenTrue, sf)
    }
    if (
      ts.isBinaryExpression(cur.parent) &&
      cur.parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    ) {
      if (cur.parent.left === cur) {
        if (containsInteractivePaginationControl(cur.parent.right, sf)) return true
        if (containsJsxNode(cur.parent.right)) return false
        cur = cur.parent
        continue
      }
      if (cur.parent.right === cur) {
        cur = cur.parent
        continue
      }
    }
    break
  }
  return false
}

/**
 * Whether a JSX interactive control (`<button>`, `<Button>`, `<a>`, `<Link>`) is a
 * pagination-related Previous-page control (supporting nested wrappers such as
 * `<button onClick={prevPage}><span>Previous</span></button>` while avoiding false alarms on
 * unrelated carousel/slide Previous buttons or action buttons like `Download previous CSV`).
 */
function isDirectPreviousPageControl(
  node: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  sf: ts.SourceFile,
): boolean {
  const tag = jsxTagNameText(node.tagName)
  if (!tag || !DIRECT_PREVIOUS_CONTROL_TAGS.has(tag)) return false
  const controlNode =
    ts.isJsxOpeningElement(node) && ts.isJsxElement(node.parent) ? node.parent : node
  const hasPrevLabel = elementHasMatchingVisibleLabel(controlNode, PREVIOUS_STANDALONE_LABEL_RE)
  if (!hasPrevLabel) return false

  const controlText = controlNode.getText(sf)
  const hasExplicitPaginationSignal = PAGINATION_SIGNAL_RE.test(controlText)
  // Ignore unrelated carousel/slider/wizard Previous buttons unless they explicitly reference pagination.
  if (NON_PAGINATION_PREV_RE.test(controlText) && !hasExplicitPaginationSignal) {
    return false
  }
  if (hasExplicitPaginationSignal) return true

  // Also treat as pagination control when nested inside a pagination `<nav>` / container, a
  // condition mentioning pagination state, or a paginated component, unless the gating condition
  // or surrounding container is for a non-pagination widget (carousel/slides/steps/photos).
  let hasPaginationContext = false
  let cur: ts.Node | undefined = controlNode.parent
  while (cur) {
    if (
      ts.isFunctionDeclaration(cur) ||
      ts.isArrowFunction(cur) ||
      ts.isFunctionExpression(cur) ||
      ts.isMethodDeclaration(cur)
    ) {
      if (PAGINATION_SIGNAL_RE.test(cur.getText(sf))) hasPaginationContext = true
      break
    }
    if (ts.isJsxElement(cur)) {
      const openingText = cur.openingElement.getText(sf)
      if (NON_PAGINATION_PREV_RE.test(openingText) && !PAGINATION_SIGNAL_RE.test(openingText)) {
        return false
      }
      const parentTag = jsxTagNameText(cur.openingElement.tagName)
      if (parentTag === 'nav' || PAGINATION_SIGNAL_RE.test(openingText)) {
        hasPaginationContext = true
      }
    } else if (ts.isBinaryExpression(cur)) {
      const leftText = cur.left.getText(sf)
      if (NON_PAGINATION_PREV_RE.test(leftText) && !PAGINATION_SIGNAL_RE.test(leftText)) {
        return false
      }
      if (PAGINATION_SIGNAL_RE.test(leftText)) hasPaginationContext = true
    } else if (ts.isConditionalExpression(cur)) {
      const condText = cur.condition.getText(sf)
      if (NON_PAGINATION_PREV_RE.test(condText) && !PAGINATION_SIGNAL_RE.test(condText)) {
        return false
      }
      if (PAGINATION_SIGNAL_RE.test(condText)) hasPaginationContext = true
    }
    cur = cur.parent
  }
  return hasPaginationContext
}

function isElementStaticallyDisabledOnEmptyPage2(attributes: ts.JsxAttributes): boolean {
  const disabledAttr = findJsxAttribute(attributes, 'disabled')
  if (disabledAttr) {
    if (!disabledAttr.initializer) return true
    if (ts.isJsxExpression(disabledAttr.initializer) && disabledAttr.initializer.expression) {
      const expr = unwrapParens(disabledAttr.initializer.expression)
      if (expr.kind === ts.SyntaxKind.TrueKeyword) return true
      if (
        ts.isPrefixUnaryExpression(expr) &&
        expr.operator === ts.SyntaxKind.ExclamationToken &&
        unwrapParens(expr.operand).kind === ts.SyntaxKind.FalseKeyword
      ) {
        return true
      }
      if (evalConditionOnEmptyPage2(expr) === 'true') return true
    }
  }
  const ariaDisabledAttr = findJsxAttribute(attributes, 'aria-disabled')
  if (ariaDisabledAttr?.initializer) {
    if (ts.isStringLiteral(ariaDisabledAttr.initializer)) {
      if (ariaDisabledAttr.initializer.text.trim().toLowerCase() === 'true') return true
    } else if (
      ts.isJsxExpression(ariaDisabledAttr.initializer) &&
      ariaDisabledAttr.initializer.expression
    ) {
      const expr = unwrapParens(ariaDisabledAttr.initializer.expression)
      if (
        expr.kind === ts.SyntaxKind.TrueKeyword ||
        (ts.isStringLiteral(expr) && expr.text.trim().toLowerCase() === 'true')
      ) {
        return true
      }
    }
  }
  return false
}

function isElementHiddenOnEmptyPage2(attributes: ts.JsxAttributes): boolean {
  if (isAriaHiddenJsx(attributes)) return true
  const hiddenAttr = findJsxAttribute(attributes, 'hidden')
  if (hiddenAttr) {
    if (!hiddenAttr.initializer) return true
    if (ts.isStringLiteral(hiddenAttr.initializer)) {
      const lower = hiddenAttr.initializer.text.trim().toLowerCase()
      if (lower === '' || lower === 'hidden' || lower === 'true' || lower === 'until-found') {
        return true
      }
    } else if (ts.isJsxExpression(hiddenAttr.initializer) && hiddenAttr.initializer.expression) {
      const expr = unwrapParens(hiddenAttr.initializer.expression)
      if (expr.kind === ts.SyntaxKind.TrueKeyword) return true
      if (
        ts.isPrefixUnaryExpression(expr) &&
        expr.operator === ts.SyntaxKind.ExclamationToken &&
        unwrapParens(expr.operand).kind === ts.SyntaxKind.FalseKeyword
      ) {
        return true
      }
      if (evalConditionOnEmptyPage2(expr) === 'true') return true
    }
  }
  const styleAttr = findJsxAttribute(attributes, 'style')
  if (
    styleAttr?.initializer &&
    ts.isJsxExpression(styleAttr.initializer) &&
    styleAttr.initializer.expression
  ) {
    const styleExpr = unwrapParens(styleAttr.initializer.expression)
    if (ts.isObjectLiteralExpression(styleExpr)) {
      for (const prop of styleExpr.properties) {
        if (!ts.isPropertyAssignment(prop)) continue
        const key =
          ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
        if (!key) continue
        const val = unwrapParens(prop.initializer)
        const strVal =
          ts.isStringLiteral(val) || ts.isNoSubstitutionTemplateLiteral(val)
            ? val.text.trim().toLowerCase()
            : null
        if (key === 'display' && strVal === 'none') return true
        if (key === 'visibility' && (strVal === 'hidden' || strVal === 'collapse')) return true
        if (key === 'pointerEvents' && strVal === 'none') return true
        if (
          key === 'opacity' &&
          (strVal === '0' || (ts.isNumericLiteral(val) && Number(val.text) === 0))
        ) {
          return true
        }
      }
    }
  }
  const classAttr =
    findJsxAttribute(attributes, 'className') ?? findJsxAttribute(attributes, 'class')
  if (classAttr?.initializer && ts.isStringLiteral(classAttr.initializer)) {
    const tokens = classAttr.initializer.text.trim().split(/\s+/)
    const hasUnconditionalHide = tokens.includes('hidden') || tokens.includes('invisible')
    const hasResponsiveShow = tokens.some((tok) =>
      /^(?:sm|md|lg|xl|2xl):(?:block|inline|inline-block|flex|inline-flex|grid|visible)$/.test(tok),
    )
    if (hasUnconditionalHide && !hasResponsiveShow) return true
  }
  return false
}

function isInertVoidExpr(expr: ts.VoidExpression): boolean {
  const inner = unwrapParens(expr.expression)
  return (
    inner.kind === ts.SyntaxKind.NullKeyword ||
    inner.kind === ts.SyntaxKind.FalseKeyword ||
    inner.kind === ts.SyntaxKind.TrueKeyword ||
    (ts.isIdentifier(inner) && inner.text === 'undefined') ||
    ts.isNumericLiteral(inner) ||
    ts.isStringLiteral(inner) ||
    ts.isNoSubstitutionTemplateLiteral(inner)
  )
}

function isInertClickHandler(attr: ts.JsxAttribute | undefined): boolean {
  if (!attr?.initializer) return true
  if (ts.isStringLiteral(attr.initializer)) return true
  if (!ts.isJsxExpression(attr.initializer) || !attr.initializer.expression) return true
  const expr = unwrapParens(attr.initializer.expression)
  if (
    expr.kind === ts.SyntaxKind.NullKeyword ||
    expr.kind === ts.SyntaxKind.FalseKeyword ||
    expr.kind === ts.SyntaxKind.TrueKeyword ||
    (ts.isIdentifier(expr) && expr.text === 'undefined') ||
    ts.isVoidExpression(expr) ||
    ts.isStringLiteral(expr) ||
    ts.isNoSubstitutionTemplateLiteral(expr) ||
    ts.isNumericLiteral(expr)
  ) {
    return true
  }
  if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
    if (ts.isBlock(expr.body)) {
      if (expr.body.statements.length === 0) return true
      if (expr.body.statements.length === 1) {
        const only = expr.body.statements[0]!
        if (ts.isReturnStatement(only)) {
          if (!only.expression) return true
          const ret = unwrapParens(only.expression)
          if (
            ret.kind === ts.SyntaxKind.NullKeyword ||
            ret.kind === ts.SyntaxKind.FalseKeyword ||
            (ts.isIdentifier(ret) && ret.text === 'undefined') ||
            (ts.isVoidExpression(ret) && isInertVoidExpr(ret))
          ) {
            return true
          }
        }
      }
    } else {
      const body = unwrapParens(expr.body)
      if (
        body.kind === ts.SyntaxKind.NullKeyword ||
        body.kind === ts.SyntaxKind.FalseKeyword ||
        (ts.isIdentifier(body) && body.text === 'undefined') ||
        (ts.isVoidExpression(body) && isInertVoidExpr(body))
      ) {
        return true
      }
    }
  }
  return false
}

function isInertHrefAttr(attr: ts.JsxAttribute | undefined): boolean {
  if (!attr?.initializer) return true
  if (ts.isStringLiteral(attr.initializer)) {
    const trimmed = attr.initializer.text.trim()
    return trimmed === '' || trimmed === '#'
  }
  if (!ts.isJsxExpression(attr.initializer) || !attr.initializer.expression) return true
  const expr = unwrapParens(attr.initializer.expression)
  if (
    expr.kind === ts.SyntaxKind.NullKeyword ||
    expr.kind === ts.SyntaxKind.FalseKeyword ||
    (ts.isIdentifier(expr) && expr.text === 'undefined')
  ) {
    return true
  }
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    const trimmed = expr.text.trim()
    return trimmed === '' || trimmed === '#'
  }
  return false
}

const FORWARD_ONLY_PAGINATION_LABEL_RE =
  /^(?:[→›»>\s]*(?:next|forward|newer|last)(?:\s+page)?[→›»>\s]*|[→›»]|&rarr;|&rsaquo;|go\s+to\s+(?:next|last)\s+page)$/i

const BACKWARD_PAGINATION_EXPR_RE =
  /\b(?:prevPage|previousPage|goPrev|goBack|handlePrev|handlePrevious|onPrev|onPrevious)\b|--\s*(?:page|currentPage|offset|p|pg)\b|\b(?:page|currentPage|offset|p|pg)\s*(?:-(?!-)|-=)(?!\s*(?:(?:0(?:\.0+)?|0x0+)\b|\(\s*(?:0(?:\.0+)?|0x0+)\s*\)(?!\s*[+\-*/])))|\b(?:setPage|setCurrentPage|goToPage|gotoPage)\s*\(\s*1\s*\)|\bsetOffset\s*\(\s*0\s*\)|[?&](?:page=1|offset=0)\b/i

const FORWARD_ONLY_PAGINATION_EXPR_RE =
  /\b(?:nextPage|goNext|handleNext|onNext)\b|\+\+\s*(?:page|currentPage|offset|p|pg)\b|\b(?:page|currentPage|offset|p|pg)\s*(?:\+(?!\+)|\+=)(?!\s*(?:(?:0(?:\.0+)?|0x0+)\b|\(\s*(?:0(?:\.0+)?|0x0+)\s*\)(?!\s*[+\-*/])))|\b[1-9]\d*\s*\+\s*(?:page|currentPage|offset|p|pg)\b/i

/**
 * Inspect a pagination setter's functional updater arrow/function (e.g. `setPage(prev => prev + 1)`
 * or `setPage((n) => Math.max(1, n - 1))`) or direct argument using the TypeScript AST so ANY
 * updater parameter name (`prev`, `curr`, `n`, `p`) is classified accurately as forward, backward,
 * or a no-op (`prev => prev--`, `prev => prev + 0`, `prev => prev - 0`, `prev => prev`,
 * `setPage(page--)`, `setPage(1 + page)`).
 */
function analyzePaginationUpdaterDirection(expr: ts.Expression): {
  backward: boolean
  forward: boolean
  noOp: boolean
} {
  let backward = false
  let forward = false
  let noOp = false
  const isPositiveLiteral = (node: ts.Expression): boolean => {
    const unwrapped = unwrapParens(node)
    return ts.isNumericLiteral(unwrapped) && Number(unwrapped.text) > 0
  }
  const isZeroLiteral = (node: ts.Expression): boolean => {
    const unwrapped = unwrapParens(node)
    return ts.isNumericLiteral(unwrapped) && Number(unwrapped.text) === 0
  }
  const isStandaloneSideEffect = (n: ts.Node): boolean => {
    let cur: ts.Node = n
    while (cur.parent && ts.isParenthesizedExpression(cur.parent)) cur = cur.parent
    const p = cur.parent
    if (!p) return false
    if (ts.isExpressionStatement(p) && p.expression === cur) return true
    if (
      ts.isBinaryExpression(p) &&
      p.operatorToken.kind === ts.SyntaxKind.CommaToken &&
      p.left === cur
    ) {
      return true
    }
    return false
  }
  const isIdentityExpr = (e: ts.Expression, isTarget: (x: ts.Expression) => boolean): boolean => {
    const u = unwrapParens(e)
    if (isTarget(u)) return true
    if (ts.isBinaryExpression(u)) {
      const op = u.operatorToken.kind
      if (op === ts.SyntaxKind.PlusToken) {
        return (
          (isTarget(u.left) && isZeroLiteral(u.right)) ||
          (isZeroLiteral(u.left) && isTarget(u.right))
        )
      }
      if (op === ts.SyntaxKind.MinusToken) {
        return isTarget(u.left) && isZeroLiteral(u.right)
      }
    }
    return false
  }
  const isMathMaxIdentityOn = (
    e: ts.Expression,
    isTarget: (x: ts.Expression) => boolean,
  ): boolean => {
    const u = unwrapParens(e)
    if (!ts.isCallExpression(u)) return false
    if (
      !ts.isPropertyAccessExpression(u.expression) ||
      !ts.isIdentifier(u.expression.expression) ||
      u.expression.expression.text !== 'Math' ||
      u.expression.name.text !== 'max'
    ) {
      return false
    }
    if (u.arguments.length < 1) return false
    let sawTarget = false
    for (const arg of u.arguments) {
      const a = unwrapParens(arg)
      if (isIdentityExpr(a, isTarget)) {
        sawTarget = true
        continue
      }
      if (ts.isNumericLiteral(a) && Number(a.text) <= 1) continue
      if (
        ts.isPrefixUnaryExpression(a) &&
        a.operator === ts.SyntaxKind.MinusToken &&
        ts.isNumericLiteral(unwrapParens(a.operand))
      ) {
        continue
      }
      return false
    }
    return sawTarget
  }
  const scanUpdaterBody = (body: ts.Node, paramName: string): void => {
    const isParam = (e: ts.Expression): boolean => {
      const u = unwrapParens(e)
      return ts.isIdentifier(u) && u.text === paramName
    }
    if (!ts.isBlock(body) && ts.isExpression(body)) {
      const u = unwrapParens(body)
      if ((ts.isIdentifier(u) && u.text === paramName) || isMathMaxIdentityOn(u, isParam)) {
        noOp = true
        return
      }
      if (
        ts.isPostfixUnaryExpression(u) &&
        isParam(u.operand) &&
        (u.operator === ts.SyntaxKind.MinusMinusToken || u.operator === ts.SyntaxKind.PlusPlusToken)
      ) {
        noOp = true
        return
      }
    }
    let mutatedBeforeReturn = false
    const visitBody = (n: ts.Node): void => {
      if (ts.isBinaryExpression(n)) {
        const op = n.operatorToken.kind
        if (op === ts.SyntaxKind.PlusToken) {
          if (
            (isParam(n.left) && isPositiveLiteral(n.right)) ||
            (isPositiveLiteral(n.left) && isParam(n.right))
          ) {
            forward = true
          } else if (
            (isParam(n.left) && isZeroLiteral(n.right)) ||
            (isZeroLiteral(n.left) && isParam(n.right))
          ) {
            if (!mutatedBeforeReturn) noOp = true
          }
        } else if (op === ts.SyntaxKind.MinusToken) {
          if (isParam(n.left) && isPositiveLiteral(n.right)) {
            backward = true
          } else if (isParam(n.left) && isZeroLiteral(n.right)) {
            if (!mutatedBeforeReturn) noOp = true
          }
        } else if (op === ts.SyntaxKind.PlusEqualsToken && isParam(n.left)) {
          if (isZeroLiteral(n.right)) {
            if (!mutatedBeforeReturn) noOp = true
          } else {
            forward = true
            mutatedBeforeReturn = true
          }
        } else if (op === ts.SyntaxKind.MinusEqualsToken && isParam(n.left)) {
          if (isZeroLiteral(n.right)) {
            if (!mutatedBeforeReturn) noOp = true
          } else {
            backward = true
            mutatedBeforeReturn = true
          }
        }
      } else if (ts.isPrefixUnaryExpression(n) && isParam(n.operand)) {
        if (n.operator === ts.SyntaxKind.PlusPlusToken) {
          forward = true
          mutatedBeforeReturn = true
        } else if (n.operator === ts.SyntaxKind.MinusMinusToken) {
          backward = true
          mutatedBeforeReturn = true
        }
      } else if (ts.isPostfixUnaryExpression(n) && isParam(n.operand)) {
        if (
          n.operator === ts.SyntaxKind.PlusPlusToken ||
          n.operator === ts.SyntaxKind.MinusMinusToken
        ) {
          // A postfix `prev--` / `prev++` only produces a changed page when executed as a
          // standalone side-effect statement (or LHS of a comma expression) before reading `prev`.
          // Inside any value position (`prev => prev--`, `Math.max(1, prev--)`, `return prev--`),
          // JavaScript evaluates it to the UNCHANGED original value `prev`!
          if (isStandaloneSideEffect(n)) {
            if (n.operator === ts.SyntaxKind.PlusPlusToken) forward = true
            else backward = true
            mutatedBeforeReturn = true
          } else if (!mutatedBeforeReturn) {
            noOp = true
          }
        }
      } else if (ts.isReturnStatement(n) && n.expression) {
        const ret = unwrapParens(n.expression)
        if (
          !mutatedBeforeReturn &&
          ((ts.isIdentifier(ret) && ret.text === paramName) || isMathMaxIdentityOn(ret, isParam))
        ) {
          noOp = true
        }
      }
      ts.forEachChild(n, visitBody)
    }
    visitBody(body)
  }
  const exprContainsConsumedPostfixOnPage = (arg: ts.Expression): boolean => {
    let found = false
    const scan = (n: ts.Node): void => {
      if (found) return
      if (
        ts.isPostfixUnaryExpression(n) &&
        (n.operator === ts.SyntaxKind.MinusMinusToken ||
          n.operator === ts.SyntaxKind.PlusPlusToken) &&
        (isPageNumberExpr(n.operand) || isOffsetExpr(n.operand)) &&
        !isStandaloneSideEffect(n)
      ) {
        found = true
        return
      }
      ts.forEachChild(n, scan)
    }
    scan(arg)
    return found
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      const calleeName = ts.isIdentifier(node.expression)
        ? node.expression.text
        : ts.isPropertyAccessExpression(node.expression)
          ? node.expression.name.text
          : null
      if (calleeName && PAGINATION_MUTATOR_IDENT_RE.test(calleeName)) {
        const firstArg = unwrapParens(node.arguments[0]!)
        if (
          (ts.isArrowFunction(firstArg) || ts.isFunctionExpression(firstArg)) &&
          firstArg.parameters.length >= 1 &&
          ts.isIdentifier(firstArg.parameters[0]!.name)
        ) {
          scanUpdaterBody(firstArg.body, firstArg.parameters[0]!.name.text)
        } else if (
          ts.isBinaryExpression(firstArg) &&
          firstArg.operatorToken.kind === ts.SyntaxKind.PlusToken &&
          (((isPageNumberExpr(firstArg.left) || isOffsetExpr(firstArg.left)) &&
            isPositiveLiteral(firstArg.right)) ||
            (isPositiveLiteral(firstArg.left) &&
              (isPageNumberExpr(firstArg.right) || isOffsetExpr(firstArg.right))))
        ) {
          forward = true
        } else if (
          ts.isBinaryExpression(firstArg) &&
          ((firstArg.operatorToken.kind === ts.SyntaxKind.PlusToken &&
            (((isPageNumberExpr(firstArg.left) || isOffsetExpr(firstArg.left)) &&
              isZeroLiteral(firstArg.right)) ||
              (isZeroLiteral(firstArg.left) &&
                (isPageNumberExpr(firstArg.right) || isOffsetExpr(firstArg.right))))) ||
            (firstArg.operatorToken.kind === ts.SyntaxKind.MinusToken &&
              (isPageNumberExpr(firstArg.left) || isOffsetExpr(firstArg.left)) &&
              isZeroLiteral(firstArg.right)))
        ) {
          noOp = true
        } else if (
          isPageNumberExpr(firstArg) ||
          isOffsetExpr(firstArg) ||
          isMathMaxIdentityOn(firstArg, (x) => isPageNumberExpr(x) || isOffsetExpr(x)) ||
          exprContainsConsumedPostfixOnPage(firstArg) ||
          (ts.isNumericLiteral(firstArg) &&
            ((/offset/i.test(calleeName) && Number(firstArg.text) > 0) ||
              (!/offset/i.test(calleeName) && Number(firstArg.text) > 1)))
        ) {
          noOp = true
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(expr)
  return { backward, forward, noOp }
}

function isNonBackwardStaticPaginationHref(attr: ts.JsxAttribute | undefined): boolean {
  if (!attr?.initializer) return false
  let staticVal: string | null = null
  if (ts.isStringLiteral(attr.initializer)) {
    staticVal = attr.initializer.text
  } else if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    const u = unwrapParens(attr.initializer.expression)
    if (ts.isStringLiteral(u) || ts.isNoSubstitutionTemplateLiteral(u)) {
      staticVal = u.text
    }
  }
  if (staticVal === null) return false
  const pageQueryMatch = /[?&]page=(\d+)\b/i.exec(staticVal)
  if (pageQueryMatch && Number(pageQueryMatch[1]) > 1) return true
  const pagePathMatch = /\/page\/(\d+)\b/i.exec(staticVal)
  if (pagePathMatch && Number(pagePathMatch[1]) > 1) return true
  const offsetQueryMatch = /[?&]offset=(\d+)\b/i.exec(staticVal)
  if (offsetQueryMatch && Number(offsetQueryMatch[1]) > 0) return true
  return false
}

const FIELDSET_DISABLED_TAGS = new Set([
  'button',
  'input',
  'select',
  'textarea',
  'Button',
  'Pagination',
])

function isDisabledByAncestorFieldset(elementNode: ts.Node, tag: string | null): boolean {
  if (
    !tag ||
    (!FIELDSET_DISABLED_TAGS.has(tag) && !tag.endsWith('.Button') && !tag.endsWith('.Pagination'))
  ) {
    return false
  }
  let child: ts.Node = elementNode
  let cur: ts.Node | undefined = elementNode.parent
  while (cur) {
    if (ts.isJsxElement(cur)) {
      const pTag = jsxTagNameText(cur.openingElement.tagName)
      if (
        pTag === 'fieldset' &&
        isElementStaticallyDisabledOnEmptyPage2(cur.openingElement.attributes)
      ) {
        // Per HTML spec, descendants of the fieldset's first `<legend>` child remain enabled.
        const firstLegend = cur.children.find(
          (ch) => ts.isJsxElement(ch) && jsxTagNameText(ch.openingElement.tagName) === 'legend',
        )
        if (!firstLegend || firstLegend !== child) return true
      }
    }
    child = cur
    cur = cur.parent
  }
  return false
}

function isEnabledPaginationRecoveryElement(
  opening: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  elementNode: ts.Node,
  sf: ts.SourceFile,
): boolean {
  const tag = jsxTagNameText(opening.tagName)
  if (
    isElementStaticallyDisabledOnEmptyPage2(opening.attributes) ||
    isElementHiddenOnEmptyPage2(opening.attributes) ||
    isDisabledByAncestorFieldset(elementNode, tag)
  ) {
    return false
  }
  if (tag === 'Pagination' || Boolean(tag?.endsWith('.Pagination'))) return true
  const hrefAttr =
    findJsxAttribute(opening.attributes, 'href') ?? findJsxAttribute(opening.attributes, 'to')
  const clickAttr =
    findJsxAttribute(opening.attributes, 'onClick') ??
    findJsxAttribute(opening.attributes, 'onPress')
  const hasUsableHref = Boolean(hrefAttr && !isInertHrefAttr(hrefAttr))
  const hasUsableClick = Boolean(clickAttr && !isInertClickHandler(clickAttr))
  if (!hasUsableHref && !hasUsableClick) return false
  const hrefExpr =
    hasUsableHref && hrefAttr?.initializer && ts.isJsxExpression(hrefAttr.initializer)
      ? hrefAttr.initializer.expression
      : undefined
  const hrefObjectDir = hrefExpr ? analyzeHrefObjectPagination(hrefExpr) : 'none'
  const hasNonBackwardStaticHref =
    hasUsableHref &&
    (isNonBackwardStaticPaginationHref(hrefAttr) ||
      hrefObjectDir === 'forward' ||
      hrefObjectDir === 'noop')
  const downloadAttr = findJsxAttribute(opening.attributes, 'download')
  const hasDownloadAttr = Boolean(
    downloadAttr &&
    (!downloadAttr.initializer ||
      !(
        ts.isJsxExpression(downloadAttr.initializer) &&
        downloadAttr.initializer.expression &&
        (() => {
          const u = unwrapParens(downloadAttr.initializer.expression)
          return (
            u.kind === ts.SyntaxKind.FalseKeyword ||
            u.kind === ts.SyntaxKind.NullKeyword ||
            (ts.isIdentifier(u) && u.text === 'undefined')
          )
        })()
      )),
  )
  if ((hasNonBackwardStaticHref || hasDownloadAttr) && !hasUsableClick) {
    return false
  }
  const text = elementNode.getText(sf)
  const clickExpr =
    hasUsableClick && clickAttr?.initializer && ts.isJsxExpression(clickAttr.initializer)
      ? clickAttr.initializer.expression
      : undefined
  const hrefText = hasUsableHref && hrefAttr?.initializer ? hrefAttr.initializer.getText(sf) : ''
  const hasPaginationClick = Boolean(clickExpr && exprPerformsPaginationNavigation(clickExpr, sf))
  const hasPaginationHref = Boolean(
    hasUsableHref &&
    hrefAttr?.initializer &&
    (PAGINATION_URL_QUERY_RE.test(hrefText) ||
      hrefObjectDir !== 'none' ||
      (hrefExpr && exprPerformsPaginationNavigation(hrefExpr, sf))),
  )
  const looksLikeNonPagination =
    NON_PAGINATION_PREV_RE.test(text) && !hasPaginationClick && !hasPaginationHref
  if (looksLikeNonPagination) return false
  const isForwardOnlyLabel = elementHasMatchingVisibleLabel(
    elementNode,
    FORWARD_ONLY_PAGINATION_LABEL_RE,
  )
  const hasBackwardLabel = elementHasMatchingVisibleLabel(elementNode, PREVIOUS_STANDALONE_LABEL_RE)
  const clickText = clickExpr ? clickExpr.getText(sf) : ''
  const updaterDir = clickExpr
    ? analyzePaginationUpdaterDirection(clickExpr)
    : { backward: false, forward: false, noOp: false }
  const hasBackwardClickAction = Boolean(
    clickExpr &&
    hasPaginationClick &&
    (updaterDir.backward ||
      (!updaterDir.forward && !updaterDir.noOp && exprHasBackwardPaginationCall(clickExpr, sf))),
  )
  // A static non-backward `href` (such as `href="?page=2"` or `href="/posts?page=2"`) or a
  // `<a download ...>` file-download link can ONLY be rescued by an `onClick` handler that
  // genuinely navigates backward in pagination state (never by `onClick={() => track()}`).
  if ((hasNonBackwardStaticHref || hasDownloadAttr) && !hasBackwardClickAction) {
    return false
  }
  const hasBackwardAction = Boolean(
    hasBackwardClickAction ||
    hrefObjectDir === 'backward' ||
    (hrefText && BACKWARD_PAGINATION_EXPR_RE.test(hrefText)),
  )
  const hasForwardAction = Boolean(
    updaterDir.forward ||
    (clickText && FORWARD_ONLY_PAGINATION_EXPR_RE.test(clickText)) ||
    (hrefText && FORWARD_ONLY_PAGINATION_EXPR_RE.test(hrefText)),
  )
  // Reject buttons whose action moves FORWARD (`setPage(page + 1)`, `setPage(prev => prev + 1)`,
  // `nextPage`) or is a no-op (`setPage(prev => prev--)`, `setPage(page--)`) even when labeled
  // "Previous", as well as Next-labeled buttons without a backward navigation action.
  if (updaterDir.noOp && !hasBackwardAction) return false
  if (hasForwardAction && !hasBackwardAction) return false
  if (isForwardOnlyLabel && !hasBackwardAction) return false
  if (hasBackwardLabel) {
    if (hasUsableHref && !hasNonBackwardStaticHref && !hasDownloadAttr) return true
    if (clickExpr) {
      const unwrappedClick = unwrapParens(clickExpr)
      if (ts.isArrowFunction(unwrappedClick) || ts.isFunctionExpression(unwrappedClick)) {
        // Inline click bodies are fully visible: require an actual pagination state update or
        // route/history navigation call, never an analytics/logging payload like
        // `onClick={() => log({ prevPage: page - 1 })}` or `onClick={() => track({ previousPage: page })}`.
        return hasPaginationClick || exprPerformsRouteNavigation(unwrappedClick, sf)
      }
      const refName = calleeIdentName(unwrappedClick)
      if (refName && TELEMETRY_CALLEE_RE.test(refName)) return false
      return true
    }
    return false
  }
  return (hasPaginationClick || hasPaginationHref) && hasBackwardAction
}

/**
 * Whether an alternate ternary branch (`whenFalse` or `whenTrue`) actually renders an enabled
 * interactive pagination / previous-page recovery control on an empty Page 2+ (`length === 0`,
 * `page >= 2`, `hasPrev === true`, `offset > 0`).
 *
 * Examples:
 * - `page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>` -> `true`
 * - `page > 1 && <button disabled onClick={() => setPage(page - 1)}>Previous</button>` -> `false`
 * - `page === 1 && <button onClick={() => setPage(page - 1)}>Previous</button>` -> `false`
 * - `totalPages > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>` -> `false`
 */
function branchRendersEnabledPaginationRecovery(branch: ts.Node, sf: ts.SourceFile): boolean {
  const node = ts.isExpression(branch) ? unwrapParens(branch) : branch
  if (ts.isJsxSelfClosingElement(node)) {
    return isEnabledPaginationRecoveryElement(node, node, sf)
  }
  if (ts.isJsxElement(node)) {
    if (isElementHiddenOnEmptyPage2(node.openingElement.attributes)) return false
    if (isEnabledPaginationRecoveryElement(node.openingElement, node, sf)) return true
    return node.children.some((child) => {
      if (ts.isJsxExpression(child)) {
        return child.expression
          ? branchRendersEnabledPaginationRecovery(child.expression, sf)
          : false
      }
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
        return branchRendersEnabledPaginationRecovery(child, sf)
      }
      return false
    })
  }
  if (ts.isJsxFragment(node)) {
    return node.children.some((child) => {
      if (ts.isJsxExpression(child)) {
        return child.expression
          ? branchRendersEnabledPaginationRecovery(child.expression, sf)
          : false
      }
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
        return branchRendersEnabledPaginationRecovery(child, sf)
      }
      return false
    })
  }
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
      return (
        evalConditionOnEmptyPage2(node.left) === 'true' &&
        branchRendersEnabledPaginationRecovery(node.right, sf)
      )
    }
    if (op === ts.SyntaxKind.BarBarToken) {
      const leftTruth = evalConditionOnEmptyPage2(node.left)
      if (leftTruth === 'false') return branchRendersEnabledPaginationRecovery(node.right, sf)
      if (leftTruth === 'true') return branchRendersEnabledPaginationRecovery(node.left, sf)
      return (
        branchRendersEnabledPaginationRecovery(node.left, sf) &&
        branchRendersEnabledPaginationRecovery(node.right, sf)
      )
    }
    if (op === ts.SyntaxKind.QuestionQuestionToken) {
      // `??` ONLY evaluates its RHS when the LHS is `null` or `undefined`. On empty Page 2+
      // (`xs = []`), `xs?.length` is `0` (not nullish), so `xs?.length ?? <a href="?page=1">`
      // renders `0` and NEVER falls through to the fallback control!
      const left = unwrapParens(node.left)
      const isStaticallyNullish =
        left.kind === ts.SyntaxKind.NullKeyword ||
        (ts.isIdentifier(left) && left.text === 'undefined') ||
        ts.isVoidExpression(left)
      if (isStaticallyNullish) return branchRendersEnabledPaginationRecovery(node.right, sf)
      return (
        branchRendersEnabledPaginationRecovery(node.left, sf) &&
        branchRendersEnabledPaginationRecovery(node.right, sf)
      )
    }
  }
  if (ts.isConditionalExpression(node)) {
    const truth = evalConditionOnEmptyPage2(node.condition)
    if (truth === 'true') return branchRendersEnabledPaginationRecovery(node.whenTrue, sf)
    if (truth === 'false') return branchRendersEnabledPaginationRecovery(node.whenFalse, sf)
    return (
      branchRendersEnabledPaginationRecovery(node.whenTrue, sf) &&
      branchRendersEnabledPaginationRecovery(node.whenFalse, sf)
    )
  }
  return false
}

function statementReturnsEnabledPaginationRecovery(stmt: ts.Statement, sf: ts.SourceFile): boolean {
  if (ts.isReturnStatement(stmt)) {
    return Boolean(stmt.expression && branchRendersEnabledPaginationRecovery(stmt.expression, sf))
  }
  if (ts.isBlock(stmt)) {
    for (const inner of stmt.statements) {
      if (ts.isReturnStatement(inner)) {
        return Boolean(
          inner.expression && branchRendersEnabledPaginationRecovery(inner.expression, sf),
        )
      }
    }
  }
  return false
}

/**
 * Whether an enclosing JSX container or earlier empty-Page-2+ return in the SAME component
 * renders an enabled, visible, backward-navigating recovery control outside `gateNode` on an
 * empty Page 2+ (for example `{items.length > 0 && <Pagination ... />}` alongside a sibling
 * `{items.length === 0 && page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}`).
 */
function enclosingRenderHasEmptyPage2Recovery(gateNode: ts.Node, sf: ts.SourceFile): boolean {
  let prev: ts.Node = gateNode
  let cur: ts.Node | undefined = gateNode.parent
  while (cur) {
    if (ts.isJsxElement(cur)) {
      if (isElementHiddenOnEmptyPage2(cur.openingElement.attributes)) return false
      if (cur.children.includes(prev as ts.JsxChild)) {
        for (const sib of cur.children) {
          if (sib === prev) continue
          if (ts.isJsxExpression(sib)) {
            if (sib.expression && branchRendersEnabledPaginationRecovery(sib.expression, sf)) {
              return true
            }
          } else if (
            ts.isJsxElement(sib) ||
            ts.isJsxSelfClosingElement(sib) ||
            ts.isJsxFragment(sib)
          ) {
            if (branchRendersEnabledPaginationRecovery(sib, sf)) return true
          }
        }
      }
    } else if (ts.isJsxFragment(cur)) {
      if (cur.children.includes(prev as ts.JsxChild)) {
        for (const sib of cur.children) {
          if (sib === prev) continue
          if (ts.isJsxExpression(sib)) {
            if (sib.expression && branchRendersEnabledPaginationRecovery(sib.expression, sf)) {
              return true
            }
          } else if (
            ts.isJsxElement(sib) ||
            ts.isJsxSelfClosingElement(sib) ||
            ts.isJsxFragment(sib)
          ) {
            if (branchRendersEnabledPaginationRecovery(sib, sf)) return true
          }
        }
      }
    } else if (ts.isBinaryExpression(cur)) {
      const op = cur.operatorToken.kind
      if (
        op === ts.SyntaxKind.AmpersandAmpersandToken &&
        cur.right === prev &&
        evalConditionOnEmptyPage2(cur.left) === 'false'
      ) {
        return false
      }
      if (
        op === ts.SyntaxKind.BarBarToken &&
        cur.left === prev &&
        ((unwrapParens(cur.left) === gateNode &&
          ts.isBinaryExpression(gateNode) &&
          gateNode.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) ||
          evalConditionOnEmptyPage2(cur.left) === 'false') &&
        branchRendersEnabledPaginationRecovery(cur.right, sf)
      ) {
        return true
      }
      if (
        op === ts.SyntaxKind.BarBarToken &&
        cur.right === prev &&
        evalConditionOnEmptyPage2(cur.left) === 'true'
      ) {
        return false
      }
    } else if (ts.isConditionalExpression(cur)) {
      if (cur.whenTrue === prev && evalConditionOnEmptyPage2(cur.condition) === 'false') {
        return branchRendersEnabledPaginationRecovery(cur.whenFalse, sf)
      }
      if (cur.whenFalse === prev && evalConditionOnEmptyPage2(cur.condition) === 'true') {
        return branchRendersEnabledPaginationRecovery(cur.whenTrue, sf)
      }
    } else if (ts.isFunctionLike(cur)) {
      if ('body' in cur && cur.body && ts.isBlock(cur.body)) {
        const gatePos = gateNode.getStart(sf)
        for (const stmt of cur.body.statements) {
          if (stmt.getStart(sf) >= gatePos) break
          if (
            ts.isIfStatement(stmt) &&
            evalConditionOnEmptyPage2(stmt.expression) === 'true' &&
            statementReturnsEnabledPaginationRecovery(stmt.thenStatement, sf)
          ) {
            return true
          }
        }
      }
      break
    }
    prev = cur
    cur = cur.parent
  }
  return false
}

/**
 * Walk the TypeScript JSX AST for every `<Pagination>` element, `page > 1` / `*.page > 1`
 * previous-page navigation control, and pagination-related Previous-page button/link, reporting
 * the 1-based line number of the gating condition when it is unreachable on an empty Page 2+.
 */
function findLengthGatedPaginationLine(sf: ts.SourceFile): number | null {
  const targets: ts.Node[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = jsxTagNameText(node.tagName)
      if (
        tag === 'Pagination' ||
        Boolean(tag?.endsWith('.Pagination')) ||
        isDirectPreviousPageControl(node, sf)
      ) {
        targets.push(ts.isJsxOpeningElement(node) ? node.parent : node)
      }
    } else if (
      ts.isBinaryExpression(node) &&
      isPageGt1Comparison(node) &&
      isPreviousPageControlCondition(node, sf)
    ) {
      targets.push(node)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  for (const target of targets) {
    let child: ts.Node = target
    let parent = child.parent
    let trappedGate: { gateNode: ts.Node; lineNode: ts.Node } | null = null
    while (parent) {
      if (ts.isFunctionDeclaration(parent)) break
      if (ts.isBinaryExpression(parent) && parent.right === child) {
        const op = parent.operatorToken.kind
        if (op === ts.SyntaxKind.AmpersandAmpersandToken && isLengthTrappedWhenTrue(parent.left)) {
          trappedGate = { gateNode: parent, lineNode: parent.left }
        } else if (op === ts.SyntaxKind.BarBarToken && isLengthTrappedWhenFalse(parent.left)) {
          trappedGate = { gateNode: parent, lineNode: parent.left }
        }
      }
      if (ts.isConditionalExpression(parent)) {
        if (
          parent.whenTrue === child &&
          isLengthTrappedWhenTrue(parent.condition) &&
          !branchRendersEnabledPaginationRecovery(parent.whenFalse, sf)
        ) {
          trappedGate = { gateNode: parent, lineNode: parent.condition }
        } else if (
          parent.whenFalse === child &&
          isLengthTrappedWhenFalse(parent.condition) &&
          !branchRendersEnabledPaginationRecovery(parent.whenTrue, sf)
        ) {
          trappedGate = { gateNode: parent, lineNode: parent.condition }
        }
      }
      child = parent
      parent = parent.parent
    }
    if (trappedGate && !enclosingRenderHasEmptyPage2Recovery(trappedGate.gateNode, sf)) {
      return sf.getLineAndCharacterOfPosition(trappedGate.lineNode.getStart(sf)).line + 1
    }
  }
  return null
}

/**
 * Walk the TypeScript JSX AST for every `<Pagination>` element gated inside `page > 1` (or
 * `page >= 2`) WITHOUT a `totalPages > 1` / `pageCount > 1` / `pages > 1` / `total > ...`
 * disjunction escape. Using the real AST prevents false positives when a sibling `<Pagination>`
 * merely follows an unrelated `page > 1 && <button>Download</button>` block.
 */
function findPageGt1GatedPaginationLine(sf: ts.SourceFile): number | null {
  const TOTAL_ESCAPE_RE = /\b(?:totalPages|pageCount|pages|total)\s*>\s*\d+\b/
  const paginations: ts.Node[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = jsxTagNameText(node.tagName)
      if (tag === 'Pagination' || Boolean(tag?.endsWith('.Pagination'))) {
        paginations.push(ts.isJsxOpeningElement(node) ? node.parent : node)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  const conditionRequiresPageGt1WithoutTotalEscape = (expr: ts.Expression): boolean => {
    const node = unwrapParens(expr)
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
        return (
          conditionRequiresPageGt1WithoutTotalEscape(node.left) ||
          conditionRequiresPageGt1WithoutTotalEscape(node.right)
        )
      }
      if (op === ts.SyntaxKind.BarBarToken) {
        if (TOTAL_ESCAPE_RE.test(node.getText(sf))) return false
        return (
          conditionRequiresPageGt1WithoutTotalEscape(node.left) &&
          conditionRequiresPageGt1WithoutTotalEscape(node.right)
        )
      }
      return isPageGt1Comparison(node)
    }
    return false
  }

  for (const pag of paginations) {
    let child: ts.Node = pag
    let parent = child.parent
    while (parent) {
      if (ts.isFunctionDeclaration(parent)) break
      if (
        ts.isBinaryExpression(parent) &&
        parent.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
        parent.right === child &&
        conditionRequiresPageGt1WithoutTotalEscape(parent.left)
      ) {
        return sf.getLineAndCharacterOfPosition(parent.left.getStart(sf)).line + 1
      }
      if (
        ts.isConditionalExpression(parent) &&
        parent.whenTrue === child &&
        conditionRequiresPageGt1WithoutTotalEscape(parent.condition)
      ) {
        return sf.getLineAndCharacterOfPosition(parent.condition.getStart(sf)).line + 1
      }
      child = parent
      parent = parent.parent
    }
  }
  return null
}

/** Return 1-based line number of character offset `index` inside `source`. */
function lineAt(source: string, index: number): number {
  let line = 1
  for (let i = 0; i < index && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line++
  }
  return line
}

/** Read dependency sets from `<dir>/package.json`, or empty sets if absent/invalid. */
function readPackageManifest(dir: string): {
  all: Set<string>
  runtime: Set<string>
  hasManifest: boolean
  isStatic: boolean
} {
  const manifestPath = join(dir, 'package.json')
  if (!existsSync(manifestPath))
    return { all: new Set(), runtime: new Set(), hasManifest: false, isStatic: false }
  try {
    const raw = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
      peerDependencies?: Record<string, string>
      optionalDependencies?: Record<string, string>
      molecule?: { projectType?: string }
    }
    const runtime = new Set([
      ...Object.keys(raw.dependencies ?? {}),
      ...Object.keys(raw.peerDependencies ?? {}),
      ...Object.keys(raw.optionalDependencies ?? {}),
    ])
    const all = new Set([...runtime, ...Object.keys(raw.devDependencies ?? {})])
    return { all, runtime, hasManifest: true, isStatic: raw.molecule?.projectType === 'static' }
  } catch (_error) {
    return { all: new Set(), runtime: new Set(), hasManifest: false, isStatic: false }
  }
}

/** Strip single-line and block comments while preserving string literals and line numbers. */
function stripCommentsPreservingLines(source: string): string {
  return source.replace(
    /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g,
    (match) => (match.startsWith('/') ? match.replace(/[^\n]/g, ' ') : match),
  )
}

const TEST_FILE_RE = /\.(?:test|spec)\.[cm]?[jt]sx?$/
const TEST_HELPER_DIR_RE = /(?:^|\/)(?:__tests__|tests|test-utils)\//
const STATIC_CONTENT_FILE_RE = /^(?:lib\/)?(?:content|markdown|posts|articles)(?:[./_-]|$)/i
const PRERENDERED_STATIC_HTML_RE =
  /^(?:(post|block|piece|section|article|page)\??\.html|renderedHtml|sanitizedHtml|markdownHtml)$/

function hasUnsafeMarkdownSanitize(src: string): boolean {
  return /\bsanitize\s*:\s*false\b/.test(src)
}

function usesSafeMarkdownBond(src: string): boolean {
  return (
    /@molecule\/app-markdown(?:-marked)?\b/.test(src) &&
    /(?:\b(?:render|parseMarkdownBlocks|sanitize)\s*\(|\bsanitize\s*:\s*true\b)/.test(src) &&
    !hasUnsafeMarkdownSanitize(src)
  )
}

function findMatchingDelimiter(
  src: string,
  openIdx: number,
  openCh: string,
  closeCh: string,
): number {
  let depth = 0
  let quote: string | null = null
  const tmplExprBraceDepth: number[] = []
  for (let i = openIdx; i < src.length; i++) {
    const ch = src[i]
    if (quote === "'" || quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (quote === '`') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '`') {
        quote = null
        continue
      }
      if (ch === '$' && src[i + 1] === '{') {
        tmplExprBraceDepth.push(1)
        quote = null
        i++
        continue
      }
      continue
    }
    if (tmplExprBraceDepth.length > 0) {
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]++
        continue
      }
      if (ch === '}') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]--
        if (tmplExprBraceDepth[tmplExprBraceDepth.length - 1] === 0) {
          tmplExprBraceDepth.pop()
          quote = '`'
        }
        continue
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === openCh) depth++
    else if (ch === closeCh) {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function stripOuterParens(raw: string): string {
  let s = raw.trim()
  while (s.startsWith('(') && findMatchingDelimiter(s, 0, '(', ')') === s.length - 1) {
    s = s.slice(1, -1).trim()
  }
  return s
}

function normalizeHtmlExpr(raw: string): string {
  let s = stripOuterParens(raw)
  const strippedFallback = s.replace(/\s*(?:\?\?|\|\|)\s*(?:''|""|``)\s*$/, '').trim()
  if (strippedFallback !== s) s = stripOuterParens(strippedFallback)
  return s
}

function hasTopLevelConcatOrTemplateInterp(raw: string): boolean {
  const s = stripOuterParens(raw)
  if (!s) return false
  if (/^String\s*\(/.test(s)) return true
  let depth = 0
  let quote: string | null = null
  const tmplExprBraceDepth: number[] = []
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quote === "'" || quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (quote === '`') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '`') {
        quote = null
        continue
      }
      if (ch === '$' && s[i + 1] === '{') {
        if (depth === 0) return true
        tmplExprBraceDepth.push(1)
        quote = null
        i++
        continue
      }
      continue
    }
    if (tmplExprBraceDepth.length > 0) {
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]++
        continue
      }
      if (ch === '}') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]--
        if (tmplExprBraceDepth[tmplExprBraceDepth.length - 1] === 0) {
          tmplExprBraceDepth.pop()
          quote = '`'
        }
        continue
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0 && ch === '+') return true
  }
  return false
}

function extractMarkdownBindings(stripped: string): Set<string> {
  const bindings = new Set<string>()
  const importRe =
    /\bimport\s+([\s\S]{1,240}?)\s+from\s+['"]@molecule\/app-markdown(?:-marked)?['"]/g
  let m: RegExpExecArray | null
  while ((m = importRe.exec(stripped)) !== null) {
    const clause = m[1].trim()
    const braceMatch = /\{([^}]*)\}/.exec(clause)
    if (braceMatch) {
      for (const part of braceMatch[1].split(',')) {
        const cleaned = part.replace(/^\s*type\s+/, '').trim()
        if (!cleaned) continue
        const asMatch = /^[A-Za-z_$][\w$]*\s+as\s+([A-Za-z_$][\w$]*)$/.exec(cleaned)
        if (asMatch) bindings.add(asMatch[1])
        else if (/^[A-Za-z_$][\w$]*$/.test(cleaned)) bindings.add(cleaned)
      }
    }
    const nsMatch = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause)
    if (nsMatch) bindings.add(nsMatch[1])
    const defMatch = /^([A-Za-z_$][\w$]*)(?:\s*,|\s*$)/.exec(clause)
    if (defMatch && defMatch[1] !== 'type') bindings.add(defMatch[1])
  }
  return bindings
}

interface SafeHtmlCheckContext {
  hasDomPurifyDep: boolean
  hasMarkdownDep: boolean
  importsMarkdownPkg: boolean
  markdownBindings: Set<string>
}

type SafeExprKind = 'string' | 'markdown' | 'blocks' | 'htmlObj'

function isDirectSafeHtmlCall(rawExpr: string, ctx: SafeHtmlCheckContext): SafeExprKind | null {
  const expr = normalizeHtmlExpr(rawExpr)
  if (!expr || hasTopLevelConcatOrTemplateInterp(expr) || hasUnsafeMarkdownSanitize(expr)) {
    return null
  }
  const matchCall = (prefixRe: RegExp): { suffix: string; groups: RegExpExecArray } | null => {
    const m = prefixRe.exec(expr)
    if (!m) return null
    const openParen = m[0].length - 1
    const closeParen = findMatchingDelimiter(expr, openParen, '(', ')')
    if (closeParen === -1) return null
    return { suffix: expr.slice(closeParen + 1).trim(), groups: m }
  }
  if (ctx.hasDomPurifyDep) {
    const dp = matchCall(/^(?:DOMPurify|dompurify)\s*\.\s*sanitize\s*\(/)
    if (dp && dp.suffix === '') return 'string'
  }
  const sh = matchCall(/^sanitizeHtml\s*\(/)
  if (sh && sh.suffix === '') return 'string'

  const pmb = matchCall(/^parseMarkdownBlocks\s*\(/)
  if (pmb) {
    if (pmb.suffix === '') return 'blocks'
    if (/^(?:\?\.\[[^\]]+\]|\[[^\]]+\])?\??\.html$/.test(pmb.suffix)) return 'string'
  }
  const rm = matchCall(/^renderMarkdown\s*\(/)
  if (rm) {
    if (rm.suffix === '') return 'markdown'
    if (/^\??\.html$/.test(rm.suffix)) return 'string'
  }
  if (ctx.hasMarkdownDep || ctx.importsMarkdownPkg) {
    const reqProv = matchCall(/^(?:requireProvider|getProvider)\s*\(\s*\)\s*\.\s*render\s*\(/)
    if (reqProv) {
      if (reqProv.suffix === '') return 'markdown'
      if (/^\??\.html$/.test(reqProv.suffix)) return 'string'
    }
    const objRender = matchCall(/^([A-Za-z_$][\w$]*)\s*\.\s*render\s*\(/)
    if (objRender) {
      const ident = objRender.groups[1]
      if (
        ctx.markdownBindings.has(ident) ||
        /^(?:markdown|md|markdownProvider|mdProvider|markdownRenderer)$/i.test(ident)
      ) {
        if (objRender.suffix === '') return 'markdown'
        if (/^\??\.html$/.test(objRender.suffix)) return 'string'
      }
    }
    if (ctx.markdownBindings.has('render')) {
      const bareRender = matchCall(/^render\s*\(/)
      if (bareRender) {
        if (bareRender.suffix === '') return 'markdown'
        if (/^\??\.html$/.test(bareRender.suffix)) return 'string'
      }
    }
  }
  return null
}

function readExpressionEnd(src: string, startIdx: number): number {
  let depth = 0
  let quote: string | null = null
  const tmplExprBraceDepth: number[] = []
  for (let i = startIdx; i < src.length; i++) {
    const ch = src[i]
    if (quote === "'" || quote === '"') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (quote === '`') {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === '`') {
        quote = null
        continue
      }
      if (ch === '$' && src[i + 1] === '{') {
        tmplExprBraceDepth.push(1)
        quote = null
        i++
        continue
      }
      continue
    }
    if (tmplExprBraceDepth.length > 0) {
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]++
        continue
      }
      if (ch === '}') {
        tmplExprBraceDepth[tmplExprBraceDepth.length - 1]--
        if (tmplExprBraceDepth[tmplExprBraceDepth.length - 1] === 0) {
          tmplExprBraceDepth.pop()
          quote = '`'
        }
        continue
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      depth++
      continue
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      if (depth === 0) return i
      depth--
      continue
    }
    if (depth === 0) {
      if (ch === ';' || ch === ',') return i
      if (ch === '\n') {
        const beforeNl = src.slice(startIdx, i).trimEnd()
        const rest = src.slice(i + 1).trimStart()
        const continuesBefore = /(?:[+\-?:,=]|&&|\|\||\?\?|=>|\?\.|\.)\s*$/.test(beforeNl)
        const continuesAfter = /^(?:\.(?!\.\.)|\?\.|[?:+)]|&&|\|\||\?\?)/.test(rest)
        if (!continuesBefore && !continuesAfter) return i
      }
    }
  }
  return src.length
}

function splitTopLevelFirstArg(argsText: string): string {
  let depth = 0
  let quote: string | null = null
  for (let i = 0; i < argsText.length; i++) {
    const ch = argsText[i]
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0 && ch === ',') return argsText.slice(0, i).trim()
  }
  return argsText.trim()
}

function splitTopLevelTernary(expr: string): [string, string] | null {
  let depth = 0
  let quote: string | null = null
  let qIdx = -1
  let nestedTernary = 0
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1)
    else if (depth === 0) {
      if (ch === '?' && expr[i + 1] !== '?' && expr[i + 1] !== '.') {
        if (qIdx === -1) qIdx = i
        else nestedTernary++
      } else if (ch === ':' && qIdx !== -1) {
        if (nestedTernary === 0) {
          return [expr.slice(qIdx + 1, i).trim(), expr.slice(i + 1).trim()]
        }
        nestedTernary--
      }
    }
  }
  return null
}

function isNeutralEmptyLiteral(raw: string): boolean {
  const s = stripOuterParens(raw)
  return s === "''" || s === '""' || s === '``' || s === 'null' || s === 'undefined'
}

function classifySafeExpr(
  rawExpr: string,
  ctx: SafeHtmlCheckContext,
  safeVars: ReadonlySet<string>,
  safeRenderObjects: ReadonlySet<string>,
  safeBlockArrays: ReadonlySet<string>,
  depthLimit = 0,
): SafeExprKind | null {
  if (depthLimit > 4) return null
  const expr = normalizeHtmlExpr(rawExpr)
  if (!expr || hasTopLevelConcatOrTemplateInterp(expr) || hasUnsafeMarkdownSanitize(expr)) {
    return null
  }
  const direct = isDirectSafeHtmlCall(expr, ctx)
  if (direct) return direct

  if (expr.startsWith('{') && expr.endsWith('}')) {
    const innerObj = expr.slice(1, -1).trim()
    const htmlProp = /^__html\s*:\s*([\s\S]+?)(?:,\s*)?$/.exec(innerObj)
    if (htmlProp) {
      const innerKind = classifySafeExpr(
        htmlProp[1],
        ctx,
        safeVars,
        safeRenderObjects,
        safeBlockArrays,
        depthLimit + 1,
      )
      if (innerKind === 'string' || innerKind === 'markdown') return 'htmlObj'
    }
    return null
  }

  const memoMatch = /^(?:React\s*\.\s*)?useMemo\s*\(/.exec(expr)
  if (memoMatch) {
    const openParen = memoMatch[0].length - 1
    const closeParen = findMatchingDelimiter(expr, openParen, '(', ')')
    if (closeParen === expr.length - 1) {
      const cb = splitTopLevelFirstArg(expr.slice(openParen + 1, closeParen))
      const arrowHead = /^(?:\(\s*\)\s*=>|function\s*\(\s*\))\s*/.exec(cb)
      if (arrowHead) {
        const body = cb.slice(arrowHead[0].length).trim()
        if (body.startsWith('{') && findMatchingDelimiter(body, 0, '{', '}') === body.length - 1) {
          const stmts = body.slice(1, -1)
          const retRe = /\breturn\b/g
          let rm: RegExpExecArray | null
          let foundSafe: SafeExprKind | null = null
          while ((rm = retRe.exec(stmts)) !== null) {
            const retStart = rm.index + rm[0].length
            const retEnd = readExpressionEnd(stmts, retStart)
            const retExpr = stmts.slice(retStart, retEnd).trim()
            if (!retExpr || isNeutralEmptyLiteral(retExpr)) continue
            const rk = classifySafeExpr(
              retExpr,
              ctx,
              safeVars,
              safeRenderObjects,
              safeBlockArrays,
              depthLimit + 1,
            )
            if (!rk) return null
            foundSafe = rk
          }
          return foundSafe
        }
        return classifySafeExpr(
          body,
          ctx,
          safeVars,
          safeRenderObjects,
          safeBlockArrays,
          depthLimit + 1,
        )
      }
    }
    return null
  }

  const ternary = splitTopLevelTernary(expr)
  if (ternary) {
    const [thenBranch, elseBranch] = ternary
    const thenNeutral = isNeutralEmptyLiteral(thenBranch)
    const elseNeutral = isNeutralEmptyLiteral(elseBranch)
    const thenKind = thenNeutral
      ? null
      : classifySafeExpr(
          thenBranch,
          ctx,
          safeVars,
          safeRenderObjects,
          safeBlockArrays,
          depthLimit + 1,
        )
    const elseKind = elseNeutral
      ? null
      : classifySafeExpr(
          elseBranch,
          ctx,
          safeVars,
          safeRenderObjects,
          safeBlockArrays,
          depthLimit + 1,
        )
    if ((thenNeutral || thenKind) && (elseNeutral || elseKind)) {
      return thenKind ?? elseKind
    }
    return null
  }

  if (/^[A-Za-z_$][\w$]*$/.test(expr)) {
    if (safeRenderObjects.has(expr)) return 'markdown'
    if (safeVars.has(expr)) return 'string'
    if (safeBlockArrays.has(expr)) return 'blocks'
    return null
  }
  const propHtml = /^([A-Za-z_$][\w$]*)\??\.html$/.exec(expr)
  if (propHtml && safeRenderObjects.has(propHtml[1])) return 'string'
  const indexedHtml = /^([A-Za-z_$][\w$]*)(?:\?\.\[[^\]]+\]|\[[^\]]+\])\??\.html$/.exec(expr)
  if (indexedHtml && safeBlockArrays.has(indexedHtml[1])) return 'string'
  return null
}

function collectSafeLocalHtmlBindings(
  stripped: string,
  ctx: SafeHtmlCheckContext,
): {
  safeVars: Set<string>
  safeRenderObjects: Set<string>
  safeBlockArrays: Set<string>
  safeHtmlObjs: Set<string>
  taintedVars: Set<string>
  spoofedStaticObjs: Set<string>
} {
  const safeVars = new Set<string>()
  const safeRenderObjects = new Set<string>()
  const safeBlockArrays = new Set<string>()
  const safeHtmlObjs = new Set<string>()
  const taintedVars = new Set<string>()
  const spoofedStaticObjs = new Set<string>()
  const mutableVars = new Set<string>()

  interface BindingDecl {
    kind: 'ident' | 'destructuredHtml'
    name: string
    rhs: string
    isMutable: boolean
  }
  const decls: BindingDecl[] = []

  const simpleDeclRe =
    /\b(const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:\s*(?:[^=;\n]|=>)+)?\s*=(?![=>])/g
  let m: RegExpExecArray | null
  while ((m = simpleDeclRe.exec(stripped)) !== null) {
    const isMutable = m[1] !== 'const'
    const name = m[2]
    if (isMutable) mutableVars.add(name)
    const rhsStart = m.index + m[0].length
    const rhsEnd = readExpressionEnd(stripped, rhsStart)
    const rhs = stripped.slice(rhsStart, rhsEnd).trim()
    decls.push({ kind: 'ident', name, rhs, isMutable })
  }

  const destructDeclRe = /\b(const|let|var)\s*\{([^}]+)\}(?:\s*:\s*(?:[^=;\n]|=>)+)?\s*=(?![=>])/g
  while ((m = destructDeclRe.exec(stripped)) !== null) {
    const isMutable = m[1] !== 'const'
    const rhsStart = m.index + m[0].length
    const rhsEnd = readExpressionEnd(stripped, rhsStart)
    const rhs = stripped.slice(rhsStart, rhsEnd).trim()
    for (const part of m[2].split(',')) {
      const cleaned = part.trim()
      const aliasMatch = /^html(?:\s*:\s*([A-Za-z_$][\w$]*))?(?:\s*=.*)?$/.exec(cleaned)
      if (aliasMatch) {
        const localName = aliasMatch[1] ?? 'html'
        if (isMutable) mutableVars.add(localName)
        decls.push({ kind: 'destructuredHtml', name: localName, rhs, isMutable })
      }
    }
  }

  const reassignments: Array<{ name: string; rhs: string }> = []
  if (mutableVars.size > 0) {
    const assignRe = /(?<![.\w$])([A-Za-z_$][\w$]*)\s*=(?![=>])/g
    while ((m = assignRe.exec(stripped)) !== null) {
      const name = m[1]
      if (!mutableVars.has(name)) continue
      const before = stripped.slice(Math.max(0, m.index - 16), m.index)
      if (/\b(?:const|let|var)\s+$/.test(before)) continue
      const rhsStart = m.index + m[0].length
      const rhsEnd = readExpressionEnd(stripped, rhsStart)
      const rhs = stripped.slice(rhsStart, rhsEnd).trim()
      reassignments.push({ name, rhs })
    }
  }

  for (let pass = 0; pass < 2; pass++) {
    for (const d of decls) {
      if (taintedVars.has(d.name)) continue
      const kind = classifySafeExpr(d.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
      if (d.kind === 'destructuredHtml') {
        if (kind === 'markdown') safeVars.add(d.name)
      } else if (kind === 'string') {
        safeVars.add(d.name)
      } else if (kind === 'markdown') {
        safeVars.add(d.name)
        safeRenderObjects.add(d.name)
      } else if (kind === 'blocks') {
        safeBlockArrays.add(d.name)
      } else if (kind === 'htmlObj') {
        safeHtmlObjs.add(d.name)
      }
    }
    for (const r of reassignments) {
      if (taintedVars.has(r.name) || isNeutralEmptyLiteral(r.rhs)) continue
      const kind = classifySafeExpr(r.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
      if (kind === 'string') safeVars.add(r.name)
      else if (kind === 'markdown') {
        safeVars.add(r.name)
        safeRenderObjects.add(r.name)
      } else if (kind === 'blocks') safeBlockArrays.add(r.name)
      else if (kind === 'htmlObj') safeHtmlObjs.add(r.name)
    }
  }

  // Mark any variable with an unsafe declaration or reassignment as tainted so a
  // later unsafe value or shadowed static name cannot slip through.
  for (const d of decls) {
    if (d.isMutable && isNeutralEmptyLiteral(d.rhs)) continue
    const kind = classifySafeExpr(d.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
    const isSafeDecl = d.kind === 'destructuredHtml' ? kind === 'markdown' : kind !== null
    if (!isSafeDecl) {
      if (
        d.kind === 'ident' &&
        /^(?:post|block|piece|section|article|page)$/.test(d.name) &&
        d.rhs.startsWith('{') &&
        /\bhtml\s*:/.test(d.rhs)
      ) {
        spoofedStaticObjs.add(d.name)
      }
      taintedVars.add(d.name)
      safeVars.delete(d.name)
      safeRenderObjects.delete(d.name)
      safeBlockArrays.delete(d.name)
      safeHtmlObjs.delete(d.name)
    }
  }
  for (const r of reassignments) {
    if (isNeutralEmptyLiteral(r.rhs)) continue
    const kind = classifySafeExpr(r.rhs, ctx, safeVars, safeRenderObjects, safeBlockArrays)
    if (!kind) {
      taintedVars.add(r.name)
      safeVars.delete(r.name)
      safeRenderObjects.delete(r.name)
      safeBlockArrays.delete(r.name)
      safeHtmlObjs.delete(r.name)
    }
  }

  // Track `.map((block) => ...)` / `.forEach((block) => ...)` over parseMarkdownBlocks(...)
  const mapSources = [
    'parseMarkdownBlocks\\s*\\([^)]*\\)',
    ...[...safeBlockArrays].map((b) => `\\b${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`),
  ]
  const blockMapRe = new RegExp(
    `(?:${mapSources.join('|')})\\s*\\.(?:map|forEach)\\s*\\(\\s*\\(\\s*(?:([A-Za-z_$][\\w$]*)|\\{([^}]+)\\})`,
    'g',
  )
  while ((m = blockMapRe.exec(stripped)) !== null) {
    if (m[1] && !taintedVars.has(m[1])) {
      safeRenderObjects.add(m[1])
    } else if (m[2]) {
      for (const part of m[2].split(',')) {
        const aliasMatch = /^html(?:\s*:\s*([A-Za-z_$][\w$]*))?(?:\s*=.*)?$/.exec(part.trim())
        if (aliasMatch) {
          const localName = aliasMatch[1] ?? 'html'
          if (!taintedVars.has(localName)) safeVars.add(localName)
        }
      }
    }
  }

  return {
    safeVars,
    safeRenderObjects,
    safeBlockArrays,
    safeHtmlObjs,
    taintedVars,
    spoofedStaticObjs,
  }
}

function extractDangerouslySetInnerHtmlSinks(
  stripped: string,
): Array<{ index: number; expr: string; isObjectProp: boolean }> {
  const sinks: Array<{ index: number; expr: string; isObjectProp: boolean }> = []
  const re = /\bdangerouslySetInnerHTML\b/g
  let m: RegExpExecArray | null
  while ((m = re.exec(stripped)) !== null) {
    let pos = m.index + m[0].length
    while (pos < stripped.length && /\s/.test(stripped[pos])) pos++
    const sep = stripped[pos]
    if (sep !== '=' && sep !== ':') continue
    pos++
    while (pos < stripped.length && /\s/.test(stripped[pos])) pos++
    if (stripped[pos] !== '{') continue
    const closeIdx = findMatchingDelimiter(stripped, pos, '{', '}')
    if (closeIdx === -1) {
      sinks.push({ index: m.index, expr: '', isObjectProp: false })
      continue
    }
    const inner = stripped.slice(pos + 1, closeIdx).trim()
    if (sep === ':') {
      if (/^__html\s*:\s*string\s*;?$/.test(inner)) continue
      const htmlProp = /^__html\s*:\s*([\s\S]+?)(?:,\s*)?$/.exec(inner)
      sinks.push({
        index: m.index,
        expr: htmlProp ? htmlProp[1].trim() : inner,
        isObjectProp: !htmlProp,
      })
    } else if (inner.startsWith('{') && inner.endsWith('}')) {
      const objBody = inner.slice(1, -1).trim()
      const htmlProp = /^__html\s*:\s*([\s\S]+?)(?:,\s*)?$/.exec(objBody)
      sinks.push({
        index: m.index,
        expr: htmlProp ? htmlProp[1].trim() : objBody,
        isObjectProp: !htmlProp,
      })
    } else {
      sinks.push({ index: m.index, expr: inner, isObjectProp: true })
    }
  }
  return sinks
}

/**
 * Resolve which non-test helper files in `candidates` are transitively imported
 * by at least one actual test file in `seedTestFiles`. Ensures an unused helper
 * file (such as an unreferenced `test-utils/` helper) never satisfies test
 * coverage gates on its own.
 */
function collectImportedTestHelpers(
  seedTestFiles: ReadonlyArray<{ file: string; stripped: string }>,
  candidates: ReadonlyArray<{ file: string; stripped: string }>,
): Set<string> {
  const byNoExt = new Map<string, { file: string; stripped: string }>()
  for (const entry of candidates) {
    const abs = resolve(entry.file)
    byNoExt.set(abs.replace(/\.[cm]?[jt]sx?$/i, ''), entry)
  }
  const active = new Set<string>(seedTestFiles.map((e) => resolve(e.file)))
  const queue = [...seedTestFiles]
  const importSpecRe =
    /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"](\.[^'"\n]+)['"]/g
  while (queue.length > 0) {
    const current = queue.pop()!
    const dir = dirname(current.file)
    importSpecRe.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = importSpecRe.exec(current.stripped)) !== null) {
      const targetNoExt = resolve(dir, m[1]).replace(/\.[cm]?[jt]sx?$/i, '')
      const matched = byNoExt.get(targetNoExt) ?? byNoExt.get(join(targetNoExt, 'index'))
      if (matched) {
        const abs = resolve(matched.file)
        if (!active.has(abs)) {
          active.add(abs)
          queue.push(matched)
        }
      }
    }
  }
  return active
}

/**
 * Whether `theme.css` defines a real dark-mode selector or media query outside comments
 * (`[data-mol-mode='dark']`, `[data-theme="dark"]`, `.dark`, or `prefers-color-scheme: dark`),
 * ignoring comments, ordinary color tokens containing `dark`, and unrelated class names like `.dark-mode-toggle`.
 */
function hasDarkThemeSelector(css: string): boolean {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '')
  return /(?:\[data-(?:theme|mol-mode)\s*=\s*['"]?dark['"]?\]|(?:^|[,\s>~+]|(?<=html|:root|body))\.dark(?=(?:\s*[{,.:#[>~+]|\s+[a-zA-Z*]))|prefers-color-scheme\s*:\s*dark\b)/m.test(
    stripped,
  )
}

const LOOSE_STATUS_RE =
  /expect\([^)\n]*\.ok\)\s*\.toBe\(\s*false\s*\)|expect\([^)\n]*\.status\)\s*\.toBeGreaterThanOrEqual\(\s*40\d\s*\)|expect\([^)\n]*\.status\)\s*\.not\.toBe\(\s*200\s*\)|expect\(\s*\[\s*40\d(?:\s*,\s*40\d)+\s*\]\s*\)\s*\.toContain\(|expect\([^)\n]*\.status\s*(?:>=|!==|>|<)\s*\d+\s*\)/

const SLEEP_IN_TEST_RE = /new\s+Promise(?:\s*<[^>\n]+>)?\s*\([^\n]*\bsetTimeout\b/
const ANY_IN_CODE_RE = /(?::\s*any\b|\bas\s+any\b|\btype\s+\w+\s*=\s*any\b)/
const ESLINT_DISABLE_RE = /\beslint-disable\b/

const HARDCODED_LIGHT_NEUTRAL_RE =
  /(?:['"`][^'"`\n]*?)(\b(?:bg|text|border|ring|from|to|via)-(?:white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))\b|\b(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\])/

const STATIC_PRINCIPAL_RE =
  /\bprincipal\s*:\s*['"](?:editor|author|studio|private|owner|user|me|admin)['"]/

const NESTED_LINK_BUTTON_RE = /<Link\b[^>]*>(?:(?!<\/Link>)[\s\S]){0,200}<Button\b/
const BUTTON_NAVIGATE_RE = /<Button\b[^>]*onClick=\{[^}]*\bnavigate\s*\(/
const ROLELESS_DIV_ARIA_LABEL_RE = /<(?:div|li)\b(?![^>]*\brole=)[^>]*\baria-label=/
const SEARCH_CACHE_LATCH_RE =
  /\blet\s+\w*(?:indexReady|searchReady|searchAvailable|searchInitialized|indexedPool|initializedPool|searchPoolKey|indexedDbPath|searchIndexPool)\b|\bfunction\s+resetSearchIndex\w*/
const FINALLY_AWAIT_BEFORE_SET_RE =
  /finally\s*\{[^}]*\bawait\b[^}]*\bset(?:Pending|Busy|Submitting|Loading|Saving|Deleting|Working|Action\w*)\w*\s*\(/i
const HARDCODED_LARGE_LIMIT_RE =
  /(?:\b(?:[A-Z_]*LIMIT|limit|perPage|pageSize|PAGE_SIZE)\s*[:=]\s*(?:[5-9]\d|[1-9]\d{2,})\b|[?&](?:limit|perPage|pageSize)=(?:[5-9]\d|[1-9]\d{2,})\b)/
const PAGE_FIXED_LIMIT_RE =
  /(?:\b(?:(?:DEFAULT|PAGE|LIST|QUERY|ITEMS|FETCH|RESULTS|TOOLS|REQUESTS|ARTICLES|POSTS|COMMENTS|MY_[A-Z]+)_LIMIT|limit|perPage|pageSize|PAGE_SIZE)\s*[:=]\s*['"]?(?:1[0-9]|[2-9]\d|[1-9]\d{2,})['"]?|\.\s*set\s*\(\s*['"](?:limit|perPage|pageSize)['"]\s*,\s*['"]?(?:1[0-9]|[2-9]\d|[1-9]\d{2,})['"]?\s*\)|[?&](?:limit|perPage|pageSize)=(?:1[0-9]|[2-9]\d|[1-9]\d{2,})\b)/
const HANDLER_CATCH_BLOCK_RE = /\bcatch\s*(?:\([^)]*\))?\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g
const STATUS_UPDATE_SQL_RE =
  /\bUPDATE\s+["'`]?\w+["'`]?\s+SET\s+[\s\S]{0,200}?\b["'`]?status["'`]?\s*=\s*(?:\$\d+|\?|['"]\w+['"])[\s\S]{0,200}?\bWHERE\b([^\n;`,)]+)/gi
const STATE_MACHINE_HINT_RE =
  /\b(?:pending|approved|declined|decided_at|decidedAt|cancelled|canceled)\b/
const PLACEHOLDER_README_TITLE_RE = /^#\s+(?:project|my-app)\s*$/i
const PLACEHOLDER_HTML_TITLE_RE = /<title>\s*(?:Project|Molecule App|App)\s*<\/title>/i

/** Result of {@link runStaticQualityChecks}. */
const SCRATCH_GENERATED_FILE_RE = /\.(?:html?|m?c?js|css|json|map|xml|wasm|gz|br)$/i
const SCRATCH_BUILD_DIR_RE =
  /(?:^|\/)(?:dist|build|out|public|_site|assets|coverage|storybook-static)(?:\/|$)/i
const SCRATCH_BENIGN_ROOT_FILES = new Set(['readme.md', '.gitignore', '.gitkeep'])

/**
 * Inspect a project-local `.mol-scratch/` directory non-destructively for generated output
 * or build trees (HTML/JS/CSS/JSON/dist artifacts), ignoring an empty directory or a benign
 * top-level `README.md`. Never touches `.cache/` or deletes any files.
 */
function findScratchGeneratedArtifacts(scratchDir: string): string[] {
  if (!existsSync(scratchDir)) return []
  const found: string[] = []
  const maxEntries = 200
  let visited = 0
  const walk = (absDir: string, relPrefix: string, depth: number): void => {
    if (depth > 6 || visited >= maxEntries) return
    let entries
    try {
      entries = readdirSync(absDir, { withFileTypes: true })
    } catch (_error) {
      return
    }
    for (const entry of entries) {
      if (visited >= maxEntries) return
      visited += 1
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue
        walk(join(absDir, entry.name), rel, depth + 1)
        continue
      }
      if (!entry.isFile()) continue
      if (depth === 0 && SCRATCH_BENIGN_ROOT_FILES.has(entry.name.toLowerCase())) continue
      if (SCRATCH_GENERATED_FILE_RE.test(entry.name) || SCRATCH_BUILD_DIR_RE.test(rel)) {
        found.push(rel)
      }
    }
  }
  walk(scratchDir, '', 0)
  return found.sort()
}

/** Structured diagnostic record emitted by Molecule static quality checks. */
export interface StaticQualityDiagnostic {
  /** Diagnostic origin so callers distinguish platform checks from node_modules lint rules. */
  source: 'molecule-static-quality'
  /** Stable rule identifier (e.g. `query-error-state`, `query-error-retry`, `domain-page-coverage`). */
  ruleId: string
  /** Finding severity. */
  severity: 'error' | 'warning'
  /** Project-relative POSIX file path. */
  file: string
  /** 1-based line number. */
  line: number
  /** Full human- and agent-readable message. */
  message: string
  /** Stable remediation bucket key so distinct remedies under one rule never collapse. */
  remediationKey: string
  /** Query or symbol binding name when applicable. */
  binding?: string
  /** Actionable remediation summary. */
  remedy?: string
  /** Optional path to the static quality log file. */
  logPath?: string
}

export interface StaticQualityResult {
  /** Blocking defects that fail the `lint` check step. */
  errors: string[]
  /** Actionable non-blocking quality warnings reported alongside lint output. */
  warnings: string[]
  /** Structured metadata for self-attributed diagnostics when present. */
  diagnostics?: StaticQualityDiagnostic[]
}

const STATIC_QUALITY_RULE_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /Frontend unit tests cover only|Frontend unit tests only (?:mount scaffold pages|reference \d+ domain)/i,
    'domain-page-coverage',
  ],
  [/Home\.tsx is a primary data-fetching page/i, 'home-page-coverage'],
  [/never mounts a React component/i, 'ui-test-mount'],
  [/without simulating user interactions/i, 'ui-test-interaction'],
  [/return only 401 Unauthorized/i, 'ui-test-401-only'],
  [/API 500\/network failure and Retry recovery/i, 'ui-test-error-recovery'],
  [/without <App \/> \/ RouteAccess \/ AuthGuard/i, 'ui-test-auth-guard'],
  [/HTTP DELETE actions that are never exercised/i, 'ui-test-delete-confirmation'],
  [/mocks its own app\/src\/lib\//i, 'ui-test-mock-lib'],
  [/repeat local createRoot\(\) mount boilerplate/i, 'ui-test-duplicate-mount'],
  [/No frontend unit test files found/i, 'ui-test-missing'],
  [/without clearing the shared @molecule\/app-query cache/i, 'ui-test-query-cache'],
  [/localStorage\.clear\(\)/i, 'ui-test-localstorage-clear'],
  [/Await authClient\.logout\(\)/i, 'ui-test-unawaited-logout'],
  [/Loose HTTP status assertion/i, 'test-loose-status'],
  [/Avoid 'any' in tests/i, 'test-any-type'],
  [/Avoid 'eslint-disable' in tests/i, 'test-eslint-disable'],
  [/Avoid setTimeout sleep loops in tests/i, 'test-settimeout-sleep'],
  [/Do not wrap test suites in if \(isVitest/i, 'test-conditional-vitest'],
  [/contains a NUL byte/i, 'test-nul-byte'],
  [/as unknown as|double-casts/i, 'no-double-cast'],
  [/required peer|peerDependencies|@testing-library\/dom/i, 'missing-required-peer'],
  [/not declared in|undeclared|Imports '[^']+' without declaring it/i, 'undeclared-dependency'],
  [/Hardcoded Tailwind color/i, 'hardcoded-tailwind-color'],
  [/Static query principal/i, 'static-query-principal'],
  [/Do not nest <Button> inside <Link>/i, 'nested-link-button'],
  [/Do not use <Button onClick=\{\(\) => navigate/i, 'button-navigate'],
  [/aria-label on a roleless/i, 'roleless-aria-label'],
  [/non-interactive <span> with cm\.button/i, 'span-button'],
  [/role='tab' on router <Link>/i, 'link-tab-role'],
  [/Unchecked 'as Type'|unsafe type assertion/i, 'unchecked-type-cast'],
  [/Custom stylesheet hardcodes raw RGB\/hex/i, 'css-hardcoded-color'],
  [/bespoke CSS classes outside theme\.css|custom CSS selector/i, 'css-custom-selector'],
  [/Large custom stylesheet/i, 'css-large-stylesheet'],
  [/Split custom stylesheets/i, 'css-split-stylesheets'],
  [/Pagination \/ Previous-page controls are gated/i, 'pagination-empty-gate'],
  [/Hardcoded (?:fixed )?limit\/perPage/i, 'pagination-fixed-limit'],
  [/without Pagination|omits responsive: true|Pagination/i, 'pagination-missing'],
  [/keepPreviousData: true|!query\.isPreviousData/i, 'keep-previous-data'],
  [
    /dangerouslySetInnerHTML|dompurify|sanitize:\s*false|executable DOM HTML injection/i,
    'unsafe-html',
  ],
  [/Search form omits role="search"|accessible search landmarks/i, 'search-landmark'],
  [
    /Do not call setFilters\(\{ q\/search\/query \}\) on every keystroke/i,
    'search-keystroke-filter',
  ],
  [/submits text fields without client-side \.trim\(\) validation/i, 'form-trim-validation'],
  [
    /interactive inputs submitted via <Button type="button" onClick> without <Form>/i,
    'form-submit-wrapper',
  ],
  [/native HTML 'required' without noValidate/i, 'form-novalidate'],
  [/<TagInput>/i, 'tag-input-label'],
  [/repeated.*button.*\.map|\.map\(\).*button/i, 'repeated-map-button'],
  [/catch-all '\*' 404 route|wildcard '\*' 404 fallback route/i, 'missing-404-route'],
  [
    /Header\.tsx mounts \d+ <nav>|Header\.tsx and AppLayout\.tsx render <nav>|custom <nav> alongside <AppHeader>/i,
    'header-duplicate-nav',
  ],
  [/Header\.tsx renders no navigation links/i, 'header-nav-links'],
  [/Header\.tsx navigation links omit aria-current/i, 'header-aria-current'],
  [/Header\.tsx uses native <a href=/i, 'header-raw-anchor'],
  [/Header\.tsx hides primary navigation on mobile/i, 'header-mobile-nav'],
  [/duplicates auth links/i, 'header-duplicate-auth-links'],
  [/themeToggle=\{null\}/i, 'theme-toggle'],
  [/types\/contracts\.ts is unused/i, 'api-contracts-unused'],
  [/shadows the shared app\/src\/types\/api\.d\.ts/i, 'api-contracts-shadow'],
  [
    /never imports shared API contracts|ignore api\/src\/types\/contracts\.ts/i,
    'api-contracts-not-imported',
  ],
  [/Fat API handler|Fat service file/i, 'api-handler-fat'],
  [/without rate limiting|Do not call @molecule\/api-rate-limit/i, 'api-handler-rate-limit'],
  [/exposes PUT\/PATCH item editing/i, 'api-handler-update-unwired'],
  [
    /exposes DELETE.*no file in app\/src\/|API handler .* exposes DELETE/i,
    'api-handler-delete-unwired',
  ],
  [/No API unit\/integration test files found/i, 'api-test-missing'],
  [/bare express\(\) app/i, 'api-test-bare-express'],
  [/POST \/api\/users\/log-in/i, 'api-test-login'],
  [/only cover happy paths/i, 'api-test-negative-status'],
  [/never assert 401 Unauthorized/i, 'api-test-401'],
  [/never assert 400 Bad Request/i, 'api-test-400'],
  [/never assert 403 Forbidden/i, 'api-test-403'],
  [/logout-revocation|token revocation/i, 'logout-revocation'],
  [/DELETE endpoints that are never exercised/i, 'api-test-delete'],
  [/PUT\/PATCH update endpoints that are never exercised/i, 'api-test-update'],
  [/closeDefaultPool\(\)|restart persistence/i, 'api-test-restart-persistence'],
  [/shares one beforeAll\(\) database\/server/i, 'api-test-shared-beforeall'],
  [/hardcodes a live dev server URL/i, 'api-test-live-url'],
  [/reads gitignored \.env directly/i, 'api-test-env-file'],
  [/SQLite-only function/i, 'sql-sqlite-only'],
  [/SQL LIKE query/i, 'sql-like-escape'],
  [
    /Do not call deleteIndex\(\)|silently swallow @molecule\/api-search|Unindexed multi-column LOWER/i,
    'sql-search-index',
  ],
  [/search.*latch|resetSearchIndex/i, 'sql-search-latch'],
  [/N\+1/i, 'sql-n-plus-one'],
  [/without enforcing ownerId/i, 'sql-owner-scope'],
  [/Duplicate migration timestamp/i, 'sql-migration-timestamp'],
  [/SQLite-only CREATE TRIGGER/i, 'sql-migration-trigger'],
  [/REFERENCES "users"\("id"\)|referencing users\(id\) is declared TEXT/i, 'sql-migration-user-fk'],
  [/seed INSERT INTO/i, 'sql-migration-seed-insert'],
  [/Migration drops table/i, 'sql-migration-drop-orphan'],
  [/Unique partial index on/i, 'sql-migration-unique-status'],
  [/\.partial\(\).*\.default\(/i, 'zod-partial-default'],
  [/Awaiting inside finally/i, 'finally-await-state-reset'],
  [/untouched '# project' template title/i, 'readme-placeholder'],
  [/README\.md omits production build/i, 'readme-production-docs'],
  [/README\.md documents sandbox-only port 5173/i, 'readme-port-5173'],
  [/README\.md claims runtime PostgreSQL/i, 'readme-db-mismatch'],
  [/README\.md refers to gitignored api\/\.env/i, 'readme-env-file'],
  [/README\.md leaks internal sandbox jargon/i, 'readme-sandbox-jargon'],
  [/README\.md omits required production environment variables/i, 'readme-prod-env'],
  [
    /README\.md mentions VITE_POSTHOG_KEY|README\.md documents `app\/content\/`/i,
    'readme-stale-env',
  ],
  [/README\.md documents 'npm run/i, 'readme-missing-script'],
  [/Duplicate README section/i, 'readme-duplicate-section'],
  [/app\/index\.html still has placeholder/i, 'html-placeholder-title'],
  [/Root package\.json still has placeholder name/i, 'package-placeholder-name'],
  [/\.mol-scratch\/ contains generated/i, 'scratch-generated-artifacts'],
  [/Exported repository function/i, 'unused-repository-export'],
  [/api\/\.env\.example sets NODE_ENV=production/i, 'env-example-prod-blank-keys'],
  [
    /Unused @molecule\/\* package\(s\)|never imported in this workspace/i,
    'unused-molecule-package',
  ],
  [/Provider bond .* is installed for/i, 'unwired-provider-bond'],
  [/Core package .* is installed without a provider bond/i, 'missing-provider-bond'],
]

function normalizeStaticRemediationKey(ruleId: string, text: string): string {
  const normalized = text
    .toLowerCase()
    .replace(/\b\d+\b/g, 'n')
    .replace(/\s+/g, ' ')
    .trim()
  const digest = createHash('sha256').update(`${ruleId}\0${normalized}`).digest('hex').slice(0, 10)
  return `${ruleId}:${digest}`
}

/**
 * Strip any legacy `Molecule static quality [rule]:` wrapper and resolve a stable
 * `(ruleId, remediationKey)` pair for every static quality diagnostic. Never returns generic `lint`.
 */
export function classifyStaticQualityRule(
  rawMessage: string,
  explicit?: { ruleId?: string; remediationKey?: string; binding?: string; remedy?: string },
): { ruleId: string; remediationKey: string; cleanMessage: string } {
  const sanitized = rawMessage.replace(/\u2014/g, ': ').trim()
  const prefixMatch = /^Molecule static quality \[([A-Za-z0-9_@/-]+)\]:\s*(.+)$/.exec(sanitized)
  const cleanMessage = prefixMatch ? prefixMatch[2]!.trim() : sanitized
  let ruleId = explicit?.ruleId?.trim() || prefixMatch?.[1]?.trim() || ''
  if (!ruleId) {
    const inlineRule = /\(rule:\s*([A-Za-z0-9_@/-]+)/.exec(cleanMessage)
    if (inlineRule?.[1]) ruleId = inlineRule[1]
  }
  if (!ruleId) {
    for (const [pattern, id] of STATIC_QUALITY_RULE_PATTERNS) {
      if (pattern.test(cleanMessage)) {
        ruleId = id
        break
      }
    }
  }
  if (!ruleId || ruleId === 'lint') {
    const fallbackHash = createHash('sha256')
      .update(
        cleanMessage
          .toLowerCase()
          .replace(/\b\d+\b/g, 'n')
          .replace(/\s+/g, ' ')
          .trim(),
      )
      .digest('hex')
      .slice(0, 8)
    ruleId = `static-quality-${fallbackHash}`
  }
  const remediationKey =
    explicit?.remediationKey?.trim() ||
    (explicit?.binding ? `${ruleId}:${explicit.binding}` : '') ||
    normalizeStaticRemediationKey(ruleId, explicit?.remedy ?? cleanMessage)
  return { ruleId, remediationKey, cleanMessage }
}

interface QueryErrorFinding {
  ruleId: 'query-error-state' | 'query-error-retry'
  line: number
  binding: string
  remedy: string
  remediationKey: string
  message: string
}

interface QueryErrorAnalysisResult {
  findings: QueryErrorFinding[]
  hasQueryContentMissingHandling: boolean
}

interface QueryBindingRecord {
  call: ts.CallExpression
  ownerFn: ts.Node
  line: number
  displayName: string
  primaryObjectName: string | null
  primaryStatusName: string | null
  primaryRefetchName: string | null
  objectBindingPositions: Set<number>
  propAccessOrigin: { propsPos: number; propName: string } | null
  statusBindingPositions: Set<number>
  errorBindingPositions: Set<number>
  isErrorBindingPositions: Set<number>
  refetchBindingPositions: Set<number>
  derivedErrorFlagPositions: Set<number>
  derivedNonErrorFlagPositions: Set<number>
  retryHelperPositions: Set<number>
  hasErrorUi: boolean
  hasRetryInErrorUi: boolean
}

const CORE_QUERY_PACKAGE_RE =
  /^(?:@molecule\/app-(?:query(?:-[\w-]+)?|react)|@tanstack\/react-query|react-query)(?:\/.*)?$/
const UI_KIT_PACKAGE_RE = /^@molecule\/app-ui-react(?:\/.*)?$/
const RESOURCE_MODULE_IMPORT_RE = /(?:^|\/)resources(?:\/|$)/
const RESOURCE_RUNTIME_IMPORT_RE = /(?:^|\/)_runtime(?:\.[cm]?[jt]sx?)?$/
const NON_CALLBACK_JSX_ATTRS = new Set([
  'message',
  'detail',
  'title',
  'label',
  'className',
  'id',
  'key',
  'testId',
  'retryLabel',
  'retryMolId',
])
const NON_CALLBACK_CALLEES = new Set(['String', 'Boolean', 'Number'])
const FORM_CONTROL_TAGS = new Set([
  'Input',
  'Textarea',
  'Select',
  'FloatingInput',
  'input',
  'textarea',
  'select',
])
const NON_QUERY_LOCAL_HOOKS = new Set([
  'useState',
  'useEffect',
  'useLayoutEffect',
  'useMemo',
  'useCallback',
  'useRef',
  'useContext',
  'useReducer',
  'useId',
  'useTransition',
  'useDeferredValue',
  'useSyncExternalStore',
  'useImperativeHandle',
  'useDebugValue',
  'useAuth',
  'useTheme',
  'useTranslation',
  'useRouter',
  'useNavigate',
  'useParams',
  'useSearchParams',
  'useLocation',
  'useMatch',
  'useRoutes',
  'useListRoute',
  'useForm',
  'useOptimisticValue',
  'useHttpClient',
  'usePrefetch',
  'useResourceViewer',
  'useToast',
  'useModal',
  'useDebounce',
  'useLocalStorage',
])

function resolveQueryLexicalBindingPos(refNode: ts.Node, identName: string): number | null {
  let current: ts.Node | undefined = refNode
  while (current) {
    if (
      ts.isBlock(current) ||
      ts.isSourceFile(current) ||
      ts.isCaseClause(current) ||
      ts.isDefaultClause(current)
    ) {
      for (const stmt of current.statements) {
        if (ts.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            for (const bound of bindingNamesInPattern(decl.name)) {
              if (bound.name === identName) return bound.pos
            }
          }
        } else if (ts.isFunctionDeclaration(stmt) && stmt.name?.text === identName) {
          return stmt.name.pos
        } else if (ts.isClassDeclaration(stmt) && stmt.name?.text === identName) {
          return stmt.name.pos
        } else if (ts.isImportDeclaration(stmt) && stmt.importClause) {
          if (stmt.importClause.name?.text === identName) return stmt.importClause.name.pos
          const nb = stmt.importClause.namedBindings
          if (nb && ts.isNamespaceImport(nb) && nb.name.text === identName) return nb.name.pos
          if (nb && ts.isNamedImports(nb)) {
            for (const spec of nb.elements) {
              if (spec.name.text === identName) return spec.name.pos
            }
          }
        }
      }
    } else if (ts.isCatchClause(current) && current.variableDeclaration) {
      for (const bound of bindingNamesInPattern(current.variableDeclaration.name)) {
        if (bound.name === identName) return bound.pos
      }
    } else if (
      (ts.isForStatement(current) ||
        ts.isForInStatement(current) ||
        ts.isForOfStatement(current)) &&
      current.initializer &&
      ts.isVariableDeclarationList(current.initializer)
    ) {
      for (const decl of current.initializer.declarations) {
        for (const bound of bindingNamesInPattern(decl.name)) {
          if (bound.name === identName) return bound.pos
        }
      }
    } else if (
      ts.isFunctionDeclaration(current) ||
      ts.isFunctionExpression(current) ||
      ts.isArrowFunction(current) ||
      ts.isMethodDeclaration(current)
    ) {
      for (const param of current.parameters) {
        for (const bound of bindingNamesInPattern(param.name)) {
          if (bound.name === identName) return bound.pos
        }
      }
      if (ts.isFunctionExpression(current) && current.name?.text === identName) {
        return current.name.pos
      }
    }
    current = current.parent
  }
  return null
}

function buildDeclByPosMap(
  rootNode: ts.Node,
): Map<number, ts.FunctionDeclaration | ts.VariableDeclaration> {
  const decls = new Map<number, ts.FunctionDeclaration | ts.VariableDeclaration>()
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionDeclaration(node) && node.name) {
      decls.set(node.name.pos, node)
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      decls.set(node.name.pos, node)
    }
    ts.forEachChild(node, visit)
  }
  visit(rootNode)
  return decls
}

function resolveLocalModulePath(
  fromFile: string,
  specifier: string,
  srcDir: string,
): string | null {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) return null
  const stripped = specifier.replace(/\.[cm]?[jt]sx?$/, '')
  const base = resolve(dirname(fromFile), stripped)
  const resolvedSrc = resolve(srcDir)
  if (
    base !== resolvedSrc &&
    !base.startsWith(`${resolvedSrc}/`) &&
    !base.startsWith(`${resolvedSrc}\\`)
  ) {
    return null
  }
  const candidates = [
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
    join(base, 'index.js'),
    join(base, 'index.jsx'),
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

interface ExportedQueryFileInfo {
  queryHooks: Set<string>
  queryContentExports: Set<string>
  loadErrorBannerExports: Set<string>
}

function inspectExportedQueryInfo(
  targetFile: string,
  srcDir: string,
  cache: Map<string, ExportedQueryFileInfo>,
  depth = 0,
): ExportedQueryFileInfo {
  const cached = cache.get(targetFile)
  if (cached) return cached
  const empty: ExportedQueryFileInfo = {
    queryHooks: new Set(),
    queryContentExports: new Set(),
    loadErrorBannerExports: new Set(),
  }
  if (depth > 2) return empty
  cache.set(targetFile, empty)
  let raw: string
  try {
    raw = readFileSync(targetFile, 'utf8')
  } catch (_error) {
    // Unreadable relative import target: treat as exporting no query hooks.
    return empty
  }
  const sf = parseTsxSourceFile(targetFile, raw)
  const localHooks = new Set<string>()
  const localNamespaces = new Map<string, 'core' | 'resource'>()
  const localQueryContent = new Set<string>()
  const localLoadErrorBanner = new Set<string>()
  for (const stmt of sf.statements) {
    if (
      ts.isImportDeclaration(stmt) &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      stmt.importClause
    ) {
      const spec = stmt.moduleSpecifier.text
      const nb = stmt.importClause.namedBindings
      if (CORE_QUERY_PACKAGE_RE.test(spec)) {
        if (nb && ts.isNamespaceImport(nb)) localNamespaces.set(nb.name.text, 'core')
        if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            const imported = el.propertyName ? el.propertyName.text : el.name.text
            if (imported === 'useQuery' || imported === 'useListQuery') localHooks.add(el.name.text)
            if (imported === 'QueryContent') localQueryContent.add(el.name.text)
          }
        }
      } else if (UI_KIT_PACKAGE_RE.test(spec)) {
        if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            const imported = el.propertyName ? el.propertyName.text : el.name.text
            if (imported === 'LoadErrorBanner') localLoadErrorBanner.add(el.name.text)
          }
        }
      } else if (RESOURCE_MODULE_IMPORT_RE.test(spec) && !RESOURCE_RUNTIME_IMPORT_RE.test(spec)) {
        if (nb && ts.isNamespaceImport(nb)) localNamespaces.set(nb.name.text, 'resource')
        if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            const imported = el.propertyName ? el.propertyName.text : el.name.text
            if (/^use[A-Z]/.test(imported) && imported !== 'useResourceViewer') {
              localHooks.add(el.name.text)
            }
          }
        }
      } else if (spec.startsWith('./') || spec.startsWith('../')) {
        const resolved = resolveLocalModulePath(targetFile, spec, srcDir)
        if (resolved && nb && ts.isNamedImports(nb)) {
          const child = inspectExportedQueryInfo(resolved, srcDir, cache, depth + 1)
          for (const el of nb.elements) {
            const imported = el.propertyName ? el.propertyName.text : el.name.text
            if (child.queryHooks.has(imported)) localHooks.add(el.name.text)
            if (child.queryContentExports.has(imported)) localQueryContent.add(el.name.text)
            if (child.loadErrorBannerExports.has(imported)) localLoadErrorBanner.add(el.name.text)
          }
        }
      }
    } else if (
      ts.isExportDeclaration(stmt) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      const spec = stmt.moduleSpecifier.text
      const isCore = CORE_QUERY_PACKAGE_RE.test(spec)
      const isUiKit = UI_KIT_PACKAGE_RE.test(spec)
      const isRes = RESOURCE_MODULE_IMPORT_RE.test(spec) && !RESOURCE_RUNTIME_IMPORT_RE.test(spec)
      const resolved =
        !isCore && !isUiKit && !isRes ? resolveLocalModulePath(targetFile, spec, srcDir) : null
      const child = resolved ? inspectExportedQueryInfo(resolved, srcDir, cache, depth + 1) : null
      if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
        for (const el of stmt.exportClause.elements) {
          const orig = el.propertyName ? el.propertyName.text : el.name.text
          const exported = el.name.text
          if (
            (isCore && (orig === 'useQuery' || orig === 'useListQuery')) ||
            (isRes && /^use[A-Z]/.test(orig) && orig !== 'useResourceViewer') ||
            child?.queryHooks.has(orig)
          ) {
            empty.queryHooks.add(exported)
          }
          if ((isCore && orig === 'QueryContent') || child?.queryContentExports.has(orig)) {
            empty.queryContentExports.add(exported)
          }
          if ((isUiKit && orig === 'LoadErrorBanner') || child?.loadErrorBannerExports.has(orig)) {
            empty.loadErrorBannerExports.add(exported)
          }
        }
      } else if (!stmt.exportClause && child) {
        for (const h of child.queryHooks) empty.queryHooks.add(h)
        for (const qc of child.queryContentExports) empty.queryContentExports.add(qc)
        for (const lb of child.loadErrorBannerExports) empty.loadErrorBannerExports.add(lb)
      }
    }
  }
  const bodyReturnsQueryCall = (node: ts.Node): boolean => {
    let found = false
    const walk = (n: ts.Node): void => {
      if (found) return
      if (ts.isCallExpression(n)) {
        const callee = unwrapParens(n.expression)
        if (ts.isIdentifier(callee)) {
          if (
            callee.text === 'useQuery' ||
            callee.text === 'useListQuery' ||
            localHooks.has(callee.text)
          ) {
            found = true
            return
          }
        } else if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)) {
          const nsKind = localNamespaces.get(callee.expression.text)
          if (
            (nsKind === 'core' &&
              (callee.name.text === 'useQuery' || callee.name.text === 'useListQuery')) ||
            (nsKind === 'resource' &&
              /^use[A-Z]/.test(callee.name.text) &&
              callee.name.text !== 'useResourceViewer')
          ) {
            found = true
            return
          }
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(node)
    return found
  }
  const hasExportModifier = (node: ts.HasModifiers): boolean =>
    Boolean(ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name && hasExportModifier(stmt)) {
      if (/^use[A-Z]/.test(stmt.name.text) && !NON_QUERY_LOCAL_HOOKS.has(stmt.name.text)) {
        if (stmt.body && bodyReturnsQueryCall(stmt.body)) empty.queryHooks.add(stmt.name.text)
      }
    } else if (ts.isVariableStatement(stmt) && hasExportModifier(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
        const init = unwrapParens(decl.initializer)
        if (/^use[A-Z]/.test(decl.name.text) && !NON_QUERY_LOCAL_HOOKS.has(decl.name.text)) {
          if (
            (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) &&
            bodyReturnsQueryCall(init.body)
          ) {
            empty.queryHooks.add(decl.name.text)
          }
        } else if (ts.isIdentifier(init) && localQueryContent.has(init.text)) {
          empty.queryContentExports.add(decl.name.text)
        } else if (ts.isIdentifier(init) && localLoadErrorBanner.has(init.text)) {
          empty.loadErrorBannerExports.add(decl.name.text)
        }
      }
    } else if (
      ts.isExportDeclaration(stmt) &&
      !stmt.moduleSpecifier &&
      stmt.exportClause &&
      ts.isNamedExports(stmt.exportClause)
    ) {
      for (const el of stmt.exportClause.elements) {
        const orig = el.propertyName ? el.propertyName.text : el.name.text
        if (localHooks.has(orig)) empty.queryHooks.add(el.name.text)
        if (localQueryContent.has(orig)) empty.queryContentExports.add(el.name.text)
        if (localLoadErrorBanner.has(orig)) empty.loadErrorBannerExports.add(el.name.text)
      }
    }
  }
  return empty
}

function getBindingPropName(el: ts.BindingElement): string | null {
  if (el.propertyName) {
    if (ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName)) {
      return el.propertyName.text
    }
    return null
  }
  return ts.isIdentifier(el.name) ? el.name.text : null
}

function enclosingFunctionForQuery(node: ts.Node): ts.Node {
  let cur: ts.Node | undefined = node.parent
  while (cur) {
    if (
      ts.isFunctionDeclaration(cur) ||
      ts.isFunctionExpression(cur) ||
      ts.isArrowFunction(cur) ||
      ts.isMethodDeclaration(cur)
    ) {
      return cur
    }
    cur = cur.parent
  }
  return node.getSourceFile()
}

function isPropertyOrDeclName(ident: ts.Identifier): boolean {
  const parent = ident.parent
  if (!parent) return false
  if (ts.isPropertyAccessExpression(parent) && parent.name === ident) return true
  if (ts.isPropertyAssignment(parent) && parent.name === ident) return true
  if (ts.isBindingElement(parent) && (parent.propertyName === ident || parent.name === ident))
    return true
  if (ts.isVariableDeclaration(parent) && parent.name === ident) return true
  if (ts.isParameter(parent) && parent.name === ident) return true
  if (
    (ts.isFunctionDeclaration(parent) || ts.isFunctionExpression(parent)) &&
    parent.name === ident
  )
    return true
  if (ts.isImportSpecifier(parent) || ts.isImportClause(parent) || ts.isNamespaceImport(parent))
    return true
  if (ts.isJsxAttribute(parent) && parent.name === ident) return true
  return false
}

function isConsoleCallArg(node: ts.Node): boolean {
  let cur: ts.Node | undefined = node.parent
  while (cur) {
    if (ts.isCallExpression(cur)) {
      const callee = unwrapParens(cur.expression)
      if (
        ts.isPropertyAccessExpression(callee) &&
        ts.isIdentifier(callee.expression) &&
        callee.expression.text === 'console'
      ) {
        return true
      }
      return false
    }
    if (ts.isJsxAttribute(cur) || ts.isFunctionLike(cur)) return false
    cur = cur.parent
  }
  return false
}

function isCallableOrCallbackPosition(
  node: ts.Expression,
  isLoadErrorBannerOpening?: (opening: ts.JsxOpeningElement | ts.JsxSelfClosingElement) => boolean,
): boolean {
  if (isConsoleCallArg(node)) return false
  let cur: ts.Node = node
  while (
    cur.parent &&
    (ts.isParenthesizedExpression(cur.parent) ||
      ts.isAsExpression(cur.parent) ||
      ts.isSatisfiesExpression(cur.parent) ||
      ts.isNonNullExpression(cur.parent))
  ) {
    cur = cur.parent
  }
  const parent = cur.parent
  if (!parent) return false
  if (ts.isCallExpression(parent) && parent.expression === cur) return true
  if (
    ts.isPropertyAccessExpression(parent) &&
    parent.expression === cur &&
    parent.name.text === 'bind' &&
    parent.parent &&
    ts.isCallExpression(parent.parent) &&
    parent.parent.expression === parent
  ) {
    return true
  }
  if (ts.isJsxExpression(parent) && parent.parent && ts.isJsxAttribute(parent.parent)) {
    const attrName = ts.isIdentifier(parent.parent.name)
      ? parent.parent.name.text
      : `${parent.parent.name.namespace.text}:${parent.parent.name.name.text}`
    const attrs = parent.parent.parent
    const opening =
      attrs &&
      ts.isJsxAttributes(attrs) &&
      (ts.isJsxOpeningElement(attrs.parent) || ts.isJsxSelfClosingElement(attrs.parent))
        ? attrs.parent
        : null
    if (opening && isLoadErrorBannerOpening?.(opening)) {
      return attrName === 'onRetry'
    }
    if (
      NON_CALLBACK_JSX_ATTRS.has(attrName) ||
      attrName.startsWith('aria-') ||
      attrName.startsWith('data-')
    ) {
      return false
    }
    return true
  }
  if (ts.isCallExpression(parent) && parent.arguments.some((a) => a === cur)) {
    const callee = unwrapParens(parent.expression)
    if (ts.isIdentifier(callee) && NON_CALLBACK_CALLEES.has(callee.text)) return false
    if (
      ts.isPropertyAccessExpression(callee) &&
      ts.isIdentifier(callee.expression) &&
      callee.expression.text === 'JSON' &&
      callee.name.text === 'stringify'
    ) {
      return false
    }
    return true
  }
  if (ts.isPropertyAssignment(parent) && parent.initializer === cur) return true
  if (ts.isShorthandPropertyAssignment(parent) && parent.name === cur) return true
  if (ts.isConditionalExpression(parent) && (parent.whenTrue === cur || parent.whenFalse === cur)) {
    return isCallableOrCallbackPosition(parent, isLoadErrorBannerOpening)
  }
  if (ts.isBinaryExpression(parent) && (parent.left === cur || parent.right === cur)) {
    return isCallableOrCallbackPosition(parent, isLoadErrorBannerOpening)
  }
  if (ts.isArrowFunction(parent) && parent.body === cur) return true
  if (ts.isReturnStatement(parent) && parent.expression === cur) return true
  return false
}

function isJsxBooleanPropActive(attr: ts.JsxAttribute | undefined): boolean {
  if (!attr) return false
  if (!attr.initializer) return true
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    const expr = unwrapParens(attr.initializer.expression)
    if (
      expr.kind === ts.SyntaxKind.FalseKeyword ||
      expr.kind === ts.SyntaxKind.NullKeyword ||
      expr.kind === ts.SyntaxKind.UndefinedKeyword ||
      (ts.isIdentifier(expr) && expr.text === 'undefined')
    ) {
      return false
    }
    return true
  }
  return false
}

/**
 * Inspect each `<Form>` / `<form>` JSX element individually so JS-validated forms with
 * HTML `required` controls must pass active `noValidate` (rejecting `noValidate={false}`
 * and multi-form files where only one form has `noValidate`), while preserving native HTML
 * forms (`action`/`method` with neither `onFormSubmit` nor `onSubmit`).
 */
function findJsValidatedFormMissingNoValidateLine(sf: ts.SourceFile): number | null {
  let hitLine: number | null = null
  const isFormTag = (tagName: ts.JsxTagNameExpression): boolean => {
    const tag = jsxTagNameText(tagName)
    return tag === 'Form' || tag === 'form' || Boolean(tag?.endsWith('.Form'))
  }
  const isControlTag = (tagName: ts.JsxTagNameExpression): boolean => {
    const tag = jsxTagNameText(tagName)
    if (!tag) return false
    const leaf = tag.includes('.') ? tag.slice(tag.lastIndexOf('.') + 1) : tag
    return FORM_CONTROL_TAGS.has(leaf)
  }
  const findActiveRequiredControlLine = (node: ts.Node, isRootForm: boolean): number | null => {
    if (!isRootForm && ts.isJsxElement(node) && isFormTag(node.openingElement.tagName)) {
      return null
    }
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      if (isControlTag(node.tagName)) {
        const reqAttr = findJsxAttribute(node.attributes, 'required')
        if (isJsxBooleanPropActive(reqAttr)) {
          return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        }
      }
    }
    let found: number | null = null
    ts.forEachChild(node, (child) => {
      if (found !== null) return
      found = findActiveRequiredControlLine(child, false)
    })
    return found
  }
  const walk = (node: ts.Node): void => {
    if (hitLine !== null) return
    if (ts.isJsxElement(node) && isFormTag(node.openingElement.tagName)) {
      const attrs = node.openingElement.attributes
      const hasJsSubmit = Boolean(
        findJsxAttribute(attrs, 'onFormSubmit') || findJsxAttribute(attrs, 'onSubmit'),
      )
      const hasActiveNoValidate = isJsxBooleanPropActive(findJsxAttribute(attrs, 'noValidate'))
      if (hasJsSubmit && !hasActiveNoValidate) {
        const reqLine = findActiveRequiredControlLine(node, true)
        if (reqLine !== null) {
          hitLine = reqLine
          return
        }
      }
    }
    ts.forEachChild(node, walk)
  }
  walk(sf)
  return hitLine
}

function isStringLiteralText(expr: ts.Expression, expected: string): boolean {
  const u = unwrapParens(expr)
  return (ts.isStringLiteral(u) || ts.isNoSubstitutionTemplateLiteral(u)) && u.text === expected
}

function isNullishLiteral(expr: ts.Expression): boolean {
  const u = unwrapParens(expr)
  return (
    u.kind === ts.SyntaxKind.NullKeyword ||
    u.kind === ts.SyntaxKind.UndefinedKeyword ||
    (ts.isIdentifier(u) && u.text === 'undefined')
  )
}

function statementAlwaysExits(stmt: ts.Statement): boolean {
  if (ts.isReturnStatement(stmt) || ts.isThrowStatement(stmt)) return true
  if (ts.isBlock(stmt)) {
    return stmt.statements.some((s) => statementAlwaysExits(s))
  }
  if (ts.isIfStatement(stmt) && stmt.elseStatement) {
    return statementAlwaysExits(stmt.thenStatement) && statementAlwaysExits(stmt.elseStatement)
  }
  return false
}

function analyzeQueryErrorHandling(
  file: string,
  rel: string,
  raw: string,
  srcDir: string,
  localModuleCache: Map<string, ExportedQueryFileInfo>,
): QueryErrorAnalysisResult {
  if (!/\buse[A-Z]/.test(raw)) {
    return { findings: [], hasQueryContentMissingHandling: false }
  }
  const sf = parseTsxSourceFile(file, raw)
  const declByPos = buildDeclByPosMap(sf)
  const queryHookDeclPositions = new Set<number>()
  const coreQueryNamespacePositions = new Set<number>()
  const resourceNamespacePositions = new Set<number>()
  const queryContentDeclPositions = new Set<number>()
  const queryContentNamespacePositions = new Set<number>()
  const loadErrorBannerDeclPositions = new Set<number>()
  const loadErrorBannerNamespacePositions = new Set<number>()

  for (const stmt of sf.statements) {
    if (
      !ts.isImportDeclaration(stmt) ||
      !ts.isStringLiteral(stmt.moduleSpecifier) ||
      !stmt.importClause
    ) {
      continue
    }
    const spec = stmt.moduleSpecifier.text
    const nb = stmt.importClause.namedBindings
    if (CORE_QUERY_PACKAGE_RE.test(spec)) {
      if (nb && ts.isNamespaceImport(nb)) {
        coreQueryNamespacePositions.add(nb.name.pos)
        queryContentNamespacePositions.add(nb.name.pos)
      }
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          const imported = el.propertyName ? el.propertyName.text : el.name.text
          if (imported === 'useQuery' || imported === 'useListQuery') {
            queryHookDeclPositions.add(el.name.pos)
          } else if (imported === 'QueryContent') {
            queryContentDeclPositions.add(el.name.pos)
          }
        }
      }
    } else if (UI_KIT_PACKAGE_RE.test(spec)) {
      if (nb && ts.isNamespaceImport(nb)) {
        loadErrorBannerNamespacePositions.add(nb.name.pos)
      }
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          const imported = el.propertyName ? el.propertyName.text : el.name.text
          if (imported === 'LoadErrorBanner') {
            loadErrorBannerDeclPositions.add(el.name.pos)
          }
        }
      }
    } else if (RESOURCE_MODULE_IMPORT_RE.test(spec) && !RESOURCE_RUNTIME_IMPORT_RE.test(spec)) {
      if (nb && ts.isNamespaceImport(nb)) {
        resourceNamespacePositions.add(nb.name.pos)
      }
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          const imported = el.propertyName ? el.propertyName.text : el.name.text
          if (/^use[A-Z]/.test(imported) && imported !== 'useResourceViewer') {
            queryHookDeclPositions.add(el.name.pos)
          }
        }
      }
    } else if (spec.startsWith('./') || spec.startsWith('../')) {
      const resolved = resolveLocalModulePath(file, spec, srcDir)
      if (resolved && nb && ts.isNamedImports(nb)) {
        const info = inspectExportedQueryInfo(resolved, srcDir, localModuleCache, 0)
        for (const el of nb.elements) {
          const imported = el.propertyName ? el.propertyName.text : el.name.text
          if (info.queryHooks.has(imported)) queryHookDeclPositions.add(el.name.pos)
          if (info.queryContentExports.has(imported)) queryContentDeclPositions.add(el.name.pos)
          if (info.loadErrorBannerExports.has(imported))
            loadErrorBannerDeclPositions.add(el.name.pos)
        }
      }
    }
  }

  const isQueryHookCall = (call: ts.CallExpression): boolean => {
    const callee = unwrapParens(call.expression)
    if (ts.isIdentifier(callee)) {
      const declPos = resolveQueryLexicalBindingPos(callee, callee.text)
      if (declPos !== null) return queryHookDeclPositions.has(declPos)
      return callee.text === 'useQuery' || callee.text === 'useListQuery'
    }
    if (ts.isPropertyAccessExpression(callee)) {
      const obj = unwrapParens(callee.expression)
      if (ts.isIdentifier(obj)) {
        const objPos = resolveQueryLexicalBindingPos(obj, obj.text)
        if (objPos !== null) {
          if (coreQueryNamespacePositions.has(objPos)) {
            return callee.name.text === 'useQuery' || callee.name.text === 'useListQuery'
          }
          if (resourceNamespacePositions.has(objPos)) {
            return /^use[A-Z]/.test(callee.name.text) && callee.name.text !== 'useResourceViewer'
          }
        }
      }
    }
    return false
  }

  // Detect same-file custom `use*` hook wrappers that directly return a query result.
  const customHookFnNodes = new Set<ts.Node>()
  const fnReturnsQuery = (fn: ts.FunctionLikeDeclaration): boolean => {
    const returnedVars = new Set<number>()
    let returnsQuery = false
    const checkReturnExpr = (expr: ts.Expression): void => {
      const u = unwrapParens(expr)
      if (ts.isCallExpression(u) && isQueryHookCall(u)) {
        returnsQuery = true
        return
      }
      if (ts.isIdentifier(u)) {
        const pos = resolveQueryLexicalBindingPos(u, u.text)
        if (pos !== null && returnedVars.has(pos)) returnsQuery = true
      } else if (ts.isObjectLiteralExpression(u)) {
        for (const prop of u.properties) {
          if (ts.isSpreadAssignment(prop)) {
            const sp = unwrapParens(prop.expression)
            if (ts.isIdentifier(sp)) {
              const pos = resolveQueryLexicalBindingPos(sp, sp.text)
              if (pos !== null && returnedVars.has(pos)) returnsQuery = true
            }
          }
        }
      }
    }
    if (fn.body && !ts.isBlock(fn.body)) {
      checkReturnExpr(fn.body)
      return returnsQuery
    }
    if (!fn.body) return false
    const walk = (n: ts.Node): void => {
      if (returnsQuery) return
      if (n !== fn && ts.isFunctionLike(n)) return
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
        const init = unwrapParens(n.initializer)
        if (ts.isCallExpression(init) && isQueryHookCall(init)) returnedVars.add(n.name.pos)
      } else if (ts.isReturnStatement(n) && n.expression) {
        checkReturnExpr(n.expression)
      }
      ts.forEachChild(n, walk)
    }
    walk(fn.body)
    return returnsQuery
  }

  for (let pass = 0; pass < 3; pass++) {
    let added = false
    for (const stmt of sf.statements) {
      if (ts.isFunctionDeclaration(stmt) && stmt.name && /^use[A-Z]/.test(stmt.name.text)) {
        if (!customHookFnNodes.has(stmt) && fnReturnsQuery(stmt)) {
          customHookFnNodes.add(stmt)
          queryHookDeclPositions.add(stmt.name.pos)
          added = true
        }
      } else if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (
            !ts.isIdentifier(decl.name) ||
            !decl.initializer ||
            !/^use[A-Z]/.test(decl.name.text)
          ) {
            continue
          }
          const init = unwrapParens(decl.initializer)
          if (
            (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) &&
            !customHookFnNodes.has(init) &&
            fnReturnsQuery(init)
          ) {
            customHookFnNodes.add(init)
            queryHookDeclPositions.add(decl.name.pos)
            added = true
          }
        }
      }
    }
    if (!added) break
  }

  const queriesByOwner = new Map<ts.Node, QueryBindingRecord[]>()
  const calleeLabel = (call: ts.CallExpression): string => {
    const c = unwrapParens(call.expression)
    if (ts.isIdentifier(c)) return c.text
    if (ts.isPropertyAccessExpression(c)) return c.name.text
    return 'useQuery'
  }

  const collectCalls = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && isQueryHookCall(node)) {
      const ownerFn = enclosingFunctionForQuery(node)
      if (!customHookFnNodes.has(ownerFn)) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        const rec: QueryBindingRecord = {
          call: node,
          ownerFn,
          line,
          displayName: `${calleeLabel(node)}()`,
          primaryObjectName: null,
          primaryStatusName: null,
          primaryRefetchName: null,
          objectBindingPositions: new Set(),
          propAccessOrigin: null,
          statusBindingPositions: new Set(),
          errorBindingPositions: new Set(),
          isErrorBindingPositions: new Set(),
          refetchBindingPositions: new Set(),
          derivedErrorFlagPositions: new Set(),
          derivedNonErrorFlagPositions: new Set(),
          retryHelperPositions: new Set(),
          hasErrorUi: false,
          hasRetryInErrorUi: false,
        }
        let p: ts.Node = node
        while (
          p.parent &&
          (ts.isParenthesizedExpression(p.parent) ||
            ts.isAsExpression(p.parent) ||
            ts.isSatisfiesExpression(p.parent) ||
            ts.isNonNullExpression(p.parent))
        ) {
          p = p.parent
        }
        if (p.parent && ts.isVariableDeclaration(p.parent) && p.parent.initializer === p) {
          const declName = p.parent.name
          if (ts.isIdentifier(declName)) {
            rec.displayName = declName.text
            rec.primaryObjectName = declName.text
            rec.objectBindingPositions.add(declName.pos)
          } else if (ts.isObjectBindingPattern(declName)) {
            let aliasedDataName: string | null = null
            for (const el of declName.elements) {
              if (!ts.isIdentifier(el.name)) continue
              if (el.dotDotDotToken) {
                rec.objectBindingPositions.add(el.name.pos)
                if (!rec.primaryObjectName) rec.primaryObjectName = el.name.text
                continue
              }
              const propName = getBindingPropName(el)
              if (propName === 'status') {
                rec.statusBindingPositions.add(el.name.pos)
                if (!rec.primaryStatusName) rec.primaryStatusName = el.name.text
              } else if (propName === 'error') {
                rec.errorBindingPositions.add(el.name.pos)
              } else if (propName === 'isError') {
                rec.isErrorBindingPositions.add(el.name.pos)
              } else if (propName === 'refetch') {
                rec.refetchBindingPositions.add(el.name.pos)
                if (!rec.primaryRefetchName) rec.primaryRefetchName = el.name.text
              } else if (propName === 'query') {
                rec.objectBindingPositions.add(el.name.pos)
                if (!rec.primaryObjectName) rec.primaryObjectName = el.name.text
              } else if (propName === 'data' && el.name.text !== 'data') {
                aliasedDataName = el.name.text
              }
            }
            rec.displayName =
              rec.primaryObjectName ??
              aliasedDataName ??
              (rec.primaryStatusName && rec.primaryStatusName !== 'status'
                ? rec.primaryStatusName
                : null) ??
              calleeLabel(node)
          }
        }
        const list = queriesByOwner.get(ownerFn) ?? []
        list.push(rec)
        queriesByOwner.set(ownerFn, list)
      }
    }
    ts.forEachChild(node, collectCalls)
  }
  collectCalls(sf)

  if (queriesByOwner.size === 0) {
    return { findings: [], hasQueryContentMissingHandling: false }
  }

  const exprResolvesToObject = (expr: ts.Expression, q: QueryBindingRecord): boolean => {
    const u = unwrapParens(expr)
    if (ts.isIdentifier(u)) {
      const pos = resolveQueryLexicalBindingPos(u, u.text)
      return pos !== null && q.objectBindingPositions.has(pos)
    }
    if (
      q.propAccessOrigin &&
      ts.isPropertyAccessExpression(u) &&
      u.name.text === q.propAccessOrigin.propName &&
      ts.isIdentifier(u.expression) &&
      resolveQueryLexicalBindingPos(u.expression, u.expression.text) === q.propAccessOrigin.propsPos
    ) {
      return true
    }
    if (ts.isPropertyAccessExpression(u) && u.name.text === 'query') {
      return exprResolvesToObject(u.expression, q)
    }
    return false
  }

  const exprResolvesToStatus = (expr: ts.Expression, q: QueryBindingRecord): boolean => {
    const u = unwrapParens(expr)
    if (ts.isIdentifier(u)) {
      const pos = resolveQueryLexicalBindingPos(u, u.text)
      return pos !== null && q.statusBindingPositions.has(pos)
    }
    if (ts.isPropertyAccessExpression(u) && u.name.text === 'status') {
      return exprResolvesToObject(u.expression, q)
    }
    if (ts.isElementAccessExpression(u) && isStringLiteralText(u.argumentExpression, 'status')) {
      return exprResolvesToObject(u.expression, q)
    }
    return false
  }

  const exprResolvesToError = (expr: ts.Expression, q: QueryBindingRecord): boolean => {
    const u = unwrapParens(expr)
    if (ts.isIdentifier(u)) {
      const pos = resolveQueryLexicalBindingPos(u, u.text)
      return pos !== null && q.errorBindingPositions.has(pos)
    }
    if (ts.isPropertyAccessExpression(u) && u.name.text === 'error') {
      return exprResolvesToObject(u.expression, q)
    }
    if (ts.isElementAccessExpression(u) && isStringLiteralText(u.argumentExpression, 'error')) {
      return exprResolvesToObject(u.expression, q)
    }
    return false
  }

  const exprResolvesToIsError = (expr: ts.Expression, q: QueryBindingRecord): boolean => {
    const u = unwrapParens(expr)
    if (ts.isIdentifier(u)) {
      const pos = resolveQueryLexicalBindingPos(u, u.text)
      return pos !== null && q.isErrorBindingPositions.has(pos)
    }
    if (ts.isPropertyAccessExpression(u) && u.name.text === 'isError') {
      return exprResolvesToObject(u.expression, q)
    }
    return false
  }

  const exprResolvesToRefetch = (expr: ts.Expression, q: QueryBindingRecord): boolean => {
    const u = unwrapParens(expr)
    if (ts.isIdentifier(u)) {
      const pos = resolveQueryLexicalBindingPos(u, u.text)
      return pos !== null && (q.refetchBindingPositions.has(pos) || q.retryHelperPositions.has(pos))
    }
    if (ts.isPropertyAccessExpression(u) && u.name.text === 'refetch') {
      return exprResolvesToObject(u.expression, q)
    }
    if (ts.isElementAccessExpression(u) && isStringLiteralText(u.argumentExpression, 'refetch')) {
      return exprResolvesToObject(u.expression, q)
    }
    if (
      ts.isCallExpression(u) &&
      ts.isPropertyAccessExpression(unwrapParens(u.expression)) &&
      (unwrapParens(u.expression) as ts.PropertyAccessExpression).name.text === 'bind'
    ) {
      return exprResolvesToRefetch(
        (unwrapParens(u.expression) as ts.PropertyAccessExpression).expression,
        q,
      )
    }
    return false
  }

  const exprMatchesQueryProp = (expr: ts.Expression, q: QueryBindingRecord): boolean => {
    const u = unwrapParens(expr)
    if (exprResolvesToObject(u, q)) return true
    if (ts.isObjectLiteralExpression(u)) {
      for (const prop of u.properties) {
        if (ts.isSpreadAssignment(prop) && exprResolvesToObject(prop.expression, q)) return true
        if (ts.isShorthandPropertyAssignment(prop)) {
          if (prop.name.text === 'status' && exprResolvesToStatus(prop.name, q)) return true
          if (prop.name.text === 'error' && exprResolvesToError(prop.name, q)) return true
        } else if (ts.isPropertyAssignment(prop)) {
          const pname =
            ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
          if (pname === 'status' && exprResolvesToStatus(prop.initializer, q)) return true
          if (pname === 'error' && exprResolvesToError(prop.initializer, q)) return true
        }
      }
    }
    return false
  }

  const classifyErrorCondition = (
    rawExpr: ts.Expression,
    q: QueryBindingRecord,
    siblingQueries: readonly QueryBindingRecord[],
  ): 'positive' | 'negative' | 'none' => {
    const expr = unwrapParens(rawExpr)
    if (exprResolvesToError(expr, q) || exprResolvesToIsError(expr, q)) return 'positive'
    if (ts.isIdentifier(expr)) {
      const pos = resolveQueryLexicalBindingPos(expr, expr.text)
      if (pos !== null) {
        if (q.derivedErrorFlagPositions.has(pos)) return 'positive'
        if (q.derivedNonErrorFlagPositions.has(pos)) return 'negative'
      }
    }
    if (
      ts.isCallExpression(expr) &&
      ts.isIdentifier(unwrapParens(expr.expression)) &&
      (unwrapParens(expr.expression) as ts.Identifier).text === 'Boolean' &&
      expr.arguments.length === 1
    ) {
      return classifyErrorCondition(expr.arguments[0]!, q, siblingQueries)
    }
    if (ts.isPrefixUnaryExpression(expr) && expr.operator === ts.SyntaxKind.ExclamationToken) {
      const inner = classifyErrorCondition(expr.operand, q, siblingQueries)
      if (inner === 'positive') return 'negative'
      if (inner === 'negative') return 'positive'
      return 'none'
    }
    if (ts.isBinaryExpression(expr)) {
      const op = expr.operatorToken.kind
      if (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken) {
        if (
          (exprResolvesToStatus(expr.left, q) && isStringLiteralText(expr.right, 'error')) ||
          (exprResolvesToStatus(expr.right, q) && isStringLiteralText(expr.left, 'error'))
        ) {
          return 'positive'
        }
        if (
          (exprResolvesToError(expr.left, q) && isNullishLiteral(expr.right)) ||
          (exprResolvesToError(expr.right, q) && isNullishLiteral(expr.left))
        ) {
          return 'negative'
        }
      } else if (
        op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        op === ts.SyntaxKind.ExclamationEqualsToken
      ) {
        if (
          (exprResolvesToStatus(expr.left, q) && isStringLiteralText(expr.right, 'error')) ||
          (exprResolvesToStatus(expr.right, q) && isStringLiteralText(expr.left, 'error'))
        ) {
          return 'negative'
        }
        if (
          (exprResolvesToError(expr.left, q) && isNullishLiteral(expr.right)) ||
          (exprResolvesToError(expr.right, q) && isNullishLiteral(expr.left))
        ) {
          return 'positive'
        }
      } else if (op === ts.SyntaxKind.BarBarToken) {
        const l = classifyErrorCondition(expr.left, q, siblingQueries)
        const r = classifyErrorCondition(expr.right, q, siblingQueries)
        if (l === 'positive' || r === 'positive') return 'positive'
        if (l === 'negative' && r === 'negative') return 'negative'
        return 'none'
      } else if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
        const l = classifyErrorCondition(expr.left, q, siblingQueries)
        const r = classifyErrorCondition(expr.right, q, siblingQueries)
        if (l === 'negative' || r === 'negative') return 'negative'
        if (l === 'positive' || r === 'positive') {
          const otherSide = l === 'positive' ? expr.right : expr.left
          const gatesOnOtherQueryError = siblingQueries.some(
            (other) =>
              other !== q &&
              classifyErrorCondition(otherSide, other, siblingQueries) === 'positive',
          )
          return gatesOnOtherQueryError ? 'none' : 'positive'
        }
        return 'none'
      }
    }
    return 'none'
  }

  const fnContainsRetryRef = (fnBody: ts.Node, q: QueryBindingRecord): boolean => {
    let found = false
    const walk = (n: ts.Node): void => {
      if (found) return
      if (ts.isPropertyAccessExpression(n) && n.name.text === 'refetch') {
        if (exprResolvesToObject(n.expression, q) && isCallableOrCallbackPosition(n)) {
          found = true
          return
        }
      } else if (
        ts.isElementAccessExpression(n) &&
        isStringLiteralText(n.argumentExpression, 'refetch')
      ) {
        if (exprResolvesToObject(n.expression, q) && isCallableOrCallbackPosition(n)) {
          found = true
          return
        }
      } else if (ts.isIdentifier(n) && !isPropertyOrDeclName(n)) {
        const pos = resolveQueryLexicalBindingPos(n, n.text)
        if (
          pos !== null &&
          (q.refetchBindingPositions.has(pos) || q.retryHelperPositions.has(pos)) &&
          isCallableOrCallbackPosition(n)
        ) {
          found = true
          return
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(fnBody)
    return found
  }

  const extractCallbackFn = (expr: ts.Expression): ts.FunctionLikeDeclaration | null => {
    const u = unwrapParens(expr)
    if (ts.isArrowFunction(u) || ts.isFunctionExpression(u)) return u
    if (ts.isCallExpression(u)) {
      const callee = unwrapParens(u.expression)
      const name = ts.isIdentifier(callee)
        ? callee.text
        : ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : null
      if (name === 'useCallback' && u.arguments.length >= 1) {
        return extractCallbackFn(u.arguments[0]!)
      }
      if (name === 'useMemo' && u.arguments.length >= 1) {
        const inner = extractCallbackFn(u.arguments[0]!)
        if (inner && inner.body && !ts.isBlock(inner.body)) {
          return extractCallbackFn(inner.body)
        }
      }
    }
    return null
  }

  const isQueryContentOpening = (
    opening: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  ): boolean => {
    const tag = opening.tagName
    if (ts.isIdentifier(tag)) {
      const pos = resolveQueryLexicalBindingPos(tag, tag.text)
      if (pos !== null) return queryContentDeclPositions.has(pos)
      return tag.text === 'QueryContent'
    }
    if (ts.isPropertyAccessExpression(tag) && tag.name.text === 'QueryContent') {
      const ns = tag.expression
      if (ts.isIdentifier(ns)) {
        const pos = resolveQueryLexicalBindingPos(ns, ns.text)
        if (pos !== null) return queryContentNamespacePositions.has(pos)
        return true
      }
    }
    return false
  }

  const isLoadErrorBannerOpening = (
    opening: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  ): boolean => {
    const tag = opening.tagName
    if (ts.isIdentifier(tag)) {
      const pos = resolveQueryLexicalBindingPos(tag, tag.text)
      if (pos !== null) return loadErrorBannerDeclPositions.has(pos)
      return tag.text === 'LoadErrorBanner'
    }
    if (ts.isPropertyAccessExpression(tag) && tag.name.text === 'LoadErrorBanner') {
      const ns = tag.expression
      if (ts.isIdentifier(ns)) {
        const pos = resolveQueryLexicalBindingPos(ns, ns.text)
        if (pos !== null) return loadErrorBannerNamespacePositions.has(pos)
        return true
      }
    }
    return false
  }

  const queryPropProvidesRefetch = (expr: ts.Expression, q: QueryBindingRecord): boolean => {
    const u = unwrapParens(expr)
    if (exprResolvesToObject(u, q)) return true
    if (ts.isObjectLiteralExpression(u)) {
      for (const prop of u.properties) {
        if (ts.isSpreadAssignment(prop) && exprResolvesToObject(prop.expression, q)) return true
        if (ts.isShorthandPropertyAssignment(prop)) {
          if (prop.name.text === 'refetch' && exprResolvesToRefetch(prop.name, q)) return true
        } else if (ts.isPropertyAssignment(prop)) {
          const pname =
            ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
          if (pname === 'refetch' && exprResolvesToRefetch(prop.initializer, q)) return true
        }
      }
    }
    return false
  }

  const resolveErrorCallbackRetryParamPos = (
    errExpr: ts.Expression,
    depth = 0,
    visited = new Set<number>(),
  ): number | null => {
    if (depth > 3) return null
    const directFn = extractCallbackFn(errExpr)
    if (directFn) {
      const retryParam = directFn.parameters[1]
      return retryParam && ts.isIdentifier(retryParam.name) ? retryParam.name.pos : null
    }
    const u = unwrapParens(errExpr)
    if (ts.isIdentifier(u)) {
      const pos = resolveQueryLexicalBindingPos(u, u.text)
      if (pos !== null && !visited.has(pos)) {
        const decl = declByPos.get(pos)
        if (decl) {
          const nextVisited = new Set(visited)
          nextVisited.add(pos)
          if (ts.isFunctionDeclaration(decl)) {
            const retryParam = decl.parameters[1]
            return retryParam && ts.isIdentifier(retryParam.name) ? retryParam.name.pos : null
          }
          if (ts.isVariableDeclaration(decl) && decl.initializer) {
            return resolveErrorCallbackRetryParamPos(decl.initializer, depth + 1, nextVisited)
          }
        }
      }
    }
    return null
  }

  const isRenderedVar = (
    declPos: number,
    ownerFn: ts.Node,
    visited = new Set<number>(),
  ): boolean => {
    if (visited.has(declPos)) return false
    visited.add(declPos)
    let rendered = false
    const walk = (n: ts.Node): void => {
      if (rendered) return
      if (ts.isIdentifier(n) && !isPropertyOrDeclName(n)) {
        if (resolveQueryLexicalBindingPos(n, n.text) === declPos) {
          if (isNodeInRenderedPosition(n, ownerFn, visited)) {
            rendered = true
            return
          }
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(ownerFn)
    return rendered
  }

  const isNodeInRenderedPosition = (
    node: ts.Node,
    ownerFn: ts.Node,
    visited = new Set<number>(),
  ): boolean => {
    let cur: ts.Node | undefined = node
    while (cur && cur !== ownerFn) {
      const parent: ts.Node | undefined = cur.parent
      if (!parent) return false
      if (
        ts.isReturnStatement(parent) ||
        ts.isJsxExpression(parent) ||
        ts.isJsxElement(parent) ||
        ts.isJsxFragment(parent)
      ) {
        return true
      }
      if (ts.isArrowFunction(parent) && parent.body === cur) return true
      if (
        ts.isVariableDeclaration(parent) &&
        parent.initializer === cur &&
        ts.isIdentifier(parent.name)
      ) {
        return isRenderedVar(parent.name.pos, ownerFn, visited)
      }
      if (
        ts.isBinaryExpression(parent) &&
        parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        parent.right === cur &&
        ts.isIdentifier(parent.left)
      ) {
        const lhsPos = resolveQueryLexicalBindingPos(parent.left, parent.left.text)
        return lhsPos !== null && isRenderedVar(lhsPos, ownerFn, visited)
      }
      if (ts.isExpressionStatement(parent)) return false
      cur = parent
    }
    return false
  }

  const exprProducesVisibleUi = (
    rawExpr: ts.Expression,
    ownerFn: ts.Node,
    depth = 0,
    visited = new Set<number>(),
  ): boolean => {
    if (depth > 4) return false
    const expr = unwrapParens(rawExpr)
    if (
      expr.kind === ts.SyntaxKind.NullKeyword ||
      expr.kind === ts.SyntaxKind.UndefinedKeyword ||
      expr.kind === ts.SyntaxKind.FalseKeyword ||
      expr.kind === ts.SyntaxKind.TrueKeyword ||
      ts.isVoidExpression(expr) ||
      (ts.isIdentifier(expr) && expr.text === 'undefined')
    ) {
      return false
    }
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      return expr.text.trim().length > 0
    }
    if (ts.isJsxElement(expr) || ts.isJsxSelfClosingElement(expr)) return true
    if (ts.isJsxFragment(expr)) {
      return expr.children.some((child) => {
        if (ts.isJsxText(child)) return decodeJsxEntityText(child.text).trim().length > 0
        if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) return true
        if (ts.isJsxFragment(child))
          return exprProducesVisibleUi(child, ownerFn, depth + 1, visited)
        if (ts.isJsxExpression(child) && child.expression) {
          return exprProducesVisibleUi(child.expression, ownerFn, depth + 1, visited)
        }
        return false
      })
    }
    if (ts.isArrowFunction(expr) || ts.isFunctionExpression(expr)) {
      return ts.isBlock(expr.body)
        ? statementProducesVisibleUi(expr.body, ownerFn, depth + 1, visited)
        : exprProducesVisibleUi(expr.body, ownerFn, depth + 1, visited)
    }
    if (ts.isConditionalExpression(expr)) {
      return (
        exprProducesVisibleUi(expr.whenTrue, ownerFn, depth + 1, visited) ||
        exprProducesVisibleUi(expr.whenFalse, ownerFn, depth + 1, visited)
      )
    }
    if (ts.isBinaryExpression(expr)) {
      const op = expr.operatorToken.kind
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
        return exprProducesVisibleUi(expr.right, ownerFn, depth + 1, visited)
      }
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
        return (
          exprProducesVisibleUi(expr.left, ownerFn, depth + 1, visited) ||
          exprProducesVisibleUi(expr.right, ownerFn, depth + 1, visited)
        )
      }
    }
    if (ts.isCallExpression(expr)) {
      const callee = unwrapParens(expr.expression)
      if (
        (ts.isIdentifier(callee) && callee.text === 'createElement') ||
        (ts.isPropertyAccessExpression(callee) && callee.name.text === 'createElement')
      ) {
        return true
      }
      if (ts.isIdentifier(callee)) {
        const pos = resolveQueryLexicalBindingPos(callee, callee.text)
        if (pos !== null && !visited.has(pos)) {
          const decl = declByPos.get(pos)
          if (decl) {
            const nextVisited = new Set(visited)
            nextVisited.add(pos)
            if (ts.isFunctionDeclaration(decl) && decl.body) {
              return statementProducesVisibleUi(decl.body, ownerFn, depth + 1, nextVisited)
            }
            if (ts.isVariableDeclaration(decl) && decl.initializer) {
              return exprProducesVisibleUi(decl.initializer, ownerFn, depth + 1, nextVisited)
            }
          }
        }
      }
    }
    if (ts.isIdentifier(expr)) {
      const pos = resolveQueryLexicalBindingPos(expr, expr.text)
      if (pos !== null && !visited.has(pos)) {
        const decl = declByPos.get(pos)
        if (decl) {
          const nextVisited = new Set(visited)
          nextVisited.add(pos)
          if (ts.isFunctionDeclaration(decl) && decl.body) {
            return statementProducesVisibleUi(decl.body, ownerFn, depth + 1, nextVisited)
          }
          if (ts.isVariableDeclaration(decl) && decl.initializer) {
            return exprProducesVisibleUi(decl.initializer, ownerFn, depth + 1, nextVisited)
          }
        }
      }
    }
    return false
  }

  const statementProducesVisibleUi = (
    stmt: ts.Node,
    ownerFn: ts.Node,
    depth = 0,
    visited = new Set<number>(),
  ): boolean => {
    if (depth > 4) return false
    let found = false
    const walk = (n: ts.Node): void => {
      if (found) return
      if (n !== stmt && ts.isFunctionLike(n)) return
      if (ts.isReturnStatement(n) && n.expression) {
        if (exprProducesVisibleUi(n.expression, ownerFn, depth + 1, visited)) {
          found = true
          return
        }
      } else if (
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isIdentifier(n.left)
      ) {
        const lhsPos = resolveQueryLexicalBindingPos(n.left, n.left.text)
        if (
          lhsPos !== null &&
          isRenderedVar(lhsPos, ownerFn) &&
          exprProducesVisibleUi(n.right, ownerFn, depth + 1, visited)
        ) {
          found = true
          return
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(stmt)
    return found
  }

  const resolveLocalComponentFn = (
    opening: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  ): { fn: ts.FunctionLikeDeclaration; declPos: number } | null => {
    if (!ts.isIdentifier(opening.tagName)) return null
    const declPos = resolveQueryLexicalBindingPos(opening.tagName, opening.tagName.text)
    if (declPos === null) return null
    const decl = declByPos.get(declPos)
    if (!decl) return null
    if (ts.isFunctionDeclaration(decl) && decl.body) return { fn: decl, declPos }
    if (ts.isVariableDeclaration(decl) && decl.initializer) {
      const init = unwrapParens(decl.initializer)
      if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) return { fn: init, declPos }
    }
    return null
  }

  const createSyntheticParamQuery = (
    fn: ts.FunctionLikeDeclaration,
    propName: string,
    sourceQuery: QueryBindingRecord,
  ): QueryBindingRecord | null => {
    if (fn.parameters.length === 0) return null
    const firstParam = fn.parameters[0]!
    const synth: QueryBindingRecord = {
      call: sourceQuery.call,
      ownerFn: fn,
      line: sourceQuery.line,
      displayName: propName,
      primaryObjectName: null,
      primaryStatusName: null,
      primaryRefetchName: null,
      objectBindingPositions: new Set(),
      propAccessOrigin: null,
      statusBindingPositions: new Set(),
      errorBindingPositions: new Set(),
      isErrorBindingPositions: new Set(),
      refetchBindingPositions: new Set(),
      derivedErrorFlagPositions: new Set(),
      derivedNonErrorFlagPositions: new Set(),
      retryHelperPositions: new Set(),
      hasErrorUi: false,
      hasRetryInErrorUi: false,
    }
    if (ts.isObjectBindingPattern(firstParam.name)) {
      for (const el of firstParam.name.elements) {
        if (!ts.isIdentifier(el.name)) continue
        if (getBindingPropName(el) === propName) {
          synth.objectBindingPositions.add(el.name.pos)
          synth.primaryObjectName = el.name.text
        }
      }
    } else if (ts.isIdentifier(firstParam.name)) {
      synth.propAccessOrigin = { propsPos: firstParam.name.pos, propName }
      synth.primaryObjectName = `${firstParam.name.text}.${propName}`
    }
    return synth.objectBindingPositions.size > 0 || synth.propAccessOrigin !== null ? synth : null
  }

  const nodeHasMatchingRetry = (
    node: ts.Node,
    q: QueryBindingRecord,
    depth = 0,
    visited = new Set<number>(),
    extraRetryPositions?: ReadonlySet<number>,
  ): boolean => {
    if (depth > 4) return false
    let found = false
    const walk = (n: ts.Node): void => {
      if (found) return
      if (ts.isPropertyAccessExpression(n) && n.name.text === 'refetch') {
        if (
          exprResolvesToObject(n.expression, q) &&
          isCallableOrCallbackPosition(n, isLoadErrorBannerOpening)
        ) {
          found = true
          return
        }
      } else if (
        ts.isElementAccessExpression(n) &&
        isStringLiteralText(n.argumentExpression, 'refetch')
      ) {
        if (
          exprResolvesToObject(n.expression, q) &&
          isCallableOrCallbackPosition(n, isLoadErrorBannerOpening)
        ) {
          found = true
          return
        }
      } else if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
        const localComp = resolveLocalComponentFn(n)
        if (localComp && !visited.has(localComp.declPos) && depth < 3) {
          const nextVisited = new Set(visited)
          nextVisited.add(localComp.declPos)
          if (
            localComp.fn.body &&
            nodeHasMatchingRetry(localComp.fn.body, q, depth + 1, nextVisited, extraRetryPositions)
          ) {
            found = true
            return
          }
          for (const attr of n.attributes.properties) {
            if (!ts.isJsxAttribute(attr) || !ts.isIdentifier(attr.name) || !attr.initializer)
              continue
            if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
              if (exprMatchesQueryProp(attr.initializer.expression, q)) {
                const synth = createSyntheticParamQuery(localComp.fn, attr.name.text, q)
                if (synth && localComp.fn.body) {
                  propagateBindingsForOwner(localComp.fn, [synth])
                  if (nodeHasMatchingRetry(localComp.fn.body, synth, depth + 1, nextVisited)) {
                    found = true
                    return
                  }
                }
              }
            }
          }
        }
      } else if (ts.isIdentifier(n) && !isPropertyOrDeclName(n)) {
        const pos = resolveQueryLexicalBindingPos(n, n.text)
        if (pos !== null) {
          if (
            (q.refetchBindingPositions.has(pos) ||
              q.retryHelperPositions.has(pos) ||
              Boolean(extraRetryPositions?.has(pos))) &&
            isCallableOrCallbackPosition(n, isLoadErrorBannerOpening)
          ) {
            found = true
            return
          }
          if (depth < 3 && !visited.has(pos)) {
            const decl = declByPos.get(pos)
            if (decl) {
              const nextVisited = new Set(visited)
              nextVisited.add(pos)
              if (ts.isFunctionDeclaration(decl) && decl.body) {
                if (
                  nodeHasMatchingRetry(decl.body, q, depth + 1, nextVisited, extraRetryPositions)
                ) {
                  found = true
                  return
                }
              } else if (ts.isVariableDeclaration(decl) && decl.initializer) {
                if (
                  nodeHasMatchingRetry(
                    decl.initializer,
                    q,
                    depth + 1,
                    nextVisited,
                    extraRetryPositions,
                  )
                ) {
                  found = true
                  return
                }
              }
            }
          }
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(node)
    return found
  }

  const propagateBindingsForOwner = (
    ownerFn: ts.Node,
    queries: readonly QueryBindingRecord[],
  ): void => {
    for (let pass = 0; pass < 4; pass++) {
      let changed = false
      const walk = (n: ts.Node): void => {
        if (ts.isVariableDeclaration(n) && n.initializer) {
          const init = unwrapParens(n.initializer)
          for (const q of queries) {
            if (ts.isIdentifier(n.name)) {
              const pos = n.name.pos
              if (exprResolvesToObject(init, q) && !q.objectBindingPositions.has(pos)) {
                q.objectBindingPositions.add(pos)
                changed = true
              }
              if (exprResolvesToStatus(init, q) && !q.statusBindingPositions.has(pos)) {
                q.statusBindingPositions.add(pos)
                changed = true
              }
              if (exprResolvesToError(init, q) && !q.errorBindingPositions.has(pos)) {
                q.errorBindingPositions.add(pos)
                changed = true
              }
              if (exprResolvesToIsError(init, q) && !q.isErrorBindingPositions.has(pos)) {
                q.isErrorBindingPositions.add(pos)
                changed = true
              }
              if (exprResolvesToRefetch(init, q) && !q.refetchBindingPositions.has(pos)) {
                q.refetchBindingPositions.add(pos)
                changed = true
              }
              const condPol = classifyErrorCondition(init, q, queries)
              if (condPol === 'positive' && !q.derivedErrorFlagPositions.has(pos)) {
                q.derivedErrorFlagPositions.add(pos)
                changed = true
              } else if (condPol === 'negative' && !q.derivedNonErrorFlagPositions.has(pos)) {
                q.derivedNonErrorFlagPositions.add(pos)
                changed = true
              }
              const cb = extractCallbackFn(init)
              if (
                cb &&
                cb.body &&
                !q.retryHelperPositions.has(pos) &&
                fnContainsRetryRef(cb.body, q)
              ) {
                q.retryHelperPositions.add(pos)
                changed = true
              }
            } else if (ts.isObjectBindingPattern(n.name) && exprResolvesToObject(init, q)) {
              for (const el of n.name.elements) {
                if (!ts.isIdentifier(el.name)) continue
                const pos = el.name.pos
                if (el.dotDotDotToken) {
                  if (!q.objectBindingPositions.has(pos)) {
                    q.objectBindingPositions.add(pos)
                    changed = true
                  }
                  continue
                }
                const propName = getBindingPropName(el)
                if (propName === 'status' && !q.statusBindingPositions.has(pos)) {
                  q.statusBindingPositions.add(pos)
                  changed = true
                } else if (propName === 'error' && !q.errorBindingPositions.has(pos)) {
                  q.errorBindingPositions.add(pos)
                  changed = true
                } else if (propName === 'isError' && !q.isErrorBindingPositions.has(pos)) {
                  q.isErrorBindingPositions.add(pos)
                  changed = true
                } else if (propName === 'refetch' && !q.refetchBindingPositions.has(pos)) {
                  q.refetchBindingPositions.add(pos)
                  changed = true
                } else if (propName === 'query' && !q.objectBindingPositions.has(pos)) {
                  q.objectBindingPositions.add(pos)
                  changed = true
                }
              }
            }
          }
        } else if (ts.isFunctionDeclaration(n) && n.name && n.body) {
          const pos = n.name.pos
          for (const q of queries) {
            if (!q.retryHelperPositions.has(pos) && fnContainsRetryRef(n.body, q)) {
              q.retryHelperPositions.add(pos)
              changed = true
            }
          }
        }
        ts.forEachChild(n, walk)
      }
      walk(ownerFn)
      if (!changed) break
    }
  }

  let hasQueryContentMissingHandling = false

  const evaluateOwnerScope = (
    ownerFn: ts.Node,
    queries: readonly QueryBindingRecord[],
    depth = 0,
    visitedHelpers = new Set<number>(),
  ): void => {
    propagateBindingsForOwner(ownerFn, queries)

    const markErrorBranch = (branchNode: ts.Node, q: QueryBindingRecord, isExpr: boolean): void => {
      const visible = isExpr
        ? exprProducesVisibleUi(branchNode as ts.Expression, ownerFn)
        : statementProducesVisibleUi(branchNode, ownerFn)
      if (!visible) return
      q.hasErrorUi = true
      if (nodeHasMatchingRetry(branchNode, q)) {
        q.hasRetryInErrorUi = true
      }
    }

    const walk = (n: ts.Node): void => {
      if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
        if (isQueryContentOpening(n)) {
          const queryAttr = findJsxAttribute(n.attributes, 'query')
          const errorAttr = findJsxAttribute(n.attributes, 'error')
          const missingAttr = findJsxAttribute(n.attributes, 'missing')
          const hasMissing = isNonEmptyJsxPropValue(missingAttr)
          if (
            queryAttr?.initializer &&
            ts.isJsxExpression(queryAttr.initializer) &&
            queryAttr.initializer.expression
          ) {
            const qExpr = queryAttr.initializer.expression
            for (const q of queries) {
              if (!exprMatchesQueryProp(qExpr, q)) continue
              if (
                errorAttr?.initializer &&
                ts.isJsxExpression(errorAttr.initializer) &&
                errorAttr.initializer.expression
              ) {
                const errExpr = errorAttr.initializer.expression
                if (exprProducesVisibleUi(errExpr, ownerFn)) {
                  q.hasErrorUi = true
                  if (hasMissing) hasQueryContentMissingHandling = true
                  const retryParamPos = queryPropProvidesRefetch(qExpr, q)
                    ? resolveErrorCallbackRetryParamPos(errExpr)
                    : null
                  const extraRetry =
                    retryParamPos !== null ? new Set<number>([retryParamPos]) : undefined
                  if (nodeHasMatchingRetry(errExpr, q, 0, new Set(), extraRetry)) {
                    q.hasRetryInErrorUi = true
                  }
                }
              }
            }
          }
        } else if (depth < 2) {
          const localComp = resolveLocalComponentFn(n)
          if (localComp && !visitedHelpers.has(localComp.declPos) && localComp.fn.body) {
            for (const attr of n.attributes.properties) {
              if (!ts.isJsxAttribute(attr) || !ts.isIdentifier(attr.name) || !attr.initializer)
                continue
              if (!ts.isJsxExpression(attr.initializer) || !attr.initializer.expression) continue
              for (const q of queries) {
                if (!exprMatchesQueryProp(attr.initializer.expression, q)) continue
                const synth = createSyntheticParamQuery(localComp.fn, attr.name.text, q)
                if (!synth) continue
                const nextVisited = new Set(visitedHelpers)
                nextVisited.add(localComp.declPos)
                evaluateOwnerScope(localComp.fn, [synth], depth + 1, nextVisited)
                if (synth.hasErrorUi) q.hasErrorUi = true
                if (synth.hasRetryInErrorUi) q.hasRetryInErrorUi = true
              }
            }
          }
        }
      } else if (ts.isIfStatement(n)) {
        for (const q of queries) {
          const pol = classifyErrorCondition(n.expression, q, queries)
          if (pol === 'positive') {
            markErrorBranch(n.thenStatement, q, false)
          } else if (pol === 'negative') {
            if (n.elseStatement) {
              markErrorBranch(n.elseStatement, q, false)
            } else if (
              statementAlwaysExits(n.thenStatement) &&
              n.parent &&
              (ts.isBlock(n.parent) || ts.isCaseClause(n.parent) || ts.isDefaultClause(n.parent))
            ) {
              const stmts = n.parent.statements
              const idx = stmts.indexOf(n)
              if (idx >= 0) {
                for (let i = idx + 1; i < stmts.length; i++) {
                  markErrorBranch(stmts[i]!, q, false)
                }
              }
            }
          }
        }
      } else if (ts.isConditionalExpression(n) && isNodeInRenderedPosition(n, ownerFn)) {
        for (const q of queries) {
          const pol = classifyErrorCondition(n.condition, q, queries)
          if (pol === 'positive') markErrorBranch(n.whenTrue, q, true)
          else if (pol === 'negative') markErrorBranch(n.whenFalse, q, true)
        }
      } else if (
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
        isNodeInRenderedPosition(n, ownerFn)
      ) {
        for (const q of queries) {
          if (classifyErrorCondition(n.left, q, queries) === 'positive') {
            markErrorBranch(n.right, q, true)
          }
        }
      } else if (ts.isSwitchStatement(n)) {
        for (const q of queries) {
          if (!exprResolvesToStatus(n.expression, q)) continue
          const clauses = n.caseBlock.clauses
          for (let i = 0; i < clauses.length; i++) {
            const cl = clauses[i]!
            if (!ts.isCaseClause(cl) || !isStringLiteralText(cl.expression, 'error')) continue
            for (let j = i; j < clauses.length; j++) {
              const target = clauses[j]!
              for (const stmt of target.statements) {
                markErrorBranch(stmt, q, false)
              }
              if (target.statements.length > 0) break
            }
          }
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(ownerFn)
  }

  const findings: QueryErrorFinding[] = []
  for (const [ownerFn, queries] of queriesByOwner) {
    evaluateOwnerScope(ownerFn, queries)
    for (const q of queries) {
      if (q.hasErrorUi && q.hasRetryInErrorUi) continue
      const statusExpr = q.primaryObjectName
        ? `${q.primaryObjectName}.status === 'error'`
        : q.primaryStatusName
          ? `${q.primaryStatusName} === 'error'`
          : "query.status === 'error'"
      const queryExpr = q.primaryObjectName ?? 'query'
      const retryRef = q.primaryRefetchName
        ? q.primaryRefetchName
        : q.primaryObjectName
          ? `${q.primaryObjectName}.refetch`
          : 'query.refetch'
      const retryExpr = `${retryRef}()`
      if (!q.hasErrorUi) {
        const remedy = `\`${q.displayName}\` can fail independently. Show an inline error with a retry calling \`${retryRef}\`. Keep the main content available. Render <LoadErrorBanner message={...} onRetry={${retryRef}} /> (or an error Alert with Retry calling ${retryExpr}) when ${statusExpr}, or pass <QueryContent query={${queryExpr}} error={(err, retry) => <LoadErrorBanner message={err.message} onRetry={retry} />} />.`
        findings.push({
          ruleId: 'query-error-state',
          line: q.line,
          binding: q.displayName,
          remedy,
          remediationKey: `query-error-state:${q.displayName}`,
          message: `${remedy} (Platform static check; not a node_modules ESLint rule.)`,
        })
      } else {
        const remedy = `\`${q.displayName}\` error UI has no matching retry calling \`${retryRef}\`. Pass onRetry={${retryRef}} to <LoadErrorBanner> or call ${retryExpr} from a Retry button in the error Alert / <QueryContent error={(err, retry) => ...} /> fallback.`
        findings.push({
          ruleId: 'query-error-retry',
          line: q.line,
          binding: q.displayName,
          remedy,
          remediationKey: `query-error-retry:${q.displayName}`,
          message: `${remedy} (Platform static check; not a node_modules ESLint rule.)`,
        })
      }
    }
  }
  findings.sort((a, b) => a.line - b.line)
  return { findings, hasQueryContentMissingHandling }
}

interface DomainPageRecord {
  id: string
  name: string
  relFile: string
  absNoExt: string
  routes: string[]
}

function normalizeCoverageModuleKey(filePath: string): string {
  return resolve(filePath)
    .replace(/\\/g, '/')
    .replace(/\.[cm]?[jt]sx?$/i, '')
}

function normalizeDomainRoutePath(raw: string): string | null {
  let text = raw.trim()
  if (!text) return null
  if (/^(?:mailto:|tel:|javascript:|data:|blob:|#)/i.test(text)) return null
  text = text.replace(/^https?:\/\/[^/?#]+/i, '')
  text = text.replace(/^:param(?=\/)/i, '')
  text = text.replace(/^\.\//, '/')
  text = text.replace(/[?#][\s\S]*$/, '')
  if (!text) return null
  if (!text.startsWith('/')) return null
  text = text.replace(/\/{2,}/g, '/')
  if (text.length > 1 && text.endsWith('/')) text = text.slice(0, -1)
  return text
}

const NON_DOMAIN_ROUTE_RE =
  /^\/(?:api(?:\/|$)|login(?:\/|$)|sign-?in(?:\/|$)|signup(?:\/|$)|sign-?up(?:\/|$)|register(?:\/|$)|forgot-password(?:\/|$)|reset-password(?:\/|$)|auth(?:\/|$)|settings(?:\/|$)|about(?:\/|$)|plan-updated(?:\/|$))/i

function joinCoverageRoutePaths(parent: string, child: string): string {
  if (!child) return parent || '/'
  if (child.startsWith('/')) return normalizeDomainRoutePath(child) ?? child
  const base = parent === '/' ? '' : parent.replace(/\/+$/, '')
  return normalizeDomainRoutePath(`${base}/${child}`) ?? `${base}/${child}`
}

function routePatternMatchScore(pattern: string, concretePath: string): number | null {
  if (pattern === '*' || pattern.endsWith('/*')) return null
  const pNorm = normalizeDomainRoutePath(pattern)
  const cNorm = normalizeDomainRoutePath(concretePath)
  if (!pNorm || !cNorm) return null
  if (pNorm === '/' && cNorm === '/') return 100
  const pSegs = pNorm.split('/').filter(Boolean)
  const cSegs = cNorm.split('/').filter(Boolean)
  if (pSegs.length !== cSegs.length) return null
  let score = 0
  for (let i = 0; i < pSegs.length; i++) {
    const ps = pSegs[i]!
    const cs = cSegs[i]!
    if (ps.startsWith(':') || /^\[[^\]]+\]$/.test(ps)) {
      if (!cs) return null
      score += 3
    } else if (ps.toLowerCase() === cs.toLowerCase()) {
      score += 10
    } else {
      return null
    }
  }
  return score
}

function sampleRouteForRegex(pattern: string): { path: string; isDynamic: boolean } | null {
  if (pattern === '*' || pattern.endsWith('/*')) return null
  const norm = normalizeDomainRoutePath(pattern)
  if (!norm) return null
  let isDynamic = false
  const replaced = norm
    .split('/')
    .map((seg) => {
      if (seg.startsWith(':') || /^\[[^\]]+\]$/.test(seg)) {
        isDynamic = true
        return 'sample-item-42'
      }
      return seg
    })
    .join('/')
  return { path: replaced || '/', isDynamic }
}

function isSpecificRouteRegex(regex: RegExp): boolean {
  // Reject catch-all or host-only regexes that match unrelated paths or bare root.
  const sentinel = '/__unrelated_route_sentinel_99__'
  if (regex.test(sentinel) || regex.test(`http://localhost:3000${sentinel}`)) return false
  if (regex.test('/') || regex.test('http://localhost:3000/')) return false
  return true
}

function extractRouteExprValues(
  expr: ts.Expression,
  constStrings: ReadonlyMap<string, string>,
  constStringArrays?: ReadonlyMap<string, string[]>,
): string[] {
  const node = unwrapParens(expr)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return [node.text]
  }
  if (ts.isTemplateExpression(node)) {
    let out = node.head.text
    for (const span of node.templateSpans) {
      const inner = unwrapParens(span.expression)
      let replacement = ':param'
      if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) {
        replacement = inner.text
      } else if (ts.isIdentifier(inner) && constStrings.has(inner.text)) {
        replacement = constStrings.get(inner.text)!
      }
      out += replacement + span.literal.text
    }
    return [out]
  }
  if (ts.isIdentifier(node)) {
    const val = constStrings.get(node.text)
    if (val !== undefined) return [val]
    const arr = constStringArrays?.get(node.text)
    if (arr) return [...arr]
    return []
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = extractRouteExprValues(node.left, constStrings)
    const right = extractRouteExprValues(node.right, constStrings)
    if (left.length === 1 && right.length === 1) return [`${left[0]}${right[0]}`]
    if (right.length === 1 && right[0]!.startsWith('/')) return [right[0]!]
  }
  if (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === 'toString' &&
    ts.isNewExpression(unwrapParens(node.expression.expression))
  ) {
    const newExpr = unwrapParens(node.expression.expression) as ts.NewExpression
    if (
      ts.isIdentifier(newExpr.expression) &&
      newExpr.expression.text === 'URL' &&
      newExpr.arguments?.[0]
    ) {
      return extractRouteExprValues(newExpr.arguments[0], constStrings)
    }
  }
  if (
    ts.isNewExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'URL' &&
    node.arguments?.[0]
  ) {
    return extractRouteExprValues(node.arguments[0], constStrings)
  }
  return []
}

function collectLocalStringConsts(sf: ts.SourceFile): {
  strings: Map<string, string>
  arrays: Map<string, string[]>
} {
  const strings = new Map<string, string>()
  const arrays = new Map<string, string[]>()
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const init = unwrapParens(node.initializer)
      if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
        if (!strings.has(node.name.text)) strings.set(node.name.text, init.text)
      } else if (ts.isArrayLiteralExpression(init)) {
        const items: string[] = []
        for (const el of init.elements) {
          const u = unwrapParens(el)
          if (ts.isStringLiteral(u) || ts.isNoSubstitutionTemplateLiteral(u)) {
            items.push(u.text)
          }
        }
        if (items.length > 0 && !arrays.has(node.name.text)) {
          arrays.set(node.name.text, items)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return { strings, arrays }
}

function parseAppDomainRouteTable(
  srcDir: string,
  domainPages: DomainPageRecord[],
): {
  hasExplicitRouteTable: boolean
  nonDomainRoutes: Set<string>
  pageByAbsNoExt: Map<string, DomainPageRecord>
  barrelReExports: Map<string, Map<string, DomainPageRecord>>
} {
  const pageByAbsNoExt = new Map<string, DomainPageRecord>()
  for (const page of domainPages) pageByAbsNoExt.set(page.absNoExt, page)

  // Parse barrel re-exports in `src/pages/index.{ts,tsx,js,jsx}` if present.
  const barrelReExports = new Map<string, Map<string, DomainPageRecord>>()
  const pagesDir = join(srcDir, 'pages')
  for (const ext of ['.tsx', '.ts', '.jsx', '.js']) {
    const idxFile = join(pagesDir, `index${ext}`)
    if (!existsSync(idxFile)) continue
    try {
      const raw = readFileSync(idxFile, 'utf8')
      const sf = parseCodeSourceFile(idxFile, raw)
      const map = new Map<string, DomainPageRecord>()
      const barrelKey = normalizeCoverageModuleKey(idxFile)
      for (const stmt of sf.statements) {
        if (
          ts.isExportDeclaration(stmt) &&
          !stmt.isTypeOnly &&
          stmt.moduleSpecifier &&
          ts.isStringLiteral(stmt.moduleSpecifier)
        ) {
          const target = normalizeCoverageModuleKey(
            resolve(dirname(idxFile), stmt.moduleSpecifier.text),
          )
          const page = pageByAbsNoExt.get(target)
          if (!page) continue
          if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
            for (const el of stmt.exportClause.elements) {
              if (!el.isTypeOnly) map.set(el.name.text, page)
            }
          } else if (!stmt.exportClause) {
            map.set(page.name, page)
          }
        }
      }
      if (map.size > 0) {
        barrelReExports.set(barrelKey, map)
        barrelReExports.set(normalizeCoverageModuleKey(pagesDir), map)
      }
    } catch (_error) {
      // Ignore unreadable index barrel.
    }
  }

  const nonDomainRoutes = new Set<string>()
  const appCandidates = ['App.tsx', 'App.jsx', 'App.ts', 'App.js', 'routes.tsx', 'routes.ts']
    .map((f) => join(srcDir, f))
    .filter((f) => existsSync(f))
  const visitedFiles = new Set<string>()
  let hasExplicitRouteTable = false

  const resolvePageForImportSpec = (
    fromFile: string,
    spec: string,
    importedName: string | null,
  ): { page?: DomainPageRecord; nonDomain?: boolean; barrel?: Map<string, DomainPageRecord> } => {
    if (!spec.startsWith('.')) return {}
    const target = normalizeCoverageModuleKey(resolve(dirname(fromFile), spec))
    const direct = pageByAbsNoExt.get(target)
    if (direct) return { page: direct }
    const barrel = barrelReExports.get(target)
    if (barrel) {
      if (importedName && barrel.has(importedName)) return { page: barrel.get(importedName)! }
      return { barrel }
    }
    const relFromSrc = relative(srcDir, target).replace(/\\/g, '/')
    if (relFromSrc.startsWith('pages/')) return { nonDomain: true }
    return {}
  }

  const scanRouteFile = (filePath: string, depth: number): void => {
    const abs = resolve(filePath)
    if (depth > 2 || visitedFiles.has(abs) || !existsSync(abs)) return
    visitedFiles.add(abs)
    let raw: string
    try {
      raw = readFileSync(abs, 'utf8')
    } catch (_error) {
      return
    }
    const sf = parseCodeSourceFile(abs, raw)
    const { strings: constStrings } = collectLocalStringConsts(sf)
    const localPageComp = new Map<string, DomainPageRecord>()
    const localNonDomainComp = new Set<string>()
    const localPageNs = new Map<string, Map<string, DomainPageRecord>>()
    const childRouteFiles: string[] = []

    for (const stmt of sf.statements) {
      if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
        const spec = stmt.moduleSpecifier.text
        const clause = stmt.importClause
        if (!clause || clause.isTypeOnly) continue
        if (clause.name) {
          const r = resolvePageForImportSpec(abs, spec, 'default')
          if (r.page) localPageComp.set(clause.name.text, r.page)
          else if (r.nonDomain) localNonDomainComp.add(clause.name.text)
        }
        const nb = clause.namedBindings
        if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            if (el.isTypeOnly) continue
            const imported = (el.propertyName ?? el.name).text
            const r = resolvePageForImportSpec(abs, spec, imported)
            if (r.page) localPageComp.set(el.name.text, r.page)
            else if (r.nonDomain) localNonDomainComp.add(el.name.text)
          }
        } else if (nb && ts.isNamespaceImport(nb)) {
          const r = resolvePageForImportSpec(abs, spec, null)
          if (r.barrel) localPageNs.set(nb.name.text, r.barrel)
        }
        if (spec.startsWith('.') && /route/i.test(spec)) {
          const base = resolve(dirname(abs), spec).replace(/\.[cm]?[jt]sx?$/i, '')
          for (const ext of ['.tsx', '.ts', '.jsx', '.js']) {
            if (existsSync(`${base}${ext}`)) {
              childRouteFiles.push(`${base}${ext}`)
              break
            }
          }
        }
      }
    }

    // Recognize `const Foo = lazy(() => import('./pages/Foo.js'))` / `React.lazy(...)`.
    const collectLazy = (node: ts.Node): void => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        const init = unwrapParens(node.initializer)
        if (ts.isCallExpression(init)) {
          const callee = unwrapParens(init.expression)
          const isLazy =
            (ts.isIdentifier(callee) && callee.text === 'lazy') ||
            (ts.isPropertyAccessExpression(callee) && callee.name.text === 'lazy')
          if (isLazy && init.arguments[0]) {
            const findDynImport = (n: ts.Node): string | null => {
              if (
                ts.isCallExpression(n) &&
                n.expression.kind === ts.SyntaxKind.ImportKeyword &&
                n.arguments[0] &&
                ts.isStringLiteral(unwrapParens(n.arguments[0]))
              ) {
                return (unwrapParens(n.arguments[0]) as ts.StringLiteral).text
              }
              let found: string | null = null
              ts.forEachChild(n, (c) => {
                if (!found) found = findDynImport(c)
              })
              return found
            }
            const spec = findDynImport(init.arguments[0])
            if (spec) {
              const r = resolvePageForImportSpec(abs, spec, null)
              if (r.page) localPageComp.set(node.name.text, r.page)
              else if (r.nonDomain) localNonDomainComp.add(node.name.text)
            }
          }
        }
      }
      ts.forEachChild(node, collectLazy)
    }
    collectLazy(sf)

    const resolveCompFromExpr = (
      node: ts.Node,
    ): { domain: DomainPageRecord[]; hasNonDomain: boolean } => {
      const domain: DomainPageRecord[] = []
      const seen = new Set<string>()
      let hasNonDomain = false
      const walk = (n: ts.Node): void => {
        if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
          const tag = n.tagName
          if (ts.isIdentifier(tag)) {
            const p = localPageComp.get(tag.text)
            if (p && !seen.has(p.id)) {
              seen.add(p.id)
              domain.push(p)
            } else if (localNonDomainComp.has(tag.text)) {
              hasNonDomain = true
            }
          } else if (ts.isPropertyAccessExpression(tag) && ts.isIdentifier(tag.expression)) {
            const p = localPageNs.get(tag.expression.text)?.get(tag.name.text)
            if (p && !seen.has(p.id)) {
              seen.add(p.id)
              domain.push(p)
            }
          }
        } else if (ts.isIdentifier(n)) {
          const p = localPageComp.get(n.text)
          if (p && !seen.has(p.id)) {
            seen.add(p.id)
            domain.push(p)
          } else if (localNonDomainComp.has(n.text)) {
            hasNonDomain = true
          }
        } else if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression)) {
          const p = localPageNs.get(n.expression.text)?.get(n.name.text)
          if (p && !seen.has(p.id)) {
            seen.add(p.id)
            domain.push(p)
          }
        }
        ts.forEachChild(n, walk)
      }
      walk(node)
      return { domain, hasNonDomain }
    }

    const recordRouteMapping = (fullPath: string, targetNode: ts.Node | undefined): void => {
      const norm = normalizeDomainRoutePath(fullPath)
      if (!norm || !targetNode) return
      const resolved = resolveCompFromExpr(targetNode)
      if (resolved.domain.length > 0) {
        hasExplicitRouteTable = true
        for (const page of resolved.domain) {
          if (!page.routes.includes(norm)) page.routes.push(norm)
        }
      } else if (resolved.hasNonDomain) {
        nonDomainRoutes.add(norm)
      }
    }

    const walkRoutes = (node: ts.Node, parentPath: string): void => {
      if (ts.isObjectLiteralExpression(node)) {
        let pathVal: string | null = null
        let isIndex = false
        let targetInit: ts.Expression | undefined
        let childrenInit: ts.Expression | undefined
        for (const prop of node.properties) {
          if (!ts.isPropertyAssignment(prop)) continue
          const name =
            ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
          if (name === 'path') {
            const vals = extractRouteExprValues(prop.initializer, constStrings)
            if (vals[0] !== undefined) pathVal = vals[0]
          } else if (name === 'index' && prop.initializer.kind === ts.SyntaxKind.TrueKeyword) {
            isIndex = true
          } else if (name === 'element' || name === 'Component' || name === 'component') {
            targetInit = prop.initializer
          } else if (name === 'children') {
            childrenInit = prop.initializer
          }
        }
        const currentPath =
          pathVal !== null
            ? joinCoverageRoutePaths(parentPath, pathVal)
            : isIndex
              ? parentPath || '/'
              : parentPath
        if ((pathVal !== null || isIndex) && targetInit) {
          recordRouteMapping(currentPath, targetInit)
        }
        if (childrenInit) {
          walkRoutes(childrenInit, currentPath)
          return
        }
      } else if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : node
        const tag = opening.tagName
        if (ts.isIdentifier(tag) && tag.text === 'Route') {
          let pathVal: string | null = null
          let isIndex = false
          let targetNode: ts.Node | undefined
          for (const prop of opening.attributes.properties) {
            if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name)) continue
            const attrName = prop.name.text
            if (attrName === 'path' && prop.initializer) {
              if (ts.isStringLiteral(prop.initializer)) pathVal = prop.initializer.text
              else if (ts.isJsxExpression(prop.initializer) && prop.initializer.expression) {
                const vals = extractRouteExprValues(prop.initializer.expression, constStrings)
                if (vals[0] !== undefined) pathVal = vals[0]
              }
            } else if (attrName === 'index') {
              isIndex = true
            } else if (
              (attrName === 'element' || attrName === 'Component' || attrName === 'component') &&
              prop.initializer
            ) {
              targetNode = prop.initializer
            }
          }
          const currentPath =
            pathVal !== null
              ? joinCoverageRoutePaths(parentPath, pathVal)
              : isIndex
                ? parentPath || '/'
                : parentPath
          if ((pathVal !== null || isIndex) && targetNode) {
            recordRouteMapping(currentPath, targetNode)
          }
          if (ts.isJsxElement(node)) {
            for (const child of node.children) walkRoutes(child, currentPath)
            return
          }
        }
      }
      ts.forEachChild(node, (c) => walkRoutes(c, parentPath))
    }

    walkRoutes(sf, '/')
    for (const childFile of childRouteFiles) scanRouteFile(childFile, depth + 1)
  }

  for (const appFile of appCandidates) scanRouteFile(appFile, 0)
  return { hasExplicitRouteTable, nonDomainRoutes, pageByAbsNoExt, barrelReExports }
}

function analyzeDomainPageCoverage(params: {
  srcDir: string
  domainPageEntries: ReadonlyArray<{ name: string; relFile: string; filePath: string }>
  actualTestEntries: ReadonlyArray<{ file: string; src: string }>
  activeHelpersByTestFile: ReadonlyMap<
    string,
    ReadonlyMap<string, { mountsApp: boolean; mountsAuthGuard: boolean }>
  >
  e2eFiles: readonly string[]
}): {
  pages: DomainPageRecord[]
  coveredIdentities: Set<string>
  coveredCount: number
  missingPages: DomainPageRecord[]
} {
  const pages: DomainPageRecord[] = params.domainPageEntries.map((entry) => ({
    id: entry.relFile,
    name: entry.name,
    relFile: entry.relFile,
    absNoExt: normalizeCoverageModuleKey(entry.filePath),
    routes: [],
  }))
  const { hasExplicitRouteTable, nonDomainRoutes, pageByAbsNoExt, barrelReExports } =
    parseAppDomainRouteTable(params.srcDir, pages)
  const hasHomePage = existsSync(join(params.srcDir, 'pages', 'Home.tsx'))
  if (hasHomePage) nonDomainRoutes.add('/')

  const coveredPageIds = new Set<string>()
  const fallbackUnmatchedRouteIds = new Set<string>()

  const stemNorm = (value: string): string =>
    value
      .toLowerCase()
      .replace(/(?:page|view|screen|detail|list|index)$/i, '')
      .replace(/[^a-z0-9]/g, '')
      .replace(/s$/, '')

  const matchPathWithoutRouteTable = (normPath: string): string | null => {
    if (NON_DOMAIN_ROUTE_RE.test(normPath)) return null
    if (normPath === '/') {
      return hasHomePage ? null : '__route__:/'
    }
    const segs = normPath.split('/').filter(Boolean)
    if (segs.length === 0) return null
    const firstRaw = segs[0]!.toLowerCase().replace(/[^a-z0-9]/g, '')
    const fullRaw = segs
      .join('')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
    const firstStem = stemNorm(segs[0]!)
    const fullStem = stemNorm(segs.join(''))
    const isDetailPage = (p: DomainPageRecord): boolean => /(?:detail|view|single)$/i.test(p.name)
    // 1. Prefer exact normalized match on full path or single-segment name (preserving plural vs singular, e.g. /bookings -> Bookings.tsx).
    for (const p of pages) {
      const pLower = p.name.toLowerCase().replace(/[^a-z0-9]/g, '')
      const pNoPageSuffix = pLower.replace(/(?:page|screen|list|index)$/i, '')
      if (
        pLower === fullRaw ||
        pNoPageSuffix === fullRaw ||
        (segs.length === 1 && (pLower === firstRaw || pNoPageSuffix === firstRaw))
      ) {
        return p.id
      }
    }
    // 2. For multi-segment routes (/bookings/1), prefer Detail pages before collection/list pages.
    if (segs.length >= 2) {
      for (const p of pages) {
        const pLower = p.name.toLowerCase().replace(/[^a-z0-9]/g, '')
        const pStem = stemNorm(p.name)
        if (pLower === fullStem || (isDetailPage(p) && pStem === firstStem)) {
          return p.id
        }
      }
    } else {
      // 3. For single-segment routes (/booking), prefer non-Detail pages before Detail pages.
      for (const p of pages) {
        if (!isDetailPage(p) && stemNorm(p.name) === firstStem) {
          return p.id
        }
      }
    }
    for (const p of pages) {
      const pStem = stemNorm(p.name)
      if (pStem && pStem === firstStem) return p.id
    }
    // Canonicalize trailing instance segment (`/items/123` and `/items/456` -> `/items/:param`)
    // so duplicate concrete routes never inflate count even without an explicit App.tsx route table.
    const canonical =
      segs.length >= 2 ? `/${segs[0]!.toLowerCase()}/:param` : `/${segs[0]!.toLowerCase()}`
    return `__route__:${canonical}`
  }

  const resolveConcreteRoute = (rawPath: string): string | null => {
    const norm = normalizeDomainRoutePath(rawPath)
    if (!norm) return null
    if (NON_DOMAIN_ROUTE_RE.test(norm)) return null
    if (hasExplicitRouteTable) {
      if (nonDomainRoutes.has(norm)) return null
      let best: { id: string; score: number } | null = null
      for (const p of pages) {
        for (const pat of p.routes) {
          const score = routePatternMatchScore(pat, norm)
          if (score !== null && (!best || score > best.score)) {
            best = { id: p.id, score }
          }
        }
      }
      return best ? best.id : null
    }
    return matchPathWithoutRouteTable(norm)
  }

  const extractLiteralRouteFromRegex = (regex: RegExp): string | null => {
    let s = regex.source.trim()
    if (s.startsWith('^')) s = s.slice(1)
    s = s.replace(/^https?\??:\\\/\\\/(?:[^\\/\s]|\\.)+/, '')
    for (let i = 0; i < 4; i++) {
      const prev = s
      s = s.replace(/\$$/, '')
      s = s.replace(/\\b$/, '')
      s = s.replace(/\\\/\?$/, '')
      s = s.replace(/\\\/$/, '')
      s = s.replace(/\(\?:(?:[\\/?#$|]|\\?[^()]*)\)\??$/, '')
      s = s.replace(/\\\?.*$/, '')
      if (s === prev) break
    }
    const unescaped = s.replace(/\\\//g, '/').replace(/\\-/g, '-')
    if (
      /^\/[a-z0-9][a-z0-9/_-]*$/i.test(unescaped) &&
      (regex.test(unescaped) || regex.test(`http://localhost:3000${unescaped}`))
    ) {
      return unescaped
    }
    return null
  }

  const resolveRegexRoute = (regex: RegExp): string | null => {
    if (!isSpecificRouteRegex(regex)) return null
    const literalPath = extractLiteralRouteFromRegex(regex)
    if (literalPath) {
      const resolvedLiteral = resolveConcreteRoute(literalPath)
      if (resolvedLiteral) return resolvedLiteral
    }
    if (hasExplicitRouteTable) {
      const matchedStatic: DomainPageRecord[] = []
      const matchedDynamic: DomainPageRecord[] = []
      for (const p of pages) {
        for (const pat of p.routes) {
          if (nonDomainRoutes.has(pat)) continue
          const sample = sampleRouteForRegex(pat)
          if (!sample) continue
          const numericPath = sample.isDynamic
            ? sample.path.replace(/sample-item-42/g, '42')
            : sample.path
          if (
            regex.test(sample.path) ||
            regex.test(`http://localhost:3000${sample.path}`) ||
            (sample.isDynamic &&
              (regex.test(numericPath) || regex.test(`http://localhost:3000${numericPath}`)))
          ) {
            if (sample.isDynamic) {
              if (!matchedDynamic.includes(p)) matchedDynamic.push(p)
            } else {
              if (!matchedStatic.includes(p)) matchedStatic.push(p)
            }
          }
        }
      }
      if (matchedStatic.length === 1 && matchedDynamic.length === 0) return matchedStatic[0]!.id
      if (matchedDynamic.length === 1) return matchedDynamic[0]!.id
      if (matchedStatic.length === 1) return matchedStatic[0]!.id
      return null
    }
    // Without an explicit route table, extract the literal path prefix from the regex source.
    const lit =
      /\\\/(?!api\\\/|login\b|sign-?in\b|signup\b|register\b)([a-z][a-z0-9_-]*(?:\\\/[a-z0-9_-]+)?)/i.exec(
        regex.source,
      )
    if (!lit?.[1]) return null
    return matchPathWithoutRouteTable(`/${lit[1].replace(/\\\//g, '/')}`)
  }

  const recordResolvedId = (resolved: string | null): void => {
    if (!resolved) return
    if (resolved.startsWith('__route__:')) fallbackUnmatchedRouteIds.add(resolved)
    else coveredPageIds.add(resolved)
  }

  // 1 & 2. Rendered unit tests: imported component renders + resolved route renders.
  for (const entry of params.actualTestEntries) {
    const sf = parseCodeSourceFile(entry.file, entry.src)
    const activeHelpers = params.activeHelpersByTestFile.get(entry.file)
    const hasRoutedHelperCall = Boolean(
      activeHelpers &&
      [...activeHelpers.entries()].some(
        ([fnName, meta]) => meta.mountsApp && new RegExp(`\\b${fnName}\\s*\\(`).test(entry.src),
      ),
    )
    const testMounts =
      /\b(?:createRoot|mountApp|render(?:[A-Z]\w*)?)\s*\(/.test(entry.src) || hasRoutedHelperCall
    if (!testMounts) continue

    const { strings: constStrings } = collectLocalStringConsts(sf)
    const mockedModules = new Set<string>()
    const collectMocks = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const callee = unwrapParens(node.expression)
        if (
          ts.isPropertyAccessExpression(callee) &&
          ts.isIdentifier(callee.expression) &&
          (callee.expression.text === 'vi' || callee.expression.text === 'jest') &&
          callee.name.text === 'mock' &&
          node.arguments[0] &&
          ts.isStringLiteral(unwrapParens(node.arguments[0]))
        ) {
          const spec = (unwrapParens(node.arguments[0]) as ts.StringLiteral).text
          if (spec.startsWith('.')) {
            mockedModules.add(normalizeCoverageModuleKey(resolve(dirname(entry.file), spec)))
          }
        }
      }
      ts.forEachChild(node, collectMocks)
    }
    collectMocks(sf)

    const importedPageByLocal = new Map<string, DomainPageRecord>()
    const importedPageNsByLocal = new Map<string, Map<string, DomainPageRecord>>()
    let mountsAppInFile = hasRoutedHelperCall

    for (const stmt of sf.statements) {
      if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
        const spec = stmt.moduleSpecifier.text
        const clause = stmt.importClause
        if (!clause || clause.isTypeOnly || !spec.startsWith('.')) continue
        const targetKey = normalizeCoverageModuleKey(resolve(dirname(entry.file), spec))
        if (mockedModules.has(targetKey)) continue
        const directPage = pageByAbsNoExt.get(targetKey)
        const barrel = barrelReExports.get(targetKey)
        if (clause.name) {
          if (directPage) importedPageByLocal.set(clause.name.text, directPage)
          else if (barrel?.has('default'))
            importedPageByLocal.set(clause.name.text, barrel.get('default')!)
        }
        const nb = clause.namedBindings
        if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            if (el.isTypeOnly) continue
            const imported = (el.propertyName ?? el.name).text
            if (directPage) importedPageByLocal.set(el.name.text, directPage)
            else if (barrel?.has(imported))
              importedPageByLocal.set(el.name.text, barrel.get(imported)!)
          }
        } else if (nb && ts.isNamespaceImport(nb) && barrel) {
          importedPageNsByLocal.set(nb.name.text, barrel)
        }
      }
    }

    // Track loop/each parameter values (`it.each(['/a', '/b'])('...', (route) => renderRoute(route))`).
    const scopedParamArrays = new Map<string, string[]>()

    const visitUnit = (node: ts.Node): void => {
      // Imported component JSX render `<Page />` or `<Ns.Page />`
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName
        if (ts.isIdentifier(tag)) {
          if (tag.text === 'App') mountsAppInFile = true
          const page = importedPageByLocal.get(tag.text)
          if (page) coveredPageIds.add(page.id)
          // `<MemoryRouter initialEntries={['/editor']} />`
          if (tag.text === 'MemoryRouter') {
            for (const attr of node.attributes.properties) {
              if (
                ts.isJsxAttribute(attr) &&
                ts.isIdentifier(attr.name) &&
                attr.name.text === 'initialEntries' &&
                attr.initializer &&
                ts.isJsxExpression(attr.initializer) &&
                attr.initializer.expression
              ) {
                const initExpr = unwrapParens(attr.initializer.expression)
                const items = ts.isArrayLiteralExpression(initExpr) ? initExpr.elements : [initExpr]
                for (const item of items) {
                  for (const val of extractRouteExprValues(item, constStrings, scopedParamArrays)) {
                    recordResolvedId(resolveConcreteRoute(val))
                  }
                }
              }
            }
          }
        } else if (ts.isPropertyAccessExpression(tag) && ts.isIdentifier(tag.expression)) {
          const page = importedPageNsByLocal.get(tag.expression.text)?.get(tag.name.text)
          if (page) coveredPageIds.add(page.id)
        }
      } else if (ts.isCallExpression(node)) {
        const callee = unwrapParens(node.expression)
        // `it.each(['/a', '/b'])('...', (p) => ...)` / `test.for([...])`
        if (
          ts.isCallExpression(callee) &&
          ts.isPropertyAccessExpression(callee.expression) &&
          (callee.expression.name.text === 'each' || callee.expression.name.text === 'for') &&
          callee.arguments[0]
        ) {
          const arrArg = unwrapParens(callee.arguments[0])
          const routeItems: string[] = []
          if (ts.isArrayLiteralExpression(arrArg)) {
            for (const el of arrArg.elements) {
              const u = unwrapParens(el)
              if (ts.isStringLiteral(u) || ts.isNoSubstitutionTemplateLiteral(u)) {
                routeItems.push(u.text)
              } else if (ts.isArrayLiteralExpression(u) && u.elements[0]) {
                const first = unwrapParens(u.elements[0])
                if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
                  routeItems.push(first.text)
                }
              } else if (ts.isObjectLiteralExpression(u)) {
                for (const p of u.properties) {
                  if (ts.isPropertyAssignment(p)) {
                    const uVal = unwrapParens(p.initializer)
                    if (
                      (ts.isStringLiteral(uVal) || ts.isNoSubstitutionTemplateLiteral(uVal)) &&
                      uVal.text.startsWith('/')
                    ) {
                      routeItems.push(uVal.text)
                    }
                  }
                }
              }
            }
          }
          if (routeItems.length > 0) {
            const cb = node.arguments.find((a) => {
              const u = unwrapParens(a)
              return ts.isArrowFunction(u) || ts.isFunctionExpression(u)
            })
            if (cb) {
              const fn = unwrapParens(cb) as ts.ArrowFunction | ts.FunctionExpression
              const firstParam = fn.parameters[0]
              if (firstParam && ts.isIdentifier(firstParam.name)) {
                scopedParamArrays.set(firstParam.name.text, routeItems)
                ts.forEachChild(node, visitUnit)
                scopedParamArrays.delete(firstParam.name.text)
                return
              }
            }
          }
        }
        // `React.createElement(Page, ...)` / `createElement(Page, ...)`
        const isCreateElement =
          (ts.isIdentifier(callee) && callee.text === 'createElement') ||
          (ts.isPropertyAccessExpression(callee) && callee.name.text === 'createElement')
        if (isCreateElement && node.arguments[0]) {
          const arg0 = unwrapParens(node.arguments[0])
          if (ts.isIdentifier(arg0)) {
            if (arg0.text === 'App') mountsAppInFile = true
            const page = importedPageByLocal.get(arg0.text)
            if (page) coveredPageIds.add(page.id)
          } else if (ts.isPropertyAccessExpression(arg0) && ts.isIdentifier(arg0.expression)) {
            const page = importedPageNsByLocal.get(arg0.expression.text)?.get(arg0.name.text)
            if (page) coveredPageIds.add(page.id)
          }
        }
        // Verified routed helper calls: `renderRoute('/editor')`, `openRoute('/feed')`, `renderRoute()`
        if (ts.isIdentifier(callee) && activeHelpers?.get(callee.text)?.mountsApp) {
          if (node.arguments.length === 0) {
            recordResolvedId(resolveConcreteRoute('/'))
          } else {
            const arg0 = node.arguments[0]!
            const vals = extractRouteExprValues(arg0, constStrings, scopedParamArrays)
            for (const val of vals) recordResolvedId(resolveConcreteRoute(val))
          }
        }
        // `history.pushState(null, '', '/editor')` / `replaceState` / `navigate('/editor')` when `<App />` is mounted
        if (mountsAppInFile) {
          if (
            ts.isPropertyAccessExpression(callee) &&
            (callee.name.text === 'pushState' || callee.name.text === 'replaceState') &&
            node.arguments.length >= 3
          ) {
            for (const val of extractRouteExprValues(
              node.arguments[2]!,
              constStrings,
              scopedParamArrays,
            )) {
              recordResolvedId(resolveConcreteRoute(val))
            }
          } else if (ts.isIdentifier(callee) && callee.text === 'navigate' && node.arguments[0]) {
            for (const val of extractRouteExprValues(
              node.arguments[0],
              constStrings,
              scopedParamArrays,
            )) {
              recordResolvedId(resolveConcreteRoute(val))
            }
          }
        }
      }
      ts.forEachChild(node, visitUnit)
    }
    visitUnit(sf)
  }

  // 3 & 4. Playwright E2E specs: `page.goto(...)` with rendered assertions AND click-driven
  // destinations with URL + visible-result assertions.
  const RENDERED_ASSERT_METHODS = new Set([
    'toBeVisible',
    'toHaveText',
    'toContainText',
    'toHaveCount',
    'toHaveValue',
    'toBeAttached',
    'toBeEnabled',
    'toBeDisabled',
    'toHaveAttribute',
    'toBeChecked',
    'toMatchAriaSnapshot',
    'toHaveTitle',
  ])
  const PLAYWRIGHT_LOCATOR_METHODS = new Set([
    'getByRole',
    'getByText',
    'getByLabel',
    'getByPlaceholder',
    'getByTestId',
    'getByAltText',
    'getByTitle',
    'locator',
  ])
  const INTERACTIVE_LOCATOR_ACTIONS = new Set([
    'click',
    'dblclick',
    'fill',
    'type',
    'press',
    'check',
    'uncheck',
    'selectOption',
  ])

  type E2eUrlTarget =
    { kind: 'path'; path: string } | { kind: 'regex'; regex: RegExp } | { kind: 'invalid' }

  type E2eTimelineEvent =
    | { kind: 'goto'; path: string | null }
    | { kind: 'click'; hasDomTarget: boolean }
    | { kind: 'url-assert'; target: E2eUrlTarget }
    | { kind: 'render-assert' }

  const parseUrlTarget = (
    expr: ts.Expression,
    constStrings: ReadonlyMap<string, string>,
  ): E2eUrlTarget => {
    const node = unwrapParens(expr)
    if (ts.isRegularExpressionLiteral(node)) {
      const text = node.text
      const lastSlash = text.lastIndexOf('/')
      if (lastSlash > 0) {
        try {
          const regex = new RegExp(text.slice(1, lastSlash), text.slice(lastSlash + 1))
          return { kind: 'regex', regex }
        } catch (_error) {
          return { kind: 'invalid' }
        }
      }
      return { kind: 'invalid' }
    }
    const vals = extractRouteExprValues(node, constStrings)
    if (vals[0]) {
      const norm = normalizeDomainRoutePath(vals[0])
      if (norm) return { kind: 'path', path: norm }
    }
    return { kind: 'invalid' }
  }

  const exprContainsLocatorOrDomRead = (expr: ts.Expression): boolean => {
    let found = false
    const walk = (n: ts.Node): void => {
      if (found) return
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
        const name = n.expression.name.text
        if (
          PLAYWRIGHT_LOCATOR_METHODS.has(name) ||
          name === 'textContent' ||
          name === 'innerText' ||
          name === 'inputValue' ||
          name === 'count'
        ) {
          found = true
          return
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(expr)
    return found
  }

  const isUrlTargetAuthRedirect = (target: E2eUrlTarget): boolean => {
    if (target.kind === 'path') return /^\/(?:login|sign-?in|signup|register)\b/i.test(target.path)
    if (target.kind === 'regex') return target.regex.test('/login') || target.regex.test('/signin')
    return false
  }

  for (const e2eFile of params.e2eFiles) {
    let raw: string
    try {
      raw = readFileSync(e2eFile, 'utf8')
    } catch (_error) {
      continue
    }
    const sf = parseCodeSourceFile(e2eFile, raw)
    const { strings: constStrings } = collectLocalStringConsts(sf)

    const localHelpers = new Map<string, ts.FunctionLikeDeclarationBase>()
    for (const stmt of sf.statements) {
      if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) {
        localHelpers.set(stmt.name.text, stmt)
      } else if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (ts.isIdentifier(decl.name) && decl.initializer) {
            const init = unwrapParens(decl.initializer)
            if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
              localHelpers.set(decl.name.text, init)
            }
          }
        }
      }
    }

    const collectEvents = (
      node: ts.Node,
      events: E2eTimelineEvent[],
      depth: number,
      visitedHelpers: Set<string>,
    ): void => {
      if (ts.isCallExpression(node)) {
        const callee = unwrapParens(node.expression)
        if (ts.isPropertyAccessExpression(callee)) {
          const method = callee.name.text
          // `page.goto(url)`
          if (method === 'goto' && node.arguments[0]) {
            const vals = extractRouteExprValues(node.arguments[0], constStrings)
            const norm = vals[0] ? normalizeDomainRoutePath(vals[0]) : null
            events.push({ kind: 'goto', path: norm })
            return
          }
          // `page.waitForURL(target)`
          if (method === 'waitForURL' && node.arguments[0]) {
            events.push({
              kind: 'url-assert',
              target: parseUrlTarget(node.arguments[0], constStrings),
            })
            return
          }
          // `page.waitForSelector(...)` / `locator.waitFor(...)`
          if (method === 'waitForSelector' || method === 'waitFor') {
            events.push({ kind: 'render-assert' })
            return
          }
          // `expect(page).toHaveURL(target)` / `expect(locator).toBeVisible()` / `expect(page.url()).toContain(...)`
          const rootTarget = unwrapParens(callee.expression)
          const innerExpect =
            ts.isPropertyAccessExpression(rootTarget) &&
            (rootTarget.name.text === 'not' || rootTarget.name.text === 'resolves')
              ? unwrapParens(rootTarget.expression)
              : rootTarget
          if (
            ts.isCallExpression(innerExpect) &&
            ts.isIdentifier(unwrapParens(innerExpect.expression)) &&
            (unwrapParens(innerExpect.expression) as ts.Identifier).text === 'expect'
          ) {
            if (method === 'toHaveURL' && node.arguments[0]) {
              events.push({
                kind: 'url-assert',
                target: parseUrlTarget(node.arguments[0], constStrings),
              })
              return
            }
            if (RENDERED_ASSERT_METHODS.has(method)) {
              events.push({ kind: 'render-assert' })
              return
            }
            const expectArg = innerExpect.arguments[0]
            if (expectArg) {
              const expectArgText = expectArg.getText(sf)
              if (
                /\burl\s*\(\s*\)/.test(expectArgText) &&
                (method === 'toContain' ||
                  method === 'toMatch' ||
                  method === 'toBe' ||
                  method === 'toEqual') &&
                node.arguments[0]
              ) {
                events.push({
                  kind: 'url-assert',
                  target: parseUrlTarget(node.arguments[0], constStrings),
                })
                return
              }
              if (exprContainsLocatorOrDomRead(expectArg)) {
                events.push({ kind: 'render-assert' })
                return
              }
            }
          }
          // Click / press navigation interaction: satisfies rendered DOM proof for a prior explicit goto
          // (not redirected), while never counting as a visible-result assertion for a prior click destination.
          if (method === 'click' || method === 'dblclick') {
            events.push({
              kind: 'click',
              hasDomTarget: exprContainsLocatorOrDomRead(callee.expression),
            })
            return
          }
          if (
            method === 'press' &&
            node.arguments[0] &&
            ts.isStringLiteral(unwrapParens(node.arguments[0])) &&
            (unwrapParens(node.arguments[0]) as ts.StringLiteral).text === 'Enter'
          ) {
            events.push({
              kind: 'click',
              hasDomTarget: exprContainsLocatorOrDomRead(callee.expression),
            })
            return
          }
          if (
            INTERACTIVE_LOCATOR_ACTIONS.has(method) &&
            exprContainsLocatorOrDomRead(callee.expression)
          ) {
            events.push({ kind: 'render-assert' })
            return
          }
        } else if (
          ts.isIdentifier(callee) &&
          depth < 2 &&
          localHelpers.has(callee.text) &&
          !visitedHelpers.has(callee.text)
        ) {
          const helper = localHelpers.get(callee.text)!
          if (helper.body) {
            const nextVisited = new Set(visitedHelpers)
            nextVisited.add(callee.text)
            collectEvents(helper.body, events, depth + 1, nextVisited)
            return
          }
        }
      }
      ts.forEachChild(node, (child) => collectEvents(child, events, depth, visitedHelpers))
    }

    const evaluateTestEvents = (events: readonly E2eTimelineEvent[]): void => {
      let currentGotoPath: string | null = null
      let gotoHasRender = false
      let gotoRedirectedAway = false
      let clickActive = false
      let clickHasRender = false
      let clickUrlTargets: E2eUrlTarget[] = []

      const flushGoto = (): void => {
        if (currentGotoPath && gotoHasRender && !gotoRedirectedAway) {
          recordResolvedId(resolveConcreteRoute(currentGotoPath))
        }
        currentGotoPath = null
        gotoHasRender = false
        gotoRedirectedAway = false
      }

      const flushClick = (): void => {
        if (clickActive && clickHasRender && clickUrlTargets.length > 0) {
          for (const target of clickUrlTargets) {
            if (target.kind === 'path') recordResolvedId(resolveConcreteRoute(target.path))
            else if (target.kind === 'regex') recordResolvedId(resolveRegexRoute(target.regex))
          }
        }
        clickActive = false
        clickHasRender = false
        clickUrlTargets = []
      }

      for (const ev of events) {
        if (ev.kind === 'goto') {
          flushGoto()
          flushClick()
          currentGotoPath = ev.path
          gotoHasRender = false
          gotoRedirectedAway = false
        } else if (ev.kind === 'click') {
          if (currentGotoPath && !gotoRedirectedAway && ev.hasDomTarget) {
            gotoHasRender = true
          }
          flushGoto()
          flushClick()
          clickActive = true
          clickHasRender = false
          clickUrlTargets = []
        } else if (ev.kind === 'url-assert') {
          if (clickActive) {
            clickUrlTargets.push(ev.target)
          } else if (currentGotoPath && !gotoHasRender && isUrlTargetAuthRedirect(ev.target)) {
            if (!/^\/(?:login|sign-?in|signup|register)\b/i.test(currentGotoPath)) {
              gotoRedirectedAway = true
            }
          }
        } else if (ev.kind === 'render-assert') {
          if (clickActive) clickHasRender = true
          else if (currentGotoPath && !gotoRedirectedAway) gotoHasRender = true
        }
      }
      flushGoto()
      flushClick()
    }

    const testBodies: ts.Node[] = []
    const findTests = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const callee = unwrapParens(node.expression)
        const name = ts.isIdentifier(callee)
          ? callee.text
          : ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)
            ? callee.expression.text
            : ''
        if ((name === 'test' || name === 'it') && node.arguments.length >= 2) {
          const lastArg = unwrapParens(node.arguments[node.arguments.length - 1]!)
          if ((ts.isArrowFunction(lastArg) || ts.isFunctionExpression(lastArg)) && lastArg.body) {
            const isDescribe =
              ts.isPropertyAccessExpression(callee) && callee.name.text === 'describe'
            if (!isDescribe) {
              testBodies.push(lastArg.body)
              return
            }
          }
        }
      }
      ts.forEachChild(node, findTests)
    }
    findTests(sf)
    if (testBodies.length === 0) testBodies.push(sf)

    for (const body of testBodies) {
      const events: E2eTimelineEvent[] = []
      collectEvents(body, events, 0, new Set())
      evaluateTestEvents(events)
    }
  }

  const coveredIdentities = new Set<string>([...coveredPageIds, ...fallbackUnmatchedRouteIds])
  const coveredCount = Math.min(pages.length, coveredIdentities.size)
  const missingPages = pages.filter((p) => !coveredPageIds.has(p.id))
  return { pages, coveredIdentities, coveredCount, missingPages }
}

/**
 * Scan one workspace package directory for general static quality issues.
 *
 * @param root - Project root (used to format relative paths).
 * @param dir - Package directory being linted (`api/`, `app/`, or `.`).
 * @returns Blocking `errors` and actionable `warnings` (`path:line: message`).
 */
export function runStaticQualityChecks(root: string, dir: string): StaticQualityResult {
  const {
    all: deps,
    runtime: runtimeDeps,
    hasManifest,
    isStatic: dirIsStatic,
  } = readPackageManifest(dir)
  const rootManifest = dir !== root ? readPackageManifest(root) : null
  const isStatic = dirIsStatic || Boolean(rootManifest?.isStatic)
  const hasUiBondFile = walkFiles(join(dir, 'src', 'bonds'), (_, name) =>
    /\.[cm]?[jt]sx?$/.test(name),
  ).some((f) =>
    /\bfrom\s+['"]@molecule\/app-(?:ui|styling|bonds-default)(?:[/-][^'"]*)?['"]/.test(
      stripCommentsPreservingLines(readFileSync(f, 'utf8')),
    ),
  )
  const hasMoleculeUi =
    hasUiBondFile ||
    [...deps].some(
      (d) =>
        d === '@molecule/app-ui' ||
        d.startsWith('@molecule/app-ui-') ||
        d === '@molecule/app-styling' ||
        d.startsWith('@molecule/app-styling-') ||
        d === '@molecule/app-bonds-default' ||
        d.startsWith('@molecule/app-bonds-default-') ||
        /^@molecule\/app-[a-z0-9-]+-ui(?:$|-)/.test(d),
    )
  const hasMoleculeReact = deps.has('@molecule/app-react')
  const hasMoleculeApi = [...deps].some((d) => d.startsWith('@molecule/api-'))
  const hasUserResource = deps.has('@molecule/api-resource-user')
  const hasSqliteDb = deps.has('@molecule/api-database-sqlite')
  const errors: string[] = []
  const warnings: string[] = []
  const diagnostics: StaticQualityDiagnostic[] = []
  const localQueryFileCache = new Map<string, ExportedQueryFileInfo>()

  const reportError = (
    file: string,
    line: number,
    message: string,
    meta?: { ruleId?: string; remediationKey?: string; binding?: string; remedy?: string },
  ): void => {
    const rel = relative(root, file).replace(/\\/g, '/')
    const { ruleId, remediationKey, cleanMessage } = classifyStaticQualityRule(message, meta)
    errors.push(`${rel}:${line}: Molecule static quality [${ruleId}]: ${cleanMessage}`)
    diagnostics.push({
      source: 'molecule-static-quality',
      ruleId,
      severity: 'error',
      file: rel,
      line,
      message: cleanMessage,
      remediationKey,
      ...(meta?.binding ? { binding: meta.binding } : {}),
      ...(meta?.remedy ? { remedy: meta.remedy } : {}),
    })
  }
  const reportWarning = (
    file: string,
    line: number,
    message: string,
    meta?: { ruleId?: string; remediationKey?: string; binding?: string; remedy?: string },
  ): void => {
    const rel = relative(root, file).replace(/\\/g, '/')
    const { ruleId, remediationKey, cleanMessage } = classifyStaticQualityRule(message, meta)
    warnings.push(`${rel}:${line}: ${cleanMessage}`)
    diagnostics.push({
      source: 'molecule-static-quality',
      ruleId,
      severity: 'warning',
      file: rel,
      line,
      message: cleanMessage,
      remediationKey,
      ...(meta?.binding ? { binding: meta.binding } : {}),
      ...(meta?.remedy ? { remedy: meta.remedy } : {}),
    })
  }

  const gitScope = resolveGitScopeContext(dir)
  const scoped = gitScope.scoped
  const inScope = (file: string): boolean => !scoped || scoped.has(resolve(file))

  const srcDir = join(dir, 'src')
  const allSrcFiles = walkFiles(srcDir, (_, name) => /\.[cm]?[jt]sx?$/.test(name))
  const codeFiles = allSrcFiles.filter(inScope)
  const scannedTestFiles: Array<{ file: string; stripped: string }> = []

  const hasStaticMarkdownDep =
    deps.has('@molecule/app-markdown-marked') || deps.has('@molecule/app-markdown')
  const staticPipelineSources: string[] = []
  if (isStatic && hasStaticMarkdownDep) {
    for (const f of allSrcFiles) {
      const r = relative(srcDir, f).replace(/\\/g, '/')
      if (TEST_FILE_RE.test(f) || TEST_HELPER_DIR_RE.test(r)) continue
      if (!STATIC_CONTENT_FILE_RE.test(r)) continue
      staticPipelineSources.push(stripCommentsPreservingLines(readFileSync(f, 'utf8')))
    }
    for (const pluginName of [
      'vite-content-plugin.ts',
      'vite-content-plugin.js',
      'vite-content-plugin.mjs',
    ]) {
      const pluginPath = join(dir, pluginName)
      if (existsSync(pluginPath)) {
        staticPipelineSources.push(stripCommentsPreservingLines(readFileSync(pluginPath, 'utf8')))
      }
    }
  }
  const hasStaticContentMarkdown =
    isStatic &&
    hasStaticMarkdownDep &&
    staticPipelineSources.some((src) => usesSafeMarkdownBond(src)) &&
    !staticPipelineSources.some((src) => hasUnsafeMarkdownSanitize(src))

  for (const file of codeFiles) {
    const raw = readFileSync(file, 'utf8')
    const relInSrc = relative(srcDir, file).replace(/\\/g, '/')
    const stripped = stripCommentsPreservingLines(raw)

    const isTestHelper = TEST_HELPER_DIR_RE.test(relInSrc)
    if (TEST_FILE_RE.test(file) || isTestHelper) {
      if (TEST_FILE_RE.test(file)) scannedTestFiles.push({ file, stripped })
      const looseMatch = LOOSE_STATUS_RE.exec(stripped)
      if (looseMatch) {
        reportError(
          file,
          lineAt(stripped, looseMatch.index),
          'Loose HTTP status assertion can silently pass on 500 errors: assert the exact expected status code (e.g. expect(res.status).toBe(403)).',
        )
      }
      const sleepMatch = SLEEP_IN_TEST_RE.exec(stripped)
      if (sleepMatch) {
        reportError(
          file,
          lineAt(stripped, sleepMatch.index),
          'Avoid setTimeout sleep loops in tests: await act(async () => { await Promise.resolve() }) or wait on a real promise/DOM condition.',
        )
      }
      const anyMatch = ANY_IN_CODE_RE.exec(stripped)
      if (anyMatch) {
        reportError(
          file,
          lineAt(stripped, anyMatch.index),
          "Avoid 'any' in tests: use typed helpers or narrow from unknown.",
        )
      }
      const disableMatch = ESLINT_DISABLE_RE.exec(raw)
      if (disableMatch) {
        reportError(
          file,
          lineAt(raw, disableMatch.index),
          "Avoid 'eslint-disable' in tests: fix the underlying lint issue instead.",
        )
      }
      const condVitest = /\bif\s*\(\s*(?:isVitest|runningUnderVitest|inVitest)\s*\)/.exec(stripped)
      if (condVitest) {
        reportError(
          file,
          lineAt(stripped, condVitest.index),
          'Do not wrap test suites in if (isVitest/runningUnderVitest): register describe()/it() unconditionally so Vitest cannot silently pass 0 tests.',
        )
      }
      const nulMatch = /\\u0000|\\x00|\0/.exec(raw)
      if (nulMatch) {
        reportError(
          file,
          lineAt(raw, nulMatch.index),
          'Test contains a NUL byte (\\u0000) which can make negative assertions vacuously pass: remove the stray NUL character.',
        )
      }
      if (hasMoleculeUi) {
        const uiDblCast = /\bas\s+unknown\s+as\b/.exec(stripped)
        if (uiDblCast) {
          reportError(
            file,
            lineAt(stripped, uiDblCast.index),
            "Avoid 'as unknown as' double-casts in frontend tests: use properly typed helpers or runtime type guards.",
          )
        }
        const lsClear = /\b(?:window\.)?localStorage\.clear\s*\(/.exec(stripped)
        if (lsClear) {
          reportError(
            file,
            lineAt(stripped, lsClear.index),
            'Do not call localStorage.clear() in frontend tests: auth uses memory storage and Node 25+ native localStorage shadows jsdom, crashing localStorage.clear(). Reset getQueryClient().clear() and auth state instead.',
          )
        }
        const unawaitedLogout = /(?<!await\s)\bauthClient\.logout\s*\(/.exec(stripped)
        if (unawaitedLogout) {
          reportError(
            file,
            lineAt(stripped, unawaitedLogout.index),
            'Await authClient.logout() in tests before unstubbing fetch so async teardown does not leak across tests.',
          )
        }
        if (deps.has('@molecule/app-query')) {
          const regularTests = (
            stripped.match(/\b(?:it|test)(?:\.(?:only|concurrent|sequential|fails))?\s*\(/g) ?? []
          ).length
          let parameterizedTests = 0
          for (const pm of stripped.matchAll(
            /\b(?:it|test)(?:\.(?:only|concurrent|sequential))?\.(?:each|for)\s*(\(|`)/g,
          )) {
            const after = stripped.slice(
              (pm.index ?? 0) + pm[0].length,
              (pm.index ?? 0) + pm[0].length + 200,
            )
            // Single-item literal array like it.each(['only']) counts as 1; tables with 2+ items or variables count as 2.
            const singleLiteralArr =
              /^\s*\[\s*(?:'[^']*?'|"[^"]*?"|`[^`]*?`|\d+|true|false)\s*,?\s*\]\s*\)/.test(after)
            parameterizedTests += singleLiteralArr ? 1 : 2
          }
          const testCaseCount = regularTests + parameterizedTests
          const importedRenderRouteAliases = new Set<string>()
          for (const im of stripped.matchAll(/\bimport\s+\{([^}]+)\}\s+from\s+['"][^'"]+['"]/g)) {
            for (const rawSpec of im[1]!.split(',')) {
              const cleaned = rawSpec.trim().replace(/^type\s+/, '')
              const asMatch = /^renderRoute\s+as\s+(\w+)$/.exec(cleaned)
              if (asMatch?.[1]) importedRenderRouteAliases.add(asMatch[1])
              else if (cleaned === 'renderRoute') importedRenderRouteAliases.add('renderRoute')
            }
          }
          const callsImportedRenderRoute = [...importedRenderRouteAliases].some((fn) =>
            new RegExp(`\\b${fn}\\s*\\(`).test(stripped),
          )
          const disablesRenderRouteQueryClear = [...importedRenderRouteAliases].some((fn) =>
            new RegExp(`\\b${fn}\\s*\\([^)]*\\bclearQueryCache\\s*:\\s*false\\b`).test(stripped),
          )
          const rendersApp = /\bMemoryRouter\b|<App\b/.test(stripped) || callsImportedRenderRoute
          const assignedQueryVars = [
            ...stripped.matchAll(
              /\b(?:const|let|var)\s+(\w+)\s*=\s*(?:getQueryClient|getProvider)\s*\(\s*\)/g,
            ),
          ].map((m) => m[1]!)
          const hasAssignedQueryClear = assignedQueryVars.some((v) =>
            new RegExp(`\\b${v}\\s*\\??\\.(?:clear|reset)\\s*\\(`).test(stripped),
          )
          const hasQueryIsolation =
            /\b(?:getQueryClient|getProvider)\s*\(\s*\)\s*\??\.(?:clear|reset)\s*\(/.test(
              stripped,
            ) ||
            /\b(?:resetQueryClient|clearQueryCache)\s*\(/.test(stripped) ||
            /\bquery(?:Client|Cache|Provider)\w*\s*\??\.(?:clear|reset)\s*\(/i.test(stripped) ||
            hasAssignedQueryClear ||
            (callsImportedRenderRoute && !disablesRenderRouteQueryClear)
          if (testCaseCount >= 2 && rendersApp && !hasQueryIsolation) {
            reportError(
              file,
              1,
              'Multi-test frontend suite mounts <App> without clearing the shared @molecule/app-query cache: call getQueryClient().clear() (or getProvider().clear()) in beforeEach/afterEach, or use renderRoute() from test-utils/renderApp.js so cached responses cannot bleed across tests.',
            )
          }
        }
      }
      const hasHttpApiServerDep = [...deps].some(
        (d) =>
          d === 'express' ||
          d === 'fastify' ||
          d === 'koa' ||
          d === 'hono' ||
          d.startsWith('@molecule/api-server-') ||
          d.startsWith('@molecule/api-resource-') ||
          d.startsWith('@molecule/api-database-'),
      )
      const isPureStaticSite =
        (isStatic || deps.has('@molecule/api-static-site')) && !hasHttpApiServerDep
      if (hasMoleculeApi && !isPureStaticSite) {
        const hardLocal = /['"`]https?:\/\/(?:localhost|127\.0\.0\.1):(?:4000|3000|5173)\b/.exec(
          stripped,
        )
        if (hardLocal) {
          reportError(
            file,
            lineAt(stripped, hardLocal.index),
            `API test hardcodes a live dev server URL (${hardLocal[0].slice(1)}): start an ephemeral in-process HTTP server (server.listen(0)) against a temp SQLite DB so npm test runs standalone without ECONNREFUSED.`,
          )
        }
      }
      if (hasMoleculeApi) {
        const envLoad =
          /\b(?:process\.)?loadEnvFile\s*\(|readFileSync\s*\([^\n)]{0,120}\.env['"`)]/.exec(
            stripped,
          )
        if (envLoad) {
          reportError(
            file,
            lineAt(stripped, envLoad.index),
            'API test reads gitignored .env directly: exported repos omit .env, causing ENOENT in npm test. Set test env defaults in code or rely on auto-generated dev keys.',
          )
        }
      }
      continue
    }

    if (hasManifest && (hasMoleculeApi || hasMoleculeUi) && runtimeDeps.size >= 4) {
      const staticImportRe =
        /^\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\s+from\s+)?['"]([^'"\n]+)['"]/gm
      let impMatch: RegExpExecArray | null
      while ((impMatch = staticImportRe.exec(stripped)) !== null) {
        const clause = impMatch[0]
        // Skip `import { type Foo, type Bar } from '...'` where every specifier is type-only.
        const brace = /\{([^}]*)\}/.exec(clause)
        if (brace) {
          const items = brace[1]
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
          if (items.length > 0 && items.every((s) => s.startsWith('type '))) continue
        }
        const pkg = barePackageName(impMatch[1])
        if (!pkg || runtimeDeps.has(pkg)) continue
        // On static sites (`projectType: 'static'`), build-time Node generators
        // (`content-loader.ts`, `entry-server.tsx`, Vite plugins) legitimately
        // declare `@molecule/api-*` and build-time libs in `devDependencies`.
        if (isStatic && deps.has(pkg)) continue
        reportError(
          file,
          lineAt(stripped, impMatch.index),
          `Imports '${pkg}' without declaring it in ${relative(root, join(dir, 'package.json')).replace(/\\/g, '/')} dependencies: add '${pkg}' to dependencies so strict/non-hoisted builds do not break.`,
        )
      }
    }

    if (hasMoleculeUi) {
      const isThemeOrBond =
        relInSrc.startsWith('bonds/') ||
        relInSrc.startsWith('locales/') ||
        basename(file).toLowerCase().startsWith('theme')
      if (!isThemeOrBond) {
        const lines = stripped.split('\n')
        for (let idx = 0; idx < lines.length; idx++) {
          const line = lines[idx]
          if (line.includes('dark:')) continue
          const twMatch = HARDCODED_LIGHT_NEUTRAL_RE.exec(line)
          if (twMatch && twMatch[1] !== 'text-white') {
            reportError(
              file,
              idx + 1,
              `Hardcoded Tailwind color '${twMatch[1]}' breaks dark mode and ClassMap theming: use getClassMap() semantic tokens (cm.surface, cm.bg, cm.textMuted, cm.border) or @molecule/app-ui-react components.`,
            )
            break
          }
        }
      }
      const principalMatch = STATIC_PRINCIPAL_RE.exec(stripped)
      if (principalMatch) {
        reportError(
          file,
          lineAt(stripped, principalMatch.index),
          "Static query principal leaks cached data across signed-in accounts: pass viewer ? String(viewer) : 'public'.",
        )
      }
      const nestedMatch = NESTED_LINK_BUTTON_RE.exec(stripped)
      if (nestedMatch) {
        reportError(
          file,
          lineAt(stripped, nestedMatch.index),
          'Do not nest <Button> inside <Link>: style <Link> directly with cm.button(...) instead.',
        )
      }
      const spanBtnMatch = /<span\b[^>]*className=\{[^}]*\bcm\.button\s*\(/.exec(stripped)
      if (spanBtnMatch) {
        reportError(
          file,
          lineAt(stripped, spanBtnMatch.index),
          'Do not style a non-interactive <span> with cm.button(...): use cm.badge(...) for status/tag pills or <Button>/<Link> for interactive controls.',
        )
      }
      const linkTabMatch = /<(?:Link|NavLink)\b[^>]*\brole\s*=\s*\{?['"]tab['"]\}?/.exec(stripped)
      if (linkTabMatch) {
        reportError(
          file,
          lineAt(stripped, linkTabMatch.index),
          "Do not put role='tab' on router <Link>/<NavLink> elements without full tabpanel/aria-controls/arrow-key wiring: use <nav> with aria-current='page' (or <Tabs> from @molecule/app-ui-react).",
        )
      }
      const uncheckedEventCast =
        /\b(?:e|event)\.target\.value\s+as\s+[A-Z]\w+|\b(?:value|val)\s+as\s+[A-Z][A-Za-z0-9_]+/.exec(
          stripped,
        )
      if (uncheckedEventCast) {
        reportError(
          file,
          lineAt(stripped, uncheckedEventCast.index),
          `Unchecked 'as Type' assertion (${uncheckedEventCast[0]}): narrow with a runtime type guard helper instead.`,
        )
      }
      const uiDblCastProd = /\bas\s+unknown\s+as\b/.exec(stripped)
      if (uiDblCastProd && !relInSrc.startsWith('bonds/')) {
        reportError(
          file,
          lineAt(stripped, uiDblCastProd.index),
          "Avoid 'as unknown as' double-casts: use properly typed helpers or runtime type guards.",
        )
      }
      const uiErrCast = /\b(?:err|error|caught|e)\s+as\s+\{[^}\n]{1,60}\}/.exec(stripped)
      if (uiErrCast && !relInSrc.startsWith('bonds/')) {
        reportError(
          file,
          lineAt(stripped, uiErrCast.index),
          "Avoid casting caught errors with 'as { ... }': use isHttpError(err) from '@molecule/app-http' or err instanceof Error instead.",
        )
      }
      if (!relInSrc.startsWith('bonds/') && !relInSrc.startsWith('locales/')) {
        const twImportant =
          /(?:^|[\s'"`])!(?:bg|text|border|px|py|pt|pb|pl|pr|p|m|mx|my|mt|mb|rounded|shadow|ring|font)-[a-z0-9[\]-]+/.exec(
            stripped,
          )
        if (twImportant) {
          reportError(
            file,
            lineAt(stripped, twImportant.index),
            `Avoid Tailwind !important override '${twImportant[0].trim()}' fighting getClassMap(): style consistently via @molecule/app-ui-react props, getClassMap(), and theme.css variables.`,
          )
        }
      }
      if (relInSrc.startsWith('pages/') || relInSrc.startsWith('components/')) {
        const bareErrorP =
          /<p\b(?![^>]*\brole\s*=)[^>]*>\s*\{[^}\n]{0,60}\b(?:error|Error|formError|submitError|saveError|actionError|deleteError)\b[^}\n]{0,40}\}\s*<\/p>/.exec(
            stripped,
          )
        if (bareErrorP) {
          reportError(
            file,
            lineAt(stripped, bareErrorP.index),
            'Error message rendered in a plain <p> without role="alert": use <Alert status="error"> or add role="alert" so screen readers announce form/mutation errors.',
          )
        }
        const statusRoleError =
          /role\s*=\s*\{?['"]status['"]\}?[^>]*>\s*\{[^}\n]{0,60}\b(?:error|[a-zA-Z_$][\w$]*Error)\b/.exec(
            stripped,
          )
        if (statusRoleError) {
          reportError(
            file,
            lineAt(stripped, statusRoleError.index),
            'Error message rendered with role="status" instead of role="alert": use <Alert status="error"> or role="alert" so failures are announced with error styling and semantics.',
          )
        }
        const unlabeledNav = /<nav\b(?![^>]*\baria-label(?:ledby)?\s*=)[^>]*>/.exec(stripped)
        if (unlabeledNav) {
          reportError(
            file,
            lineAt(stripped, unlabeledNav.index),
            `<nav> landmark in ${relInSrc} omits aria-label: add a descriptive aria-label (e.g. aria-label="Pagination" or aria-label="Primary") for assistive technology.`,
          )
        }
        if (
          /\bset\w*(?:Errors?|Err)\s*\(/.test(stripped) &&
          /<(?:[A-Za-z_$][\w$.]*\.)?(?:Form|form)\b/.test(stripped)
        ) {
          const missingNoValidateLine = findJsValidatedFormMissingNoValidateLine(
            parseTsxSourceFile(file, raw),
          )
          if (missingNoValidateLine !== null) {
            reportError(
              file,
              missingNoValidateLine,
              "Form mixes JS validation with native HTML 'required' without noValidate: use <Form noValidate onFormSubmit={...}> from '@molecule/app-ui-react' (or remove HTML 'required') instead of a raw <form> so custom per-field errors work uniformly on Submit and Save-draft buttons.",
            )
          }
        }
        const labelForRe = /<(?:Label|label)\b[^>]*\bhtmlFor\s*=\s*['"]([a-zA-Z0-9_-]+)['"]/g
        let lfm = labelForRe.exec(stripped)
        while (lfm) {
          const targetId = lfm[1]
          if (targetId && !new RegExp(`\\bid\\s*=\\s*\\{?['"]${targetId}['"]\\}?`).test(stripped)) {
            reportError(
              file,
              lineAt(stripped, lfm.index),
              `Label htmlFor='${targetId}' has no matching id='${targetId}' in ${relInSrc}: pass id='${targetId}' to the target control so label association works.`,
            )
            break
          }
          lfm = labelForRe.exec(stripped)
        }
        const navLabelRe = /<nav\b[^>]*\baria-label\s*=\s*(?:['"]([^'"]+)['"]|\{([^}\n]+)\})/g
        const seenNavLabels = new Set<string>()
        let nlm = navLabelRe.exec(stripped)
        while (nlm) {
          const lbl = (nlm[1] ?? nlm[2] ?? '').trim()
          if (lbl && seenNavLabels.has(lbl)) {
            reportError(
              file,
              lineAt(stripped, nlm.index),
              `Duplicate <nav aria-label> landmark ('${lbl}') in ${relInSrc}: give distinct accessible names to navigation tabs vs pagination landmarks.`,
            )
            break
          }
          if (lbl) seenNavLabels.add(lbl)
          nlm = navLabelRe.exec(stripped)
        }
      }
      if (
        relInSrc.startsWith('components/') &&
        (/Form/i.test(basename(file)) || /<Form\b/.test(stripped))
      ) {
        const constDomId = /\bconst\s+[A-Z0-9_]+_ID\s*=\s*['"][a-z0-9-]+['"]/.exec(stripped)
        if (constDomId) {
          reportError(
            file,
            lineAt(stripped, constDomId.index),
            "Do not hardcode a module-constant form control ID in a reusable form component: call React's useId() so multiple mounted forms never produce duplicate DOM IDs.",
          )
        }
      }
      const unencodedApiPath =
        /\.\s*(?:get|post|put|patch|delete)\s*(?:<[^>]*>)?\s*\(\s*`\/[^`?\n]*\/\$\{(?!\s*encodeURIComponent\s*\()(?![^}]*\b(?:path|url|endpoint|route)\b)[^}\n]+\}/.exec(
          stripped,
        )
      if (unencodedApiPath) {
        reportError(
          file,
          lineAt(stripped, unencodedApiPath.index),
          'Dynamic API URL path interpolates a parameter without encodeURIComponent(...): wrap path parameters with encodeURIComponent().',
        )
      }
      const noSignalQuery =
        /\buseQuery\s*(?:<[^>]*>)?\s*\([\s\S]{0,220}?\bfetch\s*:\s*(?:async\s*)?\(\s*\)\s*=>/.exec(
          stripped,
        )
      if (noSignalQuery) {
        reportError(
          file,
          lineAt(stripped, noSignalQuery.index),
          'useQuery fetch callback omits the AbortSignal parameter: accept (signal) and forward { signal } to http.get(...) so stale requests cancel on navigation.',
        )
      }
      if (relInSrc.startsWith('components/')) {
        const compLim = HARDCODED_LARGE_LIMIT_RE.exec(stripped)
        if (
          compLim &&
          !/\b(?:Pagination|useListRoute|setPage|setOffset|hasMore|loadMore)\b|\.pageSize\b|\.offset\b/.test(
            stripped,
          )
        ) {
          reportError(
            file,
            lineAt(stripped, compLim.index),
            `Hardcoded limit/perPage >= 50 in ${relInSrc} without pagination silently truncates lists: wire Pagination or Load More controls.`,
          )
        }
      } else if (relInSrc.startsWith('lib/')) {
        const compLim = HARDCODED_LARGE_LIMIT_RE.exec(stripped)
        if (
          compLim &&
          !/\b(?:Pagination|useListRoute|setPage|setOffset|hasMore|loadMore|offset|page)\b/.test(
            stripped,
          )
        ) {
          reportError(
            file,
            lineAt(stripped, compLim.index),
            `Hardcoded limit/perPage >= 50 in ${relInSrc} without pagination silently truncates lists: accept offset/page and wire Pagination or Load More controls.`,
          )
        }
      }
      const queryErrorAnalysis =
        relInSrc.startsWith('components/') || relInSrc.startsWith('pages/')
          ? analyzeQueryErrorHandling(file, relInSrc, raw, srcDir, localQueryFileCache)
          : null
      if (relInSrc.startsWith('components/') && queryErrorAnalysis) {
        for (const finding of queryErrorAnalysis.findings) {
          reportError(file, finding.line, finding.message, {
            ruleId: finding.ruleId,
            remediationKey: finding.remediationKey,
            binding: finding.binding,
            remedy: finding.remedy,
          })
        }
      }
      if (relInSrc === 'components/Header.tsx') {
        const navMatches = stripped.match(/<nav\b/g) ?? []
        if (navMatches.length >= 2) {
          reportError(
            file,
            1,
            `Header.tsx mounts ${navMatches.length} <nav> landmarks simultaneously: render a single <nav> (or use AppHeader's navigation prop) so assistive technology does not see duplicate navigation landmarks.`,
          )
        }
        const hasUnconditionalUserMenu = [...stripped.matchAll(/<UserMenu\b/g)].some((match) => {
          const before = stripped.slice(Math.max(0, (match.index ?? 0) - 140), match.index ?? 0)
          return !/\b(?:isAuthenticated|user)\s*(?:\?|&&)[^:;{}]*$/.test(before)
        })
        if (
          hasUnconditionalUserMenu &&
          /(?:(?:to|href|path)\s*[:=]\s*(?:\{\s*)?['"]\/(?:login|signup)['"]|['"]\/(?:login|signup)['"]\s*:\s*\{|\bnavigate\s*\(\s*['"]\/(?:login|signup)['"])/.test(
            stripped,
          )
        ) {
          reportError(
            file,
            1,
            'Header.tsx adds /login or /signup links alongside <UserMenu />: UserMenu already renders Log in / Sign up when signed out, so adding them to navigation duplicates auth links.',
          )
        }
      }
      if (relInSrc === 'navigation.ts' || relInSrc === 'navigation.tsx') {
        const headerTsxFile = join(srcDir, 'components', 'Header.tsx')
        if (existsSync(headerTsxFile)) {
          const hdrStripped = stripCommentsPreservingLines(readFileSync(headerTsxFile, 'utf8'))
          const hasUnconditionalUserMenu = [...hdrStripped.matchAll(/<UserMenu\b/g)].some(
            (match) => {
              const before = hdrStripped.slice(
                Math.max(0, (match.index ?? 0) - 140),
                match.index ?? 0,
              )
              return !/\b(?:isAuthenticated|user)\s*(?:\?|&&)[^:;{}]*$/.test(before)
            },
          )
          if (
            hasUnconditionalUserMenu &&
            /(?:(?:to|href|path)\s*[:=]\s*(?:\{\s*)?['"]\/(?:login|signup)['"]|['"]\/(?:login|signup)['"]\s*:\s*\{|\bnavigate\s*\(\s*['"]\/(?:login|signup)['"])/.test(
              stripped,
            )
          ) {
            reportError(
              file,
              1,
              'navigation.ts adds /login or /signup links alongside <UserMenu /> in Header.tsx: UserMenu already renders Log in / Sign up when signed out, so adding them to navigation duplicates auth links.',
            )
          }
        }
      }
      const finallyAwaitMatch = FINALLY_AWAIT_BEFORE_SET_RE.exec(stripped)
      if (finallyAwaitMatch) {
        reportError(
          file,
          lineAt(stripped, finallyAwaitMatch.index),
          'Awaiting inside finally before a state reset leaves buttons stuck disabled if the awaited call rejects: reset pending state before awaiting refetch() or inside an inner finally.',
        )
      }
      const dsihSinks = extractDangerouslySetInnerHtmlSinks(stripped)
      if (dsihSinks.length > 0) {
        if (deps.has('@molecule/app-markdown-react-markdown')) {
          reportError(
            file,
            lineAt(stripped, dsihSinks[0].index),
            "Avoid dangerouslySetInnerHTML when @molecule/app-markdown-react-markdown is installed (rule: safe-html). Fix: render Markdown safely as React elements with <MarkdownContent markdown={...} /> imported from '../bonds/index.js' (or '@molecule/app-markdown-react-markdown').",
          )
        } else if (hasUnsafeMarkdownSanitize(stripped)) {
          reportError(
            file,
            lineAt(stripped, dsihSinks[0].index),
            'Avoid dangerouslySetInnerHTML when markdown sanitization is disabled with sanitize: false (rule: safe-html). Fix: remove sanitize: false so Markdown HTML stays sanitized, or sanitize with DOMPurify.sanitize(...) (with dompurify >= 3.5.1 in package.json).',
          )
        } else {
          const safeHtmlCtx: SafeHtmlCheckContext = {
            hasDomPurifyDep: deps.has('dompurify') || deps.has('isomorphic-dompurify'),
            hasMarkdownDep: hasStaticMarkdownDep,
            importsMarkdownPkg: /@molecule\/app-markdown(?:-marked)?\b/.test(stripped),
            markdownBindings: extractMarkdownBindings(stripped),
          }
          const bindings = collectSafeLocalHtmlBindings(stripped, safeHtmlCtx)
          for (const sink of dsihSinks) {
            const expr = normalizeHtmlExpr(sink.expr)
            let isSafe = false
            if (expr && !hasTopLevelConcatOrTemplateInterp(sink.expr)) {
              if (sink.isObjectProp) {
                isSafe = bindings.safeHtmlObjs.has(expr)
              } else {
                const kind = classifySafeExpr(
                  expr,
                  safeHtmlCtx,
                  bindings.safeVars,
                  bindings.safeRenderObjects,
                  bindings.safeBlockArrays,
                )
                if (kind === 'string' || kind === 'markdown') {
                  isSafe = true
                } else if (hasStaticContentMarkdown) {
                  const staticField = PRERENDERED_STATIC_HTML_RE.exec(expr)
                  if (staticField) {
                    const objName = staticField[1]
                    isSafe = objName
                      ? !bindings.spoofedStaticObjs.has(objName)
                      : !bindings.taintedVars.has(expr)
                  }
                }
              }
            }
            if (!isSafe) {
              reportError(
                file,
                lineAt(stripped, sink.index),
                'Avoid dangerouslySetInnerHTML without per-sink verified sanitization (rule: safe-html). Fix: pass a direct DOMPurify.sanitize(...) call (with dompurify >= 3.5.1 in package.json) or a sanitized @molecule/app-markdown render result without sanitize: false or raw string interpolation, or render safe React elements (<MarkdownContent />).',
              )
            }
          }
        }
      }
      if (
        /from\s+['"]rehype-raw['"]/.test(stripped) &&
        !deps.has('rehype-sanitize') &&
        !deps.has('dompurify')
      ) {
        reportError(
          file,
          1,
          'Importing rehype-raw without rehype-sanitize or DOMPurify exposes raw HTML XSS: remove rehype-raw so Markdown renders safely as React elements.',
        )
      }
      if (
        deps.has('@molecule/app-markdown-react-markdown') &&
        !relInSrc.startsWith('bonds/') &&
        /from\s+['"]react-markdown['"]/.test(stripped)
      ) {
        reportError(
          file,
          1,
          "Import <MarkdownContent markdown={...} /> from '../bonds/index.js' instead of importing 'react-markdown' directly so Markdown rendering stays behind the molecule bond.",
        )
      }
      if (
        deps.has('@molecule/app-markdown-react-markdown') &&
        !relInSrc.startsWith('bonds/') &&
        (/from\s+['"]html-react-parser['"]/.test(stripped) ||
          (/@molecule\/app-markdown\b/.test(stripped) && /DOMPurify\.sanitize\s*\(/.test(stripped)))
      ) {
        reportError(
          file,
          1,
          "Do not round-trip Markdown through HTML strings + DOMPurify/html-react-parser when @molecule/app-markdown-react-markdown is installed: render safe React elements directly with <MarkdownContent markdown={...} /> from '../bonds/index.js'.",
        )
      }
      const domHtmlSink =
        /\bcreateContextualFragment\s*\(|\.(?:innerHTML|outerHTML)\s*=|\binsertAdjacentHTML\s*\(/.exec(
          stripped,
        )
      if (domHtmlSink) {
        reportError(
          file,
          lineAt(stripped, domHtmlSink.index),
          "Avoid executable DOM HTML injection (createContextualFragment/innerHTML/insertAdjacentHTML): render safe React elements (e.g. <MarkdownContent markdown={...} /> from '../bonds/index.js').",
        )
      }
      const nPlusOneFetch =
        /\b(?:for|while)\s*\([^)]*\)\s*\{[\s\S]{0,600}?\b(?:http\.get|getClient\(\)\.get|fetch)\s*\(/.exec(
          stripped,
        )
      if (nPlusOneFetch) {
        reportError(
          file,
          lineAt(stripped, nPlusOneFetch.index),
          'N+1 HTTP GET inside a for-loop or while-loop: fetch the list in one paginated request or load child details on demand instead of firing a request per row.',
        )
      }
      const gridMatch = /\bcm\.grid\s*\(\s*\{([^}]{0,120})\}\s*\)/.exec(stripped)
      if (
        gridMatch &&
        /\bcols\s*:\s*[2-9]\b/.test(gridMatch[1] ?? '') &&
        !/\bresponsive\b/.test(gridMatch[1] ?? '')
      ) {
        reportError(
          file,
          lineAt(stripped, gridMatch.index),
          'Multi-column cm.grid({ cols: ... }) omits responsive: true: pass responsive: true so narrow/mobile viewports stack cleanly.',
        )
      }
      const manualI18nReplace =
        /\bt\s*\([^)\n]{1,140}\)\s*\.replace\s*\(\s*(?:['"]\{\{|\/\\?\{\\?\{)/.exec(stripped)
      if (manualI18nReplace) {
        reportError(
          file,
          lineAt(stripped, manualI18nReplace.index),
          "Do not chain .replace('{{...}}', ...) on t(...): pass interpolation values as the second argument: t('key', { param: value }, { defaultValue: '...' }).",
        )
      }
      if (
        (relInSrc.startsWith('pages/') || relInSrc.startsWith('components/')) &&
        ![
          'Header.tsx',
          'Footer.tsx',
          'SettingsPanel.tsx',
          'Login.tsx',
          'Signup.tsx',
          'UserMenu.tsx',
          'ConfirmButton.tsx',
          'AppLayout.tsx',
        ].includes(basename(file))
      ) {
        const nestedPagNav = /<nav\b[^>]*>[\s\S]{0,160}<(?:[A-Za-z_$][\w$.]*\.)?Pagination\b/.exec(
          stripped,
        )
        if (nestedPagNav) {
          reportError(
            file,
            lineAt(stripped, nestedPagNav.index),
            '<Pagination> already renders its own <nav> landmark: do not wrap <Pagination> inside another <nav>.',
          )
        }
        const cappedLoadMore = /\bMath\.min\s*\([^)\n]{1,60}\+\s*\d+\s*,\s*(?:50|100)\s*\)/.exec(
          stripped,
        )
        if (cappedLoadMore) {
          reportError(
            file,
            lineAt(stripped, cappedLoadMore.index),
            'Do not cap incremental Load More limits at Math.min(... + N, 100): use page/perPage pagination with <Pagination> so lists past 100 rows stay reachable.',
          )
        }
        if (/(?:\.\s*map\b|\[\s*['"`]map['"`]\s*\])/.test(stripped)) {
          const mapSf = parseTsxSourceFile(file, raw)
          for (const hit of findUnlabeledRepeatedMapButtons(mapSf)) {
            if (hit.kind === 'confirm-button') {
              reportError(
                file,
                hit.line,
                'Repeated <ConfirmButton /> inside .map() omits a disambiguating aria-label: pass aria-label={t(..., { name: item.name })} so screen readers and tests can distinguish delete buttons across rows.',
              )
            } else {
              reportError(
                file,
                hit.line,
                'Repeated row/card action button inside .map() omits a disambiguating aria-label: pass aria-label={t(..., { name: item.name })} so screen readers and tests can distinguish buttons across rows.',
              )
            }
          }
        }
        if (/<(?:[A-Za-z_$][\w$.]*\.)?TagInput\b/.test(stripped)) {
          const sf = parseTsxSourceFile(file, raw)
          for (const tagInputLine of findUnlabeledTagInputLines(sf)) {
            reportError(
              file,
              tagInputLine,
              '<TagInput> omits an accessible label: wrap as the sole child of <FormField label={...}>, pass aria-label={...} / aria-labelledby={...}, or associate id with a <Label htmlFor={...}> (do not wrap <TagInput> in a bare <label>, which associates with the first tag chip remove button).',
            )
          }
        }
        const createEditFormMatch = !/^(?:Settings|AuthCallback|NotFound)\.tsx$/.test(
          basename(file),
        )
          ? /<(?:[A-Za-z_$][\w$.]*\.)?(?:Form|form)\b/.exec(stripped)
          : null
        if (
          createEditFormMatch &&
          /\bon(?:Form)?Submit\s*=/.test(stripped) &&
          /<(?:Input|Textarea|FloatingInput)\b/.test(stripped) &&
          /\.(?:post|put|patch)\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          !/\.trim\s*\(\s*\)/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, createEditFormMatch.index),
            "Create/edit form submits text fields without client-side .trim() validation: trim and validate required inputs before POST/PUT/PATCH and show inline field errors using <Form noValidate onFormSubmit={...}> from '@molecule/app-ui-react'.",
          )
        }
      }
      if (relInSrc.startsWith('bonds/')) {
        const hiddenBondNav =
          /\b\w*nav\w*\s*[:=][^\n;]{0,60}\bhidden\s+(?:sm|md|lg):(?:block|flex|inline-flex)\b/i.exec(
            stripped,
          )
        if (hiddenBondNav) {
          reportError(
            file,
            lineAt(stripped, hiddenBondNav.index),
            `Bond/style token in ${relInSrc} hides primary navigation on mobile (hidden sm:/md:/lg:): keep header navigation reachable on narrow viewports.`,
          )
        }
      }
      if (relInSrc.startsWith('pages/')) {
        const keystrokeSearch =
          /\bon(?:Change|ValueChange)=\{\s*\([^)]*\)\s*=>\s*(?:\{\s*)?[^{};]*\bsetFilters\s*\(\s*\{\s*(?:q|search|query)\s*:/.exec(
            stripped,
          )
        if (keystrokeSearch) {
          reportError(
            file,
            lineAt(stripped, keystrokeSearch.index),
            'Do not call setFilters({ q/search/query }) on every keystroke inside onChange: bind search input to local state synced with URL filters and submit via <Form role="search" onFormSubmit={...}>.',
          )
        }
        const localPageStateMatch =
          /\bconst\s*\[\s*\w*[Pp]age\w*\s*,\s*set\w*[Pp]age\w*\s*\]\s*=\s*useState\s*(?:<[^>]*>)?\s*\(\s*1\s*\)/.exec(
            stripped,
          )
        if (
          deps.has('@molecule/app-routing-react-router') &&
          (/\brole\s*=\s*\{?['"]search['"]\}?/.test(stripped) ||
            /\btype\s*=\s*\{?['"]search['"]\}?/.test(stripped) ||
            /\bplaceholder\s*=\s*(?:\{[^}]*search[^}]*\}|['"][^'"]*search[^'"]*['"])/i.test(
              stripped,
            )) &&
          /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          !/\b(?:useListRoute|useSearchParams)\b/.test(stripped)
        ) {
          const searchStateMatch =
            localPageStateMatch ??
            /\bconst\s*\[\s*\w*(?:page|search|query|filter|tag|category|sort|q)\w*\s*,[^=\n]*\]\s*=\s*useState\b/i.exec(
              stripped,
            ) ??
            /\buseState\s*(?:<[^>]*>)?\s*\(/.exec(stripped) ??
            /\buseQuery\s*(?:<[^>]*>)?\s*\(/.exec(stripped)
          reportError(
            file,
            searchStateMatch ? lineAt(stripped, searchStateMatch.index) : 1,
            "Search/list page stores filters or pagination in local useState instead of URL search params: use useListRoute(...) from '@molecule/app-routing-react-router' so filters, search query, and page survive reload and back/forward navigation.",
          )
        }
        const limitMatch = PAGE_FIXED_LIMIT_RE.exec(stripped)
        const hasPaginationControl =
          /<(?:[A-Za-z_$][\w$.]*\.)?Pagination\b|\.href\s*\(\s*\{\s*page\b|\bsetPage\b|\bsetOffset\b|\bloadMore\b|\bhasMore\b|\bpage\s*[-+]\s*1\b/.test(
            stripped,
          )
        const useListRouteMatch = /\buseListRoute\s*\(/.exec(stripped)
        if (limitMatch && !hasPaginationControl) {
          reportError(
            file,
            lineAt(stripped, limitMatch.index),
            deps.has('@molecule/app-ui-react') && deps.has('@molecule/app-routing-react-router')
              ? "Hardcoded fixed limit/perPage without Pagination silently truncates records: wire const list = useListRoute({ pageSize: 20, pageParam: 'page' }) from '@molecule/app-routing-react-router' and render <Pagination page={list.page} totalPages={Math.ceil(total / list.pageSize)} onChange={list.setPage} /> from '@molecule/app-ui-react'."
              : 'Hardcoded fixed limit/perPage without Pagination silently truncates records: wire <Pagination> or Previous/Next page controls for lists.',
          )
        } else if (useListRouteMatch && !hasPaginationControl) {
          reportError(
            file,
            lineAt(stripped, useListRouteMatch.index),
            'Page calls useListRoute(...) without rendering Pagination or Previous/Next controls (records past page 1 are unreachable in the UI): render <Pagination page={list.page} totalPages={Math.ceil(total / list.pageSize)} onChange={list.setPage} />.',
          )
        }
        const hasPaginationTag = /<(?:[A-Za-z_$][\w$.]*\.)?Pagination\b/.test(stripped)
        const gatedPaginationLine =
          stripped.includes('length') &&
          (hasPaginationTag ||
            /\b(?:current)?page\b/i.test(stripped) ||
            /\bprev(?:ious)?\b/i.test(stripped))
            ? findLengthGatedPaginationLine(parseTsxSourceFile(file, raw))
            : null
        if (gatedPaginationLine !== null) {
          reportError(
            file,
            gatedPaginationLine,
            'Pagination / Previous-page controls are gated inside items.length > 0: users on an empty Page 2+ (or after deleting the last item on Page 2) get trapped with no Previous link. Render Previous whenever page > 1.',
          )
        }
        const pageGt1PaginationLine = hasPaginationTag
          ? findPageGt1GatedPaginationLine(parseTsxSourceFile(file, raw))
          : null
        if (pageGt1PaginationLine !== null) {
          reportError(
            file,
            pageGt1PaginationLine,
            '<Pagination> is gated on page > 1 without totalPages > 1: on page 1, users can never navigate to page 2+. Gate on (totalPages > 1 || page > 1).',
          )
        }
        const handRolledPrevMatch = !hasPaginationTag
          ? /\b\w*[Pp]age\w*\s*-\s*1\b/.exec(stripped)
          : null
        const hasHandRolledPagination = Boolean(
          handRolledPrevMatch && /\b\w*[Pp]age\w*\s*\+\s*1\b/.test(stripped),
        )
        const reportedHandRolledWithUrlGuidance =
          deps.has('@molecule/app-ui-react') && hasHandRolledPagination
        if (reportedHandRolledWithUrlGuidance) {
          const handRolledLine =
            deps.has('@molecule/app-routing-react-router') && localPageStateMatch
              ? lineAt(stripped, localPageStateMatch.index)
              : handRolledPrevMatch
                ? lineAt(stripped, handRolledPrevMatch.index)
                : 1
          reportError(
            file,
            handRolledLine,
            deps.has('@molecule/app-routing-react-router')
              ? "Page hand-rolls Previous/Next pagination controls instead of using <Pagination> from '@molecule/app-ui-react' with URL-backed state: use const list = useListRoute({ pageSize: 20, pageParam: 'page' }) from '@molecule/app-routing-react-router' and render <Pagination page={list.page} totalPages={Math.ceil(total / list.pageSize)} onChange={list.setPage} /> (never local useState(1))."
              : "Page hand-rolls Previous/Next pagination controls instead of using <Pagination page={page} totalPages={totalPages} onChange={setPage} /> from '@molecule/app-ui-react' (use the bonded <Pagination> component to avoid duplicated pagination markup).",
          )
        }
        if (
          /<(?:Form|form)\b/.test(stripped) &&
          /(?:\bplaceholder\s*=\s*(?:\{[^}]*search[^}]*\}|['"][^'"]*search[^'"]*['"])|\bname\s*=\s*['"](?:q|search|query)['"])/i.test(
            stripped,
          ) &&
          (!/\brole\s*=\s*\{?['"]search['"]\}?/.test(stripped) ||
            !/\btype\s*=\s*\{?['"]search['"]\}?/.test(stripped))
        ) {
          reportError(
            file,
            1,
            'Search form omits role="search" or <Input type="search">: use <Form role="search" ...> and <Input type="search" ...> for accessible search landmarks.',
          )
        }
        if (
          deps.has('@molecule/app-routing-react-router') &&
          (hasPaginationTag || (hasHandRolledPagination && !reportedHandRolledWithUrlGuidance)) &&
          localPageStateMatch &&
          !/\b(?:useListRoute|useSearchParams)\b/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, localPageStateMatch.index),
            "Paginated page stores page number in local useState(1) instead of URL search params: use const list = useListRoute({ pageSize: 20, pageParam: 'page' }) from '@molecule/app-routing-react-router' and pass page={list.page} totalPages={Math.ceil(total / list.pageSize)} onChange={list.setPage} to <Pagination> so pagination survives reload and stays consistent across pages.",
          )
        }
        const condQueryRe =
          /\bconst\s+([a-zA-Z_$][\w$]*)\s*=\s*useQuery\s*(?:<[^>]*>)?\s*\([^;{]{0,120}\?(?:\s*null\b|[\s\S]{0,700}?:\s*null\s*\))/g
        let cqm = condQueryRe.exec(stripped)
        while (cqm) {
          const qv = cqm[1]
          const idleRe = new RegExp(`\\b${qv}\\.status\\s*===\\s*['"]idle['"]`, 'g')
          let im = idleRe.exec(stripped)
          while (im) {
            const before = stripped.slice(Math.max(0, im.index - 45), im.index)
            if (!/&&\s*\(?\s*$/.test(before)) {
              reportError(
                file,
                lineAt(stripped, im.index),
                `Conditional useQuery '${qv}' stays status === 'idle' when disabled (e.g. create mode): guard '${qv}.status === "idle"' with the enabling condition (e.g. editing && (${qv}.status === 'idle' || ${qv}.status === 'loading')); never omit 'idle' on enabled queries or detail/edit pages flash errors/empty forms on render 1.`,
              )
              break
            }
            im = idleRe.exec(stripped)
          }
          cqm = condQueryRe.exec(stripped)
        }
        const idleErrorFlash = /\bif\s*\(\s*\w+\.status\s*===\s*['"]error['"]\s*\|\|\s*!\w+\b/.exec(
          stripped,
        )
        if (
          idleErrorFlash &&
          /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          !/\.status\s*===\s*['"]idle['"]/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, idleErrorFlash.index),
            "Detail/edit page checks 'if (query.status === \"error\" || !data)' without handling query.status === 'idle' first: on initial render before fetch starts, !data is true and flashes an error alert. Guard enabled && (query.status === 'idle' || query.status === 'loading') above the error check.",
          )
        }
        const disabledSubmitEmpty =
          /<Button\b[^>]*\btype=\{?['"]submit['"]\}?[^>]*\bdisabled=\{[^}]*!\s*(?:name|title|body|description)\b|<Button\b[^>]*\bdisabled=\{[^}]*!\s*(?:name|title|body|description)\b[^>]*\btype=\{?['"]submit['"]\}?/.exec(
            stripped,
          )
        if (disabledSubmitEmpty) {
          reportError(
            file,
            lineAt(stripped, disabledSubmitEmpty.index),
            'Do not disable the Submit button when required fields are empty: allow submit and show inline per-field validation errors.',
          )
        }
        const httpDeleteCall =
          /(?:\b(?:http|httpClient|client|api|axios)\b|getClient\s*\(\s*\))\s*\.delete\s*(?:<[^>]*>)?\s*\(/.exec(
            stripped,
          )
        if (httpDeleteCall) {
          if (
            !/<ConfirmButton\b|\bconfirm(?:ing|Id|Delete|Slug|Target|Open)\b|<Modal\b|<Dialog\b/i.test(
              stripped,
            )
          ) {
            reportError(
              file,
              lineAt(stripped, httpDeleteCall.index),
              'Page calls HTTP DELETE without a confirmation step: use <ConfirmButton> from @molecule/app-ui-react (or an inline two-step confirm + Cancel / <Modal>) so destructive deletes cannot fire on a single click.',
            )
          }
          if (!/\btry\s*\{/.test(stripped)) {
            reportError(
              file,
              lineAt(stripped, httpDeleteCall.index),
              'Page calls HTTP DELETE without try/catch error handling: catch failures and surface an error Alert so failed deletes never fail silently.',
            )
          }
        }
        const localPaginatedIface =
          /\binterface\s+\w*(?:Page|ListResponse)\s*\{[^}]{0,180}\b(?:data|items)\s*:\s*\w+\[\][^}]{0,80}\btotal\s*:\s*number/.exec(
            stripped,
          )
        if (
          localPaginatedIface &&
          existsSync(join(root, 'api', 'src', 'types', 'contracts.ts')) &&
          /\bPaginatedResponse\b/.test(
            readFileSync(join(root, 'api', 'src', 'types', 'contracts.ts'), 'utf8'),
          )
        ) {
          reportError(
            file,
            lineAt(stripped, localPaginatedIface.index),
            'Page re-declares a local paginated response interface: import PaginatedResponse<T> from ../types/api.js instead.',
          )
        }
        const notFoundOrNoData =
          /\bif\s*\(\s*(?:notFound|isNotFound|is404)\s*\|\|\s*![\w.]+\.data\b/.exec(stripped)
        if (notFoundOrNoData) {
          reportError(
            file,
            lineAt(stripped, notFoundOrNoData.index),
            "Checking 'if (notFound || !query.data)' treats HTTP 500/network errors as 'Not found': handle query.status === 'error' (404 -> NotFound, other errors -> Alert + Retry) BEFORE checking !query.data.",
          )
        } else if (
          /\buseParams\b/.test(stripped) &&
          /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
          /(?:\.status\s*===\s*['"]error['"]|\.error\b|not\s+found)/i.test(stripped) &&
          !/\b404\b/.test(stripped) &&
          !queryErrorAnalysis?.hasQueryContentMissingHandling
        ) {
          const detailQueryMatch = /\buseQuery\s*(?:<[^>]*>)?\s*\(/.exec(stripped)
          reportError(
            file,
            detailQueryMatch ? lineAt(stripped, detailQueryMatch.index) : 1,
            "Detail/edit page handles query errors without distinguishing HTTP 404 (isHttpError(err) && err.status === 404 -> Not found) from 500/network failures: show 'Not found' only on 404 and an error Alert with Retry otherwise.",
          )
        }
        if (/\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(stripped)) {
          if (
            /(?:\.status\s*===\s*['"]loading['"]|\.isFetching\b)/.test(stripped) &&
            !/\brole\s*=\s*\{?['"]status['"]\}?|<Spinner\b|<Skeleton\b/.test(stripped)
          ) {
            reportError(
              file,
              1,
              'Page renders a loading state without role="status" (or <Spinner>/<Skeleton>): add role="status" on loading indicators for screen-reader accessibility.',
            )
          }
          const pageLines = raw.split('\n').length
          if (pageLines > 320) {
            const customComponents = walkFiles(
              join(srcDir, 'components'),
              (_, name) =>
                /\.[cm]?[jt]sx?$/.test(name) &&
                !TEST_FILE_RE.test(name) &&
                ![
                  'Header.tsx',
                  'AppLayout.tsx',
                  'AuthGuard.tsx',
                  'UserMenu.tsx',
                  'Footer.tsx',
                  'SettingsPanel.tsx',
                  'LoadErrorBanner.tsx',
                  'ConfirmButton.tsx',
                  'BrandLogo.tsx',
                  'ThemeToggle.tsx',
                  'LanguageSelector.tsx',
                  'ProtectedRoute.tsx',
                  'RouteAccess.tsx',
                ].includes(name),
            )
            if (customComponents.length === 0) {
              reportError(
                file,
                1,
                `Monolithic page ${relInSrc} (${pageLines} lines) with no reusable domain components in app/src/components/: extract reusable domain cards, forms, actions, or comment sections into app/src/components/.`,
              )
            }
          }
        }
        if (queryErrorAnalysis) {
          for (const finding of queryErrorAnalysis.findings) {
            reportError(file, finding.line, finding.message, {
              ruleId: finding.ruleId,
              binding: finding.binding,
              remedy: finding.remedy,
            })
          }
        }
        const maskedErr = /\.status\s*===\s*['"]error['"]\s*&&\s*![\w.]*data\b/.exec(stripped)
        if (maskedErr) {
          reportError(
            file,
            lineAt(stripped, maskedErr.index),
            "Gating error Alert on !data silently hides refetch/pagination errors behind stale cached rows: show the error Alert whenever status === 'error'.",
          )
        }
        const emptyOnError = /\.status\s*!==\s*['"]loading['"][^\n]{0,120}\.length\s*===\s*0/.exec(
          stripped,
        )
        if (
          emptyOnError &&
          !/status\s*!==\s*['"]error['"]|status\s*===\s*['"]success['"]/.test(emptyOnError[0])
        ) {
          reportError(
            file,
            lineAt(stripped, emptyOnError.index),
            "Empty-state check uses status !== 'loading' without excluding 'error': check status === 'success' (or status !== 'error') so an empty state never renders underneath an API error banner.",
          )
        }
        if (
          /\bkeepPreviousData\s*:\s*true\b/.test(stripped) &&
          /\b(?:tab|direction|view|mode)\s*===\s*['"]/.test(stripped)
        ) {
          reportError(
            file,
            1,
            'Avoid keepPreviousData: true on tabbed/mode-switched lists where row labels or action buttons depend on the active tab: stale rows from the previous tab briefly render under the new tab actions.',
          )
        }
        if (
          /\bkeepPreviousData\s*:\s*true\b/.test(stripped) &&
          /!\s*\w+\.isPreviousData\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            'Gating list rendering on !query.isPreviousData while keepPreviousData: true is set blanks the page with no loading indicator during refetches: keep showing previous rows or drop keepPreviousData.',
          )
        }
        const siblingPageImportRe = /from\s+['"]\.\/([A-Z][A-Za-z0-9_-]*)(?:\.[cm]?[jt]sx?)?['"]/g
        let spm = siblingPageImportRe.exec(stripped)
        while (spm) {
          const targetBase = spm[1]
          if (targetBase && existsSync(join(srcDir, 'pages', `${targetBase}.tsx`))) {
            reportError(
              file,
              lineAt(stripped, spm.index),
              `Page imports directly from sibling page './${targetBase}': extract shared components or formatters into app/src/components/ or app/src/lib/.`,
            )
            break
          }
          spm = siblingPageImportRe.exec(stripped)
        }
        const wcMatch = /\bwindow\.confirm\b/.exec(stripped)
        if (wcMatch) {
          reportError(
            file,
            lineAt(stripped, wcMatch.index),
            'Avoid window.confirm: use an inline two-step confirmation button (or Modal) so destructive actions are accessible and testable.',
          )
        }
        const keyInputMatch =
          /<(?:Input|input)\b[^>]*\bkey=\{[^}]+\}[^>]*\bvalue=|<(?:Input|input)\b[^>]*\bvalue=[^>]*\bkey=\{[^}]+\}/.exec(
            stripped,
          )
        if (keyInputMatch) {
          reportError(
            file,
            lineAt(stripped, keyInputMatch.index),
            'Do not pass a changing key prop on a controlled <Input>/<input>: remounting on state updates drops keyboard focus.',
          )
        }
        const tagSliceCap = /\btags\b[^;\n]{0,40}\.slice\s*\(\s*0\s*,\s*(?:[1-9]|1\d|20)\s*\)/.exec(
          stripped,
        )
        if (
          tagSliceCap &&
          !/\b(?:showAll|allTags|expanded|toggleTags|showMore)\b/i.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, tagSliceCap.index),
            'Tag filter bar silently truncates tags with .slice(0, N): render all tags (or add a Show all toggle) so older tags stay discoverable.',
          )
        }
      }
      const btnNavMatch = BUTTON_NAVIGATE_RE.exec(stripped)
      if (btnNavMatch) {
        reportWarning(
          file,
          lineAt(stripped, btnNavMatch.index),
          'Use <Link to="..."> (styled with cm.button(...) if needed) instead of <Button onClick={() => navigate(...)}> for navigation.',
        )
      }
      const ariaDivMatch = ROLELESS_DIV_ARIA_LABEL_RE.exec(stripped)
      if (ariaDivMatch) {
        reportWarning(
          file,
          lineAt(stripped, ariaDivMatch.index),
          'aria-label on a roleless <div> or <li> is ignored by screen readers: use a semantic landmark (<section>, <nav>, <aside>) or add a role.',
        )
      }
      if (relInSrc === 'App.tsx' && /\b(?:routes|Routes|Route)\b/.test(stripped)) {
        const routesFile = join(srcDir, 'routes.tsx')
        const routesSrc = existsSync(routesFile)
          ? stripCommentsPreservingLines(readFileSync(routesFile, 'utf8'))
          : ''
        if (
          !/path\s*[:=]\s*['"]\*['"]/.test(stripped) &&
          !/path\s*[:=]\s*['"]\*['"]/.test(routesSrc)
        ) {
          reportWarning(file, 1, "App.tsx is missing a wildcard '*' 404 fallback route.")
        }
      }
    }

    if (hasMoleculeApi) {
      const cacheLatchMatch = SEARCH_CACHE_LATCH_RE.exec(stripped)
      if (cacheLatchMatch) {
        reportError(
          file,
          lineAt(stripped, cacheLatchMatch.index),
          '@molecule/api-search-sqlite already memoizes createIndex() per active DB pool and auto-resets on pool swap: call await createIndex(...) directly without module-global cache flags.',
        )
      }

      // Catch TOCTOU status-transition SQL UPDATEs missing a prior-status guard in WHERE.
      if (STATE_MACHINE_HINT_RE.test(stripped)) {
        STATUS_UPDATE_SQL_RE.lastIndex = 0
        let updMatch = STATUS_UPDATE_SQL_RE.exec(stripped)
        while (updMatch) {
          const whereClause = updMatch[1] ?? ''
          if (!/\bstatus\b/i.test(whereClause)) {
            reportError(
              file,
              lineAt(stripped, updMatch.index),
              'Status-transition UPDATE guards only by id (TOCTOU race): include the expected prior status in the WHERE clause (e.g. AND "status" = \'pending\') and verify affected rows.',
            )
            break
          }
          updMatch = STATUS_UPDATE_SQL_RE.exec(stripped)
        }
      }

      if (!relInSrc.startsWith('bonds/') && relInSrc !== 'server.ts' && relInSrc !== 'index.ts') {
        const rlGlobalMut =
          /import\s+\{[^}]*\b(?:configure|setProvider|createRateLimitMiddleware)\b[^}]*\}\s+from\s+['"]@molecule\/api-rate-limit['"]|\bconfigure\s*\(\s*\{[^}]{0,120}\b(?:windowMs|max)\b|\bcreateRateLimitMiddleware\s*\(/.exec(
            stripped,
          )
        if (rlGlobalMut) {
          reportError(
            file,
            lineAt(stripped, rlGlobalMut.index),
            `Do not call @molecule/api-rate-limit configure()/setProvider()/createRateLimitMiddleware() inside ${relInSrc}: it mutates the process-wide rate limiter and weakens auth brute-force protection under concurrent requests. Use rateLimitResourceRoute("resource:write", getUserId) from @molecule/api-resource.`,
          )
        }
      }

      if (
        relInSrc.startsWith('services/') ||
        relInSrc.startsWith('handlers/') ||
        relInSrc.startsWith('repositories/')
      ) {
        if (hasSqliteDb || !deps.has('@molecule/api-bonds-default-express')) {
          const defaultBundle =
            /from\s+['"]@molecule\/[a-z0-9-]+-bonds-default(?:-[a-z0-9-]+)?(?:\/[^'"]*)?['"]/.exec(
              stripped,
            )
          if (defaultBundle) {
            reportError(
              file,
              lineAt(stripped, defaultBundle.index),
              `Do not import meta-bundle '@molecule/*-bonds-default-*' in ${relInSrc}: it drags 30+ unrelated backend provider peers into api/package.json. Import getUserId/requireUser/getParamId/rateLimitResourceRoute from '@molecule/api-resource' instead.`,
            )
          }
        }
        const offsetSlice =
          /\b(?:perPage|limit)\s*:\s*(?:Math\.(?:min|max)\s*\(\s*)?(?:[\w.]+\.)?offset\s*\+|\bMath\.min\s*\(\s*(?:[\w.]+\.)?offset\s*\+\s*(?:[\w.]+\.)?(?:limit|perPage|pageSize)\b/.exec(
            stripped,
          )
        if (offsetSlice) {
          reportError(
            file,
            lineAt(stripped, offsetSlice.index),
            `Do not compute perPage/limit as offset + limit and slice in memory in ${relInSrc}: bound offset <= 10000 and paginate via page/perPage or SQL LIMIT/OFFSET.`,
          )
        }
        const rawLikePattern = /`%\$\{[^}\n]+\}%`/.exec(stripped)
        if (
          rawLikePattern &&
          /\bLIKE\b/i.test(stripped) &&
          !/\bESCAPE\b/i.test(stripped) &&
          !/\.replace\s*\(\s*\/[^/\n]*[%_]/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, rawLikePattern.index),
            `SQL LIKE query in ${relInSrc} interpolates user input into '%\${...}%' without escaping wildcard characters ('%' and '_'): escape '\\', '%', and '_' before building the LIKE pattern and add ESCAPE '\\'.`,
          )
        }
        const searchNoPage =
          /\bsearch\s*(?:<[^>]*>)?\s*\([^()]{0,180}\{[^}]{0,160}\bperPage\s*:\s*(\d+)[^}]{0,160}\}/.exec(
            stripped,
          )
        if (searchNoPage && (!/\bpage\b/.test(searchNoPage[0]) || Number(searchNoPage[1]) >= 100)) {
          reportError(
            file,
            lineAt(stripped, searchNoPage.index),
            `search(..., { perPage: ${searchNoPage[1]} }) in ${relInSrc} silently truncates matches beyond ${searchNoPage[1]}: pass page/perPage bounded to the request page size instead of a fixed global hit cap.`,
          )
        }
        const unsafeGenericCast = /\bas\s+(?:Promise|Map|Set)\s*</.exec(stripped)
        if (unsafeGenericCast) {
          reportError(
            file,
            lineAt(stripped, unsafeGenericCast.index),
            `Avoid unsafe '${unsafeGenericCast[0]}...>' cast in ${relInSrc}: narrow nullability with an explicit guard or type the helper signature accurately.`,
          )
        }
        if (relInSrc !== 'handlers/auth.ts' && relInSrc !== 'handlers/index.ts') {
          const unsafeAsCast =
            /\b[a-zA-Z_$][\w$.?]*\s+as\s+(?!const\b|unknown\b|Error\b)[A-Z][A-Za-z0-9_]{2,}\b/.exec(
              stripped,
            )
          if (unsafeAsCast) {
            reportError(
              file,
              lineAt(stripped, unsafeAsCast.index),
              `Avoid unsafe type assertion '${unsafeAsCast[0]}' in ${relInSrc}: narrow with a runtime type guard or Zod schema instead of casting.`,
            )
          }
        }
        const nonNullAssert = /(?<![=!<>])(?:\b[a-zA-Z_$][\w$]*|\])!(?=\.|\[|(?:\s*[,;)]))/.exec(
          stripped,
        )
        if (nonNullAssert) {
          reportError(
            file,
            lineAt(stripped, nonNullAssert.index),
            `Avoid non-null assertion '${nonNullAssert[0]}' in ${relInSrc}: narrow nullability with an explicit guard (if (!value) ...) so TypeScript verifies safety.`,
          )
        }
        const sqliteOnly = /\b(?:json_each|instr)\s*\(/i.exec(stripped)
        if (sqliteOnly) {
          reportError(
            file,
            lineAt(stripped, sqliteOnly.index),
            `SQLite-only function ${sqliteOnly[0]} inside ${relInSrc} breaks swappable database bonds: use standard SQL (WHERE id IN (...) / LOWER(...) LIKE ...) or @molecule/api-search.`,
          )
        }
        const delIdx = /\bdeleteIndex\s*\(/.exec(stripped)
        if (delIdx) {
          reportError(
            file,
            lineAt(stripped, delIdx.index),
            `Do not call deleteIndex() in ${relInSrc}: SQLite FTS5 persists across restarts; deleting and rebuilding the full search index on cold start creates an O(N) startup hazard. Call createIndex() and update documents incrementally with indexDocument()/deleteDocument().`,
          )
        }
        if (/@molecule\/api-search\b/.test(stripped)) {
          const silentSearchCatch =
            /\btry\s*\{[\s\S]{0,360}?\b(?:indexDocument|deleteDocument|search)\s*\([\s\S]{0,180}?\}\s*catch\s*(?:\([^)]*\))?\s*\{([^{}]*)\}/.exec(
              stripped,
            )
          if (
            silentSearchCatch &&
            !/\blogger\.(?:error|warn)\b|\bthrow\b|\bnext\s*\(/.test(silentSearchCatch[1] ?? '')
          ) {
            reportError(
              file,
              lineAt(stripped, silentSearchCatch.index),
              `Do not silently swallow @molecule/api-search errors in ${relInSrc}: log with logger.error(...) before falling back or rethrowing so search index drift is visible to operators.`,
            )
          }
        }
        const dynCol = /["'`]\$\{[^}]*\b(?:field|key|col|column|prop)\b[^}]*\}["'`]\s*=\s*\$/i.exec(
          stripped,
        )
        if (
          dynCol &&
          !/\b(?:ALLOWED_|ALLOWLIST|COLUMN_MAP|ALLOWED_COLUMNS)\b|new\s+Set\s*\(/.test(stripped)
        ) {
          reportError(
            file,
            lineAt(stripped, dynCol.index),
            `Dynamic SQL column interpolation without an explicit allowlist in ${relInSrc}: construct SET clauses explicitly per validated field instead of interpolating object keys.`,
          )
        }
        const broadConstraint =
          /\.(?:startsWith|includes)\s*\(\s*['"]SQLITE_CONSTRAINT['"]\s*\)|===?\s*['"]SQLITE_CONSTRAINT['"]|\/[^/\n]*\|constraint\b[^/\n]*\//i.exec(
            stripped,
          )
        if (broadConstraint) {
          reportError(
            file,
            lineAt(stripped, broadConstraint.index),
            "Over-broad constraint match ('SQLITE_CONSTRAINT' / '|constraint') misclassifies foreign-key/CHECK/NOT NULL failures as 409 Conflict: match 'SQLITE_CONSTRAINT_UNIQUE' (and Postgres '23505') specifically.",
          )
        }
        const unsafeErrCast = /\(\s*(error|err)\s+as\s+\{[^}\n]{1,80}\}\s*\)\./.exec(stripped)
        if (unsafeErrCast) {
          const winStart = Math.max(0, unsafeErrCast.index - 220)
          const before = stripped.slice(winStart, unsafeErrCast.index)
          if (!/\btypeof\s+(?:error|err)\s*===\s*['"]object['"]|\binstanceof\b/.test(before)) {
            reportError(
              file,
              lineAt(stripped, unsafeErrCast.index),
              `Null-unsafe cast '(${unsafeErrCast[1]} as {...}).' throws TypeError when ${unsafeErrCast[1]} is null/primitive: guard with 'if (!${unsafeErrCast[1]} || typeof ${unsafeErrCast[1]} !== "object") return false' first.`,
            )
          }
        }
        if (relInSrc.startsWith('services/') || relInSrc.startsWith('repositories/')) {
          const expLeak = /from\s+['"]express['"]/.exec(stripped)
          if (expLeak) {
            reportError(
              file,
              lineAt(stripped, expLeak.index),
              `Express types/imports leaked into ${relInSrc}: keep HTTP request/response handling in api/src/handlers/ and pass plain typed values to services/repositories.`,
            )
          }
        }
        if (relInSrc.startsWith('services/')) {
          const dbInternalLeak = /\bgetPool\s*\(\s*\)|process\.env\.SQLITE_PATH\b/.exec(stripped)
          if (dbInternalLeak) {
            reportError(
              file,
              lineAt(stripped, dbInternalLeak.index),
              `Service ${relInSrc} accesses DB pool/path internals (${dbInternalLeak[0]}): keep database configuration in api/src/bonds/ and persistence in repositories/ (@molecule/api-search-sqlite already memoizes createIndex() per pool).`,
            )
          }
          HANDLER_CATCH_BLOCK_RE.lastIndex = 0
          let svcCatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
          while (svcCatch) {
            const body = svcCatch[1] ?? ''
            if (
              /(?:\bfail\s*\(\s*400\b|\bstatus\s*:\s*400\b)/.test(body) &&
              !/\b(?:if|switch|instanceof|ZodError|UNIQUE|SQLITE_CONSTRAINT|23505)\b|\.(?:code|errno|issues)\b|\?/.test(
                body,
              )
            ) {
              reportError(
                file,
                lineAt(stripped, svcCatch.index),
                `Service catch block in ${relInSrc} maps all unexpected errors to HTTP 400: let unexpected DB/infrastructure errors propagate as 500 and only map specific validation/constraint errors.`,
              )
              break
            }
            svcCatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
          }
          const svcLines = raw.split('\n').length
          const repoSibling = join(srcDir, 'repositories', basename(file))
          if (
            svcLines > 150 &&
            /@molecule\/api-database\b/.test(stripped) &&
            (!existsSync(join(srcDir, 'repositories')) || !existsSync(repoSibling))
          ) {
            reportError(
              file,
              1,
              `Fat service file (${svcLines} lines) mixes domain rules with direct SQL queries without a matching api/src/repositories/${basename(file)}: extract SQL/search persistence into api/src/repositories/.`,
            )
          } else if (
            existsSync(join(srcDir, 'repositories')) &&
            /@molecule\/api-database\b/.test(stripped) &&
            /\b(?:create|updateById|updateMany|deleteById|deleteMany|findById|findMany|findOne|query)\s*(?:<[^>]*>)?\s*\(/.test(
              stripped,
            )
          ) {
            reportError(
              file,
              1,
              `Service ${relInSrc} calls @molecule/api-database directly despite api/src/repositories/ existing: keep all database reads and writes inside repositories/ so persistence is not split across layers.`,
            )
          }
        }
        if (relInSrc.startsWith('repositories/')) {
          if (
            /\bownerId\b/.test(stripped) &&
            /\b(?:updateById|deleteById)\s*(?:<[^>]*>)?\s*\(/.test(stripped) &&
            !/\bwithTransaction\s*\(/.test(stripped)
          ) {
            const unsafeRepoWrite = /\b(?:updateById|deleteById)\s*(?:<[^>]*>)?\s*\(/.exec(stripped)
            if (unsafeRepoWrite) {
              reportError(
                file,
                lineAt(stripped, unsafeRepoWrite.index),
                `Repository ${relInSrc} mutates an owner-scoped table via ${unsafeRepoWrite[0]}...) without enforcing ownerId in SQL WHERE: use query('UPDATE/DELETE ... WHERE "id" = $1 AND "ownerId" = $2') or updateMany/deleteMany with both id and ownerId.`,
              )
            }
          }
          const listFnRe =
            /\bexport\s+(?:async\s+)?function\s+((?:list[A-Z]\w*|(?:find|get)[A-Z]\w*s))\s*\([^)]*\)[^{]*\{/g
          let lfn = listFnRe.exec(stripped)
          while (lfn) {
            const bodySlice = stripped.slice(lfn.index, lfn.index + 900)
            if (
              /\bSELECT\b[\s\S]{0,360}\bORDER\s+BY\b/i.test(bodySlice) &&
              !/\bLIMIT\b|\blimit\b|\bperPage\b/i.test(bodySlice)
            ) {
              reportError(
                file,
                lineAt(stripped, lfn.index),
                `Repository list query '${lfn[1]}' in ${relInSrc} omits LIMIT/OFFSET pagination: paginate list queries with bounded limit and offset.`,
              )
              break
            }
            lfn = listFnRe.exec(stripped)
          }
        }
        if (/SQLITE_CONSTRAINT_UNIQUE/.test(stripped) && !/['"]23505['"]/.test(stripped)) {
          reportError(
            file,
            1,
            `Unique-constraint check in ${relInSrc} matches SQLITE_CONSTRAINT_UNIQUE without PostgreSQL '23505': handle both so swapping database bonds preserves 409 Conflict handling.`,
          )
        }
        if (
          /@molecule\/api-search\b/.test(stripped) &&
          /\bMath\.floor\s*\(\s*(?:[\w.]+\.)?offset\s*\//.test(stripped)
        ) {
          const floorMatch = /\bMath\.floor\s*\(\s*(?:[\w.]+\.)?offset\s*\//.exec(stripped)
          if (floorMatch) {
            reportError(
              file,
              lineAt(stripped, floorMatch.index),
              `Computing FTS search page as Math.floor(offset / limit) + 1 in ${relInSrc} drops or shifts rows for non-multiple offsets: paginate search via integer page/perPage directly or fetch the exact slice.`,
            )
          }
        }
        if (
          !deps.has('@molecule/api-search-sqlite') &&
          !deps.has('@molecule/api-search') &&
          /LOWER\s*\([^)\n]+\)\s+LIKE\b[^\n;]*\bOR\s+LOWER\s*\([^)\n]+\)\s+LIKE\b/i.test(stripped)
        ) {
          reportError(
            file,
            1,
            `Unindexed multi-column LOWER(...) LIKE full-table scan in ${relInSrc}: add and wire @molecule/api-search-sqlite (FTS5 via @molecule/api-search) for text search.`,
          )
        }
      }

      if (relInSrc.startsWith('middleware/') || relInSrc.startsWith('lib/')) {
        if (
          /rate[-_]?limit/i.test(basename(file)) &&
          /\bnew\s+Map\b/.test(stripped) &&
          !/@molecule\/api-(?:rate-limit|resource)\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            `Do not hand-roll an in-memory Map rate limiter in ${relInSrc}: it leaks memory and bypasses the swappable @molecule/api-rate-limit bond. Use rateLimitResourceRoute('resource:write', getUserId) from @molecule/api-resource.`,
          )
        }
      }
      if (relInSrc.startsWith('lib/') || relInSrc.startsWith('utils/')) {
        const helper500Lib =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\.status\(\s*500\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (helper500Lib && !/\blogger\.error\b|\bnext\s*\(/.test(helper500Lib[0])) {
          reportError(
            file,
            lineAt(stripped, helper500Lib.index),
            `Error helper in ${relInSrc} returns HTTP 500 without calling logger.error(error) or next(error): production 500s would be invisible in logs.`,
          )
        }
        const dynErrLib =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\.status\s*\(\s*\w+\.(?:status|statusCode)\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (
          dynErrLib &&
          !/\blogger\.error\b|\bnext\s*\(/.test(dynErrLib[0]) &&
          (/\binstanceof\s+\w*Error\b|\b500\b/.test(dynErrLib[0]) ||
            (existsSync(join(srcDir, 'services')) &&
              walkFiles(
                join(srcDir, 'services'),
                (_, n) => /\.[cm]?[jt]s$/.test(n) && !TEST_FILE_RE.test(n),
              ).some((sf) =>
                /\bnew\s+\w*HttpError\s*\(\s*500\b|\bstatus\s*:\s*500\b/.test(
                  readFileSync(sf, 'utf8'),
                ),
              )))
        ) {
          reportError(
            file,
            lineAt(stripped, dynErrLib.index),
            `Error helper in ${relInSrc} forwards error status (including 500) without calling logger.error(...) or next(error): log 5xx errors with logger.error before responding so production failures stay visible.`,
          )
        }
      }

      if (
        relInSrc.startsWith('handlers/') &&
        relInSrc !== 'handlers/index.ts' &&
        relInSrc !== 'handlers/auth.ts'
      ) {
        const hasRateLimitPkg = [...deps].some(
          (d) => d.startsWith('@molecule/api-rate-limit') || d.startsWith('@molecule/api-resource'),
        )
        if (
          hasRateLimitPkg &&
          /\.\s*(?:post|put|patch|delete)\s*\(\s*['"`]\//.test(stripped) &&
          !/\b(?:rateLimit|rateLimitResourceRoute|Limiter|createRateLimiter)\b/.test(stripped)
        ) {
          reportError(
            file,
            1,
            'Domain write handler defines POST/PUT/PATCH/DELETE routes without rate limiting: wire rateLimitResourceRoute() from @molecule/api-resource (or @molecule/api-rate-limit).',
          )
        }
        const unboundedPag =
          /\b(offset|page)\s*:\s*z\.coerce\.number\s*\(\s*\)[^\n;,}]{0,120}\.min\s*\(\s*[01]\s*\)[^\n;,}]{0,80}(?=[,}\n;])/.exec(
            stripped,
          )
        if (unboundedPag && !/\.max\s*\(/.test(unboundedPag[0])) {
          reportError(
            file,
            lineAt(stripped, unboundedPag.index),
            `Zod ${unboundedPag[1]} query schema omits a .max(...) upper bound: add .max(10000) to prevent deep-pagination DoS.`,
          )
        }
        const patchCreateSchema =
          /\.patch\s*\([\s\S]{0,420}?\bcreate[A-Z]\w*Schema\.safeParse\s*\(/.exec(stripped)
        if (patchCreateSchema) {
          reportError(
            file,
            lineAt(stripped, patchCreateSchema.index),
            'PATCH handler validates with a full create schema instead of a .partial() update schema: PATCH must update only provided fields without overwriting omitted fields.',
          )
        }
        if (/\b(?:requireUser|getUserId|verifySession)\b/.test(stripped)) {
          const rlMissingActor = /\brateLimitResourceRoute\s*\(\s*['"][^'"]+['"]\s*\)/.exec(
            stripped,
          )
          if (rlMissingActor) {
            reportError(
              file,
              lineAt(stripped, rlMissingActor.index),
              "rateLimitResourceRoute(...) omits its second key-extractor argument (getUserId) on an authenticated handler: pass rateLimitResourceRoute('resource:write', getUserId) so authenticated users do not share one IP rate-limit bucket.",
            )
          }
        }
        // Catch handler catch blocks that silently swallow 500s or unconditionally mask all errors as 409.
        HANDLER_CATCH_BLOCK_RE.lastIndex = 0
        let catchMatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
        while (catchMatch) {
          const body = catchMatch[1] ?? ''
          if (/\.status\(\s*500\s*\)/.test(body) && !/\blogger\.error\b|\bnext\s*\(/.test(body)) {
            reportError(
              file,
              lineAt(stripped, catchMatch.index),
              'Handler catch block returns HTTP 500 without logging or forwarding: call next(error) or logger.error(...) so server failures are never silently dropped.',
            )
          } else if (
            /\.status\(\s*409\s*\)/.test(body) &&
            !/\b(?:if|switch|instanceof|UNIQUE|SQLITE_CONSTRAINT)\b|\.(?:code|errno|message|statusCode)\b|\?/.test(
              body,
            )
          ) {
            reportError(
              file,
              lineAt(stripped, catchMatch.index),
              'Catch block unconditionally returns 409 Conflict for all errors: inspect the specific conflict/constraint error and forward unexpected failures to next(error).',
            )
          }
          catchMatch = HANDLER_CATCH_BLOCK_RE.exec(stripped)
        }

        // Catch local error-sender helpers inside handlers that drop 500 error logs.
        const helper500Match =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,400}?\.status\(\s*500\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (helper500Match && !/\blogger\.error\b|\bnext\s*\(/.test(helper500Match[0])) {
          reportError(
            file,
            lineAt(stripped, helper500Match.index),
            'Local handler error helper returns HTTP 500 without logging or forwarding: call next(error) or logger.error(...) before responding.',
          )
        }
        const dynErrHandler =
          /\bfunction\s+\w*Error\w*\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\.status\s*\(\s*\w+\.(?:status|statusCode)\s*\)[\s\S]{0,200}?\}/.exec(
            stripped,
          )
        if (
          dynErrHandler &&
          !/\blogger\.error\b|\bnext\s*\(/.test(dynErrHandler[0]) &&
          (/\binstanceof\s+\w*Error\b|\b500\b/.test(dynErrHandler[0]) ||
            (existsSync(join(srcDir, 'services')) &&
              walkFiles(
                join(srcDir, 'services'),
                (_, n) => /\.[cm]?[jt]s$/.test(n) && !TEST_FILE_RE.test(n),
              ).some((sf) =>
                /\bnew\s+\w*HttpError\s*\(\s*500\b|\bstatus\s*:\s*500\b/.test(
                  readFileSync(sf, 'utf8'),
                ),
              )))
        ) {
          reportError(
            file,
            lineAt(stripped, dynErrHandler.index),
            `Error helper in ${relInSrc} forwards error status (including 500) without calling logger.error(...) or next(error): log 5xx errors with logger.error before responding so production failures stay visible.`,
          )
        }

        // Catch fat unlayered handlers mixing HTTP routing and direct DB queries with no services/ or bypassing services/repositories.
        const lineCount = raw.split('\n').length
        if (
          lineCount > 180 &&
          /@molecule\/api-database\b/.test(stripped) &&
          !existsSync(join(srcDir, 'services'))
        ) {
          reportError(
            file,
            1,
            `Fat API handler (${lineCount} lines) mixes HTTP routing with direct database queries with no api/src/services/ layer: extract domain rules into api/src/services/ and DB/search persistence into api/src/repositories/.`,
          )
        }
        if (
          /@molecule\/api-database\b/.test(stripped) &&
          (existsSync(join(srcDir, 'services')) || existsSync(join(srcDir, 'repositories')))
        ) {
          reportError(
            file,
            1,
            'API handler imports @molecule/api-database directly despite api/src/services/ or api/src/repositories/ existing: move SQL queries into repositories and call services so handlers stay thin HTTP adapters.',
          )
        }
        if (
          existsSync(join(srcDir, 'services')) &&
          /from\s+['"]\.\.?\/repositories\//.test(stripped)
        ) {
          reportError(
            file,
            1,
            'API handler imports directly from ../repositories/ despite api/src/services/ existing: route both reads and writes through api/src/services/ so layering stays consistent.',
          )
        }
        const json204 = /\.status\s*\(\s*204\s*\)\s*\.json\s*\(/.exec(stripped)
        if (json204) {
          reportError(
            file,
            lineAt(stripped, json204.index),
            'HTTP 204 No Content must not send a JSON body: use res.status(204).end().',
          )
        }
        const rawHandlerCast =
          /(?:\braw\b|\bvalue\b|\bval\b|\bparam\b)\s+as\s+[A-Z][A-Za-z0-9_]+/.exec(stripped)
        if (rawHandlerCast) {
          reportError(
            file,
            lineAt(stripped, rawHandlerCast.index),
            `Avoid unchecked '${rawHandlerCast[0]}' cast in ${relInSrc}: validate query/request values with a Zod schema (.safeParse) so invalid inputs return 400.`,
          )
        }
        if (deps.has('@molecule/api-resource')) {
          const dupRequireAuth =
            /\bfunction\s+require(?:Caller|Auth|Authenticated|Session|Member)\s*\(/.exec(stripped)
          if (dupRequireAuth) {
            reportError(
              file,
              lineAt(stripped, dupRequireAuth.index),
              `Do not hand-roll '${dupRequireAuth[0].trim()}...)' in ${relInSrc}: import requireUser(res) from '@molecule/api-resource'.`,
            )
          }
        }
        const rawZodIssues =
          /\.json\s*\([^)\n]{0,160}(?:\bissues\s*:\s*[\w.?]+\.issues\b|\.error\.issues\b|\.error\.flatten\s*\(\s*\))/.exec(
            stripped,
          )
        if (rawZodIssues) {
          reportError(
            file,
            lineAt(stripped, rawZodIssues.index),
            `Handler leaks raw Zod validation error structure in ${relInSrc}: return a clean { error: message } string (e.g. parsed.error.issues[0]?.message ?? 'Invalid input.') or use sendValidationError().`,
          )
        }
        const scopeMine =
          /\bscope\s*===\s*['"]mine['"]|\bmine\s*===\s*(?:['"]1['"]|['"]true['"]|true)\b/.exec(
            stripped,
          )
        if (scopeMine) {
          const slice = stripped.slice(Math.max(0, scopeMine.index - 220), scopeMine.index + 420)
          if (!/\b401\b|\bsendUnauthorized\b|\brequireUser\b/.test(slice)) {
            reportError(
              file,
              lineAt(stripped, scopeMine.index),
              `Handler accepts '${scopeMine[0]}' without returning 401 Unauthorized for unauthenticated callers: check userId and return 401 instead of an empty 200 list.`,
            )
          }
        }
      }
    }
  }

  // Enforce shared API contracts when contracts.ts / types/api.d.ts exist and custom domain code was written.
  if (hasMoleculeApi) {
    const contractsFile = join(srcDir, 'types', 'contracts.ts')
    if (existsSync(contractsFile)) {
      const customHandlers = walkFiles(
        join(srcDir, 'handlers'),
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
        .filter(inScope)
        // Scaffolded wrappers around @molecule/api-resource-* packages use those
        // packages' own exported types rather than custom DTOs in contracts.ts.
        .filter((f) => !isResourcePackageWrapperHandler(f, deps))
      if (customHandlers.length > 0) {
        const apiDomainFiles = walkFiles(
          srcDir,
          (rel, name) =>
            /\.[cm]?[jt]s$/.test(name) &&
            !TEST_FILE_RE.test(name) &&
            (rel.startsWith('handlers/') ||
              rel.startsWith('services/') ||
              rel.startsWith('repositories/')),
        )
        const usesContracts = apiDomainFiles.some((f) =>
          /from\s+['"][^'"]*types\/contracts(?:\.js)?['"]/.test(
            stripCommentsPreservingLines(readFileSync(f, 'utf8')),
          ),
        )
        if (!usesContracts) {
          reportError(
            contractsFile,
            1,
            'api/src/types/contracts.ts is unused: define shared request/response DTOs in api/src/types/contracts.ts and import them in your API handlers/services (and in app/src via types/api) instead of duplicating types.',
          )
        }
      }
    }
    const searchBonds = walkFiles(join(srcDir, 'bonds'), (_, name) =>
      /^(?:api-)?search-.*\.[cm]?[jt]s$/.test(name),
    )
    const hasSearchCap =
      searchBonds.length > 0 ||
      deps.has('@molecule/api-search-sqlite') ||
      deps.has('@molecule/api-search')
    if (hasSearchCap) {
      // True per-handler search usage analysis: skip only pure wrappers around
      // installed non-user `@molecule/api-resource-*` packages, and for every
      // custom search handler verify that THIS handler's own body (or a local /
      // imported helper it invokes) actually calls an imported `@molecule/api-search`
      // symbol. Summary-only / non-search handlers are never falsely flagged.
      const customHandlers = walkFiles(
        join(srcDir, 'handlers'),
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
        .filter(inScope)
        .filter((f) => !isResourcePackageWrapperHandler(f, deps))
      if (customHandlers.length > 0) {
        const allApiModules = walkFiles(
          srcDir,
          (_, name) => /\.[cm]?[jt]sx?$/.test(name) && !TEST_FILE_RE.test(name),
        )
        const moduleMap = new Map<string, ParsedApiModule>()
        for (const modFile of allApiModules) {
          const parsed = parseApiModule(modFile)
          moduleMap.set(parsed.key, parsed)
        }
        for (const handlerFile of customHandlers) {
          const mod = moduleMap.get(normalizeApiModuleKey(handlerFile))
          if (!mod) continue
          const units = extractHandlerUnits(mod)
          for (const unit of units) {
            const { isSearchHandler, usesMoleculeSearch } = evaluateHandlerUnitSearchUsage(
              mod,
              unit,
              moduleMap,
            )
            if (isSearchHandler && !usesMoleculeSearch) {
              const relHandler = relative(root, handlerFile).replace(/\\/g, '/')
              reportError(
                handlerFile,
                unit.line,
                `Search provider bond (@molecule/api-search-sqlite) is installed/wired, but search handler ${relHandler} (${unit.label}) does not call @molecule/api-search: call search/suggest from @molecule/api-search in this handler (or a helper/service it invokes) instead of unindexed LIKE table scans.`,
              )
            }
          }
        }
      }
    }
  }

  // Check for missing required `@molecule/*` peers when a project uses `legacy-peer-deps=true`
  // and has an installed `node_modules` tree (catching manual `npm install @molecule/...` calls
  // that leave required runtime peers such as `@molecule/api-secrets` absent from `node_modules`).
  {
    const dirManifestPath = join(dir, 'package.json')
    const npmrcPaths = [join(dir, '.npmrc'), join(root, '.npmrc')]
    const hasLegacyPeerDeps = npmrcPaths.some((p) => {
      if (!existsSync(p)) return false
      try {
        return /^\s*legacy-peer-deps\s*=\s*true\b/m.test(readFileSync(p, 'utf8'))
      } catch (_error) {
        return false
      }
    })
    const nmDirs = [join(dir, 'node_modules'), join(root, 'node_modules')].filter((p) =>
      existsSync(p),
    )
    if (hasLegacyPeerDeps && nmDirs.length > 0 && existsSync(dirManifestPath)) {
      try {
        const dirManifest = JSON.parse(readFileSync(dirManifestPath, 'utf8')) as {
          dependencies?: Record<string, string>
          devDependencies?: Record<string, string>
        }
        const declared = Object.keys({
          ...(dirManifest.dependencies ?? {}),
          ...(dirManifest.devDependencies ?? {}),
        })
        const declaredMol = declared.filter((name) => name.startsWith('@molecule/'))
        const anyDeclaredMolInstalled = declaredMol.some((name) => {
          const parts = name.split('/')
          return nmDirs.some((nm) => existsSync(join(nm, ...parts, 'package.json')))
        })
        if (anyDeclaredMolInstalled) {
          const missingPeers = requiredMoleculePeers(declared, undefined, {
            projectDir: dir,
          }).filter((peer) => {
            const parts = peer.split('/')
            return !nmDirs.some((nm) => existsSync(join(nm, ...parts, 'package.json')))
          })
          if (missingPeers.length > 0) {
            const relManifest =
              relative(root, dirManifestPath).replace(/\\/g, '/') || 'package.json'
            const shown = missingPeers.slice(0, 6).join(', ')
            const extra = missingPeers.length > 6 ? `, +${missingPeers.length - 6} more` : ''
            reportError(
              dirManifestPath,
              1,
              `${relManifest} is missing required @molecule/* peer(s) under legacy-peer-deps=true (${shown}${extra}): install them with \`${CLI_COMMAND} add ${missingPeers.join(' ')}\` (or MCP \`add_package\`) so runtime imports resolve.`,
            )
          }
        }
      } catch (_error) {
        // Invalid package.json is handled elsewhere.
      }
    }
  }

  if (hasMoleculeReact) {
    const appManifestPath = join(dir, 'package.json')
    if (existsSync(appManifestPath)) {
      try {
        const appManifest = JSON.parse(readFileSync(appManifestPath, 'utf8')) as {
          dependencies?: Record<string, string>
          devDependencies?: Record<string, string>
        }
        const dpVer = appManifest.dependencies?.dompurify ?? appManifest.devDependencies?.dompurify
        if (typeof dpVer === 'string' && /^\D*3\.(?:[0-3]\.|4\.(?:[0-9]|1[0-7])\b)/.test(dpVer)) {
          reportError(
            appManifestPath,
            1,
            `Pinned dompurify@${dpVer} has a moderate XSS advisory (GHSA-qm7q-q8h9-jg8q) that fails npm audit: upgrade to dompurify 3.5.1 or render Markdown safely as React elements.`,
          )
        }
        const allAppDeps = {
          ...(appManifest.dependencies ?? {}),
          ...(appManifest.devDependencies ?? {}),
        }
        if (
          ('@testing-library/react' in allAppDeps || '@testing-library/user-event' in allAppDeps) &&
          !('@testing-library/dom' in allAppDeps)
        ) {
          reportError(
            appManifestPath,
            1,
            'app/package.json declares @testing-library/react or @testing-library/user-event without its required peer "@testing-library/dom": "10.4.2": exported projects use legacy-peer-deps=true and will fail npm test/tsc unless @testing-library/dom is listed in devDependencies.',
          )
        }
      } catch (_error) {
        // Invalid package.json is handled elsewhere.
      }
    }
    const apiDtsFile = join(srcDir, 'types', 'api.d.ts')
    const apiTsFile = join(srcDir, 'types', 'api.ts')
    if (existsSync(apiDtsFile) && existsSync(apiTsFile)) {
      reportError(
        apiTsFile,
        1,
        'app/src/types/api.ts shadows the shared app/src/types/api.d.ts bridge: delete api.ts and re-export all shared DTOs from api/src/types/contracts.ts via api.d.ts.',
      )
    }
    const contractsFile = join(root, 'api', 'src', 'types', 'contracts.ts')
    const inScopePages = codeFiles.filter(
      (f) => !TEST_FILE_RE.test(f) && relative(srcDir, f).replace(/\\/g, '/').startsWith('pages/'),
    )
    if (existsSync(apiDtsFile) && existsSync(contractsFile) && inScopePages.length > 0) {
      const allAppCode = walkFiles(
        srcDir,
        (_, name) => /\.[cm]?[jt]sx?$/.test(name) && !TEST_FILE_RE.test(name),
      )
      const importsApiTypes = allAppCode.some((f) =>
        /from\s+['"][^'"]*types\/api(?:\.js)?['"]/.test(readFileSync(f, 'utf8')),
      )
      if (!importsApiTypes) {
        reportError(
          apiDtsFile,
          1,
          'Frontend never imports shared API contracts from app/src/types/api: import shared request/response DTOs from types/api instead of duplicating backend interfaces.',
        )
      }
      const hasBaseUrlKey = allAppCode.some((f) =>
        /\bkey\s*:\s*\[\s*http\.baseURL\b/.test(
          stripCommentsPreservingLines(readFileSync(f, 'utf8')),
        ),
      )
      if (hasBaseUrlKey) {
        for (const f of allAppCode) {
          const s = stripCommentsPreservingLines(readFileSync(f, 'utf8'))
          const inv = /\.invalidate\s*\(\s*\[\s*['"]/.exec(s)
          if (inv) {
            reportError(
              f,
              lineAt(s, inv.index),
              'Query cache invalidation prefix does not match [http.baseURL, ...] query keys: drop http.baseURL from useQuery keys (start with the resource noun) or include http.baseURL in invalidate().',
            )
            break
          }
        }
      }
    }

    // Reject vacuous 0-test frontend suites when package.json declares a test script and pages were written.
    const appPkgPath = join(dir, 'package.json')
    let hasTestScript = false
    if (existsSync(appPkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(appPkgPath, 'utf8')) as {
          scripts?: Record<string, string>
        }
        hasTestScript = Boolean(pkg.scripts?.test)
      } catch (_error) {
        hasTestScript = false
      }
    }
    if (hasTestScript && inScopePages.length > 0) {
      const allUiTestFiles = walkFiles(
        srcDir,
        (_, name) => /\.[cm]?[jt]sx?$/.test(name) && TEST_FILE_RE.test(name),
      )
      if (allUiTestFiles.length === 0) {
        reportError(
          inScopePages[0],
          1,
          'No frontend unit test files found in app/src/ (vitest would exit 0 vacuously): add a Vitest + jsdom test that mounts the app with createRoot() and act() to exercise pages, forms, and error/retry states.',
        )
      }
    }

    // Catch missing 404 route, missing header navigation / aria-current="page", and duplicate <nav>.
    // Inspect typed extension points (`routes.tsx` or `routes.ts` alongside `App.tsx`, `navigation.ts` alongside `Header.tsx`).
    const appTsxFile = join(srcDir, 'App.tsx')
    const routesTsxFile = existsSync(join(srcDir, 'routes.tsx'))
      ? join(srcDir, 'routes.tsx')
      : join(srcDir, 'routes.ts')
    const hasAppTsx = existsSync(appTsxFile)
    const hasRoutesTsx = existsSync(routesTsxFile)
    if (hasAppTsx || hasRoutesTsx) {
      const appSrc = hasAppTsx ? stripCommentsPreservingLines(readFileSync(appTsxFile, 'utf8')) : ''
      const routesSrc = hasRoutesTsx
        ? stripCommentsPreservingLines(readFileSync(routesTsxFile, 'utf8'))
        : ''
      const combinedRouteSrc = routesSrc ? `${appSrc}\n${routesSrc}` : appSrc
      const routeCount = (combinedRouteSrc.match(/\bpath\s*[:=]/g) ?? []).length
      const routeCheckInScope =
        (hasAppTsx && inScope(appTsxFile)) || (hasRoutesTsx && inScope(routesTsxFile))
      if (routeCheckInScope) {
        if (routeCount > 0 && !/path\s*[:=]\s*['"]\*['"]/.test(combinedRouteSrc)) {
          reportError(
            hasAppTsx ? appTsxFile : routesTsxFile,
            1,
            "App.tsx defines routes without a catch-all '*' 404 route: add a fallback NotFound route.",
          )
        }
        const privateRootRe =
          /path\s*:\s*['"]\/['"][^}]{0,120}access\s*:\s*['"]private['"]|access\s*:\s*['"]private['"][^}]{0,120}path\s*:\s*['"]\/['"]/
        const privateRootInApp = hasAppTsx ? privateRootRe.exec(appSrc) : null
        const privateRootInRoutes =
          !privateRootInApp && hasRoutesTsx ? privateRootRe.exec(routesSrc) : null
        const privateRootRoute = privateRootInApp ?? privateRootInRoutes
        const privateRootFile = privateRootInApp ? appTsxFile : routesTsxFile
        const privateRootSrc = privateRootInApp ? appSrc : routesSrc
        if (privateRootRoute && existsSync(join(root, 'api', 'src', 'handlers'))) {
          const publicApiHandlers = walkFiles(
            join(root, 'api', 'src', 'handlers'),
            (_, name) =>
              /\.[cm]?[jt]s$/.test(name) &&
              !TEST_FILE_RE.test(name) &&
              name !== 'index.ts' &&
              name !== 'auth.ts',
          )
          const hasPublicCatalogGet = publicApiHandlers.some((hf) => {
            const hs = stripCommentsPreservingLines(readFileSync(hf, 'utf8'))
            const gm = /\.get\s*\(\s*['"]\/['"]\s*,([\s\S]{0,260})/.exec(hs)
            const body = gm?.[1] ?? ''
            return Boolean(
              gm &&
              !/\b(?:requireUser|verifySession)\b/.test(body) &&
              !/\bgetUserId\b[\s\S]{0,140}\.status\s*\(\s*401\s*\)/.test(body),
            )
          })
          if (hasPublicCatalogGet) {
            reportError(
              privateRootFile,
              lineAt(privateRootSrc, privateRootRoute.index),
              "App.tsx marks path: '/' as access: 'private' even though the catalog API GET / endpoint is public: keep '/' public (access: 'public') so visitors can browse and search without signing in first.",
            )
          }
        }
      }
      const headerTsxFile = join(srcDir, 'components', 'Header.tsx')
      const navTsFile = existsSync(join(srcDir, 'navigation.ts'))
        ? join(srcDir, 'navigation.ts')
        : existsSync(join(srcDir, 'navigation.tsx'))
          ? join(srcDir, 'navigation.tsx')
          : null
      const headerOrNavInScope =
        (existsSync(headerTsxFile) && inScope(headerTsxFile)) ||
        (navTsFile !== null && inScope(navTsFile))
      if (routeCount >= 3 && existsSync(headerTsxFile) && headerOrNavInScope) {
        const hdrSrc = stripCommentsPreservingLines(readFileSync(headerTsxFile, 'utf8'))
        const navSrc = navTsFile
          ? stripCommentsPreservingLines(readFileSync(navTsFile, 'utf8'))
          : ''
        const combinedNavSrc = navSrc ? `${hdrSrc}\n${navSrc}` : hdrSrc
        const hasNavLinks =
          /<(?:Link|NavLink|a)\b|\bnavigation\s*=/.test(hdrSrc) ||
          (navSrc.length > 0 &&
            /\bgetAppNavigation\b|\bappNavigation\b|\bnavigation\b/.test(hdrSrc) &&
            /(?:\bto\s*:\s*['"]\/|\bpath\s*:\s*['"]\/|\bitems\s*:\s*\[|\blinks\s*:\s*\{)/.test(
              navSrc,
            ))
        if (!hasNavLinks) {
          reportError(
            headerTsxFile,
            1,
            'Header.tsx renders no navigation links (<Link>/<NavLink> or AppHeader navigation prop) despite multiple routes in App.tsx: add primary navigation links to the header.',
          )
        } else if (!/<NavLink\b|aria-current/.test(combinedNavSrc)) {
          reportError(
            headerTsxFile,
            1,
            'Header.tsx navigation links omit aria-current="page": mark the active route with aria-current={pathname === to ? "page" : undefined} or use <NavLink>.',
          )
        }
        const rawInternalAnchor = /<a\b[^>]*\bhref\s*=\s*['"]\/(?!\/)[^'"]*['"]/.exec(hdrSrc)
        if (rawInternalAnchor) {
          reportError(
            headerTsxFile,
            lineAt(hdrSrc, rawInternalAnchor.index),
            "Header.tsx uses native <a href='/...'> for internal navigation (causes full-page reloads): use <Link to='/...'> from '@molecule/app-routing-react-router' or AppHeader navigation prop.",
          )
        } else if (navTsFile && navSrc) {
          const navRawInternalAnchor = /<a\b[^>]*\bhref\s*=\s*['"]\/(?!\/)[^'"]*['"]/.exec(navSrc)
          if (navRawInternalAnchor) {
            reportError(
              navTsFile,
              lineAt(navSrc, navRawInternalAnchor.index),
              "Header.tsx uses native <a href='/...'> for internal navigation (causes full-page reloads): use <Link to='/...'> from '@molecule/app-routing-react-router' or AppHeader navigation prop.",
            )
          }
        }
        const hiddenHeaderNav =
          /\bhidden\b[^'"`\n]{0,60}\b(?:sm|md|lg):(?:block|flex|inline-flex)\b/.exec(hdrSrc)
        if (
          hiddenHeaderNav &&
          !/\b(?:menuOpen|mobileMenu|drawer|MobileNav|aria-expanded)\b/i.test(combinedNavSrc)
        ) {
          reportError(
            headerTsxFile,
            lineAt(hdrSrc, hiddenHeaderNav.index),
            'Header.tsx hides primary navigation on mobile (hidden ... sm:/md:/lg:) without a mobile menu toggle: keep nav links visible/wrapped on small viewports or wire an accessible mobile menu button.',
          )
        }
        if (
          !isStatic &&
          /<AppHeader\b/.test(hdrSrc) &&
          /<nav\b/.test(hdrSrc) &&
          !/\bnavigation\s*=/.test(hdrSrc)
        ) {
          reportError(
            headerTsxFile,
            1,
            "Header.tsx renders a custom <nav> alongside <AppHeader> instead of passing AppHeader's navigation prop: pass navigation={{ label, links }} directly to <AppHeader> so desktop and mobile navigation stay consistent.",
          )
        }
        const themeCssFile = join(srcDir, 'theme.css')
        const headerDisablesThemeToggle = /\bthemeToggle\s*=\s*\{\s*null\s*\}/.test(hdrSrc)
        const navDisablesThemeToggle = /\bthemeToggle\s*:\s*null\b/.test(navSrc)
        if (
          (headerDisablesThemeToggle || navDisablesThemeToggle) &&
          existsSync(themeCssFile) &&
          hasDarkThemeSelector(readFileSync(themeCssFile, 'utf8'))
        ) {
          reportError(
            headerDisablesThemeToggle ? headerTsxFile : navTsFile!,
            1,
            'Header.tsx disables themeToggle={null} while theme.css defines a dark-mode selector ([data-mol-mode="dark"], [data-theme="dark"], .dark, or prefers-color-scheme: dark): remove themeToggle={null} so users can switch light/dark mode, or remove the dark-mode rule from theme.css if the app is single-theme.',
          )
        }
        const layoutTsxFile = join(srcDir, 'components', 'AppLayout.tsx')
        if (existsSync(layoutTsxFile)) {
          const laySrc = stripCommentsPreservingLines(readFileSync(layoutTsxFile, 'utf8'))
          if (/<nav\b/.test(hdrSrc) && /<nav\b/.test(laySrc)) {
            reportError(
              layoutTsxFile,
              1,
              'Both Header.tsx and AppLayout.tsx render <nav> landmarks simultaneously: use AppHeader navigation={{ label, links: { "/path": { children: ... } } }} in Header.tsx instead of duplicating a second <nav> in AppLayout.tsx.',
            )
          }
        }
      }
    }

    // Cross-stack check: when custom API handlers expose DELETE routes, verify app/src wires at least one HTTP DELETE call.
    const apiHandlersDir = join(root, 'api', 'src', 'handlers')
    if (inScopePages.length > 0 && existsSync(apiHandlersDir)) {
      const customApiHandlers = walkFiles(
        apiHandlersDir,
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
      const apiExposesDelete = customApiHandlers.some((hf) =>
        /\.delete\s*\(|method\s*:\s*['"]delete['"]/i.test(
          stripCommentsPreservingLines(readFileSync(hf, 'utf8')),
        ),
      )
      if (apiExposesDelete) {
        const allAppCodeFiles = walkFiles(
          srcDir,
          (_, name) => /\.[cm]?[jt]sx?$/.test(name) && !TEST_FILE_RE.test(name),
        )
        const appCallsDelete = allAppCodeFiles.some((f) =>
          /(?:\b(?:http|httpClient|client|api|axios)\b|getClient\s*\(\s*\))\s*\.delete\s*(?:<[^>]*>)?\s*\(|\bmethod\s*:\s*['"]DELETE['"]/i.test(
            stripCommentsPreservingLines(readFileSync(f, 'utf8')),
          ),
        )
        if (!appCallsDelete) {
          reportError(
            existsSync(appTsxFile) ? appTsxFile : inScopePages[0],
            1,
            'API handlers expose DELETE endpoints, but no file in app/src/ ever calls HTTP DELETE: wire user-facing delete actions (with inline two-step confirmation) into the UI.',
          )
        }
      }
    }

    // Reject untouched placeholder <title>Project</title> in app/index.html once custom pages exist.
    const indexHtml = join(dir, 'index.html')
    if (inScopePages.length > 0 && existsSync(indexHtml)) {
      const html = readFileSync(indexHtml, 'utf8')
      const titleMatch = PLACEHOLDER_HTML_TITLE_RE.exec(html)
      if (titleMatch) {
        reportError(
          indexHtml,
          lineAt(html, titleMatch.index),
          `app/index.html still has placeholder '${titleMatch[0]}': set the real application title.`,
        )
      }
    }
  }

  if (hasMoleculeUi && !isStatic) {
    const allCssFiles = walkFiles(srcDir, (_rel, name) => name.endsWith('.css'))
    const uiKitPackage =
      [...deps].find(
        (d) =>
          d.startsWith('@molecule/app-ui-') &&
          d !== '@molecule/app-ui-tailwind' &&
          !d.startsWith('@molecule/app-ui-tailwind-'),
      ) ?? '@molecule/app-ui-react'
    const cssInputs: CssPolicyFileInput[] = allCssFiles.map((file) => {
      const relPath = relative(srcDir, file).replace(/\\/g, '/')
      const content = readFileSync(file, 'utf8')
      const fileInScope = inScope(file)
      let baselineContent: string | undefined
      if (fileInScope) {
        baselineContent = readGitBaselineFile(gitScope, file)
        if (baselineContent === undefined && isExactShippedTemplateCss(relPath, content)) {
          baselineContent = content
        }
      }
      return {
        relPath,
        filePath: file,
        content,
        baselineContent,
        inScope: fileInScope,
      }
    })
    const cssPolicy = analyzeAppCssPolicy({
      files: cssInputs,
      isStatic,
      uiKitPackage,
      hasGeneratedVisualClassMap:
        existsSync(join(dir, 'generatedVisualClassMap.ts')) ||
        existsSync(join(srcDir, 'generatedVisualClassMap.ts')),
    })
    for (const diagnostic of cssPolicy.diagnostics) {
      reportError(diagnostic.filePath, diagnostic.line, diagnostic.message, {
        ruleId: `css-${diagnostic.code}`,
      })
    }
  }

  if (hasMoleculeReact && !isStatic && scannedTestFiles.length > 0) {
    const allUiTestAndHelperFiles = walkFiles(
      srcDir,
      (rel, name) =>
        /\.[cm]?[jt]sx?$/.test(name) && (TEST_FILE_RE.test(name) || TEST_HELPER_DIR_RE.test(rel)),
    )
    const mountsComponent = allUiTestAndHelperFiles.some((file) =>
      /\b(?:createRoot|mountApp|render(?:[A-Z]\w*)?)\s*\(/.test(
        stripCommentsPreservingLines(readFileSync(file, 'utf8')),
      ),
    )
    if (!mountsComponent) {
      reportError(
        scannedTestFiles[0].file,
        1,
        'Frontend test suite never mounts a React component: mount the app with createRoot() (or import renderApp from ../test-utils/renderApp.js) and act() in jsdom to exercise pages, forms, and error/retry states.',
      )
    } else {
      const uiTestEntries = allUiTestAndHelperFiles.map((file) => ({
        file,
        src: stripCommentsPreservingLines(readFileSync(file, 'utf8')),
      }))
      const duplicateCreateRootFiles = uiTestEntries.filter(
        (e) => TEST_FILE_RE.test(basename(e.file)) && /\bcreateRoot\s*\(/.test(e.src),
      )
      if (duplicateCreateRootFiles.length >= 3) {
        reportError(
          duplicateCreateRootFiles[0].file,
          1,
          `${duplicateCreateRootFiles.length} frontend test files each repeat local createRoot() mount boilerplate: extract one shared mount helper (e.g. app/src/test-utils/renderApp.tsx) and import it across tests.`,
        )
      }
      const e2eSources = collectPlaywrightE2eSources(root, dir)
      const e2eSrc = e2eSources.combined
      const hasE2eRouting = /\b(?:page\.)?goto\s*\(/.test(e2eSrc)
      const hasE2eAuthOrRouteVerification =
        hasE2eRouting &&
        /(?:\/login|\/sign-?in|toHaveURL|waitForURL|AuthGuard|RouteAccess|sign\s*in|log\s*in|redirect|unauthorized)/i.test(
          e2eSrc,
        )
      const hasE2eHomeVisit =
        /\b(?:page\.)?goto\s*\(\s*(?:['"`](?:https?:\/\/[^'"`/]+|\$\{[^}]+\})?\/(?:[?#][^'"`]*)?['"`]|`\$\{[^}]+\}`|(?:baseURL|BASE_URL|appUrl|url)\s*)\)/.test(
          e2eSrc,
        )

      const actualTestEntries = uiTestEntries.filter((e) => TEST_FILE_RE.test(basename(e.file)))
      const combinedUiTests = uiTestEntries.map((e) => e.src).join('\n')
      const actualCombinedUiTests = actualTestEntries.map((e) => e.src).join('\n')
      const mountedUiTests = uiTestEntries
        .filter((e) => /\b(?:createRoot|mountApp|render(?:[A-Z]\w*)?)\s*\(/.test(e.src))
        .map((e) => e.src)
        .join('\n')
      const actualMountedUiTests = actualTestEntries
        .filter((e) => /\b(?:createRoot|mountApp|render(?:[A-Z]\w*)?)\s*\(/.test(e.src))
        .map((e) => e.src)
        .join('\n')

      // Resolve local and cross-file imported routed helper functions (including `renderRoute`
      // from `test-utils/renderApp.tsx`), tracking only helpers actually CALLED by test files
      // so defining an unused `renderRoute` in `test-utils/` never bypasses routed coverage gates.
      const helperRe =
        /(?:(?:async\s+)?function\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?)\s*\(\s*(\w+)[^)]*\)(?:[^{=>]*=>|[^{]*\{)[\s\S]{0,2500}?initialEntries\s*[:=]\s*\{?\s*\[\s*\3\b/g
      const normalizeModuleKey = (filePath: string): string =>
        filePath.replace(/\\/g, '/').replace(/\.(?:[cm]?[jt]sx?)$/, '')
      interface RoutedHelperMeta {
        mountsApp: boolean
        mountsAuthGuard: boolean
      }
      const exportedHelpersByModule = new Map<
        string,
        { named: Map<string, RoutedHelperMeta>; defaultMeta: RoutedHelperMeta | null }
      >()
      const knownModules = new Set(uiTestEntries.map((e) => normalizeModuleKey(e.file)))
      const localHelpersByFile = new Map<string, Map<string, RoutedHelperMeta>>()
      for (const entry of uiTestEntries) {
        const fileHelpers = new Map<string, RoutedHelperMeta>()
        const named = new Map<string, RoutedHelperMeta>()
        let defaultMeta: RoutedHelperMeta | null = null
        for (const hm of entry.src.matchAll(helperRe)) {
          const fnName = hm[1] ?? hm[2]
          if (!fnName) continue
          const snippet = entry.src.slice(hm.index ?? 0, (hm.index ?? 0) + 3200)
          const meta: RoutedHelperMeta = {
            mountsApp: /<App\b/.test(snippet),
            mountsAuthGuard: /<App\b|\bRouteAccess\b|\bAuthGuard\b/.test(snippet),
          }
          fileHelpers.set(fnName, meta)
          const before = entry.src.slice(Math.max(0, (hm.index ?? 0) - 24), hm.index ?? 0)
          if (/\bexport\s+default\s+$/.test(before)) {
            defaultMeta = meta
          } else if (/\bexport\s+$/.test(before)) {
            named.set(fnName, meta)
          }
          for (const expBlock of entry.src.matchAll(/\bexport\s*\{([^}]+)\}/g)) {
            for (const rawItem of expBlock[1]!.split(',')) {
              const item = rawItem.trim()
              const alias = new RegExp(`^${fnName}\\s+as\\s+(\\w+)$`).exec(item)
              if (alias?.[1]) {
                if (alias[1] === 'default') defaultMeta = meta
                else named.set(alias[1], meta)
              } else if (item === fnName) {
                named.set(fnName, meta)
              }
            }
          }
          if (new RegExp(`\\bexport\\s+default\\s+${fnName}\\b`).test(entry.src)) {
            defaultMeta = meta
          }
        }
        localHelpersByFile.set(entry.file, fileHelpers)
        if (named.size > 0 || defaultMeta) {
          exportedHelpersByModule.set(normalizeModuleKey(entry.file), { named, defaultMeta })
        }
      }
      const importRe =
        /\bimport\s+(?:(\w+)\s*,\s*)?(?:(\w+)|\{([^}]+)\})\s+from\s+['"](\.[^'"]+)['"]/g
      const activeHelpersByTestFile = new Map<string, Map<string, RoutedHelperMeta>>()
      let calledRoutedApp = /<App\b/.test(actualMountedUiTests)
      let calledAuthGuardOrRoutedApp = /<App\b|\bAuthGuard\b|\bRouteAccess\b/.test(
        actualMountedUiTests,
      )
      for (const entry of actualTestEntries) {
        const activeHelpers = new Map<string, RoutedHelperMeta>(
          localHelpersByFile.get(entry.file) ?? [],
        )
        const baseDir = dirname(entry.file)
        for (const im of entry.src.matchAll(importRe)) {
          const spec = im[4]
          if (!spec) continue
          const targetKey = normalizeModuleKey(resolve(baseDir, spec))
          const mod = exportedHelpersByModule.get(targetKey)
          if (mod) {
            const defaultAlias = im[1] ?? im[2]
            if (defaultAlias && mod.defaultMeta) activeHelpers.set(defaultAlias, mod.defaultMeta)
            if (im[3]) {
              for (const rawSpec of im[3].split(',')) {
                const cleaned = rawSpec.trim().replace(/^type\s+/, '')
                const asMatch = /^(\w+)\s+as\s+(\w+)$/.exec(cleaned)
                if (asMatch) {
                  const foundMeta = mod.named.get(asMatch[1]!)
                  if (foundMeta) activeHelpers.set(asMatch[2]!, foundMeta)
                } else if (cleaned) {
                  const foundMeta = mod.named.get(cleaned)
                  if (foundMeta) activeHelpers.set(cleaned, foundMeta)
                }
              }
            }
          } else if (!knownModules.has(targetKey) && im[3]) {
            // Recognize scaffolded `renderRoute` imported from `test-utils/renderApp` even when
            // the helper module file is absent in minimal fixtures.
            for (const rawSpec of im[3].split(',')) {
              const cleaned = rawSpec.trim().replace(/^type\s+/, '')
              const asMatch = /^renderRoute\s+as\s+(\w+)$/.exec(cleaned)
              if (asMatch?.[1]) {
                activeHelpers.set(asMatch[1], { mountsApp: true, mountsAuthGuard: true })
              } else if (cleaned === 'renderRoute') {
                activeHelpers.set('renderRoute', { mountsApp: true, mountsAuthGuard: true })
              }
            }
          }
        }
        activeHelpersByTestFile.set(entry.file, activeHelpers)
        for (const [fnName, meta] of activeHelpers) {
          const callRe = new RegExp(`\\b${fnName}\\s*\\([^)]*\\)`, 'g')
          const calls = entry.src.match(callRe) ?? []
          if (calls.length > 0) {
            if (meta.mountsApp) calledRoutedApp = true
            if (meta.mountsAuthGuard) calledAuthGuardOrRoutedApp = true
          }
        }
      }

      const hasInteraction =
        /\b(?:fireEvent|userEvent|dispatchEvent)\b|\.click\s*\(|\.submit\s*\(|\.fill\s*\(/.test(
          combinedUiTests,
        ) || /\.(?:click|fill|press|type|check|selectOption)\s*\(/.test(e2eSrc)
      if (!hasInteraction) {
        reportError(
          scannedTestFiles[0].file,
          1,
          'Frontend unit tests only statically mount components without simulating user interactions: add click/submit/input interaction assertions (and error/retry assertions) via dispatchEvent/click/fireEvent.',
        )
      }
      const domainPageEntries = walkFiles(
        join(srcDir, 'pages'),
        (_, name) =>
          /\.[cm]?[jt]sx?$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          ![
            'Home.tsx',
            'Login.tsx',
            'Signup.tsx',
            'AuthCallback.tsx',
            'ForgotPassword.tsx',
            'ResetPassword.tsx',
            'PlanUpdated.tsx',
            'Settings.tsx',
            'About.tsx',
            'NotFound.tsx',
          ].includes(name),
      ).map((filePath) => ({
        name: basename(filePath, filePath.slice(filePath.lastIndexOf('.'))),
        relFile: relative(srcDir, filePath).replace(/\\/g, '/'),
        filePath,
      }))
      const domainPages = domainPageEntries.map((entry) => entry.name)
      if (domainPages.length >= 1) {
        const pageNoun = domainPages.length === 1 ? 'domain page' : 'domain pages'
        const mountsRoutedApp = calledRoutedApp
        if (
          /\bfetch\b/.test(mountedUiTests) &&
          /\bstatus\s*:\s*401\b/.test(mountedUiTests) &&
          !/\b(?:status\s*:\s*20[01]|ok\s*:\s*true|jsonResponse\s*\(|mockResponse\s*\(|Response\.json\s*\()|new\s+Response\s*\([^)]*(?:200|201)/i.test(
            mountedUiTests,
          ) &&
          !hasE2eRouting
        ) {
          reportError(
            scannedTestFiles[0].file,
            1,
            'Frontend unit tests stub fetch to return only 401 Unauthorized without exercising authenticated 200/201 UI flows: add interactive tests covering authenticated browsing, search, form submission, and action/error recovery.',
          )
        }
        const coverage = analyzeDomainPageCoverage({
          srcDir,
          domainPageEntries,
          actualTestEntries,
          activeHelpersByTestFile,
          e2eFiles: e2eSources.files,
        })
        const missingLabels = coverage.missingPages.map((entry) =>
          entry.routes.length > 0 ? `${entry.routes[0]} (${entry.relFile})` : entry.relFile,
        )
        const formatUncoveredList = (): string =>
          missingLabels.length > 0
            ? `uncovered: ${missingLabels.slice(0, 6).join(', ')}${missingLabels.length > 6 ? `, +${missingLabels.length - 6} more` : ''}`
            : domainPages.slice(0, 5).join(', ')
        const requiredPages =
          mountsRoutedApp || hasE2eRouting
            ? Math.min(domainPages.length >= 4 ? 3 : 2, domainPages.length)
            : Math.min(4, domainPages.length)
        if (coverage.coveredCount < requiredPages) {
          const remainingNeeded = Math.max(1, requiredPages - coverage.coveredCount)
          const remedy = `cover ${remainingNeeded} more (at least ${requiredPages} total) via renderRoute('/...') or Playwright E2E.`
          reportError(
            scannedTestFiles[0].file,
            1,
            `Frontend unit tests cover only ${coverage.coveredCount} of ${domainPages.length} ${pageNoun} (${formatUncoveredList()}): ${remedy}`,
            {
              ruleId: 'domain-page-coverage',
              remediationKey: 'domain-page-coverage',
              remedy,
            },
          )
        }
      }
      const homePagePath = join(srcDir, 'pages', 'Home.tsx')
      if (
        existsSync(homePagePath) &&
        /\buseQuery\s*(?:<[^>]*>)?\s*\(/.test(
          stripCommentsPreservingLines(readFileSync(homePagePath, 'utf8')),
        ) &&
        !/\bHome\b|<App\b/.test(actualCombinedUiTests) &&
        !calledRoutedApp &&
        !hasE2eHomeVisit &&
        !/\bHome\b/.test(e2eSrc)
      ) {
        reportError(
          scannedTestFiles[0].file,
          1,
          "Home.tsx is a primary data-fetching page (calls useQuery) with zero frontend unit test coverage: mount <App /> at '/' via renderRoute('/') or <Home /> in your frontend unit tests (or cover '/' in Playwright E2E) to exercise browsing, search, and error/retry states.",
        )
      }
      for (const tf of scannedTestFiles) {
        const libMock = /\bvi\.mock\s*\(\s*['"]\.\.?\/(?:\.\.\/)*lib\//.exec(tf.stripped)
        if (libMock) {
          reportError(
            tf.file,
            lineAt(tf.stripped, libMock.index),
            'Frontend test mocks its own app/src/lib/ client module instead of stubbing globalThis.fetch: stub fetch at the network boundary so request paths, query params, and error handling are exercised.',
          )
        }
      }
      if (domainPages.length >= 1) {
        const hasErrorRecoveryTest =
          /(?:\b50[023]\b|mockRejectedValue|Promise\.reject|new\s+Error\s*\(|\broute\.abort\s*\()/i.test(
            `${mountedUiTests}\n${e2eSrc}`,
          )
        if (/\bfetch\b/.test(mountedUiTests) && !hasErrorRecoveryTest) {
          reportError(
            scannedTestFiles[0].file,
            1,
            'Frontend unit tests never simulate an API 500/network failure and Retry recovery: stub a 500 response in Vitest or Playwright E2E and assert the error alert + Retry refetch succeeds.',
          )
        }
        if (
          existsSync(join(srcDir, 'components', 'AuthGuard.tsx')) &&
          domainPages.length >= 2 &&
          !calledAuthGuardOrRoutedApp &&
          !hasE2eAuthOrRouteVerification
        ) {
          reportError(
            scannedTestFiles[0].file,
            1,
            "Frontend unit tests mount isolated pages without <App /> / RouteAccess / AuthGuard: use renderRoute('/...') from test-utils/renderApp.js or mount the real routed <App /> inside <MemoryRouter> (or cover routed auth redirects in Playwright E2E) so protected-route redirects and navigation wiring are exercised.",
          )
        }
        const appNonTestSrc = walkFiles(
          srcDir,
          (rel, name) =>
            /\.[cm]?[jt]sx?$/.test(name) &&
            !TEST_FILE_RE.test(name) &&
            !TEST_HELPER_DIR_RE.test(rel),
        )
          .map((f) => stripCommentsPreservingLines(readFileSync(f, 'utf8')))
          .join('\n')
        // Match real HTTP DELETE calls (client.delete('/...') or fetch method:'DELETE'),
        // rejecting non-HTTP receivers like URLSearchParams.delete() / Map.delete() / Set.delete().
        const hasHttpDelete = hasRealHttpDeleteCall(appNonTestSrc)
        if (
          hasHttpDelete &&
          !/\b(?:DELETE|delete|confirm|Cancel)\b/i.test(`${mountedUiTests}\n${e2eSrc}`)
        ) {
          reportError(
            scannedTestFiles[0].file,
            1,
            'App implements HTTP DELETE actions that are never exercised in frontend unit or Playwright E2E tests: add a UI or E2E test covering the two-step delete confirmation flow.',
          )
        }
      }
    }
  }

  if (hasMoleculeUi && existsSync(join(root, 'api', 'src', 'handlers'))) {
    // Exclude only core plumbing (`index.ts`, `auth.ts`) and handlers that wrap installed
    // `@molecule/api-resource-*` packages (detected dynamically from manifest + AST imports, never hardcoded filenames).
    const apiManifest = readPackageManifest(join(root, 'api'))
    const apiInstalledDeps = apiManifest.hasManifest ? apiManifest.all : undefined
    const apiDomainHandlers = walkFiles(
      join(root, 'api', 'src', 'handlers'),
      (_, name) =>
        /\.[cm]?[jt]s$/.test(name) &&
        !TEST_FILE_RE.test(name) &&
        name !== 'index.ts' &&
        name !== 'auth.ts',
    ).filter((hf) => !isResourcePackageWrapperHandler(hf, apiInstalledDeps))
    if (apiDomainHandlers.length > 0) {
      const appProdFiles = walkFiles(
        srcDir,
        (rel, name) =>
          /\.[cm]?[jt]sx?$/.test(name) && !TEST_FILE_RE.test(name) && !TEST_HELPER_DIR_RE.test(rel),
      ).map((f) => stripCommentsPreservingLines(readFileSync(f, 'utf8')))
      for (const hf of apiDomainHandlers) {
        const hBase = basename(hf)
        const stem = hBase
          .replace(/\.[cm]?[jt]s$/, '')
          .replace(/[-_]/g, '')
          .replace(/s$/, '')
        if (!stem || stem.length < 3) continue
        const hSrc = stripCommentsPreservingLines(readFileSync(hf, 'utf8'))
        const putStemRe = new RegExp(
          `\\.(?:put|patch)\\s*(?:<[^>]*>)?\\s*\\([^),;\\n]{0,80}${stem}`,
          'i',
        )
        const delStemRe = new RegExp(`\\.delete\\s*(?:<[^>]*>)?\\s*\\([^),;\\n]{0,80}${stem}`, 'i')
        if (
          /\.(?:put|patch)\s*\(\s*['"]\/:[a-zA-Z]+['"]/.test(hSrc) &&
          !appProdFiles.some((src) => putStemRe.test(src))
        ) {
          reportError(
            hf,
            1,
            `API handler ${hBase} exposes PUT/PATCH item editing, but no frontend page or client in app/src/ calls .put()/.patch() for '${stem}': wire the edit UI or remove unused endpoints.`,
          )
        }
        if (
          /\.delete\s*\(\s*['"]\/:[a-zA-Z]+['"]/.test(hSrc) &&
          !appProdFiles.some((src) => delStemRe.test(src))
        ) {
          reportError(
            hf,
            1,
            `API handler ${hBase} exposes DELETE, but no frontend page or client in app/src/ calls .delete() for '${stem}': wire the delete/cancel UI or remove unused endpoints.`,
          )
        }
      }
    }
  }

  if (hasMoleculeApi && hasUserResource && hasSqliteDb) {
    const apiPkgPath = join(dir, 'package.json')
    let apiHasTestScript = false
    if (existsSync(apiPkgPath)) {
      try {
        const apiPkg = JSON.parse(readFileSync(apiPkgPath, 'utf8')) as {
          scripts?: Record<string, string>
        }
        apiHasTestScript = Boolean(apiPkg.scripts?.test)
      } catch (_error) {
        apiHasTestScript = false
      }
    }
    const allApiCustomHandlers = walkFiles(
      join(srcDir, 'handlers'),
      (_, name) =>
        /\.[cm]?[jt]s$/.test(name) &&
        !TEST_FILE_RE.test(name) &&
        name !== 'index.ts' &&
        name !== 'auth.ts',
    )
    const allApiTestFiles = walkFiles(
      srcDir,
      (_, name) => /\.[cm]?[jt]sx?$/.test(name) && TEST_FILE_RE.test(name),
    )
    if (apiHasTestScript && allApiCustomHandlers.length > 0 && allApiTestFiles.length === 0) {
      const hasTestServerHelper = existsSync(join(srcDir, 'test-utils', 'testServer.ts'))
      reportError(
        allApiCustomHandlers[0],
        1,
        hasTestServerHelper
          ? 'No API unit/integration test files found in api/src/ (vitest exits 0 vacuously when passWithNoTests is enabled). Add real HTTP + temp SQLite integration tests in api/src/__tests__/ using startTestApi() from ../test-utils/testServer.js.'
          : 'No API unit/integration test files found in api/src/ (vitest exits 0 vacuously when passWithNoTests is enabled). Add real HTTP + temp SQLite integration tests in api/src/__tests__/ booting create(0) from ../server.js.',
      )
    }
  }

  if (hasMoleculeApi && hasUserResource && hasSqliteDb && scannedTestFiles.length > 0) {
    const hasServerCreate =
      existsSync(join(srcDir, 'server.ts')) &&
      /\bexport\s+(?:async\s+)?function\s+create\b/.test(
        readFileSync(join(srcDir, 'server.ts'), 'utf8'),
      )
    const allApiTestAndHelperEntries = walkFiles(
      srcDir,
      (rel, name) =>
        /\.[cm]?[jt]sx?$/.test(name) && (TEST_FILE_RE.test(name) || TEST_HELPER_DIR_RE.test(rel)),
    ).map((file) => ({
      file,
      stripped: stripCommentsPreservingLines(readFileSync(file, 'utf8')),
    }))
    const importedApiFiles = collectImportedTestHelpers(
      scannedTestFiles,
      allApiTestAndHelperEntries,
    )
    if (hasServerCreate) {
      for (const tf of allApiTestAndHelperEntries) {
        if (
          /\bexpress\s*\(\s*\)/.test(tf.stripped) &&
          !/(?:from\s+|import\s*\(\s*)['"][^'"]*server(?:\.js)?['"]/.test(tf.stripped)
        ) {
          reportError(
            tf.file,
            1,
            'API HTTP integration test/helper mounts router on a bare express() app instead of booting create(0) from ../server.js: boot the real create(0) server so security headers, auth middleware, CSRF, and JSON error handling are exercised.',
          )
        }
      }
    }
    const helperBootsServer = allApiTestAndHelperEntries.some(
      ({ stripped }) =>
        /\bcreate\s*\(/.test(stripped) &&
        /(?:from\s+|import\s*\(\s*)['"][^'"]*server(?:\.js)?['"]/.test(stripped),
    )
    const starterTestServerRe = /[\\/]test-utils[\\/]testServer\.[cm]?[jt]sx?$/
    const scopedHttpTestFiles = helperBootsServer
      ? scannedTestFiles
      : scannedTestFiles.filter(
          ({ stripped }) => /\bcreate\s*\(/.test(stripped) && /\bfetch\s*\(/.test(stripped),
        )
    if (scopedHttpTestFiles.length > 0) {
      const authoredApiTests = allApiTestAndHelperEntries.filter(
        (e) => !starterTestServerRe.test(e.file) && importedApiFiles.has(resolve(e.file)),
      )
      const combined = authoredApiTests.map((e) => e.stripped).join('\n')
      const helperClosesSqlitePool = allApiTestAndHelperEntries.some((e) =>
        /\bcloseDefaultPool\s*\(/.test(e.stripped),
      )
      if (!/log-in/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API HTTP integration tests never exercise POST /api/users/log-in: cover login (valid + invalid credentials) alongside signup.',
        )
      }
      if (!/\b(?:400|401|403|404|409)\b/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API HTTP integration tests only cover happy paths: add negative/authorization assertions (400/401/403/404/409).',
        )
      }
      if (!/\b401\b/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API HTTP integration tests never assert 401 Unauthorized on protected endpoints: add unauthenticated negative assertions.',
        )
      }
      const customHandlerFiles = walkFiles(
        join(srcDir, 'handlers'),
        (_, name) =>
          /\.[cm]?[jt]s$/.test(name) &&
          !TEST_FILE_RE.test(name) &&
          name !== 'index.ts' &&
          name !== 'auth.ts',
      )
      if (customHandlerFiles.length > 0) {
        if (!/\b400\b/.test(combined)) {
          reportError(
            scopedHttpTestFiles[0].file,
            1,
            'API HTTP integration tests never assert 400 Bad Request on invalid/blank payloads: add validation negative assertions.',
          )
        }
        const authHandlerPath = join(srcDir, 'handlers', 'auth.ts')
        const combinedForLogout = combined
          .replace(
            /\b(?:describe|it|test)\s*(?:\.\w+\s*)?\(\s*(['"`])(?:\\.|(?!\1)[^\\\n])*\1/g,
            'it("")',
          )
          .replace(
            /\bexpect\s*\(\s*\d+(?:\s*===?\s*\d+)?\s*\)\s*(?:\.\s*not)?\s*\.\s*(?:toBe|toEqual|toStrictEqual)\s*\(\s*(?:\d+|true|false)\s*\)|\bassert\.(?:strictEqual|notStrictEqual|equal|notEqual|deepEqual|deepStrictEqual)\s*\(\s*\d+\s*,\s*\d+\s*\)/g,
            '',
          )
        const hasRevocationHelperCall = /\b(?:assertLogoutRevokes|verifyLogoutRevokes)\s*\(/.test(
          combinedForLogout,
        )
        let hasLogoutRevocation = hasRevocationHelperCall
        if (!hasLogoutRevocation) {
          for (const logoutMatch of combinedForLogout.matchAll(/(?:log-out|logout)/gi)) {
            const start = logoutMatch.index ?? 0
            const afterStart = start + logoutMatch[0].length
            const afterWindow = combinedForLogout.slice(afterStart, afterStart + 700)
            const first401 = /\b401\b/.exec(afterWindow)
            if (!first401) continue
            let last401Index = first401.index
            for (const match401 of afterWindow.matchAll(/\b401\b/g)) {
              if (match401.index !== undefined) last401Index = match401.index
            }
            const afterSpan = afterWindow.slice(0, last401Index)
            const beforeSpan = combinedForLogout.slice(Math.max(0, start - 400), start)
            const postReplaysRequest =
              /(?:\.(?:get|post|put|patch|delete|request)\s*(?:<[^>]*>)?\s*\(|\bfetch\s*\(|\bsupertest\s*\()/.test(
                afterSpan,
              )
            if (!postReplaysRequest) continue
            const postPassesCredential =
              /(?:authorization|bearer|token|cookie|headers|authHeaders)/i.test(afterSpan) ||
              /\bcreateClient\s*\(\s*\{[\s\S]{0,160}?\b(?:headers|authorization|bearer|cookie|token)\b/i.test(
                afterSpan,
              )
            let preClientUsedAfter = false
            if (!postPassesCredential) {
              const clientDeclRe =
                /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*\bcreateClient\s*\(\s*\{[\s\S]{0,200}?\b(?:headers|authorization|bearer|cookie)\b/gi
              const setCookieClientRe = /\b([A-Za-z_$][\w$]*)\s*\.\s*setCookies\s*\(/gi
              const declaredClients = [
                ...[...beforeSpan.matchAll(clientDeclRe)].map((d) => d[1]),
                ...[...beforeSpan.matchAll(setCookieClientRe)].map((d) => d[1]),
              ]
              if (declaredClients.length > 0) {
                preClientUsedAfter = declaredClients.some((clientName) =>
                  new RegExp(`\\b${clientName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\.`).test(
                    afterSpan,
                  ),
                )
              }
              if (!preClientUsedAfter) {
                const optsDeclRe =
                  /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\{[\s\S]{0,160}?\b(?:authorization|cookie)\b/gi
                const declaredOpts = [...beforeSpan.matchAll(optsDeclRe)].map((d) => d[1])
                if (declaredOpts.length > 0) {
                  preClientUsedAfter = declaredOpts.some((optName) =>
                    new RegExp(`\\b${optName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(
                      afterSpan,
                    ),
                  )
                }
              }
            }
            if (postReplaysRequest && (postPassesCredential || preClientUsedAfter)) {
              hasLogoutRevocation = true
              break
            }
          }
        }
        if (
          existsSync(authHandlerPath) &&
          /log-out|logout/i.test(readFileSync(authHandlerPath, 'utf8')) &&
          !hasLogoutRevocation
        ) {
          reportError(
            scopedHttpTestFiles[0].file,
            1,
            'API HTTP integration tests never exercise logout and server-side token revocation (rule: logout-revocation). Fix: call api.assertLogoutRevokes(accessToken), or capture a credentialed client via api.createClient({ headers: { Authorization: `Bearer ${accessToken}` }, cookies: false }) before POST /api/users/logout and send the revoked Bearer token/cookie to GET /api/users/me asserting 401 (a plain cookie-jar logout followed by api.get() does not prove server-side revocation).',
          )
        }
      }
      const isAuthOnlyStarterTest = (entry: { file: string; stripped: string }): boolean =>
        /[\\/]__tests__[\\/]auth\.test\.[cm]?[jt]sx?$/.test(entry.file) &&
        !/['"`]\/(?!api\/users\b)[a-z0-9_-]/i.test(entry.stripped)
      const domainCombined = authoredApiTests
        .filter((e) => !isAuthOnlyStarterTest(e))
        .map((e) => e.stripped)
        .join('\n')
      if (customHandlerFiles.length > 0 && !/\b403\b/.test(domainCombined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          "API HTTP integration tests never assert 403 Forbidden for cross-user authorization: create a second user and assert they cannot edit, delete, or read another user's private resources.",
        )
      }
      const apiCaseCount = (combined.match(/\b(?:it|test)\s*(?:\.\w+\s*)?\(/g) ?? []).length
      if (customHandlerFiles.length > 0 && apiCaseCount === 0) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API HTTP test suite declares zero it()/test() cases across custom domain handlers: add real HTTP integration tests covering auth/validation, CRUD, cross-user authorization (403), and restart persistence.',
        )
      }
      const hasDeleteRoute = customHandlerFiles.some((hf) =>
        /\.delete\s*\(|method\s*:\s*['"]delete['"]/i.test(
          stripCommentsPreservingLines(readFileSync(hf, 'utf8')),
        ),
      )
      if (hasDeleteRoute && !/['"]DELETE['"]|\.delete\s*\(/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API handlers expose DELETE endpoints that are never exercised in API HTTP tests: add DELETE + non-owner 403/404 assertions.',
        )
      }
      const hasUpdateRoute = customHandlerFiles.some((hf) =>
        /\.(?:put|patch)\s*\(|method\s*:\s*['"](?:put|patch)['"]/i.test(
          stripCommentsPreservingLines(readFileSync(hf, 'utf8')),
        ),
      )
      if (hasUpdateRoute && !/['"](?:PUT|PATCH)['"]|\.(?:put|patch)\s*\(/.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API handlers expose PUT/PATCH update endpoints that are never exercised in API HTTP tests: add owner update + non-owner 403/404 assertions.',
        )
      }
      const closePoolCalls = (combined.match(/\bcloseDefaultPool\s*\(/g) ?? []).length
      const usesStarterRestart =
        helperClosesSqlitePool &&
        /\bstartTestApi\s*\(/.test(combined) &&
        /\.restart\s*\(/.test(combined)
      const usesStarterOnly =
        helperClosesSqlitePool && /\bstartTestApi\s*\(/.test(combined) && !usesStarterRestart
      if (usesStarterRestart) {
        // Starter testServer.restart() closes the active pool and reboots against the same temp SQLite file.
      } else if (usesStarterOnly) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API SQLite HTTP tests use startTestApi() without verifying restart persistence: add a test that writes data, calls api.restart(), and verifies data survives.',
        )
      } else if (closePoolCalls === 0) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API SQLite HTTP tests never call closeDefaultPool(): close and reopen SQLite to verify persistence across restarts and clean teardown.',
        )
      } else if (closePoolCalls === 1 && !/\b(?:restart|reopen)\w*\b/i.test(combined)) {
        reportError(
          scopedHttpTestFiles[0].file,
          1,
          'API SQLite HTTP tests only call closeDefaultPool() once (teardown) without verifying restart persistence: add a test that writes data, calls closeDefaultPool(), restarts against the same SQLite file, and verifies data survives.',
        )
      }
      if (existsSync(join(srcDir, 'types', 'contracts.ts'))) {
        for (const tf of scopedHttpTestFiles) {
          const usesContracts = /types\/contracts(?:\.js)?['"]/.test(tf.stripped)
          if (!usesContracts) {
            reportError(
              tf.file,
              1,
              'API HTTP tests ignore api/src/types/contracts.ts: import shared DTOs from ../types/contracts.js instead of re-declaring local interfaces or casting JSON so contract drift fails tsc.',
            )
          }
          const dblCast = /\bas\s+unknown\s+as\b/.exec(tf.stripped)
          if (dblCast) {
            reportError(
              tf.file,
              lineAt(tf.stripped, dblCast.index),
              "Avoid 'as unknown as' double-casts in API tests: parse JSON into shared contract types via runtime type guards or narrowed helpers.",
            )
          }
        }
      }
      for (const tf of scopedHttpTestFiles) {
        const touchesDbOrServer =
          /\b(?:create\s*\(|startTestApi\s*\(|SQLITE_PATH|runMigrations|fetch\s*\(|closeDefaultPool)\b/.test(
            tf.stripped,
          )
        const caseCount = (tf.stripped.match(/\b(?:it|test)\s*(?:\.\w+\s*)?\(/g) ?? []).length
        if (
          touchesDbOrServer &&
          /\bbeforeAll\s*\(/.test(tf.stripped) &&
          !/\bbeforeEach\s*\(/.test(tf.stripped) &&
          caseCount >= 2
        ) {
          reportError(
            tf.file,
            1,
            'API HTTP test suite shares one beforeAll() database/server across multiple tests without beforeEach() isolation: create a fresh temp SQLite database per test in beforeEach/afterEach so tests never depend on execution order.',
          )
        }
      }
    }
  }

  const checkRootReadme =
    resolve(dir) === resolve(root) ||
    hasMoleculeUi ||
    (!existsSync(join(root, 'app', 'package.json')) && hasMoleculeApi)
  const scratchDirsToCheck = [join(dir, '.mol-scratch')]
  if (checkRootReadme && resolve(dir) !== resolve(root)) {
    scratchDirsToCheck.push(join(root, '.mol-scratch'))
  }
  for (const scratchDir of scratchDirsToCheck) {
    const artifacts = findScratchGeneratedArtifacts(scratchDir)
    if (artifacts.length > 0) {
      const sample = artifacts.slice(0, 4).join(', ')
      const extra = artifacts.length > 4 ? ` (+${artifacts.length - 4} more)` : ''
      reportWarning(
        scratchDir,
        1,
        `Project-local .mol-scratch/ contains generated output/build artifacts (${sample}${extra}): write throwaway build trees to workspace-external scratch (/tmp/mol-scratch) instead of leaving generated artifacts in the repo.`,
      )
    }
  }
  const readmePath = join(root, 'README.md')
  if (checkRootReadme && existsSync(readmePath)) {
    const rootScoped = gitScopedFiles(root)
    if (!rootScoped || rootScoped.has(resolve(readmePath))) {
      const readmeLines = readFileSync(readmePath, 'utf8').split('\n')
      const firstHeading = readmeLines.find((l) => l.trim().length > 0)?.trim() ?? ''
      const hasBuiltDomainApi =
        existsSync(join(root, 'api', 'src', 'handlers')) &&
        walkFiles(
          join(root, 'api', 'src', 'handlers'),
          (_, name) =>
            /\.[cm]?[jt]s$/.test(name) &&
            !TEST_FILE_RE.test(name) &&
            name !== 'index.ts' &&
            name !== 'auth.ts',
        ).length > 0
      const hasBuiltAppProject =
        !existsSync(join(root, 'api')) &&
        (existsSync(join(root, 'app', 'src', 'pages')) ||
          existsSync(join(root, 'app', 'vite-content-plugin.ts')) ||
          existsSync(join(root, 'posts')))
      const hasBuiltProject = hasBuiltDomainApi || hasBuiltAppProject
      const readmeText = readmeLines.join('\n')
      if (hasBuiltProject && PLACEHOLDER_README_TITLE_RE.test(firstHeading)) {
        reportError(
          readmePath,
          1,
          "README.md still has the untouched '# project' template title: update README.md with the app name, features, and local run/test commands.",
        )
      } else if (hasBuiltDomainApi) {
        if (
          !/\bnpm\s+run\s+build\b/.test(readmeText) ||
          !/\bnpm\s+(?:run\s+)?start\b/.test(readmeText)
        ) {
          reportError(
            readmePath,
            1,
            'README.md omits production build/start instructions (`npm run build` and `NODE_ENV=production npm start`): document both local development and production startup.',
          )
        }
        const apiDeps = readPackageManifest(join(root, 'api')).all
        if (
          apiDeps.has('@molecule/api-database-sqlite') &&
          !apiDeps.has('@molecule/api-database-postgresql') &&
          !apiDeps.has('pg')
        ) {
          const fakePg =
            /\bPostgreSQL\s+when\s+DATABASE_URL|\bDATABASE_URL\b[^\n]{0,60}\bPostgreSQL\b|\bPostgreSQL\b[^\n]{0,60}\bDATABASE_URL\b/i.exec(
              readmeText,
            )
          if (fakePg) {
            reportError(
              readmePath,
              lineAt(readmeText, fakePg.index),
              'README.md claims runtime PostgreSQL / DATABASE_URL support, but api/package.json only installs @molecule/api-database-sqlite: document the actual SQLite configuration (SQLITE_PATH) accurately.',
            )
          }
        }
        const fakeCommittedEnv =
          /\b(?:already\s+(?:exists|populated|created|present|generated)|inspect|see)\b[^\n]{0,40}`?api\/\.env`?(?!\.example)|`?api\/\.env`?(?!\.example)[^\n]{0,40}\balready\s+(?:exists|populated|created|present|generated)\b/i.exec(
            readmeText,
          )
        if (fakeCommittedEnv) {
          reportError(
            readmePath,
            lineAt(readmeText, fakeCommittedEnv.index),
            'README.md refers to gitignored api/.env as already present: reference api/.env.example (committed template) instead.',
          )
        }
        const sandboxJargon = /\bmolecule\s+sandbox\b|\bpreview\s+port\b/i.exec(readmeText)
        if (sandboxJargon) {
          reportError(
            readmePath,
            lineAt(readmeText, sandboxJargon.index),
            'README.md leaks internal sandbox jargon ("molecule sandbox" / "preview port"): write standalone local and production instructions for a developer cloning the repo.',
          )
        }
        if (
          apiDeps.has('@molecule/api-resource-user') &&
          !/\bJWT_PRIVATE_KEY\b|\.env\.example\b/.test(readmeText)
        ) {
          reportError(
            readmePath,
            1,
            'README.md omits required production environment variables (JWT_PRIVATE_KEY, JWT_PUBLIC_KEY, SQLITE_PATH, or api/.env.example): document required env vars for NODE_ENV=production npm start.',
          )
        }
      } else if (hasBuiltAppProject) {
        if (!/\bnpm\s+run\s+build\b/.test(readmeText)) {
          reportError(
            readmePath,
            1,
            'README.md omits production build instructions (`npm run build`): document both local development and production build commands.',
          )
        }
        const sandboxJargon = /\bmolecule\s+sandbox\b|\bpreview\s+port\b/i.exec(readmeText)
        if (sandboxJargon) {
          reportError(
            readmePath,
            lineAt(readmeText, sandboxJargon.index),
            'README.md leaks internal sandbox jargon ("molecule sandbox" / "preview port"): write standalone local and production instructions for a developer cloning the repo.',
          )
        }
      }
      if (hasBuiltProject) {
        const appViteCfgPath = join(root, 'app', 'vite.config.ts')
        const rootViteCfgPath = join(root, 'vite.config.ts')
        const viteCfgPath = existsSync(appViteCfgPath)
          ? appViteCfgPath
          : existsSync(rootViteCfgPath)
            ? rootViteCfgPath
            : null
        const viteCfg = viteCfgPath ? readFileSync(viteCfgPath, 'utf8') : ''
        const uses5173 = /port\s*:\s*5173\b/.test(viteCfg)
        const hasViteFrontend =
          Boolean(viteCfgPath) || hasBuiltDomainApi || existsSync(join(root, 'app', 'package.json'))
        if (hasViteFrontend && !uses5173 && /(?:localhost|127\.0\.0\.1):5173\b/.test(readmeText)) {
          const docsLocal3000 = /(?:localhost|127\.0\.0\.1):3000\b|\bport\s+3000\b/i.test(
            readmeText,
          )
          const qualifierRe =
            /\b(?:sandbox|preview|hosted|container|override|alternat\w*|vite_port|port\s*=\s*5173|non-local|instead\s+of|rather\s+than|not\s+(?:(?:the\s+)?local|(?:https?:\/\/)?(?:localhost|127\.0\.0\.1):5173)|when\s+running\s+in|proxied|proxy)\b/i
          const localClaimRe =
            /\b(?:local\s+(?:vite|dev|development|frontend|app)\s+(?:runs?|serves?|is|server|url)\s+(?:on|at)\s+(?:https?:\/\/)?(?:localhost|127\.0\.0\.1):5173|visit\s+https?:\/\/(?:localhost|127\.0\.0\.1):5173\s+(?:locally|for\s+local))\b/i
          const re5173 = /(?:https?:\/\/)?(?:localhost|127\.0\.0\.1):5173\b/g
          let m5173 = re5173.exec(readmeText)
          while (m5173) {
            const lineNo = lineAt(readmeText, m5173.index)
            const lineText = readmeLines[lineNo - 1] ?? ''
            const prevLine = lineNo > 1 ? (readmeLines[lineNo - 2] ?? '') : ''
            const contextText = `${prevLine} ${lineText}`.trim()
            const accuratelyDistinguished =
              docsLocal3000 && qualifierRe.test(contextText) && !localClaimRe.test(lineText)
            if (!accuratelyDistinguished) {
              reportError(
                readmePath,
                lineNo,
                'README.md documents sandbox-only port 5173: local Vite runs on http://localhost:3000 (API on http://localhost:4000).',
              )
              break
            }
            m5173 = re5173.exec(readmeText)
          }
        }
        const appDeps = readPackageManifest(join(root, 'app')).all
        if (
          /\bVITE_POSTHOG_KEY\b/.test(readmeText) &&
          !appDeps.has('@molecule/app-analytics-posthog')
        ) {
          const match = /\bVITE_POSTHOG_KEY\b/.exec(readmeText)
          reportError(
            readmePath,
            match ? lineAt(readmeText, match.index) : 1,
            'README.md mentions VITE_POSTHOG_KEY, but @molecule/app-analytics-posthog is not installed: remove stale template env vars.',
          )
        }
        if (/`app\/content\/`/.test(readmeText) && !existsSync(join(root, 'app', 'content'))) {
          const match = /`app\/content\/`/.exec(readmeText)
          reportError(
            readmePath,
            match ? lineAt(readmeText, match.index) : 1,
            'README.md documents `app/content/`, which does not exist in this project: update README.md to document the actual content directory.',
          )
        }
      }
      const rootPkgPath = join(root, 'package.json')
      if (existsSync(rootPkgPath)) {
        try {
          const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8')) as {
            name?: string
            scripts?: Record<string, string>
          }
          if (
            hasBuiltProject &&
            typeof rootPkg.name === 'string' &&
            /^(?:project|my-app|app)$/i.test(rootPkg.name.trim())
          ) {
            reportError(
              rootPkgPath,
              1,
              `Root package.json still has placeholder name '${rootPkg.name}': set a descriptive app package name.`,
            )
          }
          const rootScripts = rootPkg.scripts ?? {}
          const seenMissingScripts = new Set<string>()
          for (let i = 0; i < readmeLines.length; i++) {
            const line = readmeLines[i]
            if (/\b(?:cd\s+(?:api|app)|--workspace|-w\b|--prefix)\b/.test(line)) continue
            const npmRunRe = /\bnpm\s+run\s+([a-zA-Z0-9:_-]+)/g
            let rm = npmRunRe.exec(line)
            while (rm) {
              const scriptName = rm[1]
              if (
                !Object.prototype.hasOwnProperty.call(rootScripts, scriptName) &&
                !seenMissingScripts.has(scriptName)
              ) {
                seenMissingScripts.add(scriptName)
                reportError(
                  readmePath,
                  i + 1,
                  `README.md documents 'npm run ${scriptName}' which does not exist in root package.json: fix the command or add the script.`,
                )
              }
              rm = npmRunRe.exec(line)
            }
          }
        } catch (_error) {
          // Invalid root package.json is handled elsewhere.
        }
      }
      const seen = new Set<string>()
      for (let i = 0; i < readmeLines.length; i++) {
        const m = /^##\s+(.+?)\s*$/.exec(readmeLines[i])
        if (!m) continue
        const normalized = m[1]
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim()
        if (seen.has(normalized)) {
          reportWarning(
            readmePath,
            i + 1,
            `Duplicate README section '## ${m[1]}': edit the existing section in place instead of appending a duplicate.`,
          )
          break
        }
        seen.add(normalized)
      }
    }
  }

  if (hasMoleculeApi && existsSync(join(srcDir, 'repositories'))) {
    const repoFiles = walkFiles(
      join(srcDir, 'repositories'),
      (_, name) => /\.[cm]?[jt]s$/.test(name) && !TEST_FILE_RE.test(name),
    ).filter(inScope)
    if (repoFiles.length > 0) {
      const allApiFiles = walkFiles(srcDir, (_, name) => /\.[cm]?[jt]s$/.test(name)).map((f) => ({
        file: resolve(f),
        src: stripCommentsPreservingLines(readFileSync(f, 'utf8')),
      }))
      for (const rf of repoFiles) {
        const rfAbs = resolve(rf)
        const rfSrc = stripCommentsPreservingLines(readFileSync(rf, 'utf8'))
        const expFnRe = /\bexport\s+(?:async\s+)?function\s+([a-zA-Z_$][\w$]*)\s*\(/g
        let ef = expFnRe.exec(rfSrc)
        while (ef) {
          const fnName = ef[1]
          const refRe = new RegExp(`\\b${fnName}\\b`)
          const usedElsewhere = allApiFiles.some(
            (other) => other.file !== rfAbs && refRe.test(other.src),
          )
          if (!usedElsewhere) {
            reportError(
              rf,
              lineAt(rfSrc, ef.index),
              `Exported repository function '${fnName}' is never referenced anywhere in api/src/: wire it into a service or remove dead code.`,
            )
          }
          ef = expFnRe.exec(rfSrc)
        }
      }
    }
  }

  if (hasMoleculeApi) {
    const envExamplePath = join(dir, '.env.example')
    if (existsSync(envExamplePath) && inScope(envExamplePath)) {
      const envRaw = readFileSync(envExamplePath, 'utf8')
      const prodEnvMatch = /^\s*NODE_ENV\s*=\s*production\s*$/m.exec(envRaw)
      if (
        prodEnvMatch &&
        (/^\s*JWT_PRIVATE_KEY\s*=\s*$/m.test(envRaw) || /^\s*JWT_PUBLIC_KEY\s*=\s*$/m.test(envRaw))
      ) {
        reportError(
          envExamplePath,
          lineAt(envRaw, prodEnvMatch.index),
          'api/.env.example sets NODE_ENV=production with blank JWT_PRIVATE_KEY/JWT_PUBLIC_KEY: copying .env.example to .env will crash local boot; set NODE_ENV=development or comment out NODE_ENV=production.',
        )
      }
    }
    const zodSourceFiles = walkFiles(
      srcDir,
      (_, name) => /\.[cm]?[jt]s$/.test(name) && !TEST_FILE_RE.test(name),
    ).filter(inScope)
    for (const zf of zodSourceFiles) {
      const zSrc = stripCommentsPreservingLines(readFileSync(zf, 'utf8'))
      if (!zSrc.includes('.partial(') || !zSrc.includes('.default(')) continue
      const schemasWithDefaults = new Set<string>()
      const namedSchemaRe =
        /\b(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=\s*z\.object\s*\(\s*\{([\s\S]*?)\}\s*\)/g
      let sm = namedSchemaRe.exec(zSrc)
      while (sm) {
        if (sm[2].includes('.default(')) schemasWithDefaults.add(sm[1])
        sm = namedSchemaRe.exec(zSrc)
      }
      const inlinePartialRe = /z\.object\s*\(\s*\{([\s\S]*?)\}\s*\)\s*\.partial\s*\(/g
      let ipm = inlinePartialRe.exec(zSrc)
      while (ipm) {
        if (ipm[1].includes('.default(')) {
          reportError(
            zf,
            lineAt(zSrc, ipm.index),
            'Zod .partial() on a schema containing .default(...) still applies defaults to omitted keys on PATCH, silently overwriting existing columns: define PATCH fields with .optional() without .default().',
          )
          break
        }
        ipm = inlinePartialRe.exec(zSrc)
      }
      for (const schemaName of schemasWithDefaults) {
        const partialCall = new RegExp(`\\b${schemaName}\\.partial\\s*\\(`).exec(zSrc)
        if (partialCall) {
          reportError(
            zf,
            lineAt(zSrc, partialCall.index),
            `Zod '${schemaName}.partial()' inherits .default(...) values from '${schemaName}', silently overwriting omitted fields on PATCH: omit .default(...) from the base schema or build a separate update schema with .optional().`,
          )
        }
      }
    }
    const allMigrations = walkFiles(join(dir, 'migrations'), (_, name) => name.endsWith('.sql'))
    const seenTimestamps = new Map<string, string>()
    for (const mf of allMigrations) {
      const mbase = basename(mf)
      const tsm = /^(\d+)_/.exec(mbase)
      if (tsm) {
        if (seenTimestamps.has(tsm[1])) {
          reportError(
            mf,
            1,
            `Duplicate migration timestamp ${tsm[1]} collides with ${seenTimestamps.get(tsm[1])}: use distinct strictly increasing timestamps so migration order is deterministic.`,
          )
        } else {
          seenTimestamps.set(tsm[1], mbase)
        }
      }
    }
    const allMigrationsText = allMigrations.map((mf) => readFileSync(mf, 'utf8')).join('\n')
    const migrations = allMigrations.filter(inScope)
    for (const file of migrations) {
      const raw = readFileSync(file, 'utf8')
      const mbase = basename(file)
      if (
        hasSqliteDb &&
        !/comment_.*_triggers\.sql$/i.test(mbase) &&
        /\bCREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TRIGGER\b[\s\S]{0,200}?\bBEGIN\b/i.test(raw)
      ) {
        reportError(
          file,
          1,
          'Custom migration uses SQLite-only CREATE TRIGGER ... BEGIN ... END; syntax which breaks swappable PostgreSQL bonds: keep write synchronization in application services/transactions instead of dialect-specific triggers.',
        )
      }
      const textUserFk =
        /\b["'`]?\w+["'`]?\s+TEXT\b[^\n;]*\bREFERENCES\s+["'`]?users["'`]?\s*\(\s*["'`]?id["'`]?\s*\)/i.exec(
          raw,
        )
      if (textUserFk) {
        reportError(
          file,
          lineAt(raw, textUserFk.index),
          'Foreign key referencing users(id) is declared TEXT, but users.id is uuid on PostgreSQL: declare the column uuid (SQLite rewrites uuid automatically).',
        )
      }
      if (hasUserResource) {
        const installedResourceStems = [...deps]
          .filter((d) => d.startsWith('@molecule/api-resource-'))
          .map((d) => d.slice('@molecule/api-resource-'.length).replace(/-/g, '_'))
          .filter(Boolean)
        const isInstalledResourceMigration =
          raw.includes("package's own setup SQL") ||
          /create_users\b/i.test(mbase) ||
          installedResourceStems.some((stem) => new RegExp(`create_${stem}s?\\b`, 'i').test(mbase))
        if (!isInstalledResourceMigration) {
          const userColRe =
            /^\s*["'`]?(ownerId|authorId|userId|creatorId|memberId|requesterId|assigneeId|reviewerId|owner_id|author_id|user_id|creator_id|member_id|requester_id|assignee_id|reviewer_id)["'`]?\s+(?:uuid|text|varchar\([^)]*\))\s+NOT\s+NULL\b([^\n]*)$/gim
          let ucm = userColRe.exec(raw)
          while (ucm) {
            const colName = ucm[1]
            const restOfLine = ucm[2] ?? ''
            const hasTableFk = new RegExp(
              `FOREIGN\\s+KEY\\s*\\(\\s*["'\`]?${colName}["'\`]?\\s*\\)\\s*REFERENCES\\s+["'\`]?users["'\`]?`,
              'i',
            ).test(raw)
            if (!/\bREFERENCES\s+["'`]?users["'`]?/i.test(restOfLine) && !hasTableFk) {
              reportError(
                file,
                lineAt(raw, ucm.index),
                `Column "${colName}" in custom migration omits REFERENCES "users"("id") ON DELETE CASCADE: enforce referential integrity with a foreign key to "users"("id").`,
              )
              break
            }
            ucm = userColRe.exec(raw)
          }
        }
      }
      const withoutTriggersAndComments = raw
        .replace(
          /\bCREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TRIGGER\b[\s\S]*?\bBEGIN\b[\s\S]*?\bEND\s*;/gi,
          (m) => m.replace(/[^\n]/g, ' '),
        )
        .replace(/--[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '))
      const insertMatch = /\bINSERT\s+INTO\b/i.exec(withoutTriggersAndComments)
      if (insertMatch) {
        reportWarning(
          file,
          lineAt(withoutTriggersAndComments, insertMatch.index),
          'Migrations must be schema-only: remove seed INSERT INTO statements from migrations/*.sql.',
        )
      }
      const dropTableRe =
        /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?["'`]?([a-zA-Z_][a-zA-Z0-9_]*)["'`]?/gi
      let dtm = dropTableRe.exec(withoutTriggersAndComments)
      while (dtm) {
        const droppedTbl = dtm[1]
        const createTblRe = new RegExp(
          `\\bCREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?["'\`]?${droppedTbl}["'\`]?\\b`,
          'i',
        )
        if (droppedTbl && !createTblRe.test(allMigrationsText)) {
          reportError(
            file,
            lineAt(withoutTriggersAndComments, dtm.index),
            `Migration drops table '${droppedTbl}' which is never created by any migration in api/migrations/: remove leftover scratch-cleanup migrations.`,
          )
          break
        }
        dtm = dropTableRe.exec(withoutTriggersAndComments)
      }
      const uniqueActiveIdxRe =
        /\bCREATE\s+UNIQUE\s+INDEX\b[\s\S]*?\bON\s+["'`]?([a-zA-Z_][a-zA-Z0-9_]*)["'`]?\b[\s\S]*?\bWHERE\s+["'`]?status["'`]?\s*=\s*'(approved|active)'/gi
      let uim = uniqueActiveIdxRe.exec(withoutTriggersAndComments)
      while (uim) {
        const tbl = uim[1]
        const activeState = uim[2]
        const tableDefRe = new RegExp(
          `\\bCREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?["'\`]?${tbl}["'\`]?\\s*\\(([\\s\\S]*?)\\);`,
          'i',
        )
        const tableDef = tableDefRe.exec(allMigrationsText)
        if (tableDef) {
          const checkInRe = /\bCHECK\s*\([^)]*\bstatus\b[^)]*\bIN\s*\(([^)]+)\)/i
          const checkIn = checkInRe.exec(tableDef[1])
          if (checkIn) {
            const allowedStates = checkIn[1].toLowerCase()
            const hasReleaseState =
              /'(?:returned|completed|released|closed|ended|finished|revoked|expired|cancelled|canceled)'/.test(
                allowedStates,
              )
            if (!hasReleaseState) {
              reportError(
                file,
                lineAt(withoutTriggersAndComments, uim.index),
                `Unique partial index on "${tbl}" (WHERE status = '${activeState}') has no release status (e.g. 'returned', 'completed', 'released', or 'closed') in "${tbl}"'s CHECK constraint: once approved/active, rows can never be released.`,
              )
            }
          }
        }
        uim = uniqueActiveIdxRe.exec(withoutTriggersAndComments)
      }
    }
  }

  const manifestPath = join(dir, 'package.json')
  const hasBondsBundle = [...deps].some((d) => /^@molecule\/(?:app|api)-bonds-default\b/.test(d))
  if (
    hasManifest &&
    (hasMoleculeApi || hasMoleculeUi) &&
    runtimeDeps.size >= 4 &&
    !hasBondsBundle &&
    (codeFiles.length > 0 || inScope(manifestPath))
  ) {
    const registry = getRawRegistry()
    const { unused: unusedMolecules, unwiredNeededBonds } = analyzeUnusedMoleculePackages(
      dir,
      registry,
    )
    const unusedSet = new Set(unusedMolecules)
    if (unusedMolecules.length > 0) {
      const remedy = `Wire them if the app needs that capability, otherwise remove them directly with \`${CLI_COMMAND} remove ${unusedMolecules.join(' ')}\` (or \`${CLI_COMMAND} remove --unused\`).`
      reportWarning(
        manifestPath,
        1,
        `Unused @molecule/* package(s) are never imported in this workspace: ${unusedMolecules.join(', ')}. ${remedy}`,
        {
          ruleId: 'unused-molecule-package',
          remediationKey: `unused-molecule-package:${unusedMolecules.join(',')}`,
          remedy,
        },
      )
    }
    for (const item of unwiredNeededBonds) {
      const isDynamic = item.reason === 'unresolved-dynamic'
      const detailText = item.detail ? ` (${item.detail})` : ''
      const remedy = isDynamic
        ? `Wire ${item.bond} via setProvider(...) if ${item.core} uses the global provider at runtime, or pass an explicit \`provider\` option.`
        : `Import and wire ${item.bond} via setProvider(...) or run \`${CLI_COMMAND} add ${item.bond} --inject\` instead of removing it.`
      reportWarning(
        manifestPath,
        1,
        isDynamic
          ? `Provider bond ${item.bond} is installed for ${item.core}${detailText} and is preserved instead of marked unused: ${remedy}`
          : `Provider bond ${item.bond} is installed for ${item.core}${detailText} but is never imported or registered: ${remedy}`,
        {
          ruleId: 'unwired-provider-bond',
          remediationKey: `unwired-provider-bond:${item.core}:${item.bond}`,
          binding: item.bond,
          remedy,
        },
      )
    }
    const rootProdFiles = existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true })
          .filter(
            (entry) =>
              entry.isFile() &&
              /\.[cm]?[jt]sx?$/.test(entry.name) &&
              !TEST_FILE_RE.test(entry.name) &&
              !/^(?:eslint|prettier|vitest|playwright|tailwind|postcss)\.config\./i.test(
                entry.name,
              ),
          )
          .map((entry) => join(dir, entry.name))
      : []
    const prodFilesForBondCheck = [
      ...allSrcFiles.filter(
        (f) =>
          !TEST_FILE_RE.test(f) &&
          !TEST_HELPER_DIR_RE.test(relative(srcDir, f).replace(/\\/g, '/')),
      ),
      ...rootProdFiles,
    ]
    const unbondedCores = findUnbondedCores(isStatic ? deps : runtimeDeps, registry)
    for (const { core, providers } of unbondedCores) {
      if (isStatic && core === '@molecule/api-secrets') continue
      const verdict = evaluateCoreProviderUsage(
        core,
        prodFilesForBondCheck,
        registry.packages[core],
      )
      if (verdict.requirement === 'none' || verdict.requirement === 'registered') continue
      if (verdict.requirement === 'unused' && !unusedSet.has(core)) continue
      const alternatives = providers.length > 1 ? ` (or ${providers.slice(1, 3).join(', ')})` : ''
      const isDynamic = verdict.requirement === 'unresolved-dynamic'
      const remedy = isDynamic
        ? `run \`${CLI_COMMAND} add ${providers[0]} --inject\`${alternatives} or pass an explicit \`provider\` option.`
        : `run \`${CLI_COMMAND} add ${providers[0]} --inject\`${alternatives} so it works at runtime.`
      reportWarning(
        manifestPath,
        1,
        isDynamic
          ? `Core package ${core} is installed without a provider bond and has dynamic usage (${verdict.consumerDetail ?? 'dynamic options'}): ${remedy}`
          : `Core package ${core} is installed without a provider bond: ${remedy}`,
        {
          ruleId: 'missing-provider-bond',
          remediationKey: `missing-provider-bond:${core}`,
          binding: core,
          remedy,
        },
      )
    }
  }

  return diagnostics.length > 0 ? { errors, warnings, diagnostics } : { errors, warnings }
}
