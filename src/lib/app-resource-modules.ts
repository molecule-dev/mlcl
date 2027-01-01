/**
 * App-side modules for the API resources a project declares.
 *
 * When an app adds a page for a declared API resource, `mlcl resources --package`
 * writes the client for that resource. The module describes a plain collection to
 * the app's resource factory (list, detail, create, update, remove and toggles on the shared
 * query cache), typed from the record the resource's API returns.
 *
 * Nothing here names a package. The app package that owns the factory declares it in the
 * registry (`decisionGuide.resourceModules`), the resources come from the project's manifests,
 * and routes, tables and SQL are read from each resource's registry entry.
 *
 * The app owns the module once the command writes it. Existing files stay intact.
 *
 * @module
 */

import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { ts } from 'ts-morph'

import { type DeclaredPackage, readDeclaredPackages } from './capability-map.js'
import { formatGeneratedSource, sortImportStatements } from './format.js'
import { selectOptionalFeatures } from './optional-features.js'
import {
  readRecordedResourceRuntimeSync,
  readRegisteredResourceClientsSync,
  type ResourceClientRoute,
  sha256Hex,
  type SharedResourceRuntimeRecord,
  writeResourceClientLint,
} from './resource-client-lint.js'
import { resourceHooks, resourceWrites } from './resource-module-facade.js'
import { RESOURCE_AUTH_PACKAGE, resourceViewer, scopedResources } from './resource-viewer.js'
import type { Registry, RegistryEntry } from './schema.js'

/** How an app package declares its resource factory (`decisionGuide.resourceModules`). */
export type ResourceModuleFactory = NonNullable<
  NonNullable<RegistryEntry['decisionGuide']>['resourceModules']
>

/** One app module this project gets. */
export interface AppResourceModule {
  /** The resource package the module is for. */
  resource: string
  /** App workspace relative to the project root. */
  workspace: string
  /** Project-relative path of the module, e.g. `app/src/resources/invoices.ts`. */
  path: string
  /** The resource name, e.g. `invoices`. */
  exportName: string
  /** The exported record type, e.g. `Invoice`. */
  typeName: string
  /** The calls the module supports, e.g. `list`, `detail`, `toggle(…, 'flag', on)`. */
  operations: string[]
  /** Routes with a callable export, used by the scaffold's lint. */
  routes: ResourceClientRoute[]
  /** The module's source. */
  source: string
}

interface Route {
  method: string
  path: string
  handler?: string
  optional?: string
  /** Optional explicit HTTP response type expression (e.g. `TagCount[]`, `{ count: number }`). */
  responseType?: string
}

const SEGMENT = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/
const ITEM_METHODS = new Set(['get', 'put', 'patch', 'delete'])
const WRITE_METHODS = new Set(['post', 'put', 'patch', 'delete'])
const RESERVED_PARENT_ARGS = new Set([
  'id',
  'viewer',
  'params',
  'options',
  'record',
  'input',
  'response',
  'body',
  'rows',
  'page',
  'client',
  'collectionPath',
  'itemBase',
  'toItemPath',
])

const isParamSegment = (segment: string): boolean =>
  segment.startsWith(':') && IDENTIFIER.test(segment.slice(1))

const pascal = (name: string): string =>
  name
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
const camel = (name: string): string => {
  const value = pascal(name)
  return value.charAt(0).toLowerCase() + value.slice(1)
}

/** `addresses` -> `address`, `properties` -> `property`, `room-types` -> `room-type`. */
const singular = (name: string): string =>
  name.endsWith('ies')
    ? `${name.slice(0, -3)}y`
    : /(?:ss|x|ch|sh)es$/.test(name)
      ? name.slice(0, -2)
      : name.endsWith('s') && !name.endsWith('ss')
        ? name.slice(0, -1)
        : name

/** A plain or nested collection described by a resource's declared routes. */
export interface ResourceCollection {
  /** Collection base path, e.g. `/articles` or `/:resourceType/:resourceId/comments`. */
  base: string
  /** Item base path for `${itemBase}/:${param}`; matches `base` unless items use a shallow prefix like `/comments`. */
  itemBase: string
  /** Parent path parameter names in route order, e.g. `[]` or `['resourceType', 'resourceId']`. */
  parents: string[]
  /** Item identifier path parameter name, e.g. `'id'`, `'slug'`, or `'commentId'`. */
  param: string
  /** Whether a single-record `GET ${itemBase}/:${param}` route is declared. */
  detail: boolean
  /** Whether `POST ${base}` is declared. */
  create: boolean
  /** Item update method when `PUT` or `PATCH ${itemBase}/:${param}` is declared. */
  update: 'put' | 'patch' | null
  /** Whether `DELETE ${itemBase}/:${param}` is declared. */
  remove: boolean
  /** Action names with paired `POST` + `DELETE` at `${itemBase}/:${param}/${action}`. */
  toggles: string[]
  /** Read-only static subresource segments directly under `base`, e.g. `['tags']` or `['count']`. */
  subresources: string[]
}

/**
 * The plain or nested collection a resource's routes describe: a collection list read (`GET`)
 * paired with an item route addressed by one parameter (either nested under `base` or under
 * a shallow `/<collection>/:param` prefix), plus any read-only static subresources under `base`.
 *
 * @param routes - The resource's declared routes.
 * @returns The collection, or null when the routes do not describe one.
 */
export function resourceCollection(routes: readonly Route[]): ResourceCollection | null {
  const has = (method: string, path: string): boolean =>
    routes.some((route) => route.method.toLowerCase() === method && route.path === path)
  const candidates = [
    ...new Set(
      routes.filter((route) => route.method.toLowerCase() === 'get').map((route) => route.path),
    ),
  ]
    .map((path) => {
      const segments = path.split('/').filter(Boolean)
      const name = segments.at(-1) ?? ''
      if (segments.length === 0 || !SEGMENT.test(name)) return null
      const prefix = segments.slice(0, -1)
      if (!prefix.every((segment) => SEGMENT.test(segment) || isParamSegment(segment))) return null
      const parents = prefix.filter(isParamSegment).map((segment) => segment.slice(1))
      if (new Set(parents).size !== parents.length) return null
      return { base: path, name, parents }
    })
    .filter((entry): entry is { base: string; name: string; parents: string[] } => entry !== null)
    .sort((a, b) => a.parents.length - b.parents.length || a.base.length - b.base.length)

  const findItemUnder = (
    prefix: string,
  ): { itemBase: string; item: string; param: string } | null => {
    const matches = routes
      .filter((route) => {
        if (!ITEM_METHODS.has(route.method.toLowerCase())) return false
        if (!route.path.startsWith(`${prefix}/:`)) return false
        const rest = route.path.slice(prefix.length + 2)
        return IDENTIFIER.test(rest)
      })
      .sort(
        (a, b) =>
          (a.method.toLowerCase() === 'get' ? 0 : 1) - (b.method.toLowerCase() === 'get' ? 0 : 1),
      )
    const chosen = matches[0]
    if (!chosen) return null
    return {
      itemBase: prefix,
      item: chosen.path,
      param: chosen.path.slice(prefix.length + 2),
    }
  }

  for (const { base, name, parents } of candidates) {
    const matched = findItemUnder(base) ?? (parents.length > 0 ? findItemUnder(`/${name}`) : null)
    if (!matched) continue
    const { itemBase, item, param } = matched
    const toggles = routes
      .filter((route) => route.method.toLowerCase() === 'post' && route.path.startsWith(`${item}/`))
      .map((route) => route.path.slice(item.length + 1))
      .filter((action) => SEGMENT.test(action) && has('delete', `${item}/${action}`))
    const subresources = [
      ...new Set(
        routes
          .filter(
            (route) => route.method.toLowerCase() === 'get' && route.path.startsWith(`${base}/`),
          )
          .map((route) => route.path.slice(base.length + 1))
          .filter(
            (segment) =>
              SEGMENT.test(segment) &&
              !routes.some(
                (route) =>
                  WRITE_METHODS.has(route.method.toLowerCase()) &&
                  route.path === `${base}/${segment}`,
              ),
          ),
      ),
    ]
    return {
      base,
      itemBase,
      parents,
      param,
      detail: has('get', item),
      create: has('post', base),
      update: has('put', item) ? 'put' : has('patch', item) ? 'patch' : null,
      remove: has('delete', item),
      toggles: [...new Set(toggles)],
      subresources,
    }
  }
  return null
}

/**
 * The name of the record a resource's collection holds, e.g. `Article` for `/articles`. The
 * registry sync looks for the package's exported interface of this name, and the module's type
 * carries it.
 *
 * @param routes - The resource's declared routes.
 * @returns The record name, or null when the routes describe no plain collection.
 */
export function resourceRecordName(routes: readonly Route[]): string | null {
  const name = resourceCollection(routes)?.base.split('/').at(-1) ?? ''
  return SEGMENT.test(name) ? pascal(singular(name)) : null
}

/** Shared compile-time API contract bridge available to generated app resource modules. */
export interface SharedContractSource {
  /** Relative ESM import specifier from the generated module to `src/types/api.js`. */
  importPath: string
  /** Type/interface names exported by the shared contract bridge. */
  exportedTypes: ReadonlySet<string>
  /**
   * Type names re-exported from a `@molecule/*` service package or declaring unconstrained
   * `metadata?: Record<string, unknown>`, so HTTP clients omit `metadata` when the default
   * router does not allowlist client metadata.
   */
  stripUnconstrainedMetadataTypes?: ReadonlySet<string>
  /**
   * Type names re-exported directly from a `@molecule/*` package (distinct from hand-written
   * types authored in `contracts.ts`), so service-layer `Omit<Entity, ...>` DTOs still undergo
   * HTTP writable projection when the resource's SQL schema has server-injected or nullable cols.
   */
  packageReexportedTypes?: ReadonlySet<string>
}

function isUnconstrainedRecordType(node: ts.TypeNode): boolean {
  let cur = node
  while (ts.isParenthesizedTypeNode(cur)) cur = cur.type
  if (ts.isUnionTypeNode(cur)) {
    return cur.types.some((part) => isUnconstrainedRecordType(part))
  }
  if (
    ts.isTypeReferenceNode(cur) &&
    ts.isIdentifier(cur.typeName) &&
    cur.typeName.text === 'Record' &&
    cur.typeArguments?.length === 2 &&
    cur.typeArguments[0]!.kind === ts.SyntaxKind.StringKeyword &&
    (cur.typeArguments[1]!.kind === ts.SyntaxKind.UnknownKeyword ||
      cur.typeArguments[1]!.kind === ts.SyntaxKind.AnyKeyword)
  ) {
    return true
  }
  return false
}

/** Collect exported type names and identify service re-exports or unconstrained metadata fields. */
function collectContractTypeInfo(source: string): {
  exportedTypes: Set<string>
  stripUnconstrainedMetadataTypes: Set<string>
  packageReexportedTypes: Set<string>
} {
  const exportedTypes = new Set<string>()
  const stripUnconstrainedMetadataTypes = new Set<string>()
  const packageReexportedTypes = new Set<string>()
  const moleculeImportedLocalNames = new Set<string>()
  const file = ts.createSourceFile('contracts.ts', source, ts.ScriptTarget.Latest, true)
  const hasExportModifier = (node: ts.Node): boolean =>
    Boolean(
      ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword),
    )
  for (const stmt of file.statements) {
    if (
      ts.isImportDeclaration(stmt) &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      stmt.moduleSpecifier.text.startsWith('@molecule/') &&
      stmt.importClause
    ) {
      if (stmt.importClause.name) moleculeImportedLocalNames.add(stmt.importClause.name.text)
      const nb = stmt.importClause.namedBindings
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) moleculeImportedLocalNames.add(el.name.text)
      } else if (nb && ts.isNamespaceImport(nb)) {
        moleculeImportedLocalNames.add(nb.name.text)
      }
    }
  }
  const typeRefRootIdent = (name: ts.EntityName): string =>
    ts.isIdentifier(name) ? name.text : typeRefRootIdent(name.left)
  const isMoleculeTypeRef = (typeNode: ts.TypeNode): boolean => {
    let cur = typeNode
    while (ts.isParenthesizedTypeNode(cur)) cur = cur.type
    if (ts.isTypeReferenceNode(cur) && !cur.typeArguments?.length) {
      return moleculeImportedLocalNames.has(typeRefRootIdent(cur.typeName))
    }
    if (
      ts.isImportTypeNode(cur) &&
      ts.isLiteralTypeNode(cur.argument) &&
      ts.isStringLiteral(cur.argument.literal) &&
      cur.argument.literal.text.startsWith('@molecule/')
    ) {
      return true
    }
    return false
  }
  // Propagate non-exported local type aliases (`type Raw = Imported; export type { Raw as CreateAddressInput }`)
  // to a fixed point so split import+alias+export chains match direct package re-exports.
  let addedLocalAlias = true
  while (addedLocalAlias) {
    addedLocalAlias = false
    for (const stmt of file.statements) {
      if (
        ts.isTypeAliasDeclaration(stmt) &&
        !stmt.typeParameters &&
        !moleculeImportedLocalNames.has(stmt.name.text) &&
        isMoleculeTypeRef(stmt.type)
      ) {
        moleculeImportedLocalNames.add(stmt.name.text)
        addedLocalAlias = true
      }
    }
  }
  for (const stmt of file.statements) {
    if (ts.isInterfaceDeclaration(stmt) && hasExportModifier(stmt)) {
      const name = stmt.name.text
      exportedTypes.add(name)
      for (const member of stmt.members) {
        if (
          ts.isPropertySignature(member) &&
          ts.isIdentifier(member.name) &&
          member.name.text === 'metadata' &&
          member.type &&
          isUnconstrainedRecordType(member.type)
        ) {
          stripUnconstrainedMetadataTypes.add(name)
        }
      }
    } else if (ts.isTypeAliasDeclaration(stmt) && hasExportModifier(stmt)) {
      const name = stmt.name.text
      exportedTypes.add(name)
      if (!stmt.typeParameters && isMoleculeTypeRef(stmt.type)) {
        stripUnconstrainedMetadataTypes.add(name)
        packageReexportedTypes.add(name)
      } else if (ts.isTypeLiteralNode(stmt.type)) {
        for (const member of stmt.type.members) {
          if (
            ts.isPropertySignature(member) &&
            ts.isIdentifier(member.name) &&
            member.name.text === 'metadata' &&
            member.type &&
            isUnconstrainedRecordType(member.type)
          ) {
            stripUnconstrainedMetadataTypes.add(name)
          }
        }
      }
    } else if (
      ts.isExportDeclaration(stmt) &&
      stmt.exportClause &&
      ts.isNamedExports(stmt.exportClause)
    ) {
      const fromMoleculePkg =
        stmt.moduleSpecifier !== undefined &&
        ts.isStringLiteral(stmt.moduleSpecifier) &&
        stmt.moduleSpecifier.text.startsWith('@molecule/')
      for (const el of stmt.exportClause.elements) {
        const exportedName = el.name.text
        const localName = (el.propertyName ?? el.name).text
        exportedTypes.add(exportedName)
        if (
          fromMoleculePkg ||
          (!stmt.moduleSpecifier && moleculeImportedLocalNames.has(localName))
        ) {
          stripUnconstrainedMetadataTypes.add(exportedName)
          packageReexportedTypes.add(exportedName)
        }
      }
    }
  }
  return { exportedTypes, stripUnconstrainedMetadataTypes, packageReexportedTypes }
}

/**
 * Detect whether the app workspace has a shared compile-time contract module
 * (`src/types/api.d.ts`, typically re-exporting `api/src/types/contracts.ts`)
 * so generated resource modules import DTOs from one single source of truth
 * instead of duplicating `export interface Article` locally.
 */
async function detectSharedContracts(
  projectRoot: string,
  workspace: string,
  modulePath: string,
): Promise<SharedContractSource | undefined> {
  const apiTypesPath = join(projectRoot, workspace, 'src', 'types', 'api.d.ts')
  let apiTypesSource: string
  try {
    apiTypesSource = await readFile(apiTypesPath, 'utf8')
  } catch (_error) {
    // Standalone app workspaces without `src/types/api.d.ts` fall back to inline interfaces.
    return undefined
  }
  const initial = collectContractTypeInfo(apiTypesSource)
  const exportedTypes = new Set(initial.exportedTypes)
  const stripUnconstrainedMetadataTypes = new Set(initial.stripUnconstrainedMetadataTypes)
  const packageReexportedTypes = new Set(initial.packageReexportedTypes)
  for (const match of apiTypesSource.matchAll(/export\s+type\s+\*\s+from\s+['"]([^'"]+)['"]/g)) {
    const spec = match[1]!
    const targetPath = resolve(dirname(apiTypesPath), spec.replace(/\.js$/, '.ts'))
    const targetSource = await readFile(targetPath, 'utf8').catch(() => '')
    const nested = collectContractTypeInfo(targetSource)
    for (const name of nested.exportedTypes) exportedTypes.add(name)
    for (const name of nested.stripUnconstrainedMetadataTypes) {
      stripUnconstrainedMetadataTypes.add(name)
    }
    for (const name of nested.packageReexportedTypes) {
      packageReexportedTypes.add(name)
    }
  }
  if (exportedTypes.size === 0) return undefined
  const rel = relative(
    dirname(join(projectRoot, modulePath)),
    join(projectRoot, workspace, 'src', 'types', 'api.js'),
  )
    .split(sep)
    .join('/')
  const importPath = rel.startsWith('.') ? rel : `./${rel}`
  return {
    importPath,
    exportedTypes,
    ...(stripUnconstrainedMetadataTypes.size > 0 ? { stripUnconstrainedMetadataTypes } : {}),
    ...(packageReexportedTypes.size > 0 ? { packageReexportedTypes } : {}),
  }
}

/**
 * Read installed TypeScript declarations (`dist/types.d.ts` or `dist/index.d.ts`) for a
 * declared resource package inside the project's `node_modules` so Create/Update DTOs match
 * the exact installed package contract even when `registry.json` omits `declarations`.
 */
async function readInstalledResourceDeclarations(
  projectRoot: string,
  resource: string,
): Promise<string | undefined> {
  const pkgSegments = resource.split('/')
  const candidates = [
    join(projectRoot, 'api', 'node_modules', ...pkgSegments, 'dist', 'types.d.ts'),
    join(projectRoot, 'node_modules', ...pkgSegments, 'dist', 'types.d.ts'),
    join(projectRoot, 'api', 'node_modules', ...pkgSegments, 'dist', 'index.d.ts'),
    join(projectRoot, 'node_modules', ...pkgSegments, 'dist', 'index.d.ts'),
  ]
  for (const candidate of candidates) {
    const content = await readFile(candidate, 'utf8').catch(() => null)
    if (content && content.trim()) return content
  }
  return undefined
}

function bindingPatternContainsName(pattern: ts.BindingName, targetName: string): boolean {
  if (ts.isIdentifier(pattern)) return pattern.text === targetName
  for (const el of pattern.elements) {
    if (ts.isOmittedExpression(el)) continue
    if (bindingPatternContainsName(el.name, targetName)) return true
  }
  return false
}

interface LexicalBindingResolution {
  found: boolean
  expr: ts.Expression | undefined
  definiteUndefined?: boolean
  absent?: boolean
}

function isDefinitelyUndefinedExpr(
  expr: ts.Expression | undefined,
  seen: ReadonlySet<ts.Node>,
): boolean {
  if (!expr) return false
  const u = unwrapValueExpr(expr)
  if (seen.has(u)) return false
  const nextSeen = new Set(seen).add(u)
  if (u.kind === ts.SyntaxKind.UndefinedKeyword || ts.isVoidExpression(u)) return true
  if (ts.isIdentifier(u)) {
    if (u.text === 'undefined') return true
    const resolved = resolveLexicalVarBinding(u, u.text, nextSeen)
    if (resolved.definiteUndefined) return true
    return resolved.expr ? isDefinitelyUndefinedExpr(resolved.expr, nextSeen) : false
  }
  if (ts.isPropertyAccessExpression(u)) {
    const prop = resolveObjectPropertyExpr(u.expression, u.name.text, nextSeen)
    if (prop.definiteUndefined) return true
    return prop.found && prop.expr ? isDefinitelyUndefinedExpr(prop.expr, nextSeen) : false
  }
  return false
}

function resolveObjectPropertyExpr(
  objExpr: ts.Expression,
  key: string,
  seen: ReadonlySet<ts.Node> = new Set(),
): LexicalBindingResolution {
  const u = unwrapValueExpr(objExpr)
  if (seen.has(u)) return { found: false, expr: undefined }
  const nextSeen = new Set(seen).add(u)
  if (ts.isIdentifier(u)) {
    const resolved = resolveLexicalVarBinding(u, u.text, nextSeen)
    if (!resolved.found || !resolved.expr) return { found: false, expr: undefined }
    return resolveObjectPropertyExpr(resolved.expr, key, nextSeen)
  }
  if (ts.isPropertyAccessExpression(u)) {
    const prop = resolveObjectPropertyExpr(u.expression, u.name.text, nextSeen)
    if (!prop.found || !prop.expr) return { found: false, expr: undefined }
    return resolveObjectPropertyExpr(prop.expr, key, nextSeen)
  }
  if (!ts.isObjectLiteralExpression(u)) return { found: false, expr: undefined }
  let matched: LexicalBindingResolution | null = null
  let hasUnresolvedSpread = false
  for (const prop of u.properties) {
    if (ts.isSpreadAssignment(prop)) {
      const nested = resolveObjectPropertyExpr(prop.expression, key, nextSeen)
      if (nested.found && !nested.absent) {
        matched = nested
      } else if (!nested.found) {
        hasUnresolvedSpread = true
      }
      continue
    }
    if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === key) {
      matched = { found: true, expr: prop.name }
    } else if (ts.isPropertyAssignment(prop)) {
      const name = prop.name
      let pKey: string | null = null
      if (
        ts.isIdentifier(name) ||
        ts.isStringLiteral(name) ||
        ts.isNoSubstitutionTemplateLiteral(name)
      ) {
        pKey = name.text
      } else if (ts.isComputedPropertyName(name)) {
        const inner = unwrapValueExpr(name.expression)
        if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) {
          pKey = inner.text
        }
      }
      if (pKey === key) matched = { found: true, expr: prop.initializer }
    }
  }
  if (matched) return matched
  if (!hasUnresolvedSpread) {
    return { found: true, expr: undefined, definiteUndefined: true, absent: true }
  }
  return { found: false, expr: undefined }
}

function extractBindingInitializer(
  pattern: ts.BindingName,
  init: ts.Expression | undefined,
  targetName: string,
  seen: ReadonlySet<ts.Node> = new Set(),
): LexicalBindingResolution {
  if (ts.isIdentifier(pattern)) {
    return pattern.text === targetName
      ? { found: true, expr: init }
      : { found: false, expr: undefined }
  }
  const unwrappedInit = init ? unwrapValueExpr(init) : undefined
  if (ts.isObjectBindingPattern(pattern)) {
    for (const el of pattern.elements) {
      if (!bindingPatternContainsName(el.name, targetName)) continue
      let propRes: LexicalBindingResolution = { found: false, expr: undefined }
      if (!el.dotDotDotToken && unwrappedInit) {
        const key = bindingElementPropertyKey(el)
        if (key) {
          propRes = resolveObjectPropertyExpr(unwrappedInit, key, seen)
        }
      }
      let effectiveExpr: ts.Expression | undefined
      let definiteUndefined = false
      if (propRes.found) {
        const propIsUndefined =
          Boolean(propRes.definiteUndefined) || isDefinitelyUndefinedExpr(propRes.expr, seen)
        if (propIsUndefined) {
          if (el.initializer) {
            effectiveExpr = el.initializer
          } else {
            effectiveExpr = propRes.expr
            definiteUndefined = true
          }
        } else {
          effectiveExpr = propRes.expr
        }
      } else {
        effectiveExpr = el.initializer
      }
      if (definiteUndefined && ts.isIdentifier(el.name) && el.name.text === targetName) {
        return { found: true, expr: effectiveExpr, definiteUndefined: true }
      }
      const nested = extractBindingInitializer(el.name, effectiveExpr, targetName, seen)
      if (nested.found) return nested
    }
    return { found: false, expr: undefined }
  }
  let initArr =
    unwrappedInit && ts.isArrayLiteralExpression(unwrappedInit) ? unwrappedInit : undefined
  if (!initArr && unwrappedInit && ts.isIdentifier(unwrappedInit) && !seen.has(unwrappedInit)) {
    const resolved = resolveLexicalVarBinding(
      unwrappedInit,
      unwrappedInit.text,
      new Set(seen).add(unwrappedInit),
    )
    if (resolved.expr) {
      const unwrappedResolved = unwrapValueExpr(resolved.expr)
      if (ts.isArrayLiteralExpression(unwrappedResolved)) initArr = unwrappedResolved
    }
  }
  for (let i = 0; i < pattern.elements.length; i++) {
    const el = pattern.elements[i]!
    if (ts.isOmittedExpression(el)) continue
    if (!bindingPatternContainsName(el.name, targetName)) continue
    const rawElem = initArr && !el.dotDotDotToken ? initArr.elements[i] : undefined
    const elemIsUndefined = rawElem ? isDefinitelyUndefinedExpr(rawElem, seen) : false
    const elemExpr =
      rawElem && !elemIsUndefined
        ? rawElem
        : (el.initializer ?? (elemIsUndefined ? rawElem : undefined))
    const nested = extractBindingInitializer(el.name, elemExpr, targetName, seen)
    if (nested.found) return nested
  }
  return { found: false, expr: undefined }
}

function resolveLexicalVarBinding(
  refNode: ts.Node,
  name: string,
  seen: ReadonlySet<ts.Node> = new Set(),
): LexicalBindingResolution {
  let cur: ts.Node | undefined = refNode.parent
  while (cur) {
    if (
      ts.isBlock(cur) ||
      ts.isModuleBlock(cur) ||
      ts.isCaseClause(cur) ||
      ts.isDefaultClause(cur) ||
      ts.isSourceFile(cur)
    ) {
      for (const stmt of cur.statements) {
        if (ts.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            const match = extractBindingInitializer(decl.name, decl.initializer, name, seen)
            if (match.found) return match
          }
        } else if (
          (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) &&
          stmt.name?.text === name
        ) {
          return { found: true, expr: undefined }
        }
      }
    }
    if (ts.isFunctionLike(cur)) {
      for (const param of cur.parameters) {
        if (bindingPatternContainsName(param.name, name)) {
          return { found: true, expr: undefined }
        }
      }
    }
    if (
      ts.isCatchClause(cur) &&
      cur.variableDeclaration &&
      bindingPatternContainsName(cur.variableDeclaration.name, name)
    ) {
      return { found: true, expr: undefined }
    }
    cur = cur.parent
  }
  return { found: false, expr: undefined }
}

function resolveLexicalVarInit(refNode: ts.Node, name: string): ts.Expression | undefined {
  return resolveLexicalVarBinding(refNode, name).expr
}

function isMetadataDisabledExpr(expr: ts.Expression, seen = new Set<ts.Node>()): boolean {
  const u = unwrapValueExpr(expr)
  if (seen.has(u)) return false
  const nextSeen = new Set(seen).add(u)
  if (
    u.kind === ts.SyntaxKind.UndefinedKeyword ||
    u.kind === ts.SyntaxKind.NullKeyword ||
    u.kind === ts.SyntaxKind.FalseKeyword
  ) {
    return true
  }
  if (ts.isVoidExpression(u)) return true
  if (ts.isIdentifier(u)) {
    if (u.text === 'undefined') return true
    const bound = resolveLexicalVarBinding(u, u.text, nextSeen)
    if (bound.definiteUndefined) return true
    return bound.expr ? isMetadataDisabledExpr(bound.expr, nextSeen) : false
  }
  if (ts.isPropertyAccessExpression(u)) {
    const prop = resolveObjectPropertyExpr(u.expression, u.name.text, nextSeen)
    if (prop.definiteUndefined) return true
    return prop.found && prop.expr ? isMetadataDisabledExpr(prop.expr, nextSeen) : false
  }
  return false
}

function objectExprAllowsMetadata(
  expr: ts.Expression,
  seen = new Set<ts.Node>(),
): boolean | undefined {
  const u = unwrapValueExpr(expr)
  if (seen.has(u)) return undefined
  const nextSeen = new Set(seen).add(u)
  if (ts.isIdentifier(u)) {
    const bound = resolveLexicalVarInit(u, u.text)
    return bound ? objectExprAllowsMetadata(bound, nextSeen) : undefined
  }
  if (!ts.isObjectLiteralExpression(u)) return undefined
  let allowed: boolean | undefined
  for (const prop of u.properties) {
    if (ts.isSpreadAssignment(prop)) {
      const nested = objectExprAllowsMetadata(prop.expression, nextSeen)
      if (nested !== undefined) allowed = nested
      continue
    }
    if (ts.isShorthandPropertyAssignment(prop)) {
      if (prop.name.text === 'metadataSchema') {
        const bound = resolveLexicalVarBinding(prop.name, 'metadataSchema', nextSeen)
        if (bound.definiteUndefined) {
          allowed = false
        } else {
          allowed = bound.expr ? !isMetadataDisabledExpr(bound.expr, nextSeen) : true
        }
      }
      continue
    }
    if (ts.isPropertyAssignment(prop)) {
      const name = prop.name
      let key: string | null = null
      if (
        ts.isIdentifier(name) ||
        ts.isStringLiteral(name) ||
        ts.isNoSubstitutionTemplateLiteral(name)
      ) {
        key = name.text
      } else if (ts.isComputedPropertyName(name)) {
        const inner = unwrapValueExpr(name.expression)
        if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) {
          key = inner.text
        }
      }
      if (key === 'metadataSchema') {
        allowed = !isMetadataDisabledExpr(prop.initializer, nextSeen)
      }
    }
  }
  return allowed
}

const ROUTER_FACTORY_CALL_NAME_RE = /^create[A-Z]\w*Router$/

/**
 * Inspect TypeScript router source via AST to determine whether it explicitly configures a
 * `metadataSchema` option (supporting shorthand `{ metadataSchema }`, explicit assignments,
 * aliased `create*Router` imports, and top-level or function-local options variables/spreads
 * while ignoring comments and strings).
 */
function handlerSourceAllowsMetadata(handlerSource: string): boolean {
  const sf = ts.createSourceFile('handler.ts', handlerSource, ts.ScriptTarget.Latest, true)
  const routerFactoryLocalNames = new Set<string>()
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt) && stmt.importClause && !stmt.importClause.isTypeOnly) {
      const nb = stmt.importClause.namedBindings
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) {
          if (el.isTypeOnly) continue
          const orig = (el.propertyName ?? el.name).text
          if (ROUTER_FACTORY_CALL_NAME_RE.test(orig)) {
            routerFactoryLocalNames.add(el.name.text)
          }
        }
      }
    }
  }
  let foundRouterFactoryCall = false
  let allowsViaRouterCall = false
  let allowsViaAnyObject = false
  const isRouterFactoryCallee = (expr: ts.Expression): boolean => {
    const u = unwrapValueExpr(expr)
    if (ts.isIdentifier(u)) {
      return routerFactoryLocalNames.has(u.text) || ROUTER_FACTORY_CALL_NAME_RE.test(u.text)
    }
    if (ts.isPropertyAccessExpression(u)) {
      return ROUTER_FACTORY_CALL_NAME_RE.test(u.name.text)
    }
    return false
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && isRouterFactoryCallee(node.expression)) {
      foundRouterFactoryCall = true
      for (const arg of node.arguments) {
        if (objectExprAllowsMetadata(arg) === true) {
          allowsViaRouterCall = true
        }
      }
    } else if (ts.isObjectLiteralExpression(node)) {
      if (objectExprAllowsMetadata(node) === true) {
        allowsViaAnyObject = true
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return foundRouterFactoryCall ? allowsViaRouterCall : allowsViaAnyObject
}

function toResourceOptionsSlotKey(collectionName: string): string {
  const cleaned = collectionName.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
  return cleaned.replace(/-+([A-Za-z0-9])/g, (_m, ch: string) => ch.toUpperCase())
}

/**
 * Inspect `api/src/resource-options.ts` via AST to check whether `resourceOptions.<slot>`
 * explicitly configures a `metadataSchema` option.
 */
function resourceOptionsSourceAllowsMetadata(
  optionsSource: string,
  collectionName: string,
): boolean {
  const sf = ts.createSourceFile('resource-options.ts', optionsSource, ts.ScriptTarget.Latest, true)
  const candidateKeys = new Set([collectionName, toResourceOptionsSlotKey(collectionName)])
  let allowed = false
  const inspectOptionsObject = (expr: ts.Expression): void => {
    const u = unwrapValueExpr(expr)
    if (ts.isIdentifier(u)) {
      const bound = resolveLexicalVarInit(u, u.text)
      if (bound) inspectOptionsObject(bound)
      return
    }
    if (!ts.isObjectLiteralExpression(u)) return
    for (const prop of u.properties) {
      if (ts.isSpreadAssignment(prop)) {
        inspectOptionsObject(prop.expression)
        continue
      }
      if (ts.isShorthandPropertyAssignment(prop)) {
        if (candidateKeys.has(prop.name.text)) {
          const bound = resolveLexicalVarInit(prop.name, prop.name.text)
          if (bound && objectExprAllowsMetadata(bound) === true) allowed = true
        }
        continue
      }
      if (ts.isPropertyAssignment(prop)) {
        const name = prop.name
        const key =
          ts.isIdentifier(name) ||
          ts.isStringLiteral(name) ||
          ts.isNoSubstitutionTemplateLiteral(name)
            ? name.text
            : null
        if (key && candidateKeys.has(key)) {
          if (objectExprAllowsMetadata(prop.initializer) === true) allowed = true
        }
      }
    }
  }
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.name.text === 'resourceOptions' && decl.initializer) {
        inspectOptionsObject(decl.initializer)
      }
    }
  }
  return allowed
}

function handlerSpreadsResourceOptionsSlot(handlerSource: string, collectionName: string): boolean {
  const sf = ts.createSourceFile('handler.ts', handlerSource, ts.ScriptTarget.Latest, true)
  const candidateKeys = new Set([collectionName, toResourceOptionsSlotKey(collectionName)])
  let spreads = false
  let explicitlyDisabledAfterSpread = false
  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      let sawSpread = false
      for (const prop of node.properties) {
        if (ts.isSpreadAssignment(prop)) {
          const u = unwrapValueExpr(prop.expression)
          if (
            ts.isPropertyAccessExpression(u) &&
            ts.isIdentifier(u.expression) &&
            u.expression.text === 'resourceOptions' &&
            candidateKeys.has(u.name.text)
          ) {
            spreads = true
            sawSpread = true
          }
        } else if (sawSpread && ts.isPropertyAssignment(prop)) {
          const name = prop.name
          const key =
            ts.isIdentifier(name) ||
            ts.isStringLiteral(name) ||
            ts.isNoSubstitutionTemplateLiteral(name)
              ? name.text
              : null
          if (key === 'metadataSchema' && isMetadataDisabledExpr(prop.initializer)) {
            explicitlyDisabledAfterSpread = true
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return spreads && !explicitlyDisabledAfterSpread
}

/** Check whether the project's on-disk API handler or `resource-options.ts` explicitly configures a `metadataSchema`. */
async function projectHandlerAllowsMetadata(
  projectRoot: string,
  collectionName: string,
): Promise<boolean> {
  const handlerPath = join(projectRoot, 'api', 'src', 'handlers', `${collectionName}.ts`)
  const handlerSource = await readFile(handlerPath, 'utf8').catch(() => null)
  if (handlerSource && handlerSourceAllowsMetadata(handlerSource)) return true
  if (handlerSource && !handlerSpreadsResourceOptionsSlot(handlerSource, collectionName)) {
    return false
  }
  const optionsPaths = [
    join(projectRoot, 'api', 'src', 'resource-options.ts'),
    join(projectRoot, 'src', 'resource-options.ts'),
  ]
  for (const optionsPath of optionsPaths) {
    const optionsSource = await readFile(optionsPath, 'utf8').catch(() => null)
    if (optionsSource && resourceOptionsSourceAllowsMetadata(optionsSource, collectionName)) {
      return true
    }
  }
  return false
}

/**
 * Build the shared runtime helper (`_runtime.ts`) for generated app resource clients in a
 * workspace so multiple resource files (`articles.ts`, `comments.ts`, ...) share one compact
 * copy of the viewer/auth/request/pagination helpers instead of repeating them in every file.
 */
const MANAGED_RUNTIME_VALUE_EXPORTS = new Set([
  'getResourceViewer',
  'resourceHttp',
  'shallowHttp',
  'useResourceViewer',
  'getWriteViewer',
  'scopeResource',
  'readPage',
  'dropRow',
])
const MANAGED_RUNTIME_TYPE_EXPORTS = new Set(['PageResult'])
const ALL_MANAGED_RUNTIME_EXPORTS = new Set([
  ...MANAGED_RUNTIME_VALUE_EXPORTS,
  ...MANAGED_RUNTIME_TYPE_EXPORTS,
])

export function buildSharedResourceRuntime(factory: ResourceModuleFactory, auth: boolean): string {
  const session = resourceViewer(factory, auth, true, false, true, true)
  const imports = new Map<string, string[]>()
  const addImport = (from: string, names: string[]): void => {
    imports.set(from, [...new Set([...(imports.get(from) ?? []), ...names])])
  }
  addImport('@molecule/app-query', ['type ResourceHttp'])
  for (const [from, names] of session.imports) addImport(from, names)
  const importLines = [...imports]
    .map(([from, names]) =>
      names.every((name) => name.startsWith('type '))
        ? `import type { ${names.map((name) => name.slice(5)).join(', ')} } from '${from}'`
        : `import { ${names.join(', ')} } from '${from}'`,
    )
    .join('\n')
  const runtimeExports = [
    'dropRow',
    'getResourceViewer',
    'getWriteViewer',
    'readPage',
    'resourceHttp',
    'scopeResource',
    'shallowHttp',
    'useResourceViewer',
  ]
  const source = `/**
 * Shared query-client runtime. Generated by mlcl (supported client).
 */
${importLines}

${session.source}

${scopedResources}

export interface PageResult<T> {
  data: T[]
  total: number
  limit: number
  offset: number
}

function shallowHttp(base: string, itemBase: string, getHttp: () => ResourceHttp): ResourceHttp {
  const c = getHttp()
  const to = (p: string): string =>
    p.startsWith(\`\${base}/\`) ? \`\${itemBase}/\${p.slice(base.length + 1)}\` : p
  return {
    get: (p, o) => c.get(o?.params === undefined ? to(p) : p, o),
    post: (p, b) => c.post(p === base ? p : to(p), b),
    put: (p, b) => c.put(to(p), b),
    patch: (p, b) => c.patch(to(p), b),
    delete: (p) => c.delete(to(p)),
  }
}

function readPage<T>(r: { data: unknown }, unwrap: (r: { data: unknown }) => T[]): PageResult<T> {
  const b = r.data as Partial<PageResult<T>> | T[]
  const data = Array.isArray(b) ? b : Array.isArray(b?.data) ? b.data : unwrap(r)
  const n = !Array.isArray(b) ? b : undefined
  return {
    data,
    total: typeof n?.total === 'number' ? n.total : data.length,
    limit: typeof n?.limit === 'number' ? n.limit : data.length,
    offset: typeof n?.offset === 'number' ? n.offset : 0,
  }
}

function dropRow<T, P extends PageResult<T>>(p: P, id: string, idKey: keyof T): P {
  const data = p.data.filter((row) => String(row[idKey]) !== id)
  return { ...p, data, total: Math.max(0, p.total - (p.data.length - data.length)) }
}

export { ${runtimeExports.join(', ')} }
`
  return sortImportStatements(source, '_runtime.ts')
}

/** Shared runtime filename used by `writeAppResourceModule`. */
export const SHARED_RESOURCE_RUNTIME_FILE = '_runtime.ts'
/** Managed runtime fallback used when the project's `_runtime.ts` has been hand-edited. */
export const MANAGED_RESOURCE_RUNTIME_FILE = '_runtime.managed.ts'
/** Schema version of the generated shared `_runtime.ts` helper. */
export const SHARED_RESOURCE_RUNTIME_VERSION = 1
const SHARED_RESOURCE_RUNTIME_IMPORT = './_runtime.js'
const MANAGED_RESOURCE_RUNTIME_IMPORT = './_runtime.managed.js'

/** Resolve the stable framework identifier recorded for a generated `_runtime.ts`. */
export function sharedRuntimeFramework(factory: ResourceModuleFactory): string {
  return factory.recordPage?.framework ?? factory.queryHook?.input ?? 'generic'
}

/**
 * Pure lifecycle / server-computed fields omitted when deriving fallback create/update DTOs
 * from a response record (never stripped from explicit Create/Post/Update input declarations).
 */
const LIFECYCLE_READONLY_FIELDS = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'deletedAt',
  'editedAt',
  'author',
  'favoritesCount',
  'favorited',
  'publishedAt',
  'confirmedAt',
  'unsubscribedAt',
  'lastActiveAt',
])

/**
 * Server-injected actor / token fields never accepted from public HTTP create bodies when an
 * entity-derived `Omit<Entity, ...>` service type is reused on the client (except `userId` when
 * the table schema marks it as a target foreign key like grades).
 */
const SERVER_ACTOR_OR_TOKEN_FIELDS = new Set([
  'authorId',
  'userId',
  'ownerId',
  'creatorId',
  'createdBy',
  'updatedBy',
  'confirmToken',
  'unsubscribeToken',
])

/**
 * Server-owned / read-only fields stripped from derived public create/update request DTOs
 * when deriving from an entity record (`responseRecord` fallback).
 */
const SERVER_OWNED_RESOURCE_FIELDS = new Set([
  ...LIFECYCLE_READONLY_FIELDS,
  ...SERVER_ACTOR_OR_TOKEN_FIELDS,
])

function stripNullFromUnionType(typeText: string): string {
  const parts = typeText
    .split('|')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== 'null')
  return parts.length > 0 ? parts.join(' | ') : typeText
}

interface SqlColumnSpec {
  name: string
  def: string
  notNull: boolean
  hasDefault: boolean
  primaryKey: boolean
}

/**
 * Parse every `CREATE TABLE` DDL block in `setupSql` (table name + column specs) so fallback DTO
 * derivation can inspect both primary columns and child line-item tables (e.g. `order_items`).
 */
function parseAllSqlTables(
  setupSql: Record<string, string> | undefined,
): Array<{ tableName: string; columns: SqlColumnSpec[]; references: Set<string> }> {
  const tables: Array<{ tableName: string; columns: SqlColumnSpec[]; references: Set<string> }> = []
  if (!setupSql) return tables
  const ddl = Object.values(setupSql).join('\n')
  const tableRe =
    /CREATE\s+TABLE(?:\s+IF\s+NOT\s+EXISTS)?\s+["`]?([\w-]+)["`]?\s*\(([\s\S]*?)\)\s*;/gi
  let match = tableRe.exec(ddl)
  while (match) {
    const tableName = match[1]!
    const body = match[2]!.replace(/--[^\n]*/g, '')
    const columns: SqlColumnSpec[] = []
    const references = new Set<string>()
    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim()
      if (!line) continue
      const refMatch = /\bREFERENCES\s+["`]?([\w-]+)["`]?/i.exec(line)
      if (refMatch?.[1]) references.add(refMatch[1].toLowerCase())
      if (/^(?:PRIMARY|UNIQUE|FOREIGN|CHECK|CONSTRAINT)\b/i.test(line)) continue
      const colMatch = /^["`]?([A-Za-z_$][\w$]*)["`]?\s+([\s\S]+)$/.exec(line)
      if (!colMatch) continue
      const name = colMatch[1]!
      const def = colMatch[2]!
      columns.push({
        name,
        def,
        notNull: /\bNOT\s+NULL\b/i.test(def),
        hasDefault: /\bDEFAULT\b/i.test(def),
        primaryKey: /\bPRIMARY\s+KEY\b/i.test(def),
      })
    }
    tables.push({ tableName, columns, references })
    match = tableRe.exec(ddl)
  }
  return tables
}

/** Parse column specifications from the primary `CREATE TABLE` DDL in `setupSql`. */
function parsePrimarySqlColumns(setupSql: Record<string, string> | undefined): SqlColumnSpec[] {
  return parseAllSqlTables(setupSql)[0]?.columns ?? []
}

/**
 * Columns in the primary table that are server-computed from sibling required input columns
 * (for example `endTime` when a table defines both `startTime` and `duration`).
 */
function extractSqlComputedColumns(setupSql: Record<string, string> | undefined): Set<string> {
  const computed = new Set<string>()
  const names = new Set(parsePrimarySqlColumns(setupSql).map((c) => c.name))
  if (names.has('startTime') && names.has('duration') && names.has('endTime')) {
    computed.add('endTime')
  }
  if (names.has('start_time') && names.has('duration_minutes') && names.has('end_time')) {
    computed.add('end_time')
  }
  return computed
}

/**
 * Non-optional object-array fields on `responseRecord` that are not stored as columns on the
 * primary table because they represent a required child line-item table in `setupSql` (for
 * example `Order.items` backed by `order_items REFERENCES "orders"`).
 */
function extractRequiredChildCollectionFields(
  setupSql: Record<string, string> | undefined,
  record: NonNullable<RegistryEntry['responseRecord']>,
): Array<{ name: string; elementHasId: boolean }> {
  const tables = parseAllSqlTables(setupSql)
  if (tables.length < 2) return []
  const primary = tables[0]!
  const primaryLower = primary.tableName.toLowerCase()
  const primarySingular = singular(primaryLower)
  const primaryColNames = new Set(primary.columns.map((c) => c.name))
  const childTableNames = new Set(
    tables
      .slice(1)
      .filter(
        (t) =>
          t.references.has(primaryLower) ||
          t.tableName.toLowerCase().startsWith(`${primarySingular}_`),
      )
      .map((t) => t.tableName.toLowerCase()),
  )
  const requiredChildren: Array<{ name: string; elementHasId: boolean }> = []
  for (const field of record.fields) {
    if (field.optional) continue
    if (primaryColNames.has(field.name)) continue
    if (!field.type.trim().endsWith('[]')) continue
    // Only object-array child records (not scalar string[]/number[] tags).
    if (!field.type.includes('{')) continue
    const expectedChildTable = `${primarySingular}_${field.name.toLowerCase()}`
    if (!childTableNames.has(expectedChildTable)) continue
    requiredChildren.push({
      name: field.name,
      elementHasId: /\bid\s*:/.test(field.type),
    })
  }
  return requiredChildren
}

/**
 * Whether `userId` in the primary table acts as a target-subject foreign key (for example the
 * student being graded in `grades`, alongside multiple other required `*Id` foreign keys without
 * an owning `REFERENCES "users"` clause) rather than a session-derived owner ID.
 */
function sqlUserIdIsTargetForeignKey(setupSql: Record<string, string> | undefined): boolean {
  const cols = parsePrimarySqlColumns(setupSql)
  const userIdCol = cols.find((c) => c.name === 'userId' && c.notNull && !c.primaryKey)
  if (!userIdCol) return false
  if (/\bREFERENCES\s+["`]?users["`]?\b/i.test(userIdCol.def)) return false
  const nonPolymorphicIdFks = cols.filter(
    (c) => c.notNull && !c.primaryKey && /Id$/.test(c.name) && c.name !== 'resourceId',
  )
  return nonPolymorphicIdFks.length >= 3
}

/**
 * Whether a `NOT NULL ... DEFAULT ...` SQL column represents a server-defaulted lifecycle,
 * structural, boolean, JSON, or aggregate column rather than a caller-supplied domain input.
 */
function isServerDefaultedSqlColumn(col: SqlColumnSpec): boolean {
  const { name, def } = col
  if (
    /\b(?:TIMESTAMPTZ|TIMESTAMP|DATE)\b/i.test(def) ||
    /\bDEFAULT\s+(?:now\s*\(\)|CURRENT_TIMESTAMP)\b/i.test(def) ||
    /(?:At|_at)$/.test(name)
  ) {
    return true
  }
  if (/\bJSONB?\b/i.test(def) || /\bDEFAULT\s+'(?:\[\]|\{\})'/i.test(def)) return true
  if (
    /\bBOOLEAN\b/i.test(def) ||
    /\bDEFAULT\s+(?:TRUE|FALSE)\b/i.test(def) ||
    /^(?:is|has)[A-Z_]/.test(name) ||
    name === 'active' ||
    name === 'closed' ||
    name === 'read'
  ) {
    return true
  }
  if (/\bDEFAULT\s+''(?:\s|,|$)/i.test(def)) return true
  if (
    /(?:^|_)status$|Status$|State$|^state$|^currency$|^version$|^position$|^helpful$|^priority$/i.test(
      name,
    ) ||
    name === 'type'
  ) {
    return true
  }
  if (
    /^(?:subtotal|tax|shipping|discount|total|rating|score)$/i.test(name) ||
    /(?:Count|_count|_score|_days|_minutes|_seconds)$/.test(name)
  ) {
    return true
  }
  return false
}

const INPUT_TYPE_KEYWORDS = new Map<ts.SyntaxKind, string>([
  [ts.SyntaxKind.StringKeyword, 'string'],
  [ts.SyntaxKind.NumberKeyword, 'number'],
  [ts.SyntaxKind.BooleanKeyword, 'boolean'],
  [ts.SyntaxKind.UnknownKeyword, 'unknown'],
  [ts.SyntaxKind.UndefinedKeyword, 'undefined'],
  [ts.SyntaxKind.NullKeyword, 'null'],
])

/**
 * Whether the resource's default HTTP router omits unconstrained `metadata` at the public
 * boundary unless the app configures an explicit allowlist schema.
 */
function routerOmitsMetadata(expressRouter: string | undefined): boolean {
  if (!expressRouter) return false
  if (handlerSourceAllowsMetadata(expressRouter)) return false
  return (
    /\.omit\(\s*\{\s*metadata\s*:\s*true\s*\}\s*\)/.test(expressRouter) ||
    /\bmetadataSchema\b/.test(expressRouter)
  )
}

/**
 * Collect string literal keys from a TypeScript union or single literal type node
 * (e.g. `'id' | 'createdAt' | 'updatedAt'`).
 */
function extractStringLiteralKeys(node: ts.TypeNode): string[] | null {
  if (ts.isParenthesizedTypeNode(node)) return extractStringLiteralKeys(node.type)
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) {
    return [node.literal.text]
  }
  if (ts.isUnionTypeNode(node)) {
    const keys: string[] = []
    for (const part of node.types) {
      const partKeys = extractStringLiteralKeys(part)
      if (!partKeys) return null
      keys.push(...partKeys)
    }
    return keys
  }
  return null
}

/**
 * Extract column names from the primary `CREATE TABLE` DDL in `setupSql` that represent required
 * create inputs (either `NOT NULL` without a `DEFAULT` clause, or non-status/non-JSON/non-boolean
 * domain scalar `NOT NULL` columns like `projectType` or `price` that carry a defensive SQL
 * default), so fallback create DTOs enforce required fields when neither registry `declarations`
 * nor installed package `.d.ts` files are present.
 */
function extractSqlRequiredColumns(setupSql: Record<string, string> | undefined): Set<string> {
  const required = new Set<string>()
  const computed = extractSqlComputedColumns(setupSql)
  for (const col of parsePrimarySqlColumns(setupSql)) {
    if (!col.notNull || col.primaryKey || computed.has(col.name)) continue
    if (!col.hasDefault || !isServerDefaultedSqlColumn(col)) {
      required.add(col.name)
    }
  }
  return required
}

/** Built-in TypeScript utility/global type identifiers that need no local import or declaration. */
const BUILTIN_SUBRESOURCE_TYPE_NAMES: ReadonlySet<string> = new Set([
  'Array',
  'ReadonlyArray',
  'Record',
  'Partial',
  'Required',
  'Readonly',
  'Pick',
  'Omit',
  'Exclude',
  'Extract',
  'NonNullable',
  'Promise',
  'Map',
  'Set',
  'Date',
  'RegExp',
  'Error',
  'Awaited',
  'ReturnType',
  'Parameters',
])

/** Resolved HTTP response type and supporting declarations for a static collection subresource. */
interface SubresourceResponseSpec {
  /** Default TypeScript response type (e.g. `TagCount[]`, `{ count: number }`, `unknown`). */
  type: string
  /** Named type declarations referenced by `type` that must be imported or emitted locally. */
  referencedTypes: Array<{ name: string; declaration: string }>
}

/** Collect a combined name -> declaration-text map from registry declarations and extra `.d.ts` source. */
function collectDeclarationMap(
  entry: RegistryEntry,
  options?: PlanAppResourceModuleOptions,
): Map<string, string> {
  const map = new Map<string, string>()
  for (const [name, text] of Object.entries(entry.declarations ?? {})) {
    if (typeof text === 'string' && text.trim()) map.set(name, text.trim())
  }
  if (options?.extraDeclarationsSource) {
    const sf = ts.createSourceFile(
      'extra.d.ts',
      options.extraDeclarationsSource,
      ts.ScriptTarget.Latest,
      true,
    )
    for (const stmt of sf.statements) {
      if (
        (ts.isInterfaceDeclaration(stmt) ||
          ts.isTypeAliasDeclaration(stmt) ||
          ts.isFunctionDeclaration(stmt)) &&
        stmt.name
      ) {
        const name = stmt.name.text
        if (!map.has(name)) {
          map.set(
            name,
            stmt
              .getText(sf)
              .replace(/^export\s+/, '')
              .replace(/^declare\s+/, '')
              .trim(),
          )
        }
      }
    }
  }
  return map
}

/** Extract the unwrapped `Promise<T>` return type from a function declaration text. */
function extractUnwrappedFunctionReturnType(declText: string): string | null {
  const trimmed = declText.trim()
  if (!/^(?:export\s+)?(?:declare\s+)?(?:async\s+)?function\s+/.test(trimmed)) return null
  const normalized = /^(?:export\s+)?declare\b/.test(trimmed) ? trimmed : `declare ${trimmed}`
  const sf = ts.createSourceFile('fn.d.ts', normalized, ts.ScriptTarget.Latest, true)
  const stmt = sf.statements[0]
  if (!stmt || !ts.isFunctionDeclaration(stmt) || !stmt.type) return null
  let ret: ts.TypeNode = stmt.type
  while (ts.isParenthesizedTypeNode(ret)) ret = ret.type
  if (
    ts.isTypeReferenceNode(ret) &&
    ts.isIdentifier(ret.typeName) &&
    ret.typeName.text === 'Promise' &&
    ret.typeArguments?.length === 1
  ) {
    ret = ret.typeArguments[0]!
  }
  return ret.getText(sf).replace(/\s+/g, ' ').trim()
}

/** Collect custom TypeReferenceNode root identifiers used by a TypeScript type expression. */
function collectReferencedCustomTypes(typeExpr: string): string[] {
  const sf = ts.createSourceFile(
    'type.d.ts',
    `type __Sub = ${typeExpr};`,
    ts.ScriptTarget.Latest,
    true,
  )
  const names: string[] = []
  const seen = new Set<string>()
  const visit = (node: ts.Node): void => {
    if (ts.isTypeReferenceNode(node)) {
      let root: ts.EntityName = node.typeName
      while (ts.isQualifiedName(root)) root = root.left
      const name = root.text
      if (!BUILTIN_SUBRESOURCE_TYPE_NAMES.has(name) && !seen.has(name)) {
        seen.add(name)
        names.push(name)
      }
    }
    ts.forEachChild(node, visit)
  }
  const stmt = sf.statements[0]
  if (stmt && ts.isTypeAliasDeclaration(stmt)) visit(stmt.type)
  return names
}

/** Collect custom TypeReferenceNode root identifiers referenced inside a declaration's body. */
function collectDeclarationReferencedTypes(declText: string): string[] {
  const sf = ts.createSourceFile('decl.d.ts', declText, ts.ScriptTarget.Latest, true)
  const declaredTypeParams = new Set<string>()
  const names: string[] = []
  const seen = new Set<string>()
  const visit = (node: ts.Node): void => {
    if (
      (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) &&
      node.typeParameters
    ) {
      for (const tp of node.typeParameters) declaredTypeParams.add(tp.name.text)
    }
    if (ts.isTypeReferenceNode(node)) {
      let root: ts.EntityName = node.typeName
      while (ts.isQualifiedName(root)) root = root.left
      const name = root.text
      if (
        !BUILTIN_SUBRESOURCE_TYPE_NAMES.has(name) &&
        !declaredTypeParams.has(name) &&
        !seen.has(name)
      ) {
        seen.add(name)
        names.push(name)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return names
}

/**
 * Inspect an inline Express router source (`entry.expressRouter`) for a static GET subresource
 * route (`router.get(routePath, handler)`) to determine its exact JSON response shape.
 */
function inferSubresourceTypeFromExpressRouter(
  expressRouter: string | undefined,
  routePath: string,
  declarations: ReadonlyMap<string, string>,
): string | null {
  if (!expressRouter || !expressRouter.includes(routePath)) return null
  const sf = ts.createSourceFile('router.ts', expressRouter, ts.ScriptTarget.Latest, true)

  const functionsByName = new Map<string, ts.Node>()
  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) {
      functionsByName.set(stmt.name.text, stmt.body)
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name) &&
          decl.initializer &&
          (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
        ) {
          functionsByName.set(decl.name.text, decl.initializer.body)
        }
      }
    }
  }

  let handlerBody: ts.Node | null = null
  const findRoute = (node: ts.Node): void => {
    if (handlerBody) return
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'get' &&
      node.arguments.length >= 2 &&
      ts.isStringLiteral(node.arguments[0]!) &&
      node.arguments[0]!.text === routePath
    ) {
      const handlerArg = node.arguments[node.arguments.length - 1]!
      if (ts.isArrowFunction(handlerArg) || ts.isFunctionExpression(handlerArg)) {
        handlerBody = handlerArg.body
      } else if (ts.isIdentifier(handlerArg)) {
        handlerBody = functionsByName.get(handlerArg.text) ?? null
      }
      return
    }
    ts.forEachChild(node, findRoute)
  }
  findRoute(sf)
  if (!handlerBody) return null

  // Collect local `const x = await fn(...)` bindings inside the handler body.
  const localTypes = new Map<string, string>()
  const resolveExprType = (expr: ts.Expression): string | null => {
    let cur: ts.Expression = expr
    while (ts.isParenthesizedExpression(cur) || ts.isAwaitExpression(cur)) {
      cur = cur.expression
    }
    if (ts.isIdentifier(cur)) {
      return localTypes.get(cur.text) ?? null
    }
    if (ts.isCallExpression(cur) && ts.isIdentifier(cur.expression)) {
      const decl = declarations.get(cur.expression.text)
      return decl ? extractUnwrappedFunctionReturnType(decl) : null
    }
    if (ts.isConditionalExpression(cur)) {
      const left = resolveExprType(cur.whenTrue)
      const right = resolveExprType(cur.whenFalse)
      if (left && right && left === right) return left
      return null
    }
    if (ts.isNumericLiteral(cur)) return 'number'
    if (ts.isStringLiteral(cur)) return 'string'
    if (cur.kind === ts.SyntaxKind.TrueKeyword || cur.kind === ts.SyntaxKind.FalseKeyword) {
      return 'boolean'
    }
    return null
  }

  const scanLocals = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const inferred = resolveExprType(node.initializer)
      if (inferred) localTypes.set(node.name.text, inferred)
    }
    ts.forEachChild(node, scanLocals)
  }
  scanLocals(handlerBody)

  let jsonArg: ts.Expression | null = null
  const findSuccessJson = (node: ts.Node): void => {
    if (jsonArg) return
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'json' &&
      node.arguments.length >= 1
    ) {
      const target = node.expression.expression
      let isSuccess = false
      if (ts.isIdentifier(target)) {
        isSuccess = true
      } else if (
        ts.isCallExpression(target) &&
        ts.isPropertyAccessExpression(target.expression) &&
        target.expression.name.text === 'status' &&
        target.arguments.length === 1 &&
        ts.isNumericLiteral(target.arguments[0]!)
      ) {
        const code = Number(target.arguments[0]!.text)
        isSuccess = code >= 200 && code < 300
      }
      if (isSuccess) {
        jsonArg = node.arguments[0]!
        return
      }
    }
    ts.forEachChild(node, findSuccessJson)
  }
  findSuccessJson(handlerBody)
  if (!jsonArg) return null

  const expr: ts.Expression = jsonArg
  if (ts.isObjectLiteralExpression(expr) && expr.properties.length > 0) {
    const props: string[] = []
    for (const prop of expr.properties) {
      if (ts.isShorthandPropertyAssignment(prop)) {
        const propName = prop.name.text
        const inferred =
          localTypes.get(propName) ??
          (/^(?:count|total|unreadCount)$/.test(propName) ? 'number' : null)
        if (!inferred) return null
        props.push(`${propName}: ${inferred}`)
      } else if (
        ts.isPropertyAssignment(prop) &&
        (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))
      ) {
        const propName = prop.name.text
        const inferred =
          resolveExprType(prop.initializer) ??
          (/^(?:count|total|unreadCount)$/.test(propName) ? 'number' : null)
        if (!inferred) return null
        props.push(`${propName}: ${inferred}`)
      } else {
        return null
      }
    }
    return `{ ${props.join('; ')} }`
  }

  return resolveExprType(expr)
}

/**
 * Derive the typed HTTP response for a static read-only subresource route from explicit route
 * metadata (`route.responseType`), inline router inspection (`entry.expressRouter`), or matching
 * exported service function return types (`entry.declarations`). Falls back to `unknown` for
 * genuinely unknown custom suboperations so callers keep `<T = unknown>`.
 */
function resolveSubresourceResponseSpec(
  entry: RegistryEntry,
  activeRoutes: readonly Route[],
  collection: ResourceCollection,
  segment: string,
  inScopeTypeNames: ReadonlySet<string>,
  sharedContracts?: SharedContractSource,
  options?: PlanAppResourceModuleOptions,
): SubresourceResponseSpec {
  const fullPath = `${collection.base}/${segment}`
  const route = activeRoutes.find((r) => r.method.toLowerCase() === 'get' && r.path === fullPath)
  const declarations = collectDeclarationMap(entry, options)

  const finalizeType = (candidateType: string | null): SubresourceResponseSpec => {
    if (!candidateType) return { type: 'unknown', referencedTypes: [] }
    const clean = candidateType.trim()
    if (!clean || clean === 'void' || clean === 'never' || clean === 'any' || clean === 'unknown') {
      return { type: 'unknown', referencedTypes: [] }
    }
    // Resolve every custom type identifier referenced by `clean` (transitively) against
    // `inScopeTypeNames`, `sharedContracts`, and `declarations` so generated modules never emit
    // dangling unimported identifiers.
    const queue = collectReferencedCustomTypes(clean)
    const visited = new Set<string>()
    const referencedTypes: Array<{ name: string; declaration: string }> = []
    while (queue.length > 0) {
      const refName = queue.shift()!
      if (visited.has(refName) || inScopeTypeNames.has(refName)) continue
      visited.add(refName)
      if (sharedContracts?.exportedTypes.has(refName)) {
        referencedTypes.push({ name: refName, declaration: '' })
        continue
      }
      const rawDecl = declarations.get(refName)
      if (!rawDecl || !/^(?:export\s+)?(?:interface|type)\s+/.test(rawDecl)) {
        return { type: 'unknown', referencedTypes: [] }
      }
      const declText = rawDecl.replace(/^export\s+/, '').trim()
      referencedTypes.push({ name: refName, declaration: declText })
      for (const nested of collectDeclarationReferencedTypes(declText)) {
        if (nested !== refName && !visited.has(nested)) queue.push(nested)
      }
    }
    return { type: clean, referencedTypes }
  }

  // 1. Explicit route response metadata (`route.responseType`).
  if (route?.responseType && route.responseType.trim()) {
    return finalizeType(route.responseType)
  }

  // 2. Inline `expressRouter` handler inspection (`res.json(...)`).
  const fromRouter = inferSubresourceTypeFromExpressRouter(
    entry.expressRouter,
    fullPath,
    declarations,
  )
  if (fromRouter) {
    const resolved = finalizeType(fromRouter)
    if (resolved.type !== 'unknown') return resolved
  }

  // 3. Matching exported service function declarations in `entry.declarations`.
  const segPascal = pascal(segment)
  const handler = route?.handler?.trim()
  const handlerPascal = handler ? pascal(handler) : ''
  const exactCandidates = [...(handler ? [handler, `get${handlerPascal}`] : []), `get${segPascal}`]
  const collectionCandidates = [
    `all${segPascal}`,
    `list${segPascal}`,
    `popular${segPascal}`,
    `count${segPascal}`,
  ]

  let matchedReturn: string | null = null
  for (const fnName of exactCandidates) {
    const decl = declarations.get(fnName)
    if (!decl) continue
    const ret = extractUnwrappedFunctionReturnType(decl)
    if (ret) {
      matchedReturn = ret
      break
    }
  }
  if (!matchedReturn) {
    const agreed = new Set<string>()
    for (const fnName of collectionCandidates) {
      const decl = declarations.get(fnName)
      if (!decl) continue
      const ret = extractUnwrappedFunctionReturnType(decl)
      if (ret) agreed.add(ret)
    }
    if (agreed.size === 1) {
      matchedReturn = [...agreed][0]!
    }
  }

  if (matchedReturn === 'number') {
    // Express JSON count routes at `.../<collection>/count` wrap scalar counts as `{ count: number }`.
    // For other segments (e.g. `unread-count` without an inline router), stay safe with `unknown`.
    return segment === 'count'
      ? { type: '{ count: number }', referencedTypes: [] }
      : { type: 'unknown', referencedTypes: [] }
  }

  return finalizeType(matchedReturn)
}

/** Optional per-resource declaration and router overrides for `planAppResourceModule`. */
export interface PlanAppResourceModuleOptions {
  /** Extra TypeScript declaration source (e.g. from installed `dist/types.d.ts`). */
  extraDeclarationsSource?: string
  /** Whether the project's on-disk API handler explicitly configures a `metadataSchema` allowlist. */
  routerAllowsMetadata?: boolean
}

/**
 * Derive a writable request DTO declaration (`Create<TypeName>Input` or `Update<TypeName>Input`)
 * from the resource's declared TypeScript input schema and response record instead of falling back
 * to overly permissive `Partial<Resource>`.
 */
function deriveWritableInputDecl(
  inputName: string,
  kind: 'create' | 'update',
  typeName: string,
  entry: RegistryEntry,
  collection: ResourceCollection,
  record: NonNullable<RegistryEntry['responseRecord']> | null,
  options?: PlanAppResourceModuleOptions,
): string {
  const omitMetadata = !options?.routerAllowsMetadata && routerOmitsMetadata(entry.expressRouter)
  // Explicit Create*/Post*/Update* input interfaces intentionally declare caller-supplied request
  // fields (e.g. `author`, `publishedAt`, `userId`): NEVER strip fields from explicit request DTOs
  // via response-record blocklists; omit ONLY route parent params and router-omitted `metadata`.
  const explicitInputExcluded = new Set<string>([
    ...collection.parents,
    ...(omitMetadata ? ['metadata'] : []),
  ])
  // Server-injected actor/token fields omitted from entity-derived `Omit<Entity, ...>` service
  // types (such as `CreateAddressInput = Omit<Address, 'id' | 'createdAt' | 'updatedAt'>`),
  // preserving caller-writable domain fields like `author` and `publishedAt` on `CreateBookInput`.
  const omitActorExcluded = new Set<string>(SERVER_ACTOR_OR_TOKEN_FIELDS)
  if (sqlUserIdIsTargetForeignKey(entry.setupSql)) {
    omitActorExcluded.delete('userId')
  }
  const primarySqlCols = new Map(parsePrimarySqlColumns(entry.setupSql).map((c) => [c.name, c]))
  const sqlComputedForCreate =
    kind === 'create' ? extractSqlComputedColumns(entry.setupSql) : new Set<string>()
  // Entity-derived fallback DTOs (`responseRecord` fallback) also omit server-owned
  // lifecycle/actor/token fields, except `userId` when the table schema marks it as a target FK.
  const excludedFields = new Set<string>([
    ...SERVER_OWNED_RESOURCE_FIELDS,
    ...collection.parents,
    ...(omitMetadata ? ['metadata'] : []),
  ])
  if (sqlUserIdIsTargetForeignKey(entry.setupSql)) {
    excludedFields.delete('userId')
  }
  const recordFieldTypes = new Map<string, string>(
    record?.fields.map((field) => [field.name, field.type]) ?? [],
  )
  const recordFieldNames = new Set<string>(record?.fields.map((field) => field.name) ?? [])

  const declChunks = [
    ...Object.values(entry.declarations ?? {}),
    ...(options?.extraDeclarationsSource ? [options.extraDeclarationsSource] : []),
  ]
  const combinedSource = declChunks.join('\n\n')
  if (combinedSource.trim()) {
    const file = ts.createSourceFile('decls.d.ts', combinedSource, ts.ScriptTarget.Latest, true)
    const interfaces = new Map<string, ts.InterfaceDeclaration>()
    const aliases = new Map<string, ts.TypeAliasDeclaration>()
    for (const stmt of file.statements) {
      if (ts.isInterfaceDeclaration(stmt)) interfaces.set(stmt.name.text, stmt)
      if (ts.isTypeAliasDeclaration(stmt)) aliases.set(stmt.name.text, stmt)
    }

    const candidateNames = kind === 'create' ? [inputName, `Post${typeName}Input`] : [inputName]
    const matchedName = candidateNames.find((n) => interfaces.has(n) || aliases.has(n))

    const readExplicitMemberName = (
      name: ts.PropertyName,
    ): { rawName: string; renderedName: string } | null => {
      if (ts.isIdentifier(name)) {
        return { rawName: name.text, renderedName: name.text }
      }
      if (ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name)) {
        const rawName = name.text
        const renderedName = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(rawName)
          ? rawName
          : JSON.stringify(rawName)
        return { rawName, renderedName }
      }
      if (ts.isNumericLiteral(name)) {
        return { rawName: name.text, renderedName: name.text }
      }
      return null
    }

    const renderMembers = (
      list: ts.NodeArray<ts.TypeElement>,
      seen: Set<string>,
    ): string | null => {
      const parts: string[] = []
      for (const member of list) {
        if (!ts.isPropertySignature(member) || !member.type) return null
        const memberName = readExplicitMemberName(member.name)
        if (!memberName) return null
        parts.push(
          `${memberName.renderedName}${member.questionToken ? '?' : ''}: ${renderType(member.type, seen, undefined)}`,
        )
      }
      return parts.length > 0 ? `{ ${parts.join('; ')} }` : null
    }

    const renderType = (
      node: ts.TypeNode,
      seen: Set<string>,
      topLevelFieldName: string | undefined,
    ): string => {
      const kw = INPUT_TYPE_KEYWORDS.get(node.kind)
      if (kw) return kw
      if (ts.isLiteralTypeNode(node)) return node.getText(file)
      if (ts.isParenthesizedTypeNode(node)) return renderType(node.type, seen, topLevelFieldName)
      if (ts.isArrayTypeNode(node)) {
        const element = renderType(node.elementType, seen, undefined)
        return /[|&]| =>/.test(element) ? `(${element})[]` : `${element}[]`
      }
      if (ts.isUnionTypeNode(node)) {
        return [...new Set(node.types.map((part) => renderType(part, seen, undefined)))].join(' | ')
      }
      if (ts.isTypeLiteralNode(node)) return renderMembers(node.members, seen) ?? 'unknown'
      if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) {
        const refName = node.typeName.text
        const args = node.typeArguments ?? []
        if (refName === 'Array' && args.length === 1) {
          const element = renderType(args[0]!, seen, undefined)
          return /[|&]| =>/.test(element) ? `(${element})[]` : `${element}[]`
        }
        if (
          refName === 'Record' &&
          args.length === 2 &&
          args[0]!.kind === ts.SyntaxKind.StringKeyword
        ) {
          return `Record<string, ${renderType(args[1]!, seen, undefined)}>`
        }
        if (refName === 'Date' && args.length === 0) return 'string'
        if (refName === typeName && args.length === 0) return typeName
        if (args.length > 0 || seen.has(refName)) return 'unknown'
        const next = new Set(seen).add(refName)
        const alias = aliases.get(refName)
        if (alias && !alias.typeParameters) return renderType(alias.type, next, undefined)
        const iface = interfaces.get(refName)
        if (iface && !iface.typeParameters && !iface.heritageClauses) {
          return renderMembers(iface.members, next) ?? 'unknown'
        }
        // Fallback: if the referenced local enum/union alias wasn't exported into `declarations`,
        // reuse the matching self-contained field type from `responseRecord` (e.g. `ArticleStatus`).
        if (topLevelFieldName && recordFieldTypes.has(topLevelFieldName)) {
          return recordFieldTypes.get(topLevelFieldName)!
        }
      }
      return 'unknown'
    }

    const renderUtilityTypeExpr = (node: ts.TypeNode, seen: Set<string>): string | null => {
      if (ts.isParenthesizedTypeNode(node)) return renderUtilityTypeExpr(node.type, seen)
      if (ts.isIntersectionTypeNode(node)) {
        const arms: string[] = []
        for (const arm of node.types) {
          const rendered = renderUtilityTypeExpr(arm, seen)
          if (!rendered) return null
          arms.push(rendered)
        }
        return arms.length > 0 ? arms.join(' & ') : null
      }
      if (ts.isTypeLiteralNode(node)) {
        const parts: string[] = []
        for (const member of node.members) {
          if (!ts.isPropertySignature(member) || !member.type) continue
          const memberName = readExplicitMemberName(member.name)
          if (!memberName) continue
          if (explicitInputExcluded.has(memberName.rawName)) continue
          const fieldType = renderType(member.type, seen, memberName.rawName)
          parts.push(`${memberName.renderedName}${member.questionToken ? '?' : ''}: ${fieldType}`)
        }
        return parts.length > 0 ? `{ ${parts.join('; ')} }` : null
      }
      if (!ts.isTypeReferenceNode(node) || !ts.isIdentifier(node.typeName)) return null
      const refName = node.typeName.text
      const args = node.typeArguments ?? []
      if (refName === 'Omit' && args.length === 2) {
        const [baseNode, keysNode] = args
        if (!ts.isTypeReferenceNode(baseNode!) || !ts.isIdentifier(baseNode.typeName)) return null
        if (baseNode.typeName.text !== typeName) return null
        const keys = extractStringLiteralKeys(keysNode!)
        if (!keys) return null
        const merged = new Set(keys)
        for (const field of [...explicitInputExcluded, ...omitActorExcluded]) {
          if (recordFieldNames.has(field)) merged.add(field)
        }
        for (const field of sqlComputedForCreate) {
          if (recordFieldNames.has(field)) merged.add(field)
        }
        // When `setupSql` marks columns as nullable or defaulted (e.g. `@molecule/api-resource-address`
        // whose service-layer `CreateAddressInput = Omit<Address, ...>` keeps `label: string | null`
        // and `isDefaultShipping: boolean` required even though HTTP validation accepts optional
        // non-null values), project the exact HTTP-writable field optionality and non-null types.
        if (record && primarySqlCols.size > 0) {
          const keptFields = record.fields.filter((f) => !merged.has(f.name))
          const hasSqlOptionalOrNullable = keptFields.some((f) => {
            const col = primarySqlCols.get(f.name)
            return Boolean(col && (!col.notNull || col.hasDefault))
          })
          if (hasSqlOptionalOrNullable && keptFields.length > 0) {
            const parts = keptFields.map((f) => {
              const col = primarySqlCols.get(f.name)
              const isOptional =
                kind === 'update' || f.optional || Boolean(col && (!col.notNull || col.hasDefault))
              const fieldType = col && !col.notNull ? stripNullFromUnionType(f.type) : f.type
              const renderedKey = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(f.name)
                ? f.name
                : JSON.stringify(f.name)
              return `${renderedKey}${isOptional ? '?' : ''}: ${fieldType}`
            })
            return `{ ${parts.join('; ')} }`
          }
        }
        const ordered = [...merged].sort()
        return `Omit<${typeName}, ${ordered.map((k) => `'${k}'`).join(' | ')}>`
      }
      if (refName === 'Pick' && args.length === 2) {
        const [baseNode, keysNode] = args
        if (!ts.isTypeReferenceNode(baseNode!) || !ts.isIdentifier(baseNode.typeName)) return null
        const baseName = baseNode.typeName.text
        const keys = extractStringLiteralKeys(keysNode!)
        if (!keys) return null
        const writable = keys.filter((k) => !explicitInputExcluded.has(k))
        if (writable.length === 0) return null
        if (baseName === typeName) {
          return `Pick<${typeName}, ${writable.map((k) => `'${k}'`).join(' | ')}>`
        }
        if (
          kind === 'update' &&
          collection.create &&
          (baseName === `Create${typeName}Input` || baseName === `Post${typeName}Input`)
        ) {
          return `Pick<Create${typeName}Input, ${writable.map((k) => `'${k}'`).join(' | ')}>`
        }
      }
      if (refName === 'Partial' && args.length === 1) {
        const inner = args[0]!
        if (
          kind === 'update' &&
          collection.create &&
          ts.isTypeReferenceNode(inner) &&
          ts.isIdentifier(inner.typeName) &&
          (inner.typeName.text === `Create${typeName}Input` ||
            inner.typeName.text === `Post${typeName}Input`)
        ) {
          return `Partial<Create${typeName}Input>`
        }
        const renderedInner = renderUtilityTypeExpr(inner, seen)
        if (renderedInner) return `Partial<${renderedInner}>`
      }
      return null
    }

    const collectMembersFromTypeNode = (
      node: ts.TypeNode,
      seen: Set<string>,
      out: Map<string, ts.PropertySignature>,
    ): boolean => {
      if (ts.isParenthesizedTypeNode(node)) {
        return collectMembersFromTypeNode(node.type, seen, out)
      }
      if (ts.isTypeLiteralNode(node)) {
        for (const member of node.members) {
          if (!ts.isPropertySignature(member) || !member.type) continue
          const memberName = readExplicitMemberName(member.name)
          if (!memberName) continue
          out.set(memberName.rawName, member)
        }
        return true
      }
      if (ts.isIntersectionTypeNode(node)) {
        for (const arm of node.types) {
          if (!collectMembersFromTypeNode(arm, seen, out)) return false
        }
        return true
      }
      if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) {
        const refName = node.typeName.text
        const args = node.typeArguments ?? []
        if (args.length === 0) {
          return collectNamedTypeMembers(refName, seen, out)
        }
        if ((refName === 'Omit' || refName === 'Pick') && args.length === 2) {
          const baseMembers = new Map<string, ts.PropertySignature>()
          if (!collectMembersFromTypeNode(args[0]!, seen, baseMembers)) return false
          const keys = extractStringLiteralKeys(args[1]!)
          if (!keys) return false
          const keySet = new Set(keys)
          for (const [k, sig] of baseMembers) {
            if (refName === 'Omit' ? !keySet.has(k) : keySet.has(k)) out.set(k, sig)
          }
          return true
        }
        if (refName === 'Partial' && args.length === 1) {
          const baseMembers = new Map<string, ts.PropertySignature>()
          if (!collectMembersFromTypeNode(args[0]!, seen, baseMembers)) return false
          for (const [k, sig] of baseMembers) {
            const optionalSig = sig.questionToken
              ? sig
              : ts.factory.createPropertySignature(
                  sig.modifiers,
                  sig.name,
                  ts.factory.createToken(ts.SyntaxKind.QuestionToken),
                  sig.type,
                )
            out.set(k, optionalSig)
          }
          return true
        }
        if (refName === 'Required' && args.length === 1) {
          const baseMembers = new Map<string, ts.PropertySignature>()
          if (!collectMembersFromTypeNode(args[0]!, seen, baseMembers)) return false
          for (const [k, sig] of baseMembers) {
            const requiredSig = sig.questionToken
              ? ts.factory.createPropertySignature(sig.modifiers, sig.name, undefined, sig.type)
              : sig
            out.set(k, requiredSig)
          }
          return true
        }
        if (refName === 'Readonly' && args.length === 1) {
          return collectMembersFromTypeNode(args[0]!, seen, out)
        }
      }
      return false
    }

    const collectNamedTypeMembers = (
      name: string,
      seen: Set<string>,
      out: Map<string, ts.PropertySignature>,
    ): boolean => {
      if (seen.has(name)) return true
      const nextSeen = new Set(seen).add(name)
      const baseIface = interfaces.get(name)
      if (baseIface && !baseIface.typeParameters) {
        const members = collectExplicitInterfaceMembers(baseIface, nextSeen)
        if (!members) return false
        for (const member of members) {
          const memberName = readExplicitMemberName(member.name)
          if (memberName) out.set(memberName.rawName, member)
        }
        return true
      }
      const baseAlias = aliases.get(name)
      if (baseAlias && !baseAlias.typeParameters) {
        return collectMembersFromTypeNode(baseAlias.type, nextSeen, out)
      }
      return false
    }

    const collectExplicitInterfaceMembers = (
      iface: ts.InterfaceDeclaration,
      seen: Set<string>,
    ): ts.PropertySignature[] | null => {
      if (iface.typeParameters) return null
      const merged = new Map<string, ts.PropertySignature>()
      if (iface.heritageClauses) {
        for (const clause of iface.heritageClauses) {
          if (clause.token !== ts.SyntaxKind.ExtendsKeyword) return null
          for (const typeExpr of clause.types) {
            if (!ts.isIdentifier(typeExpr.expression)) return null
            const baseName = typeExpr.expression.text
            const typeArgs = typeExpr.typeArguments ?? []
            if (typeArgs.length === 0) {
              if (!collectNamedTypeMembers(baseName, seen, merged)) return null
              continue
            }
            if ((baseName === 'Omit' || baseName === 'Pick') && typeArgs.length === 2) {
              const baseMembers = new Map<string, ts.PropertySignature>()
              if (!collectMembersFromTypeNode(typeArgs[0]!, seen, baseMembers)) return null
              const keys = extractStringLiteralKeys(typeArgs[1]!)
              if (!keys) return null
              const keySet = new Set(keys)
              for (const [k, sig] of baseMembers) {
                if (baseName === 'Omit' ? !keySet.has(k) : keySet.has(k)) merged.set(k, sig)
              }
              continue
            }
            if (baseName === 'Partial' && typeArgs.length === 1) {
              const baseMembers = new Map<string, ts.PropertySignature>()
              if (!collectMembersFromTypeNode(typeArgs[0]!, seen, baseMembers)) return null
              for (const [k, sig] of baseMembers) {
                const optionalSig = sig.questionToken
                  ? sig
                  : ts.factory.createPropertySignature(
                      sig.modifiers,
                      sig.name,
                      ts.factory.createToken(ts.SyntaxKind.QuestionToken),
                      sig.type,
                    )
                merged.set(k, optionalSig)
              }
              continue
            }
            if (baseName === 'Required' && typeArgs.length === 1) {
              const baseMembers = new Map<string, ts.PropertySignature>()
              if (!collectMembersFromTypeNode(typeArgs[0]!, seen, baseMembers)) return null
              for (const [k, sig] of baseMembers) {
                const requiredSig = sig.questionToken
                  ? ts.factory.createPropertySignature(sig.modifiers, sig.name, undefined, sig.type)
                  : sig
                merged.set(k, requiredSig)
              }
              continue
            }
            if (baseName === 'Readonly' && typeArgs.length === 1) {
              if (!collectMembersFromTypeNode(typeArgs[0]!, seen, merged)) return null
              continue
            }
            return null
          }
        }
      }
      for (const member of iface.members) {
        if (!ts.isPropertySignature(member) || !member.type) continue
        const memberName = readExplicitMemberName(member.name)
        if (!memberName) continue
        merged.set(memberName.rawName, member)
      }
      return [...merged.values()]
    }

    if (matchedName) {
      const ifaceDecl = interfaces.get(matchedName)
      if (ifaceDecl && !ifaceDecl.typeParameters) {
        const members = collectExplicitInterfaceMembers(ifaceDecl, new Set([matchedName]))
        if (members) {
          const renderedFields: string[] = []
          for (const member of members) {
            if (!member.type) continue
            const memberName = readExplicitMemberName(member.name)
            if (!memberName) continue
            if (explicitInputExcluded.has(memberName.rawName)) continue
            const fieldType = renderType(member.type, new Set([matchedName]), memberName.rawName)
            renderedFields.push(
              `  ${memberName.renderedName}${member.questionToken ? '?' : ''}: ${fieldType}`,
            )
          }
          if (renderedFields.length > 0) {
            return `export interface ${inputName} {\n${renderedFields.join('\n')}\n}`
          }
        }
      }

      const aliasDecl = aliases.get(matchedName)
      if (aliasDecl && !aliasDecl.typeParameters) {
        if (ts.isTypeLiteralNode(aliasDecl.type)) {
          const renderedFields: string[] = []
          for (const member of aliasDecl.type.members) {
            if (!ts.isPropertySignature(member) || !member.type) continue
            const memberName = readExplicitMemberName(member.name)
            if (!memberName) continue
            if (explicitInputExcluded.has(memberName.rawName)) continue
            const fieldType = renderType(member.type, new Set([matchedName]), memberName.rawName)
            renderedFields.push(
              `  ${memberName.renderedName}${member.questionToken ? '?' : ''}: ${fieldType}`,
            )
          }
          if (renderedFields.length > 0) {
            return `export interface ${inputName} {\n${renderedFields.join('\n')}\n}`
          }
        }
        const utilityExpr = renderUtilityTypeExpr(aliasDecl.type, new Set([matchedName]))
        if (utilityExpr) return `export type ${inputName} = ${utilityExpr}`
        const resolvedAliasMembers = new Map<string, ts.PropertySignature>()
        if (
          collectMembersFromTypeNode(aliasDecl.type, new Set([matchedName]), resolvedAliasMembers)
        ) {
          const renderedFields: string[] = []
          for (const member of resolvedAliasMembers.values()) {
            if (!member.type) continue
            const memberName = readExplicitMemberName(member.name)
            if (!memberName) continue
            if (explicitInputExcluded.has(memberName.rawName)) continue
            const fieldType = renderType(member.type, new Set([matchedName]), memberName.rawName)
            renderedFields.push(
              `  ${memberName.renderedName}${member.questionToken ? '?' : ''}: ${fieldType}`,
            )
          }
          if (renderedFields.length > 0) {
            return `export interface ${inputName} {\n${renderedFields.join('\n')}\n}`
          }
        }
      }
    }
  }

  // Fallback when no explicit Create*/Update* declaration exists in the registry or installed `.d.ts`:
  // derive writable fields from `responseRecord` by omitting server-owned / route-owned / computed
  // keys, and for `create`, require non-default `NOT NULL` writable columns plus required child
  // line-item collections from `setupSql`.
  if (record) {
    const sqlComputed =
      kind === 'create' ? extractSqlComputedColumns(entry.setupSql) : new Set<string>()
    const omittedKeys = record.fields
      .map((field) => field.name)
      .filter(
        (name) =>
          excludedFields.has(name) ||
          sqlComputed.has(name) ||
          name === 'slug' ||
          name === collection.param,
      )
    const omittedSet = new Set(omittedKeys)
    if (kind === 'create') {
      const sqlRequired = extractSqlRequiredColumns(entry.setupSql)
      const requiredChildCollections = extractRequiredChildCollectionFields(entry.setupSql, record)
      const childCollectionNames = new Set(requiredChildCollections.map((c) => c.name))
      const requiredKeys = record.fields
        .map((field) => field.name)
        .filter(
          (name) =>
            !omittedSet.has(name) && !childCollectionNames.has(name) && sqlRequired.has(name),
        )
      const requiredParts: string[] = []
      if (requiredKeys.length > 0) {
        const reqUnion = requiredKeys.map((key) => `'${key}'`).join(' | ')
        requiredParts.push(`Pick<${typeName}, ${reqUnion}>`)
      }
      if (requiredChildCollections.length > 0) {
        const childProps = requiredChildCollections.map((child) =>
          child.elementHasId
            ? `${child.name}: Omit<${typeName}['${child.name}'][number], 'id'>[]`
            : `${child.name}: ${typeName}['${child.name}']`,
        )
        requiredParts.push(`{ ${childProps.join('; ')} }`)
      }
      if (requiredParts.length > 0) {
        const remainingOmitted = [
          ...new Set([...omittedKeys, ...requiredKeys, ...childCollectionNames]),
        ]
        if (remainingOmitted.length < record.fields.length) {
          const optUnion = remainingOmitted.map((key) => `'${key}'`).join(' | ')
          return `export type ${inputName} = ${requiredParts.join(' & ')} & Partial<Omit<${typeName}, ${optUnion}>>`
        }
        return `export type ${inputName} = ${requiredParts.join(' & ')}`
      }
    }
    if (omittedKeys.length > 0 && omittedKeys.length < record.fields.length) {
      const union = omittedKeys.map((key) => `'${key}'`).join(' | ')
      return `export type ${inputName} = Partial<Omit<${typeName}, ${union}>>`
    }
    return `export type ${inputName} = Partial<${typeName}>`
  }

  // Open record fallback (no responseRecord in registry): still prevent passing server-owned `id`.
  return `export type ${inputName} = { id?: never; [field: string]: unknown }`
}

/**
 * Whether a package's declared `Create*Input` / `Update*Input` type is an entity-derived
 * service-layer `Omit<Entity, ...>` (or `Partial<Omit<Entity, ...>>`) whose HTTP schema differs
 * from the service type (omitting server-injected actor fields like `userId`, or making
 * SQL-nullable / SQL-defaulted columns optional and non-null). When true, shared-contract
 * re-exports from `@molecule/*` must not be reused verbatim; emit the HTTP-projected DTO instead.
 */
function serviceInputRequiresHttpProjection(
  inputName: string,
  kind: 'create' | 'update',
  typeName: string,
  entry: RegistryEntry,
  collection: ResourceCollection,
  record: NonNullable<RegistryEntry['responseRecord']> | null,
  options?: PlanAppResourceModuleOptions,
): boolean {
  if (!record) return false
  const declChunks = [
    ...Object.values(entry.declarations ?? {}),
    ...(options?.extraDeclarationsSource ? [options.extraDeclarationsSource] : []),
  ]
  const combinedSource = declChunks.join('\n\n')
  if (!combinedSource.trim()) return false
  const file = ts.createSourceFile('decls.d.ts', combinedSource, ts.ScriptTarget.Latest, true)
  const candidateNames = new Set(
    kind === 'create' ? [inputName, `Post${typeName}Input`] : [inputName],
  )
  let aliasType: ts.TypeNode | undefined
  for (const stmt of file.statements) {
    if (
      ts.isTypeAliasDeclaration(stmt) &&
      !stmt.typeParameters &&
      candidateNames.has(stmt.name.text)
    ) {
      aliasType = stmt.type
      break
    }
  }
  if (!aliasType) return false
  let cur: ts.TypeNode = aliasType
  while (ts.isParenthesizedTypeNode(cur)) cur = cur.type
  if (
    kind === 'update' &&
    ts.isTypeReferenceNode(cur) &&
    ts.isIdentifier(cur.typeName) &&
    cur.typeName.text === 'Partial' &&
    cur.typeArguments?.length === 1
  ) {
    cur = cur.typeArguments[0]!
    while (ts.isParenthesizedTypeNode(cur)) cur = cur.type
  }
  if (
    !ts.isTypeReferenceNode(cur) ||
    !ts.isIdentifier(cur.typeName) ||
    cur.typeName.text !== 'Omit' ||
    cur.typeArguments?.length !== 2
  ) {
    return false
  }
  const [baseNode, keysNode] = cur.typeArguments
  if (!ts.isTypeReferenceNode(baseNode!) || !ts.isIdentifier(baseNode.typeName)) return false
  if (baseNode.typeName.text !== typeName) return false
  const extractKeys = (node: ts.TypeNode): string[] | null => {
    if (ts.isParenthesizedTypeNode(node)) return extractKeys(node.type)
    if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return [node.literal.text]
    if (ts.isUnionTypeNode(node)) {
      const out: string[] = []
      for (const part of node.types) {
        const sub = extractKeys(part)
        if (!sub) return null
        out.push(...sub)
      }
      return out
    }
    return null
  }
  const keys = extractKeys(keysNode!)
  if (!keys) return false
  const omitted = new Set(keys)
  const omitMetadata = !options?.routerAllowsMetadata && routerOmitsMetadata(entry.expressRouter)
  const extraOmitted = new Set<string>([
    ...collection.parents,
    ...(omitMetadata ? ['metadata'] : []),
    ...SERVER_ACTOR_OR_TOKEN_FIELDS,
    ...(kind === 'create' ? extractSqlComputedColumns(entry.setupSql) : []),
  ])
  if (sqlUserIdIsTargetForeignKey(entry.setupSql)) extraOmitted.delete('userId')
  const recordFieldNames = new Set(record.fields.map((f) => f.name))
  for (const field of extraOmitted) {
    if (recordFieldNames.has(field) && !omitted.has(field)) return true
  }
  const primarySqlCols = new Map(parsePrimarySqlColumns(entry.setupSql).map((c) => [c.name, c]))
  if (primarySqlCols.size === 0) return false
  return record.fields.some((f) => {
    if (omitted.has(f.name) || extraOmitted.has(f.name)) return false
    const col = primarySqlCols.get(f.name)
    return Boolean(col && (!col.notNull || col.hasDefault))
  })
}

/**
 * Plan the app module for one resource package.
 *
 * @param resource - The resource package's name.
 * @param entry - Its registry entry.
 * @param factory - The app package's factory declaration.
 * @param factoryPackage - The app package that exports the factory.
 * @param workspace - The app workspace, relative to the project root (`app`, or `` for a
 *   single-package project).
 * @param auth - Whether that workspace declares the auth client.
 * @param enabledFeatures - Optional features enabled in the project.
 * @param sharedContracts - Optional shared API contracts (`src/types/api.d.ts`) to reuse instead
 *   of duplicating the record interface locally.
 * @param sharedRuntimeImport - Optional relative specifier to the shared `_runtime.js` helper
 *   so per-resource files avoid duplicating viewer/session/pagination boilerplate.
 * @returns The module, or null when the resource is not a plain collection.
 */
export function planAppResourceModule(
  resource: string,
  entry: RegistryEntry,
  factory: ResourceModuleFactory,
  factoryPackage: string,
  workspace: string,
  auth = false,
  enabledFeatures?: ReadonlySet<string>,
  sharedContracts?: SharedContractSource,
  sharedRuntimeImport?: string,
  options?: PlanAppResourceModuleOptions,
): AppResourceModule | null {
  const activeRoutes = (entry.routes ?? []).filter(
    (route) => !route.optional || !enabledFeatures || enabledFeatures.has(route.optional),
  )
  const collection = resourceCollection(activeRoutes)
  if (!collection) return null
  const name = collection.base.split('/').at(-1) ?? ''
  const short = entry.shortName ?? resource.replace(/^@molecule\/api-resource-/, '')
  if (!SEGMENT.test(name) || !SEGMENT.test(short)) return null
  const exportName = camel(name)
  // The record is named after what the collection holds: `/services` holds a Service even when
  // the package that serves it is named for something larger.
  const typeName = pascal(singular(name))
  // The record the package DECLARES its API returns, carried by the registry. Never the stored
  // row: a row says `tagList: string` where the API answers `string[]`, and an app typed from it
  // is typed wrong. With no declared record the type is open, which contradicts nothing.
  const record = entry.responseRecord?.name === typeName ? entry.responseRecord : null
  const idField =
    record && record.fields.some((field) => field.name === collection.param)
      ? collection.param
      : 'id'
  const path = [workspace, factory.directory, `${name}.ts`].filter(Boolean).join('/')
  const operations = [
    'list',
    ...(collection.detail ? ['detail'] : []),
    ...collection.subresources.map((sub) => `subresource(${sub})`),
    ...(collection.create ? ['create'] : []),
    ...(collection.update ? ['update'] : []),
    ...(collection.remove ? ['remove'] : []),
    ...collection.toggles.map((action) => `toggle(${idField}, '${action}', on)`),
  ]
  const itemPath = `${collection.itemBase}/:${collection.param}`
  const usedParentArgs = new Set<string>()
  const parentArgs = collection.parents.map((key) => {
    let candidate = camel(key)
    if (RESERVED_PARENT_ARGS.has(candidate)) candidate = `parent${pascal(key)}`
    let unique = candidate
    let n = 2
    while (usedParentArgs.has(unique)) unique = `${candidate}${n++}`
    usedParentArgs.add(unique)
    return unique
  })
  const renderPath = (template: string, suffix = ''): string => {
    const rendered = template.replace(/:([A-Za-z_$][\w$]*)/g, (_m, key: string) => {
      const idx = collection.parents.indexOf(key)
      const argName = idx >= 0 ? parentArgs[idx]! : camel(key)
      return `\${encodeURIComponent(${argName}${suffix})}`
    })
    return rendered.includes('${') ? `\`${rendered}\`` : `'${rendered}'`
  }
  const httpNames = [factory.http.client, factory.http.readList, factory.http.readOne].sort(
    (a, b) => a.toLowerCase().localeCompare(b.toLowerCase()),
  )
  const fields = record
    ? record.fields
        .map((field) => `  ${field.name}${field.optional ? '?' : ''}: ${field.type}`)
        .join('\n')
    : '  id: string\n  [field: string]: unknown'
  const reuseContractType = Boolean(sharedContracts?.exportedTypes.has(typeName))
  const reusePaginatedType = Boolean(
    reuseContractType && sharedContracts?.exportedTypes.has('PaginatedResponse'),
  )
  const createInputName = `Create${typeName}Input`
  const updateInputName = `Update${typeName}Input`
  const projectSharedCreateInput = Boolean(
    collection.create &&
    sharedContracts?.packageReexportedTypes?.has(createInputName) &&
    serviceInputRequiresHttpProjection(
      createInputName,
      'create',
      typeName,
      entry,
      collection,
      record,
      options,
    ),
  )
  const projectSharedUpdateInput = Boolean(
    collection.update !== null &&
    sharedContracts?.packageReexportedTypes?.has(updateInputName) &&
    serviceInputRequiresHttpProjection(
      updateInputName,
      'update',
      typeName,
      entry,
      collection,
      record,
      options,
    ),
  )
  const reuseCreateInputType = Boolean(
    collection.create &&
    !projectSharedCreateInput &&
    sharedContracts?.exportedTypes.has(createInputName),
  )
  const reuseUpdateInputType = Boolean(
    collection.update !== null &&
    !projectSharedUpdateInput &&
    sharedContracts?.exportedTypes.has(updateInputName),
  )
  const listHook = `use${pascal(name)}${pascal(name) === typeName ? 'Collection' : ''}`
  const pageHook = `use${pascal(name)}Page`
  const detailHook = `use${typeName}`
  const usedHookNames = new Set<string>([
    listHook,
    pageHook,
    ...(collection.detail ? [detailHook] : []),
  ])
  const subresourceInScopeTypes = new Set<string>([
    typeName,
    ...(reusePaginatedType ? ['PaginatedResponse'] : []),
  ])
  const subresourceHooks = collection.subresources.map((segment) => {
    let hookName = `use${typeName}${pascal(segment)}`
    while (usedHookNames.has(hookName)) hookName += 'Query'
    usedHookNames.add(hookName)
    const response = resolveSubresourceResponseSpec(
      entry,
      activeRoutes,
      collection,
      segment,
      subresourceInScopeTypes,
      sharedContracts,
      options,
    )
    return { segment, name: hookName, response }
  })
  const subresourceSharedTypes: string[] = []
  const subresourceLocalTypeDecls: Array<{ name: string; declaration: string }> = []
  const seenSubresourceTypeNames = new Set<string>()
  for (const sub of subresourceHooks) {
    for (const ref of sub.response.referencedTypes) {
      if (seenSubresourceTypeNames.has(ref.name)) continue
      seenSubresourceTypeNames.add(ref.name)
      if (sharedContracts?.exportedTypes.has(ref.name)) {
        subresourceSharedTypes.push(ref.name)
      } else if (ref.declaration) {
        subresourceLocalTypeDecls.push(ref)
      }
    }
  }
  const pageType = reusePaginatedType
    ? `PaginatedResponse<${typeName}>`
    : `{ data: ${typeName}[]; total: number; limit: number; offset: number }`
  const parentHookArgs = parentArgs.map((arg) => ({
    name: arg,
    type: 'IdParam',
  }))
  const parentGuards = parentArgs.map((arg) => `!${arg}Value`)
  const resourceCall = `${exportName}(${['viewerValue', ...parentArgs.map((arg) => `${arg}Value`)].join(', ')})`
  const useSharedRuntime = Boolean(sharedRuntimeImport && factory.queryHook)
  const hooks = resourceHooks(
    factory,
    [
      {
        name: listHook,
        args: [...parentHookArgs, { name: 'params', type: 'QueryParams', default: '{}' }],
        result: `${typeName}[]`,
        read: `${['viewerValue === null', ...parentGuards, 'paramsValue === null'].join(' || ')} ? null : ${resourceCall}.list(viewerValue, paramsValue)`,
      },
      {
        name: pageHook,
        args: [...parentHookArgs, { name: 'params', type: 'QueryParams', default: '{}' }],
        result: pageType,
        read: useSharedRuntime
          ? `${['viewerValue === null', ...parentGuards, 'paramsValue === null'].join(' || ')} ? null : ${resourceCall}.listPage(viewerValue, paramsValue, (r) => readPage<${typeName}>(r, ${factory.http.readList}), undefined, (p, id) => dropRow(p, id, '${idField}'))`
          : `${['viewerValue === null', ...parentGuards, 'paramsValue === null'].join(' || ')} ? null : ${resourceCall}.listPage(viewerValue, paramsValue, readPage, undefined, dropRow)`,
      },
      ...(collection.detail
        ? [
            {
              name: detailHook,
              args: [...parentHookArgs, { name: 'id', type: 'string | number | null | undefined' }],
              result: `${typeName} | null`,
              read: `${['viewerValue === null', ...parentGuards].join(' || ')} ? null : ${resourceCall}.detail(viewerValue, idValue == null ? null : String(idValue))`,
            },
          ]
        : []),
      ...subresourceHooks.map(({ segment, name: subHook, response }) => {
        const isTyped = response.type !== 'unknown'
        const resultType = isTyped ? response.type : 'T'
        return {
          name: subHook,
          ...(isTyped ? {} : { generics: '<T = unknown>' }),
          args: [...parentHookArgs, { name: 'params', type: 'QueryParams', default: '{}' }],
          result: resultType,
          read: `${['viewerValue === null', ...parentGuards, 'paramsValue === null'].join(' || ')} ? null : ${resourceCall}.listPage<${resultType}>(viewerValue, paramsValue, (r) => r.data as ${resultType}, ${renderPath(`${collection.base}/${segment}`, 'Value')})`,
        }
      }),
    ],
    false,
    new Set([typeName, createInputName, updateInputName, ...seenSubresourceTypeNames]),
  )
  const hasCustomInputTypes = collection.create || collection.update !== null
  const createGenericType = collection.create ? createInputName : `Partial<${typeName}>`
  const updateGenericType = collection.update !== null ? updateInputName : `Partial<${typeName}>`
  const namedWrites = resourceWrites({
    resource: exportName,
    type: typeName,
    parents: parentArgs,
    create: collection.create,
    createType: collection.create ? createInputName : undefined,
    update: collection.update !== null,
    updateType: collection.update !== null ? updateInputName : undefined,
    remove: collection.remove,
    toggles: collection.toggles.map((action) => ({ action })),
  })
  const clientRoutes: ResourceClientRoute[] = []
  const route = (path: string, methods: string, exportName: string | undefined): void => {
    if (exportName) clientRoutes.push({ path, methods, exportName })
  }
  if (hooks.source) {
    route(collection.base, 'GET', listHook)
    route(collection.base, 'GET', pageHook)
    if (collection.detail) route(itemPath, 'GET', detailHook)
    for (const sub of subresourceHooks) route(`${collection.base}/${sub.segment}`, 'GET', sub.name)
  }
  const { calls } = namedWrites
  route(collection.base, 'POST', calls.create)
  if (collection.update) route(itemPath, collection.update.toUpperCase(), calls.update)
  route(itemPath, 'DELETE', calls.remove)
  for (const [action, name] of calls.toggles) route(`${itemPath}/${action}`, 'POST/DELETE', name)

  const session = useSharedRuntime
    ? {
        source: '',
        imports: [] as [string, string[]][],
        http: `() => resourceHttp(viewer, ${factory.http.client})`,
      }
    : resourceViewer(factory, auth, !!hooks.source, false, !!namedWrites.source)
  const frameworkImports = new Map<string, string[]>()
  const addImport = (from: string, names: string[]): void => {
    frameworkImports.set(from, [...new Set([...(frameworkImports.get(from) ?? []), ...names])])
  }
  if (hooks.storePackage) addImport(hooks.storePackage, ['derived', 'type Readable', 'readable'])
  if (hooks.wrap) addImport(hooks.wrap.package, [hooks.wrap.name])
  if (collection.itemBase !== collection.base && !useSharedRuntime)
    addImport('@molecule/app-query', ['type ResourceHttp'])
  if (useSharedRuntime && sharedRuntimeImport) {
    const runtimeImports = ['resourceHttp', 'scopeResource']
    if (collection.itemBase !== collection.base) runtimeImports.push('shallowHttp')
    if (hooks.source) runtimeImports.push('dropRow', 'readPage', 'useResourceViewer')
    if (namedWrites.source) runtimeImports.push('getWriteViewer')
    addImport(sharedRuntimeImport, runtimeImports.sort())
  }
  const omitMetadata = !options?.routerAllowsMetadata && routerOmitsMetadata(entry.expressRouter)
  const stripSharedCreateMetadata = Boolean(
    reuseCreateInputType &&
    omitMetadata &&
    sharedContracts?.stripUnconstrainedMetadataTypes?.has(createInputName),
  )
  const stripSharedUpdateMetadata = Boolean(
    reuseUpdateInputType &&
    omitMetadata &&
    sharedContracts?.stripUnconstrainedMetadataTypes?.has(updateInputName),
  )
  if (sharedContracts) {
    const sharedTypeImports: string[] = []
    if (reuseContractType) sharedTypeImports.push(`type ${typeName}`)
    if (reuseCreateInputType) {
      sharedTypeImports.push(
        stripSharedCreateMetadata
          ? `type ${createInputName} as Shared${createInputName}`
          : `type ${createInputName}`,
      )
    }
    if (reuseUpdateInputType) {
      sharedTypeImports.push(
        stripSharedUpdateMetadata
          ? `type ${updateInputName} as Shared${updateInputName}`
          : `type ${updateInputName}`,
      )
    }
    if (reusePaginatedType) sharedTypeImports.push('type PaginatedResponse')
    for (const subTypeName of subresourceSharedTypes) {
      if (!sharedTypeImports.includes(`type ${subTypeName}`)) {
        sharedTypeImports.push(`type ${subTypeName}`)
      }
    }
    if (sharedTypeImports.length > 0) addImport(sharedContracts.importPath, sharedTypeImports)
  }
  for (const [from, names] of session.imports) addImport(from, names)
  const observerImports = [...frameworkImports]
    .map(([from, names]) =>
      names.every((name) => name.startsWith('type '))
        ? `import type { ${names.map((name) => name.slice(5)).join(', ')} } from '${from}'`
        : `import { ${names.join(', ')} } from '${from}'`,
    )
    .join('\n')
  const factoryNames = [factory.factory, ...hooks.values].sort()
  const reExportedSharedTypes = [
    ...(reuseContractType ? [typeName] : []),
    ...(reuseCreateInputType && !stripSharedCreateMetadata ? [createInputName] : []),
    ...(reuseUpdateInputType && !stripSharedUpdateMetadata ? [updateInputName] : []),
    ...subresourceSharedTypes.filter(
      (subName) =>
        subName !== typeName && subName !== createInputName && subName !== updateInputName,
    ),
  ]
  const localTypeDecls: string[] = []
  if (reExportedSharedTypes.length > 0) {
    localTypeDecls.push(`export type { ${reExportedSharedTypes.join(', ')} }`)
  }
  if (!reuseContractType) {
    localTypeDecls.push(`export interface ${typeName} {\n${fields}\n}`)
  }
  for (const { declaration } of subresourceLocalTypeDecls) {
    localTypeDecls.push(`export ${declaration}`)
  }
  if (collection.create) {
    if (stripSharedCreateMetadata) {
      localTypeDecls.push(
        `export type ${createInputName} = Omit<Shared${createInputName}, 'metadata'>`,
      )
    } else if (!reuseCreateInputType) {
      localTypeDecls.push(
        deriveWritableInputDecl(
          createInputName,
          'create',
          typeName,
          entry,
          collection,
          record,
          options,
        ),
      )
    }
  }
  if (collection.update !== null) {
    if (stripSharedUpdateMetadata) {
      localTypeDecls.push(
        `export type ${updateInputName} = Omit<Shared${updateInputName}, 'metadata'>`,
      )
    } else if (!reuseUpdateInputType) {
      localTypeDecls.push(
        deriveWritableInputDecl(
          updateInputName,
          'update',
          typeName,
          entry,
          collection,
          record,
          options,
        ),
      )
    }
  }
  if (hooks.source) {
    localTypeDecls.push('export type QueryParams = Record<string, unknown> | null')
    if (parentArgs.length > 0) localTypeDecls.push('type IdParam = string | null | undefined')
  }
  const typeDeclaration = localTypeDecls.join('\n')
  const pageHelpers =
    hooks.source && !useSharedRuntime
      ? `const readPage = (r: { data: unknown }): ${pageType} => {
  const b = r.data as Partial<${pageType}> | ${typeName}[]
  const data = Array.isArray(b) ? b : Array.isArray(b?.data) ? b.data : ${factory.http.readList}<${typeName}>(r)
  const n = !Array.isArray(b) ? b : undefined
  return { data, total: typeof n?.total === 'number' ? n.total : data.length, limit: typeof n?.limit === 'number' ? n.limit : data.length, offset: typeof n?.offset === 'number' ? n.offset : 0 }
}
const dropRow = (p: ${pageType}, id: string): ${pageType} => {
  const data = p.data.filter((row) => String(row.${idField}) !== id)
  return { ...p, data, total: Math.max(0, p.total - (p.data.length - data.length)) }
}`
      : ''
  const scopeParams = [
    useSharedRuntime || auth ? 'viewer' : '_viewer',
    ...parentArgs.map((arg) => `${arg}: string`),
  ].join(', ')
  const resourceNameExpr =
    parentArgs.length > 0
      ? `\`${name}:${parentArgs.map((arg) => `\${encodeURIComponent(${arg})}`).join(':')}\``
      : `'${name}'`
  const collectionPathExpr = renderPath(collection.base)
  const factoryTypeArgs = hasCustomInputTypes
    ? `<${typeName}, ${createGenericType}, ${updateGenericType}>`
    : `<${typeName}>`
  const shallowClientExpr = auth
    ? useSharedRuntime
      ? `resourceHttp(viewer, ${factory.http.client})`
      : 'resourceHttp(viewer)'
    : `${factory.http.client}()`
  const resourceBody =
    collection.itemBase !== collection.base
      ? useSharedRuntime
        ? `{
  const base = ${collectionPathExpr}
  return ${factory.factory}${factoryTypeArgs}({
    name: ${resourceNameExpr},
    path: base,${idField === 'id' ? '' : `\n    id: '${idField}',`}${
      collection.update === 'patch' ? `\n    updateMethod: 'patch',` : ''
    }
    http: () => shallowHttp(base, '${collection.itemBase}', ${session.http}),
    readList: (r) => ${factory.http.readList}<${typeName}>(r),
    readOne: (r) => ${factory.http.readOne}<${typeName}>(r),
  })
}`
        : `{
  const base = ${collectionPathExpr}
  const toItem = (p: string) => (p.startsWith(\`\${base}/\`) ? \`${collection.itemBase}/\${p.slice(base.length + 1)}\` : p)
  return ${factory.factory}${factoryTypeArgs}({
    name: ${resourceNameExpr},
    path: base,${idField === 'id' ? '' : `\n    id: '${idField}',`}${
      collection.update === 'patch' ? `\n    updateMethod: 'patch',` : ''
    }
    http: () => {
      const c: ResourceHttp = ${shallowClientExpr}
      return {
        get: (p, o) => c.get(o?.params === undefined ? toItem(p) : p, o),
        post: (p, b) => c.post(p === base ? p : toItem(p), b),
        put: (p, b) => c.put(toItem(p), b),
        patch: (p, b) => c.patch(toItem(p), b),
        delete: (p) => c.delete(toItem(p)),
      }
    },
    readList: (r) => ${factory.http.readList}<${typeName}>(r),
    readOne: (r) => ${factory.http.readOne}<${typeName}>(r),
  })
}`
      : `${factory.factory}${factoryTypeArgs}({
  name: ${resourceNameExpr},
  path: ${collectionPathExpr},${idField === 'id' ? '' : `\n  id: '${idField}',`}${
    collection.update === 'patch' ? `\n  updateMethod: 'patch',` : ''
  }
  http: ${session.http},
  readList: (r) => ${factory.http.readList}<${typeName}>(r),
  readOne: (r) => ${factory.http.readOne}<${typeName}>(r),
})`
  const inlineRuntimeBlocks = [session.source, useSharedRuntime ? '' : scopedResources]
    .filter(Boolean)
    .join('\n\n')
  const source = `/**
 * ${typeName} query client. Generated by mlcl for ${resource} (supported client).${namedWrites.names.length ? ` Writes: ${namedWrites.names.map((n) => `\`${n}\``).join(', ')}.` : ''}
 * ${useSharedRuntime ? 'Reads and writes use the shared resource runtime.' : auth ? 'Reads and writes use the active auth session; reads pause until auth settles.' : 'Reads and writes share the public cache.'}
 */
import { ${httpNames.join(', ')} } from '${factory.http.package}'
import { ${factoryNames.join(', ')} } from '${factoryPackage}'
${observerImports}

${typeDeclaration}
${inlineRuntimeBlocks ? `\n${inlineRuntimeBlocks}\n` : ''}
const ${exportName} = scopeResource((${scopeParams}) => ${resourceBody})
${pageHelpers ? `\n${pageHelpers}\n` : ''}
${hooks.source}

${namedWrites.source}
`
  return {
    resource,
    workspace,
    path,
    exportName,
    typeName,
    operations,
    routes: clientRoutes,
    source: sortImportStatements(source, path),
  }
}

/**
 * Every app module a project's declarations call for.
 *
 * @param registry - The registry whose metadata describes the packages.
 * @param declared - The project's declared packages with their workspaces.
 * @returns The modules, in resource-name order; empty when no app workspace declares a factory
 *   together with its HTTP package.
 */
export function planAppResourceModules(
  registry: Registry,
  declared: readonly DeclaredPackage[],
  sharedContracts?: SharedContractSource,
  sharedRuntimeImport?: string,
  optionsByResource?: ReadonlyMap<string, PlanAppResourceModuleOptions>,
): AppResourceModule[] {
  for (const declaration of declared) {
    const factory = registry.packages[declaration.name]?.decisionGuide?.resourceModules
    if (!factory) continue
    const beside = (name: string): boolean =>
      declared.some((item) => item.name === name && item.workspace === declaration.workspace)
    if (!beside(factory.http.package)) continue
    const declaredNames = declared.map((item) => item.name)
    const enabledFeatures = new Set<string>([
      ...selectOptionalFeatures(declaredNames),
      ...declaredNames.flatMap((name) => {
        const f = registry.packages[name]?.optionalFeature
        return typeof f === 'string' && f ? [f] : []
      }),
    ])
    return declared
      .filter((item) => registry.packages[item.name]?.type === 'resource')
      .map((item) => item.name)
      .filter((name, index, all) => all.indexOf(name) === index)
      .sort()
      .flatMap((name) => {
        const module = planAppResourceModule(
          name,
          registry.packages[name],
          factory,
          declaration.name,
          declaration.workspace,
          beside(RESOURCE_AUTH_PACKAGE),
          enabledFeatures,
          sharedContracts,
          sharedRuntimeImport,
          optionsByResource?.get(name),
        )
        return module ? [module] : []
      })
  }
  return []
}

/**
 * Whether the project's manifest declares a version of the factory package that exports the
 * factory. A release can carry this generator before the package version that adds the export
 * is the one a scaffold pins; a module written then would not compile.
 *
 * @param projectRoot - The project root.
 * @param registry - The registry whose metadata describes the packages.
 * @param declared - The project's declared packages with their workspaces.
 * @returns True for a declared version at or above `since`, and for a declaration that is not a
 *   version at all (a workspace or file link resolves to the package's own source).
 */
export async function factoryIsDeclared(
  projectRoot: string,
  registry: Registry,
  declared: readonly DeclaredPackage[],
): Promise<boolean> {
  for (const declaration of declared) {
    const factory = registry.packages[declaration.name]?.decisionGuide?.resourceModules
    if (!factory) continue
    let manifest: Record<string, Record<string, string> | undefined>
    try {
      manifest = JSON.parse(
        await readFile(join(projectRoot, declaration.workspace, 'package.json'), 'utf8'),
      ) as typeof manifest
    } catch (_error) {
      // No readable manifest names no version, so nothing proves the export is there.
      return false
    }
    return declaresAtLeast(
      manifest.dependencies?.[declaration.name] ?? manifest.devDependencies?.[declaration.name],
      factory.since,
    )
  }
  return false
}

/**
 * Whether a manifest's declaration of a package names a version at or above `since`.
 *
 * @param range - The declared version or range (`1.2.0`, `^1.2.0`), or undefined when absent.
 * @param since - The first version that has what the caller needs.
 * @returns False when nothing is declared; true for a declaration that is not a version at all (a
 *   workspace or file link resolves to the package's own source).
 */
export function declaresAtLeast(range: string | undefined, since: string): boolean {
  if (typeof range !== 'string') return false
  const version = /^[\^~]?(\d+)\.(\d+)\.(\d+)/.exec(range)
  if (!version) return true
  const wanted = since.split('.').map(Number)
  for (let part = 0; part < 3; part++) {
    const have = Number(version[part + 1])
    if (have !== wanted[part]) return have > wanted[part]
  }
  return true
}

type InspectedRuntimeState =
  | { state: 'missing' }
  | { state: 'matches'; sha256: string }
  | { state: 'upgradeable-public'; sha256: string }
  | { state: 'authenticated-superset'; sha256: string; version: number }
  | { state: 'customized'; sha256: string }

interface PreparedSharedRuntime {
  runtimeImport: string
  runtimeMetadata?: SharedResourceRuntimeRecord
  runtimeUpgraded: boolean
  shouldReconcileSiblings: boolean
  notice?: string
  refusal?: string
}

async function inspectRuntimeFileState(
  projectRoot: string,
  workspace: string,
  runtimeTarget: string,
  framework: string,
  auth: boolean,
  publicRuntimeSha: string,
  authRuntimeSha: string,
): Promise<InspectedRuntimeState> {
  // Check lstat first so dangling symlinks or directories are immediately treated as occupied
  // (`'customized'`) rather than misclassified as `'missing'` (which would trigger EEXIST loops).
  const stat = await lstat(runtimeTarget).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (stat === null) return { state: 'missing' }
  if (!stat.isFile()) {
    // Symlinks (including dangling symlinks) or non-file entries are never overwritten by mlcl.
    return { state: 'customized', sha256: '' }
  }
  const existing = await readFile(runtimeTarget, 'utf8').catch(() => null)
  if (existing === null) return { state: 'customized', sha256: '' }
  const existingSha = sha256Hex(existing)
  const desiredSha = auth ? authRuntimeSha : publicRuntimeSha
  if (existingSha === desiredSha) return { state: 'matches', sha256: existingSha }

  const workspaceRel = relative(join(projectRoot, workspace), runtimeTarget).replaceAll('\\', '/')
  const recorded = readRecordedResourceRuntimeSync(projectRoot, workspace, workspaceRel)
  const isUnmodifiedGenerated = recorded
    ? existingSha === recorded.sha256 && existing.includes('Generated by mlcl (supported client)')
    : existingSha === publicRuntimeSha || existingSha === authRuntimeSha

  if (
    isUnmodifiedGenerated &&
    auth &&
    (recorded
      ? recorded.authMode === 'public' && recorded.framework === framework
      : existingSha === publicRuntimeSha)
  ) {
    return { state: 'upgradeable-public', sha256: existingSha }
  }
  if (
    isUnmodifiedGenerated &&
    !auth &&
    (recorded
      ? recorded.authMode === 'authenticated' && recorded.framework === framework
      : existingSha === authRuntimeSha)
  ) {
    return {
      state: 'authenticated-superset',
      sha256: existingSha,
      version: recorded?.version ?? SHARED_RESOURCE_RUNTIME_VERSION,
    }
  }
  return { state: 'customized', sha256: existingSha }
}

const RUNTIME_IMPORT_RE = /^\.\/_runtime(?:\.managed(?:\.\d+)?)?\.js$/

function managedRuntimeFile(slot: number): string {
  return slot <= 1 ? MANAGED_RESOURCE_RUNTIME_FILE : `_runtime.managed.${slot}.ts`
}

function managedRuntimeImport(slot: number): string {
  return slot <= 1 ? MANAGED_RESOURCE_RUNTIME_IMPORT : `./_runtime.managed.${slot}.js`
}

interface ResolvedRuntimeSlot {
  filePath: string
  projectRel: string
  importSpecifier: string
  state: InspectedRuntimeState
  customizedPaths: string[]
}

/**
 * Find the first uncustomized runtime slot (`_runtime.ts`, then `_runtime.managed.ts`, then
 * `_runtime.managed.2.ts`, ...) so every hand-edited runtime file is preserved untouched while
 * generated and reconciled resource clients ALWAYS have an intact, canonical managed runtime.
 */
async function resolveSharedRuntimeSlot(
  projectRoot: string,
  workspace: string,
  runtimeDir: string,
  framework: string,
  auth: boolean,
  publicRuntimeSha: string,
  authRuntimeSha: string,
): Promise<ResolvedRuntimeSlot> {
  const primaryTarget = join(runtimeDir, SHARED_RESOURCE_RUNTIME_FILE)
  const primaryProjectRel = relative(projectRoot, primaryTarget).replaceAll('\\', '/')
  const primaryState = await inspectRuntimeFileState(
    projectRoot,
    workspace,
    primaryTarget,
    framework,
    auth,
    publicRuntimeSha,
    authRuntimeSha,
  )
  if (primaryState.state !== 'customized') {
    return {
      filePath: primaryTarget,
      projectRel: primaryProjectRel,
      importSpecifier: SHARED_RESOURCE_RUNTIME_IMPORT,
      state: primaryState,
      customizedPaths: [],
    }
  }

  const customizedPaths = [primaryProjectRel]
  for (let slot = 1; ; slot++) {
    const slotTarget = join(runtimeDir, managedRuntimeFile(slot))
    const slotProjectRel = relative(projectRoot, slotTarget).replaceAll('\\', '/')
    const slotState = await inspectRuntimeFileState(
      projectRoot,
      workspace,
      slotTarget,
      framework,
      auth,
      publicRuntimeSha,
      authRuntimeSha,
    )
    if (slotState.state !== 'customized') {
      return {
        filePath: slotTarget,
        projectRel: slotProjectRel,
        importSpecifier: managedRuntimeImport(slot),
        state: slotState,
        customizedPaths,
      }
    }
    customizedPaths.push(slotProjectRel)
  }
}

/**
 * Resolve or materialize the shared runtime file for generated resource clients by construction:
 * - Unmodified or absent `_runtime.ts`: write/upgrade `_runtime.ts` in place (`./_runtime.js`).
 * - Hand-edited `_runtime.ts` (or hand-edited `_runtime.managed.ts`): NEVER touch or import an
 *   unverified hand-edited runtime into generated/reconciled clients; instead maintain the first
 *   uncustomized managed runtime slot (`_runtime.managed.ts`, `_runtime.managed.2.ts`, ...) with
 *   our canonical verified runtime and return a clear preservation notice.
 */
async function prepareSharedRuntime(
  projectRoot: string,
  workspace: string,
  runtimeDir: string,
  factory: ResourceModuleFactory,
  auth: boolean,
  createIfMissing: boolean,
): Promise<PreparedSharedRuntime> {
  const framework = sharedRuntimeFramework(factory)
  const authMode: 'public' | 'authenticated' = auth ? 'authenticated' : 'public'
  const primaryTarget = join(runtimeDir, SHARED_RESOURCE_RUNTIME_FILE)

  const publicRuntimeSource = await formatGeneratedSource(
    buildSharedResourceRuntime(factory, false),
    primaryTarget,
  )
  const authRuntimeSource = await formatGeneratedSource(
    buildSharedResourceRuntime(factory, true),
    primaryTarget,
  )
  const publicRuntimeSha = sha256Hex(publicRuntimeSource)
  const authRuntimeSha = sha256Hex(authRuntimeSource)
  const desiredRuntimeSource = auth ? authRuntimeSource : publicRuntimeSource
  const desiredRuntimeSha = auth ? authRuntimeSha : publicRuntimeSha

  for (;;) {
    const slot = await resolveSharedRuntimeSlot(
      projectRoot,
      workspace,
      runtimeDir,
      framework,
      auth,
      publicRuntimeSha,
      authRuntimeSha,
    )
    const notice =
      slot.customizedPaths.length > 0
        ? `Preserved customized ${slot.customizedPaths.join(', ')} (custom resourceHttp/viewer implementation); generated clients use ${slot.projectRel} for guaranteed type and cache isolation.`
        : undefined

    if (slot.state.state === 'missing') {
      if (!createIfMissing) {
        return {
          runtimeImport: slot.importSpecifier,
          runtimeUpgraded: false,
          shouldReconcileSiblings: false,
          ...(notice ? { notice } : {}),
        }
      }
      await mkdir(runtimeDir, { recursive: true })
      try {
        await writeFile(slot.filePath, desiredRuntimeSource, { flag: 'wx' })
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
          // Concurrent write occupied this slot: re-inspect and either reuse if canonical or
          // advance to the next uncustomized slot.
          continue
        }
        throw error
      }
      return {
        runtimeImport: slot.importSpecifier,
        runtimeMetadata: {
          path: slot.projectRel,
          framework,
          authMode,
          version: SHARED_RESOURCE_RUNTIME_VERSION,
          sha256: desiredRuntimeSha,
        },
        runtimeUpgraded: true,
        shouldReconcileSiblings: auth,
        ...(notice ? { notice } : {}),
      }
    }

    if (slot.state.state === 'upgradeable-public') {
      await writeFile(slot.filePath, authRuntimeSource, 'utf8')
      return {
        runtimeImport: slot.importSpecifier,
        runtimeMetadata: {
          path: slot.projectRel,
          framework,
          authMode: 'authenticated',
          version: SHARED_RESOURCE_RUNTIME_VERSION,
          sha256: authRuntimeSha,
        },
        runtimeUpgraded: true,
        shouldReconcileSiblings: true,
        ...(notice ? { notice } : {}),
      }
    }

    if (slot.state.state === 'authenticated-superset') {
      return {
        runtimeImport: slot.importSpecifier,
        runtimeMetadata: {
          path: slot.projectRel,
          framework,
          authMode: 'authenticated',
          version: slot.state.version,
          sha256: slot.state.sha256,
        },
        runtimeUpgraded: false,
        shouldReconcileSiblings: false,
        ...(notice ? { notice } : {}),
      }
    }

    return {
      runtimeImport: slot.importSpecifier,
      runtimeMetadata: {
        path: slot.projectRel,
        framework,
        authMode,
        version: SHARED_RESOURCE_RUNTIME_VERSION,
        sha256: desiredRuntimeSha,
      },
      runtimeUpgraded: false,
      shouldReconcileSiblings: slot.customizedPaths.length > 0 ? auth : false,
      ...(notice ? { notice } : {}),
    }
  }
}

const OBSERVER_IMPORT_SOURCES = new Set(['svelte/store', '@angular/core'])

function bindingNameContains(bindingName: ts.BindingName, target: string): boolean {
  if (ts.isIdentifier(bindingName)) return bindingName.text === target
  if (ts.isObjectBindingPattern(bindingName) || ts.isArrayBindingPattern(bindingName)) {
    return bindingName.elements.some(
      (el) => ts.isBindingElement(el) && bindingNameContains(el.name, target),
    )
  }
  return false
}

function scopeContainsHoistedBinding(
  scopeBody: ts.Node,
  target: string,
  ignoreDecl?: ts.Node,
): boolean {
  let found = false
  const scan = (node: ts.Node): void => {
    if (found) return
    if (node !== scopeBody && ts.isFunctionLike(node)) return
    if (ts.isVariableDeclarationList(node)) {
      const isBlockScoped = Boolean(
        node.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const | ts.NodeFlags.Using),
      )
      if (
        !isBlockScoped &&
        node.declarations.some((d) => d !== ignoreDecl && bindingNameContains(d.name, target))
      ) {
        found = true
        return
      }
    } else if (
      ts.isFunctionDeclaration(node) &&
      node !== ignoreDecl &&
      node.name?.text === target
    ) {
      found = true
      return
    }
    ts.forEachChild(node, scan)
  }
  scan(scopeBody)
  return found
}

function isNameShadowedAt(
  siteNode: ts.Node,
  stopAt: ts.Node,
  target: string,
  ignoreDecl?: ts.Node,
): boolean {
  let cur: ts.Node | undefined = siteNode.parent
  while (cur) {
    if (cur === stopAt) break
    if (ts.isFunctionLike(cur)) {
      if (
        cur.parameters.some(
          (param) => param !== ignoreDecl && bindingNameContains(param.name, target),
        )
      ) {
        return true
      }
      if (
        (ts.isFunctionDeclaration(cur) || ts.isFunctionExpression(cur)) &&
        cur !== ignoreDecl &&
        cur.name?.text === target
      ) {
        return true
      }
      if ('body' in cur && cur.body && scopeContainsHoistedBinding(cur.body, target, ignoreDecl)) {
        return true
      }
    }
    if (
      (ts.isClassExpression(cur) || ts.isClassDeclaration(cur)) &&
      cur !== ignoreDecl &&
      cur.name?.text === target
    ) {
      return true
    }
    if (
      ts.isForStatement(cur) &&
      cur.initializer &&
      ts.isVariableDeclarationList(cur.initializer) &&
      cur.initializer.declarations.some(
        (d) => d !== ignoreDecl && bindingNameContains(d.name, target),
      )
    ) {
      return true
    }
    if (
      (ts.isForOfStatement(cur) || ts.isForInStatement(cur)) &&
      ts.isVariableDeclarationList(cur.initializer) &&
      cur.initializer.declarations.some(
        (d) => d !== ignoreDecl && bindingNameContains(d.name, target),
      )
    ) {
      return true
    }
    if (
      ts.isCatchClause(cur) &&
      cur.variableDeclaration &&
      cur.variableDeclaration !== ignoreDecl &&
      bindingNameContains(cur.variableDeclaration.name, target)
    ) {
      return true
    }
    if (ts.isCaseBlock(cur)) {
      // All `case` and `default` clauses in a `switch` share one lexical block scope: a `const`,
      // `let`, `class`, or `function` declared in a sibling clause shadows `target` across the
      // entire switch block (causing a TDZ error if referenced from another clause!).
      for (const clause of cur.clauses) {
        for (const stmt of clause.statements) {
          if (ts.isVariableStatement(stmt)) {
            if (
              stmt.declarationList.declarations.some(
                (d) => d !== ignoreDecl && bindingNameContains(d.name, target),
              )
            ) {
              return true
            }
          } else if (
            (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) &&
            stmt !== ignoreDecl &&
            stmt.name?.text === target
          ) {
            return true
          }
        }
      }
    }
    if (ts.isBlock(cur) || ts.isCaseClause(cur) || ts.isDefaultClause(cur)) {
      for (const stmt of cur.statements) {
        if (ts.isVariableStatement(stmt)) {
          if (
            stmt.declarationList.declarations.some(
              (d) => d !== ignoreDecl && bindingNameContains(d.name, target),
            )
          ) {
            return true
          }
        } else if (
          (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) &&
          stmt !== ignoreDecl &&
          stmt.name?.text === target
        ) {
          return true
        }
      }
    }
    cur = cur.parent
  }
  return false
}

function hasExportKeyword(stmt: ts.Statement): boolean {
  return Boolean(
    ts.canHaveModifiers(stmt) &&
    ts.getModifiers(stmt)?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword),
  )
}

function hasDefaultKeyword(stmt: ts.Statement): boolean {
  return Boolean(
    ts.canHaveModifiers(stmt) &&
    ts.getModifiers(stmt)?.some((mod) => mod.kind === ts.SyntaxKind.DefaultKeyword),
  )
}

function unwrapValueExpr(expr: ts.Expression): ts.Expression {
  let cur = expr
  for (;;) {
    if (
      ts.isParenthesizedExpression(cur) ||
      ts.isAsExpression(cur) ||
      ts.isSatisfiesExpression(cur) ||
      ts.isTypeAssertionExpression(cur) ||
      ts.isNonNullExpression(cur)
    ) {
      cur = cur.expression
      continue
    }
    return cur
  }
}

function isHttpPropertyName(name: ts.PropertyName): boolean {
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteral(name) ||
    ts.isNoSubstitutionTemplateLiteral(name)
  ) {
    return name.text === 'http'
  }
  if (ts.isComputedPropertyName(name)) {
    const inner = unwrapValueExpr(name.expression)
    return (
      (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) &&
      inner.text === 'http'
    )
  }
  return false
}

function bodyReturnsPublicLiteral(body: ts.ConciseBody | undefined): boolean {
  if (!body) return false
  if (ts.isStringLiteral(body)) return body.text === 'public'
  if (ts.isBlock(body) && body.statements.length === 1) {
    const only = body.statements[0]!
    return (
      ts.isReturnStatement(only) &&
      Boolean(only.expression) &&
      ts.isStringLiteral(only.expression!) &&
      only.expression!.text === 'public'
    )
  }
  return false
}

function isInlinePublicViewerDecl(stmt: ts.Statement): boolean {
  // Committed HEAD emits `function getResourceViewer(): string | null { return 'public' }`
  // (whether exported or unexported).
  if (ts.isFunctionDeclaration(stmt)) {
    return (
      stmt.name?.text === 'getResourceViewer' &&
      stmt.parameters.length === 0 &&
      bodyReturnsPublicLiteral(stmt.body)
    )
  }
  // Also recognize arrow/function-expression form `const getResourceViewer = () => 'public'`.
  if (!ts.isVariableStatement(stmt)) return false
  if (stmt.declarationList.declarations.length !== 1) return false
  const decl = stmt.declarationList.declarations[0]!
  if (!ts.isIdentifier(decl.name) || decl.name.text !== 'getResourceViewer' || !decl.initializer) {
    return false
  }
  const init = decl.initializer
  if (!ts.isArrowFunction(init) && !ts.isFunctionExpression(init)) return false
  return init.parameters.length === 0 && bodyReturnsPublicLiteral(init.body)
}

/**
 * Scan a TypeScript snippet into a normalized token stream (comments/whitespace/semicolons
 * ignored, optional identifier alpha-renaming applied) for exact stock-template equality checks.
 */
function scanNormalizedTokens(code: string, renames?: ReadonlyMap<string, string>): string[] {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, code)
  const tokens: string[] = []
  for (;;) {
    const kind = scanner.scan()
    if (kind === ts.SyntaxKind.EndOfFileToken) break
    if (kind === ts.SyntaxKind.SemicolonToken) continue
    let text = scanner.getTokenText()
    if (kind === ts.SyntaxKind.Identifier && renames?.has(text)) {
      text = renames.get(text)!
    } else if (kind === ts.SyntaxKind.StringLiteral) {
      text = JSON.stringify(scanner.getTokenValue())
    }
    tokens.push(text)
  }
  return tokens
}

const STOCK_GET_WRITE_VIEWER_TOKENS = scanNormalizedTokens(
  `{
    const $v = getResourceViewer()
    if ($v === null) throw new Error('The session is not ready.')
    return $v
  }`,
)

const STOCK_SCOPE_RESOURCE_HEAD_TOKENS = scanNormalizedTokens(
  `{
    let $cur: string | null = null
    const $map = new Map<string, $T>()
    return ($v, ...$a) => {
      if ($v !== $cur) {
        $cur = $v
        $map.clear()
      }
      const $k = JSON.stringify($a)
      const $hit = $map.get($k)
      if ($hit !== undefined) return $hit
      const $res = $create($v, ...$a)
      $map.set($k, $res)
      return $res
    }
  }`,
)

const STOCK_SCOPE_RESOURCE_COMPACT_TOKENS = scanNormalizedTokens(
  `{
    let $cur: string | null = null
    const $map = new Map<string, $T>()
    return ($v, ...$a) => {
      if ($v !== $cur) {
        $cur = $v
        $map.clear()
      }
      const $k = JSON.stringify($a)
      let $hit = $map.get($k)
      if ($hit === undefined) $map.set($k, ($hit = $create($v, ...$a)))
      return $hit
    }
  }`,
)

function tokensEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((tok, idx) => tok === b[idx])
}

/**
 * Check whether `stmt` is an UNEXPORTED, UNMODIFIED stock committed-HEAD / public inline helper
 * (`useResourceViewer`, `getWriteViewer`, `scopeResource`) using exact normalized token equality.
 * Any exported or customized body (including custom `getWriteViewer` restrictions or custom
 * `scopeResource` cache keys) ALWAYS returns `null` and is preserved untouched.
 */
function isStockInlineRuntimeHelper(stmt: ts.Statement, sf: ts.SourceFile): string | null {
  if (!ts.isFunctionDeclaration(stmt) || !stmt.name || !stmt.body || hasExportKeyword(stmt)) {
    return null
  }
  const name = stmt.name.text
  const bodyText = stmt.body.getText(sf)

  if (name === 'useResourceViewer') {
    if (stmt.parameters.length !== 0) return null
    const tokens = scanNormalizedTokens(bodyText)
    const allowed = [
      ['{', 'return', 'getResourceViewer', '(', ')', '}'],
      ['{', 'return', 'getResourceViewer', '}'],
      ['{', 'return', 'readable', '(', 'getResourceViewer', '(', ')', ')', '}'],
      ['{', 'return', 'computed', '(', 'getResourceViewer', ')', '}'],
    ]
    return allowed.some((expected) => tokensEqual(tokens, expected)) ? name : null
  }

  if (name === 'getWriteViewer') {
    if (stmt.parameters.length !== 0) return null
    const first = stmt.body.statements[0]
    if (
      !first ||
      !ts.isVariableStatement(first) ||
      first.declarationList.declarations.length !== 1 ||
      !ts.isIdentifier(first.declarationList.declarations[0]!.name)
    ) {
      return null
    }
    const localVar = first.declarationList.declarations[0]!.name.text
    const tokens = scanNormalizedTokens(bodyText, new Map([[localVar, '$v']]))
    return tokensEqual(tokens, STOCK_GET_WRITE_VIEWER_TOKENS) ? name : null
  }

  if (name === 'scopeResource') {
    if (stmt.parameters.length !== 1 || !ts.isIdentifier(stmt.parameters[0]!.name)) return null
    const typeParam = stmt.typeParameters?.[0]?.name.text ?? 'T'
    const createParam = stmt.parameters[0]!.name.text
    const stmts = stmt.body.statements
    if (stmts.length !== 3) return null
    const [curStmt, mapStmt, retStmt] = stmts
    if (
      !curStmt ||
      !mapStmt ||
      !retStmt ||
      !ts.isVariableStatement(curStmt) ||
      !ts.isVariableStatement(mapStmt) ||
      !ts.isReturnStatement(retStmt) ||
      !retStmt.expression ||
      !ts.isArrowFunction(retStmt.expression) ||
      !ts.isBlock(retStmt.expression.body)
    ) {
      return null
    }
    const curDecl = curStmt.declarationList.declarations[0]
    const mapDecl = mapStmt.declarationList.declarations[0]
    const [viewerParam, argsParam] = retStmt.expression.parameters
    if (
      !curDecl ||
      !ts.isIdentifier(curDecl.name) ||
      !mapDecl ||
      !ts.isIdentifier(mapDecl.name) ||
      !viewerParam ||
      !ts.isIdentifier(viewerParam.name) ||
      !argsParam ||
      !ts.isIdentifier(argsParam.name)
    ) {
      return null
    }
    const arrowStmts = retStmt.expression.body.statements
    const keyDecl =
      arrowStmts[1] && ts.isVariableStatement(arrowStmts[1])
        ? arrowStmts[1].declarationList.declarations[0]
        : undefined
    const hitDecl =
      arrowStmts[2] && ts.isVariableStatement(arrowStmts[2])
        ? arrowStmts[2].declarationList.declarations[0]
        : undefined
    if (!keyDecl || !ts.isIdentifier(keyDecl.name) || !hitDecl || !ts.isIdentifier(hitDecl.name)) {
      return null
    }
    const renames = new Map<string, string>([
      [typeParam, '$T'],
      [createParam, '$create'],
      [curDecl.name.text, '$cur'],
      [mapDecl.name.text, '$map'],
      [viewerParam.name.text, '$v'],
      [argsParam.name.text, '$a'],
      [keyDecl.name.text, '$k'],
      [hitDecl.name.text, '$hit'],
    ])
    // Committed-HEAD variant declares an extra `const resource = create(...)` statement at index 4.
    const resDecl =
      arrowStmts[4] && ts.isVariableStatement(arrowStmts[4])
        ? arrowStmts[4].declarationList.declarations[0]
        : undefined
    if (resDecl && ts.isIdentifier(resDecl.name)) {
      renames.set(resDecl.name.text, '$res')
    }
    const tokens = scanNormalizedTokens(bodyText, renames)
    if (
      tokensEqual(tokens, STOCK_SCOPE_RESOURCE_HEAD_TOKENS) ||
      tokensEqual(tokens, STOCK_SCOPE_RESOURCE_COMPACT_TOKENS)
    ) {
      return name
    }
    return null
  }

  return null
}

function collectAllFileIdentifiers(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>()
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) names.add(node.text)
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return names
}

function pickFreshIdentifier(preferred: string, fallbackBase: string, used: Set<string>): string {
  if (!used.has(preferred)) {
    used.add(preferred)
    return preferred
  }
  let candidate = fallbackBase
  let index = 2
  while (used.has(candidate)) {
    candidate = `${fallbackBase}${index++}`
  }
  used.add(candidate)
  return candidate
}

function isTypeOnlyImportDeclaration(stmt: ts.ImportDeclaration): boolean {
  const clause = stmt.importClause
  if (!clause) return false
  if (clause.isTypeOnly) return true
  if (!clause.name && clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
    return (
      clause.namedBindings.elements.length > 0 &&
      clause.namedBindings.elements.every((el) => el.isTypeOnly)
    )
  }
  return false
}

function isNonReferenceIdentifierPosition(node: ts.Identifier): boolean {
  const parent = node.parent
  if (!parent) return false
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return true
  if (ts.isQualifiedName(parent) && parent.right === node) return true
  if (ts.isPropertyAssignment(parent) && parent.name === node) return true
  if (ts.isPropertySignature(parent) && parent.name === node) return true
  if (ts.isMethodDeclaration(parent) && parent.name === node) return true
  if (ts.isMethodSignature(parent) && parent.name === node) return true
  if (ts.isBindingElement(parent) && parent.propertyName === node) return true
  if (ts.isVariableDeclaration(parent) && parent.name === node) return true
  if (ts.isParameter(parent) && parent.name === node) return true
  if (ts.isFunctionDeclaration(parent) && parent.name === node) return true
  if (ts.isFunctionExpression(parent) && parent.name === node) return true
  if (ts.isClassDeclaration(parent) && parent.name === node) return true
  if (ts.isClassExpression(parent) && parent.name === node) return true
  if (ts.isInterfaceDeclaration(parent) && parent.name === node) return true
  if (ts.isTypeAliasDeclaration(parent) && parent.name === node) return true
  if (ts.isTypeParameterDeclaration(parent) && parent.name === node) return true
  if (ts.isImportSpecifier(parent) || ts.isNamespaceImport(parent) || ts.isImportClause(parent)) {
    return true
  }
  if (ts.isExportSpecifier(parent) && parent.name === node && parent.propertyName !== undefined) {
    return true
  }
  if (ts.isLabeledStatement(parent) && parent.label === node) return true
  return false
}

interface SplitNamespaceDestructuring {
  decl: ts.VariableDeclaration
  sourceNsName: string
  managedElements: ts.BindingElement[]
  customElements: ts.BindingElement[]
}

interface ScopedRuntimeBinding {
  name: string
  scopeNode: ts.Node
  declNode?: ts.Node
  sourceNsName?: string
}

function enclosingBindingScope(decl: ts.VariableDeclaration, sf: ts.SourceFile): ts.Node {
  const declList = decl.parent
  const isVar =
    declList &&
    ts.isVariableDeclarationList(declList) &&
    (declList.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let)) === 0
  let cur: ts.Node | undefined = decl.parent
  while (cur) {
    if (isVar) {
      if (ts.isFunctionLike(cur) || ts.isSourceFile(cur)) return cur
    } else if (
      ts.isBlock(cur) ||
      ts.isModuleBlock(cur) ||
      ts.isCaseClause(cur) ||
      ts.isDefaultClause(cur) ||
      ts.isForStatement(cur) ||
      ts.isForInStatement(cur) ||
      ts.isForOfStatement(cur) ||
      ts.isSourceFile(cur)
    ) {
      return cur
    }
    cur = cur.parent
  }
  return sf
}

function isNodeWithinScope(node: ts.Node, scopeNode: ts.Node): boolean {
  let cur: ts.Node | undefined = node
  while (cur) {
    if (cur === scopeNode) return true
    cur = cur.parent
  }
  return false
}

function bindingElementPropertyKey(el: ts.BindingElement): string | null {
  if (el.dotDotDotToken) return null
  if (el.propertyName) {
    if (
      ts.isIdentifier(el.propertyName) ||
      ts.isStringLiteral(el.propertyName) ||
      ts.isNoSubstitutionTemplateLiteral(el.propertyName)
    ) {
      return el.propertyName.text
    }
    if (ts.isComputedPropertyName(el.propertyName)) {
      const inner = unwrapValueExpr(el.propertyName.expression)
      if (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) {
        return inner.text
      }
    }
    return null
  }
  return ts.isIdentifier(el.name) ? el.name.text : null
}

function analyzeNamespaceImportUsage(
  sf: ts.SourceFile,
  importDecl: ts.ImportDeclaration,
  nsName: string,
): {
  managedRefIdents: ts.Identifier[]
  managedDestructurings: SplitNamespaceDestructuring[]
  obsoleteRestDecls: Map<ts.VariableDeclaration, ts.BindingElement>
  destructuredScopeBindings: ScopedRuntimeBinding[]
  destructuredShallowHttpBindings: ScopedRuntimeBinding[]
  destructuredTopLevelResourceHttpName: string | null
  restNamespaceAliases: ScopedRuntimeBinding[]
  hasCustomOrOpaqueRef: boolean
} {
  const managedRefIdents: ts.Identifier[] = []
  const managedDestructurings: SplitNamespaceDestructuring[] = []
  const destructuredScopeBindings: ScopedRuntimeBinding[] = []
  const destructuredShallowHttpBindings: ScopedRuntimeBinding[] = []
  const restNamespaceAliases: ScopedRuntimeBinding[] = []
  let destructuredTopLevelResourceHttpName: string | null = null
  let hasNonRestCustomOrOpaqueRef = false

  interface RestAliasRecord {
    key: string
    decl: ts.VariableDeclaration
    restEl: ts.BindingElement
    isExported: boolean
    hadMigratedRef: boolean
    hasDirectRemainingRef: boolean
    childRestKeys: string[]
  }
  const restAliasRecords = new Map<string, RestAliasRecord>()
  const rootRestKeys: string[] = []

  const queue: Array<{
    name: string
    scopeNode: ts.Node
    declNode: ts.Node
    excludedKeys: ReadonlySet<string>
    restKey: string | null
  }> = [
    { name: nsName, scopeNode: sf, declNode: importDecl, excludedKeys: new Set(), restKey: null },
  ]
  const visitedQueue = new Set<string>([`${nsName}@${sf.pos}`])

  while (queue.length > 0) {
    const { name: curNs, scopeNode, declNode, excludedKeys, restKey } = queue.shift()!
    const curRestRec = restKey ? restAliasRecords.get(restKey) : undefined
    const markCustomRef = (): void => {
      if (curRestRec) curRestRec.hasDirectRemainingRef = true
      else hasNonRestCustomOrOpaqueRef = true
    }
    const visit = (node: ts.Node): void => {
      if (node === declNode) return
      if (
        ts.isIdentifier(node) &&
        node.text === curNs &&
        !isNonReferenceIdentifierPosition(node) &&
        !isNameShadowedAt(node, scopeNode, curNs, declNode)
      ) {
        let cur: ts.Node = node
        while (
          cur.parent &&
          (ts.isParenthesizedExpression(cur.parent) ||
            ts.isAsExpression(cur.parent) ||
            ts.isSatisfiesExpression(cur.parent) ||
            ts.isNonNullExpression(cur.parent) ||
            ts.isTypeAssertionExpression(cur.parent))
        ) {
          cur = cur.parent
        }
        const recordMemberAliasIfVarDecl = (accessExpr: ts.Node, propName: string): void => {
          let outer: ts.Node = accessExpr
          while (
            outer.parent &&
            (ts.isParenthesizedExpression(outer.parent) ||
              ts.isAsExpression(outer.parent) ||
              ts.isSatisfiesExpression(outer.parent) ||
              ts.isNonNullExpression(outer.parent) ||
              ts.isTypeAssertionExpression(outer.parent))
          ) {
            outer = outer.parent
          }
          if (
            outer.parent &&
            ts.isVariableDeclaration(outer.parent) &&
            outer.parent.initializer === outer &&
            ts.isIdentifier(outer.parent.name)
          ) {
            const aliasName = outer.parent.name.text
            const declScope = enclosingBindingScope(outer.parent, sf)
            if (propName === 'scopeResource') {
              destructuredScopeBindings.push({
                name: aliasName,
                scopeNode: declScope,
                declNode: outer.parent,
                sourceNsName: nsName,
              })
            } else if (propName === 'shallowHttp') {
              destructuredShallowHttpBindings.push({
                name: aliasName,
                scopeNode: declScope,
                declNode: outer.parent,
                sourceNsName: nsName,
              })
            } else if (propName === 'resourceHttp' && declScope === sf) {
              destructuredTopLevelResourceHttpName = aliasName
            }
          }
        }
        const parent = cur.parent
        if (parent && ts.isPropertyAccessExpression(parent) && parent.expression === cur) {
          if (
            MANAGED_RUNTIME_VALUE_EXPORTS.has(parent.name.text) &&
            !excludedKeys.has(parent.name.text)
          ) {
            managedRefIdents.push(node)
            if (curRestRec) curRestRec.hadMigratedRef = true
            recordMemberAliasIfVarDecl(parent, parent.name.text)
          } else {
            markCustomRef()
          }
        } else if (parent && ts.isElementAccessExpression(parent) && parent.expression === cur) {
          const arg = unwrapValueExpr(parent.argumentExpression)
          if (
            (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
            MANAGED_RUNTIME_VALUE_EXPORTS.has(arg.text) &&
            !excludedKeys.has(arg.text)
          ) {
            managedRefIdents.push(node)
            if (curRestRec) curRestRec.hadMigratedRef = true
            recordMemberAliasIfVarDecl(parent, arg.text)
          } else {
            markCustomRef()
          }
        } else if (parent && ts.isQualifiedName(parent) && parent.left === cur) {
          if (
            ALL_MANAGED_RUNTIME_EXPORTS.has(parent.right.text) &&
            !excludedKeys.has(parent.right.text)
          ) {
            managedRefIdents.push(node)
            if (curRestRec) curRestRec.hadMigratedRef = true
          } else {
            markCustomRef()
          }
        } else if (
          parent &&
          ts.isVariableDeclaration(parent) &&
          parent.initializer === cur &&
          ts.isObjectBindingPattern(parent.name)
        ) {
          const declScope = enclosingBindingScope(parent, sf)
          const varStmt =
            parent.parent &&
            ts.isVariableDeclarationList(parent.parent) &&
            parent.parent.parent &&
            ts.isVariableStatement(parent.parent.parent)
              ? parent.parent.parent
              : undefined
          const isExportedStmt = Boolean(varStmt && hasExportKeyword(varStmt))
          const managedElements: ts.BindingElement[] = []
          const customElements: ts.BindingElement[] = []
          let restEl: ts.BindingElement | undefined
          const strippedKeys = new Set(excludedKeys)
          for (const el of parent.name.elements) {
            if (el.dotDotDotToken) {
              restEl = el
              customElements.push(el)
              continue
            }
            const propKey = bindingElementPropertyKey(el)
            if (propKey) strippedKeys.add(propKey)
            if (
              propKey &&
              MANAGED_RUNTIME_VALUE_EXPORTS.has(propKey) &&
              !excludedKeys.has(propKey)
            ) {
              managedElements.push(el)
              if (ts.isIdentifier(el.name)) {
                if (propKey === 'scopeResource') {
                  destructuredScopeBindings.push({
                    name: el.name.text,
                    scopeNode: declScope,
                    declNode: parent,
                    sourceNsName: nsName,
                  })
                }
                if (propKey === 'shallowHttp') {
                  destructuredShallowHttpBindings.push({
                    name: el.name.text,
                    scopeNode: declScope,
                    declNode: parent,
                    sourceNsName: nsName,
                  })
                }
                if (propKey === 'resourceHttp' && declScope === sf) {
                  destructuredTopLevelResourceHttpName = el.name.text
                }
              }
            } else {
              customElements.push(el)
            }
          }
          const hasNonRestCustom = customElements.some((el) => !el.dotDotDotToken)
          if (restEl && ts.isIdentifier(restEl.name)) {
            const restName = restEl.name.text
            const visitKey = `${restName}@${declScope.pos}`
            if (!visitedQueue.has(visitKey)) {
              visitedQueue.add(visitKey)
              restNamespaceAliases.push({ name: restName, scopeNode: declScope, declNode: parent })
              restAliasRecords.set(visitKey, {
                key: visitKey,
                decl: parent,
                restEl,
                isExported: isExportedStmt,
                hadMigratedRef: false,
                hasDirectRemainingRef: false,
                childRestKeys: [],
              })
              if (curRestRec) curRestRec.childRestKeys.push(visitKey)
              else rootRestKeys.push(visitKey)
              queue.push({
                name: restName,
                scopeNode: declScope,
                declNode: parent,
                excludedKeys: strippedKeys,
                restKey: visitKey,
              })
            }
          } else if (restEl) {
            markCustomRef()
          }
          if (hasNonRestCustom) markCustomRef()
          if (managedElements.length > 0 && customElements.length === 0) {
            managedRefIdents.push(node)
            if (curRestRec) curRestRec.hadMigratedRef = true
          } else if (managedElements.length > 0 && customElements.length > 0) {
            managedDestructurings.push({
              decl: parent,
              sourceNsName: curNs,
              managedElements,
              customElements,
            })
            if (curRestRec) curRestRec.hadMigratedRef = true
          }
        } else {
          markCustomRef()
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(scopeNode)
  }

  // Propagate `hadMigratedRef` upward from child rest aliases to parents BEFORE computing
  // survival so cascading rest chains (`const { myHelper, ...runtime } = rt; const { ...r } = runtime;
  // r.scopeResource(...)`) prune BOTH `...r` AND `...runtime` (zero TS6133 under `noUnusedLocals`).
  let propagatedMigrated = true
  while (propagatedMigrated) {
    propagatedMigrated = false
    for (const rec of restAliasRecords.values()) {
      if (rec.hadMigratedRef) continue
      if (rec.childRestKeys.some((childKey) => restAliasRecords.get(childKey)?.hadMigratedRef)) {
        rec.hadMigratedRef = true
        propagatedMigrated = true
      }
    }
  }

  // Compute which rest aliases still have a surviving non-migrated reference (or are exported)
  // via fixed-point propagation from child rest aliases to parents.
  const restSurvives = new Map<string, boolean>()
  for (const [key, rec] of restAliasRecords) {
    restSurvives.set(key, rec.isExported || rec.hasDirectRemainingRef || !rec.hadMigratedRef)
  }
  let propagated = true
  while (propagated) {
    propagated = false
    for (const [key, rec] of restAliasRecords) {
      if (restSurvives.get(key)) continue
      if (rec.childRestKeys.some((childKey) => restSurvives.get(childKey))) {
        restSurvives.set(key, true)
        propagated = true
      }
    }
  }
  const obsoleteRestDecls = new Map<ts.VariableDeclaration, ts.BindingElement>()
  for (const [key, rec] of restAliasRecords) {
    if (!restSurvives.get(key)) {
      obsoleteRestDecls.set(rec.decl, rec.restEl)
    }
  }
  const hasCustomOrOpaqueRef =
    hasNonRestCustomOrOpaqueRef || rootRestKeys.some((k) => restSurvives.get(k))

  return {
    managedRefIdents,
    managedDestructurings,
    obsoleteRestDecls,
    destructuredScopeBindings,
    destructuredShallowHttpBindings,
    destructuredTopLevelResourceHttpName,
    restNamespaceAliases,
    hasCustomOrOpaqueRef,
  }
}

/**
 * Surgically upgrade an existing `mlcl`-generated public resource client on disk (including
 * committed-`HEAD` inline public clients, pre-unification `./_runtime.js` clients missing
 * `resourceHttp`, and clients importing a customized `./_runtime*.js` file so the active managed
 * runtime slot must be used) without relying on hash enumeration across contracts or optional
 * features and without clobbering user/contract type edits or customized helpers.
 *
 * Returns the formatted upgraded source when a runtime wiring update is required, or `null` when
 * the file is already properly wired to `targetRuntimeImport` with `resourceHttp` (or is a
 * user-authored file without the `mlcl` header).
 */
function upgradeGeneratedPublicClientForAuthSync(
  diskContent: string,
  clientResource: string,
  targetRuntimeImport: string,
  httpPackageName: string,
  httpClientName: string,
  targetPath: string,
): string | null {
  if (!diskContent.includes(`Generated by mlcl for ${clientResource}`)) return null
  const sf = ts.createSourceFile(targetPath, diskContent, ts.ScriptTarget.Latest, true)

  const runtimeValueImports: ts.ImportDeclaration[] = []
  const runtimeTypeOnlyImports: ts.ImportDeclaration[] = []
  const splitNamespaceImports = new Map<
    ts.ImportDeclaration,
    {
      nsName: string
      restAliases: ScopedRuntimeBinding[]
      managedRefIdents: ts.Identifier[]
      managedDestructurings: SplitNamespaceDestructuring[]
      obsoleteRestDecls: Map<ts.VariableDeclaration, ts.BindingElement>
    }
  >()
  const localHttpClientBindings: ScopedRuntimeBinding[] = []
  const namespaceHttpNames = new Set<string>()
  const namespaceRuntimeBindings: ScopedRuntimeBinding[] = []
  const localScopeBindings: ScopedRuntimeBinding[] = []
  const localShallowHttpBindings: ScopedRuntimeBinding[] = []
  const existingUnaliasedRuntimeHelpers = new Set<string>()
  let existingResourceHttpLocal: string | null = null
  let sawHttpPackageImport = false
  let lastImportEnd = 0

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue
    lastImportEnd = stmt.getEnd()
    if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue
    const spec = stmt.moduleSpecifier.text
    const clause = stmt.importClause

    if (spec === httpPackageName && clause && !clause.isTypeOnly) {
      sawHttpPackageImport = true
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          if (el.isTypeOnly) continue
          const imported = (el.propertyName ?? el.name).text
          if (imported === httpClientName) {
            localHttpClientBindings.push({ name: el.name.text, scopeNode: sf })
          }
        }
      } else if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
        namespaceHttpNames.add(clause.namedBindings.name.text)
      }
    }

    if (RUNTIME_IMPORT_RE.test(spec)) {
      if (isTypeOnlyImportDeclaration(stmt)) {
        runtimeTypeOnlyImports.push(stmt)
      } else {
        if (!clause) continue
        // Default-only imports (`import myHelper from './_runtime.js'`) are always custom user
        // bindings because mlcl's managed runtime never has a default export: leave untouched.
        if (clause.name && !clause.namedBindings) continue
        if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          const hasManagedSpecifier =
            spec === targetRuntimeImport ||
            clause.namedBindings.elements.some((el) =>
              ALL_MANAGED_RUNTIME_EXPORTS.has((el.propertyName ?? el.name).text),
            )
          if (!hasManagedSpecifier) continue
          runtimeValueImports.push(stmt)
          for (const el of clause.namedBindings.elements) {
            if (el.isTypeOnly) continue
            const imported = (el.propertyName ?? el.name).text
            if (!MANAGED_RUNTIME_VALUE_EXPORTS.has(imported)) continue
            // Track unaliased local bindings separately so an aliased import like
            // `import { getResourceViewer as viewerFn } from './_runtime.js'` NEVER suppresses
            // adding the unaliased `getResourceViewer` binding required by replaced inline helpers.
            if (imported === el.name.text) {
              existingUnaliasedRuntimeHelpers.add(el.name.text)
            }
            if (imported === 'scopeResource') {
              localScopeBindings.push({ name: el.name.text, scopeNode: sf })
            }
            if (imported === 'shallowHttp') {
              localShallowHttpBindings.push({ name: el.name.text, scopeNode: sf })
            }
            if (imported === 'resourceHttp') existingResourceHttpLocal = el.name.text
          }
        } else if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
          const nsName = clause.namedBindings.name.text
          const usage = analyzeNamespaceImportUsage(sf, stmt, nsName)
          localScopeBindings.push(...usage.destructuredScopeBindings)
          localShallowHttpBindings.push(...usage.destructuredShallowHttpBindings)
          if (usage.destructuredTopLevelResourceHttpName && !existingResourceHttpLocal) {
            existingResourceHttpLocal = usage.destructuredTopLevelResourceHttpName
          }
          if (spec !== targetRuntimeImport) {
            const hasAnyManagedRef =
              usage.managedRefIdents.length > 0 || usage.managedDestructurings.length > 0
            if (usage.hasCustomOrOpaqueRef && !hasAnyManagedRef) {
              // Pure custom namespace import (no managed member accesses or destructurings): leave untouched.
              continue
            }
            if (usage.hasCustomOrOpaqueRef && hasAnyManagedRef) {
              splitNamespaceImports.set(stmt, {
                nsName,
                restAliases: usage.restNamespaceAliases,
                managedRefIdents: usage.managedRefIdents,
                managedDestructurings: usage.managedDestructurings,
                obsoleteRestDecls: usage.obsoleteRestDecls,
              })
            }
          }
          runtimeValueImports.push(stmt)
          namespaceRuntimeBindings.push({ name: nsName, scopeNode: sf })
          namespaceRuntimeBindings.push(...usage.restNamespaceAliases)
        }
      }
    }
  }
  if (!sawHttpPackageImport) {
    localHttpClientBindings.push({ name: httpClientName, scopeNode: sf })
  }
  // Seed default file-scope `scopeResource` / `shallowHttp` bindings ONLY when no explicit
  // runtime binding already declared them at file scope (so destructured bindings keep their
  // `sourceNsName` for zero-extra-import migration and unrelated top-level declarations are safe).
  if (!localScopeBindings.some((b) => b.name === 'scopeResource' && b.scopeNode === sf)) {
    localScopeBindings.push({ name: 'scopeResource', scopeNode: sf })
  }
  if (!localShallowHttpBindings.some((b) => b.name === 'shallowHttp' && b.scopeNode === sf)) {
    localShallowHttpBindings.push({ name: 'shallowHttp', scopeNode: sf })
  }

  // Track EVERY identifier already present in the file (including `import type`, aliased imports
  // like `getClient as resourceHttp`, variables, functions, and types) so new runtime imports
  // NEVER collide with existing bindings (zero TS2300 / duplicate bindings).
  const usedIdentifiers = collectAllFileIdentifiers(sf)
  const namespaceRedirectMap = new Map<string, string>()
  const splitNamespaceTarget = new Map<ts.ImportDeclaration, string>()
  for (const [stmt, info] of splitNamespaceImports) {
    const managedNs = pickFreshIdentifier('__mlclRuntime', '__mlclRuntime', usedIdentifiers)
    namespaceRedirectMap.set(info.nsName, managedNs)
    for (const alias of info.restAliases) {
      namespaceRedirectMap.set(alias.name, managedNs)
    }
    splitNamespaceTarget.set(stmt, managedNs)
  }
  const resourceHttpLocal =
    existingResourceHttpLocal ??
    pickFreshIdentifier('resourceHttp', '__mlclResourceHttp', usedIdentifiers)

  const findScopedBinding = (
    node: ts.Node,
    name: string,
    bindings: readonly ScopedRuntimeBinding[],
  ): ScopedRuntimeBinding | undefined =>
    bindings.find(
      (b) =>
        b.name === name &&
        isNodeWithinScope(node, b.scopeNode) &&
        !isNameShadowedAt(node, b.scopeNode, name, b.declNode),
    )

  // Also follow simple identifier aliases (`const s2 = scoped` or `const scoped = scopeResource`)
  // to a fixed point so variable aliases of runtime helpers are recognized identically to direct calls.
  const propagateVarAliases = (bindings: ScopedRuntimeBinding[]): void => {
    let added = true
    while (added) {
      added = false
      const walk = (n: ts.Node): void => {
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
          const init = unwrapValueExpr(n.initializer)
          if (ts.isIdentifier(init)) {
            const matched = findScopedBinding(init, init.text, bindings)
            if (matched) {
              const scopeNode = enclosingBindingScope(n, sf)
              const aliasName = n.name.text
              if (
                !bindings.some(
                  (b) => b.name === aliasName && b.scopeNode === scopeNode && b.declNode === n,
                )
              ) {
                bindings.push({
                  name: aliasName,
                  scopeNode,
                  declNode: n,
                  ...(matched.sourceNsName ? { sourceNsName: matched.sourceNsName } : {}),
                })
                added = true
              }
            }
          }
        }
        ts.forEachChild(n, walk)
      }
      walk(sf)
    }
  }
  propagateVarAliases(localScopeBindings)
  propagateVarAliases(localShallowHttpBindings)
  // Also collect HTTP client aliases from namespace member reads (`const http = httpNs.getClient`,
  // `const { getClient: http } = httpNs`) and identifier aliases (`const http = getClient`).
  const collectHttpNamespaceAliases = (n: ts.Node): void => {
    if (ts.isVariableDeclaration(n) && n.initializer) {
      const init = unwrapValueExpr(n.initializer)
      const scopeNode = enclosingBindingScope(n, sf)
      if (ts.isIdentifier(n.name)) {
        if (ts.isPropertyAccessExpression(init)) {
          const recv = unwrapValueExpr(init.expression)
          if (
            ts.isIdentifier(recv) &&
            namespaceHttpNames.has(recv.text) &&
            !isNameShadowedAt(recv, sf, recv.text) &&
            init.name.text === httpClientName
          ) {
            localHttpClientBindings.push({ name: n.name.text, scopeNode, declNode: n })
          }
        } else if (ts.isElementAccessExpression(init)) {
          const recv = unwrapValueExpr(init.expression)
          const arg = unwrapValueExpr(init.argumentExpression)
          if (
            ts.isIdentifier(recv) &&
            namespaceHttpNames.has(recv.text) &&
            !isNameShadowedAt(recv, sf, recv.text) &&
            (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
            arg.text === httpClientName
          ) {
            localHttpClientBindings.push({ name: n.name.text, scopeNode, declNode: n })
          }
        }
      } else if (
        ts.isObjectBindingPattern(n.name) &&
        ts.isIdentifier(init) &&
        namespaceHttpNames.has(init.text) &&
        !isNameShadowedAt(init, sf, init.text)
      ) {
        for (const el of n.name.elements) {
          if (el.dotDotDotToken || !ts.isIdentifier(el.name)) continue
          if (bindingElementPropertyKey(el) === httpClientName) {
            localHttpClientBindings.push({ name: el.name.text, scopeNode, declNode: n })
          }
        }
      }
    }
    ts.forEachChild(n, collectHttpNamespaceAliases)
  }
  if (namespaceHttpNames.size > 0) collectHttpNamespaceAliases(sf)
  propagateVarAliases(localHttpClientBindings)

  const resolveHttpClientExpr = (expr: ts.Expression): string | null => {
    const cur = unwrapValueExpr(expr)
    if (ts.isIdentifier(cur) && findScopedBinding(cur, cur.text, localHttpClientBindings)) {
      return cur.text
    }
    if (ts.isPropertyAccessExpression(cur)) {
      const receiver = unwrapValueExpr(cur.expression)
      if (
        ts.isIdentifier(receiver) &&
        namespaceHttpNames.has(receiver.text) &&
        !isNameShadowedAt(receiver, sf, receiver.text) &&
        cur.name.text === httpClientName
      ) {
        return `${receiver.text}.${httpClientName}`
      }
    }
    if (ts.isElementAccessExpression(cur)) {
      const receiver = unwrapValueExpr(cur.expression)
      const arg = unwrapValueExpr(cur.argumentExpression)
      if (
        ts.isIdentifier(receiver) &&
        namespaceHttpNames.has(receiver.text) &&
        !isNameShadowedAt(receiver, sf, receiver.text) &&
        (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
        arg.text === httpClientName
      ) {
        return `${receiver.text}.${httpClientName}`
      }
    }
    return null
  }

  // Also propagate zero-arg factory wrapper aliases (`const http = () => getClient()`,
  // `const http = function () { return getClient() }`, `function http() { return getClient() }`)
  // to a fixed point: each wrapper has the exact `() => ResourceHttp` signature expected by
  // `resourceHttp(viewer, http)` so `{ http }` and `http: http` wrap cleanly!
  const fnReturnsDirectHttpClientCall = (
    fn: ts.ArrowFunction | ts.FunctionExpression | ts.FunctionDeclaration,
  ): boolean => {
    if (fn.parameters.length !== 0 || !fn.body) return false
    let ret: ts.Expression | undefined
    if (!ts.isBlock(fn.body)) {
      ret = fn.body
    } else {
      const stmts = fn.body.statements.filter((s) => !ts.isEmptyStatement(s))
      if (stmts.length === 1 && ts.isReturnStatement(stmts[0]!) && stmts[0]!.expression) {
        ret = stmts[0]!.expression
      }
    }
    if (!ret) return false
    const u = unwrapValueExpr(ret)
    return (
      ts.isCallExpression(u) &&
      u.arguments.length === 0 &&
      resolveHttpClientExpr(u.expression) !== null
    )
  }
  let addedHttpFactoryAlias = true
  while (addedHttpFactoryAlias) {
    addedHttpFactoryAlias = false
    const walkHttpFactories = (n: ts.Node): void => {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
        const init = unwrapValueExpr(n.initializer)
        if (
          (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) &&
          fnReturnsDirectHttpClientCall(init)
        ) {
          const scopeNode = enclosingBindingScope(n, sf)
          const aliasName = n.name.text
          if (
            !localHttpClientBindings.some(
              (b) => b.name === aliasName && b.scopeNode === scopeNode && b.declNode === n,
            )
          ) {
            localHttpClientBindings.push({ name: aliasName, scopeNode, declNode: n })
            addedHttpFactoryAlias = true
          }
        }
      } else if (ts.isFunctionDeclaration(n) && n.name && fnReturnsDirectHttpClientCall(n)) {
        const scopeNode =
          n.parent &&
          (ts.isBlock(n.parent) || ts.isModuleBlock(n.parent) || ts.isSourceFile(n.parent))
            ? n.parent
            : sf
        const aliasName = n.name.text
        if (
          !localHttpClientBindings.some(
            (b) => b.name === aliasName && b.scopeNode === scopeNode && b.declNode === n,
          )
        ) {
          localHttpClientBindings.push({ name: aliasName, scopeNode, declNode: n })
          addedHttpFactoryAlias = true
        }
      }
      ts.forEachChild(n, walkHttpFactories)
    }
    walkHttpFactories(sf)
    if (addedHttpFactoryAlias) propagateVarAliases(localHttpClientBindings)
  }

  const matchRuntimeMemberCall = (
    callExpr: ts.CallExpression,
    memberName: string,
    bareBindings: readonly ScopedRuntimeBinding[],
  ): { runtimeNs: string | null } | null => {
    const callee = unwrapValueExpr(callExpr.expression)
    if (ts.isIdentifier(callee)) {
      const matched = findScopedBinding(callee, callee.text, bareBindings)
      if (matched) return { runtimeNs: matched.sourceNsName ?? null }
    }
    if (ts.isPropertyAccessExpression(callee)) {
      const receiver = unwrapValueExpr(callee.expression)
      if (
        ts.isIdentifier(receiver) &&
        findScopedBinding(receiver, receiver.text, namespaceRuntimeBindings) &&
        callee.name.text === memberName
      ) {
        return { runtimeNs: receiver.text }
      }
    }
    if (ts.isElementAccessExpression(callee)) {
      const receiver = unwrapValueExpr(callee.expression)
      const arg = unwrapValueExpr(callee.argumentExpression)
      if (
        ts.isIdentifier(receiver) &&
        findScopedBinding(receiver, receiver.text, namespaceRuntimeBindings) &&
        (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) &&
        arg.text === memberName
      ) {
        return { runtimeNs: receiver.text }
      }
    }
    return null
  }

  // Locate any unguarded `http: getClient` (including `{ http }` shorthand, `http() { ... }`
  // method declarations, string/computed `['http']` keys, type assertions/`satisfies`/non-null
  // assertions on `scopeResource`, `http`, or namespace receivers, namespace-qualified
  // `rt.scopeResource(...)`, destructured viewer params, aliased `getHttpClient` / `resourceHttp`,
  // or `http.getClient`), `http: () => getHttpClient()`, `shallowHttp(..., getHttpClient)`, or
  // shallow `getHttpClient()` inside `scopeResource(...)`. NEVER rename an existing `_viewer`
  // identifier parameter (existing code in the callback may reference it!).
  const edits: Array<{ start: number; end: number; text: string }> = []
  let needsHttpWrap = false
  let needsNamedResourceHttp = false
  let aliasedResourceHttpLocal: string | null = null

  const visitScopeCalls = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      const scopeMatch = matchRuntimeMemberCall(node, 'scopeResource', localScopeBindings)
      if (!scopeMatch) {
        ts.forEachChild(node, visitScopeCalls)
        return
      }
      const cb = unwrapValueExpr(node.arguments[0]!)
      if (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) {
        // Resolve the `resourceHttp` expression at EACH individual insertion site by checking
        // lexical shadowing across ALL enclosing blocks/callbacks up to file scope so BOTH
        // shadowed namespaces (`const rt = 5`) AND shadowed existing named `resourceHttp` imports
        // (`const resourceHttp = 5`) fall back cleanly to a non-colliding aliased import (zero
        // TS2339 / TS2349!).
        const resolveResourceHttpForSite = (site: ts.Node): string => {
          const effectiveNs = scopeMatch.runtimeNs
            ? (namespaceRedirectMap.get(scopeMatch.runtimeNs) ?? scopeMatch.runtimeNs)
            : null
          if (effectiveNs && !isNameShadowedAt(site, sf, effectiveNs)) {
            return `${effectiveNs}.resourceHttp`
          }
          if (!isNameShadowedAt(site, sf, resourceHttpLocal)) {
            needsNamedResourceHttp = true
            return resourceHttpLocal
          }
          if (!aliasedResourceHttpLocal) {
            aliasedResourceHttpLocal = pickFreshIdentifier(
              '__mlclResourceHttp',
              '__mlclResourceHttp',
              usedIdentifiers,
            )
          }
          return aliasedResourceHttpLocal
        }
        const viewerParam = cb.parameters[0]
        const isRestViewerParam = Boolean(viewerParam?.dotDotDotToken)
        const existingViewerName =
          viewerParam && ts.isIdentifier(viewerParam.name) ? viewerParam.name.text : null
        const isDestructuredViewerParam = Boolean(viewerParam && !ts.isIdentifier(viewerParam.name))
        const viewerParamName =
          existingViewerName ??
          pickFreshIdentifier(
            isDestructuredViewerParam
              ? isRestViewerParam
                ? '__mlclViewerArgs'
                : '__mlclViewer'
              : 'viewer',
            isRestViewerParam ? '__mlclViewerArgs' : '__mlclViewer',
            usedIdentifiers,
          )
        const viewerValueExpr = isRestViewerParam ? `${viewerParamName}[0]` : viewerParamName
        let aliasedViewerLocal: string | null = null
        const resolveViewerForSite = (site: ts.Node): string => {
          if (
            !existingViewerName ||
            (!isNameShadowedAt(site, cb, existingViewerName) &&
              !scopeContainsHoistedBinding(cb.body, existingViewerName))
          ) {
            return viewerValueExpr
          }
          if (!aliasedViewerLocal) {
            aliasedViewerLocal = pickFreshIdentifier(
              '__mlclViewer',
              '__mlclViewer',
              usedIdentifiers,
            )
          }
          return aliasedViewerLocal
        }
        let wrappedThisScope = false

        // Collect local object-literal bindings (`const transport = { http }`, `const t2 = transport`)
        // so `createQueryResource({ ...transport, ... })` wraps spread HTTP transports cleanly.
        const resolveSpreadObjectLiteral = (
          expr: ts.Expression,
          depth = 0,
        ): ts.ObjectLiteralExpression | null => {
          if (depth > 6) return null
          const u = unwrapValueExpr(expr)
          if (ts.isObjectLiteralExpression(u)) return u
          if (!ts.isIdentifier(u)) return null
          const targetName = u.text
          let matchedDecl: ts.VariableDeclaration | null = null
          let bestScope: ts.Node | null = null
          const findDecl = (n: ts.Node): void => {
            if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
              if (n.name.text === targetName) {
                const scopeNode = enclosingBindingScope(n, sf)
                if (
                  isNodeWithinScope(u, scopeNode) &&
                  !isNameShadowedAt(u, scopeNode, targetName, n)
                ) {
                  if (!bestScope || isNodeWithinScope(scopeNode, bestScope)) {
                    bestScope = scopeNode
                    matchedDecl = n
                  }
                }
              }
            }
            ts.forEachChild(n, findDecl)
          }
          findDecl(sf)
          const decl = matchedDecl as ts.VariableDeclaration | null
          return decl?.initializer ? resolveSpreadObjectLiteral(decl.initializer, depth + 1) : null
        }

        const objectLiteralContainsUnguardedHttp = (
          obj: ts.ObjectLiteralExpression,
          depth = 0,
        ): string | null => {
          if (depth > 6) return null
          // Walk in reverse property order so a later property wins over an earlier one.
          for (let i = obj.properties.length - 1; i >= 0; i--) {
            const prop = obj.properties[i]!
            if (ts.isSpreadAssignment(prop)) {
              const nestedObj = resolveSpreadObjectLiteral(prop.expression, depth + 1)
              if (nestedObj) {
                const nestedHttp = objectLiteralContainsUnguardedHttp(nestedObj, depth + 1)
                if (nestedHttp !== null) return nestedHttp
              }
              continue
            }
            if (
              ts.isShorthandPropertyAssignment(prop) &&
              prop.name.text === 'http' &&
              findScopedBinding(prop, 'http', localHttpClientBindings)
            ) {
              return 'http'
            }
            if (ts.isMethodDeclaration(prop) && isHttpPropertyName(prop.name) && prop.body) {
              const stmts = prop.body.statements.filter((s) => !ts.isEmptyStatement(s))
              if (stmts.length === 1 && ts.isReturnStatement(stmts[0]!) && stmts[0]!.expression) {
                const ret = unwrapValueExpr(stmts[0]!.expression)
                if (ts.isCallExpression(ret) && ret.arguments.length === 0) {
                  const called = resolveHttpClientExpr(ret.expression)
                  if (called) return called
                }
              }
              return null
            }
            if (ts.isPropertyAssignment(prop) && isHttpPropertyName(prop.name)) {
              const direct = resolveHttpClientExpr(prop.initializer)
              if (direct) return direct
              const initFn = unwrapValueExpr(prop.initializer)
              if (
                (ts.isArrowFunction(initFn) || ts.isFunctionExpression(initFn)) &&
                fnReturnsDirectHttpClientCall(initFn)
              ) {
                let retExpr: ts.Expression | undefined
                if (!ts.isBlock(initFn.body)) retExpr = initFn.body
                else {
                  const stmts = initFn.body.statements.filter((s) => !ts.isEmptyStatement(s))
                  if (stmts.length === 1 && ts.isReturnStatement(stmts[0]!)) {
                    retExpr = stmts[0]!.expression
                  }
                }
                if (retExpr) {
                  const retCall = unwrapValueExpr(retExpr)
                  if (ts.isCallExpression(retCall)) {
                    const called = resolveHttpClientExpr(retCall.expression)
                    if (called) return called
                  }
                }
              }
              return null
            }
          }
          return null
        }

        const visitHttpFn = (fnNode: ts.Node): void => {
          if (ts.isCallExpression(fnNode)) {
            // Never descend into nested `scopeResource(...)` calls inside an `http: () => ...`
            // callback: the inner `scopeResource` owns its own `http` properties and descending
            // here would produce overlapping edits!
            if (
              fnNode.arguments.length >= 1 &&
              matchRuntimeMemberCall(fnNode, 'scopeResource', localScopeBindings)
            ) {
              return
            }
            const shallowMatch = matchRuntimeMemberCall(
              fnNode,
              'shallowHttp',
              localShallowHttpBindings,
            )
            if (shallowMatch && fnNode.arguments.length === 3) {
              const shallowHttpArg = resolveHttpClientExpr(fnNode.arguments[2]!)
              if (shallowHttpArg) {
                const httpHelper = resolveResourceHttpForSite(fnNode.arguments[2]!)
                const viewerExpr = resolveViewerForSite(fnNode.arguments[2]!)
                edits.push({
                  start: fnNode.arguments[2]!.getStart(sf),
                  end: fnNode.arguments[2]!.getEnd(),
                  text: `() => ${httpHelper}(${viewerExpr}, ${shallowHttpArg})`,
                })
                wrappedThisScope = true
                return
              }
            }
            if (fnNode.arguments.length === 0) {
              const calledHttp = resolveHttpClientExpr(fnNode.expression)
              if (calledHttp) {
                const httpHelper = resolveResourceHttpForSite(fnNode)
                const viewerExpr = resolveViewerForSite(fnNode)
                edits.push({
                  start: fnNode.getStart(sf),
                  end: fnNode.getEnd(),
                  text: `${httpHelper}(${viewerExpr}, ${calledHttp})`,
                })
                wrappedThisScope = true
                return
              }
            }
          }
          ts.forEachChild(fnNode, visitHttpFn)
        }

        const visitBody = (inner: ts.Node): void => {
          // Stop before descending into nested `scopeResource(...)` calls so each scope owns ONLY
          // its own direct `http` properties and never produces overlapping edits!
          if (
            ts.isCallExpression(inner) &&
            inner.arguments.length >= 1 &&
            matchRuntimeMemberCall(inner, 'scopeResource', localScopeBindings)
          ) {
            return
          }
          if (ts.isObjectLiteralExpression(inner)) {
            // Check for spread transports (`{ ...transport, name: ... }`) carrying an unguarded
            // `http` client when no later explicit `http` property overrides the spread.
            let lastSpreadWithHttp: { spread: ts.SpreadAssignment; factoryExpr: string } | null =
              null
            for (const prop of inner.properties) {
              if (ts.isSpreadAssignment(prop)) {
                const unwrappedSpread = unwrapValueExpr(prop.expression)
                if (ts.isObjectLiteralExpression(unwrappedSpread)) continue
                const spreadObj = resolveSpreadObjectLiteral(prop.expression)
                if (spreadObj) {
                  const rawHttp = objectLiteralContainsUnguardedHttp(spreadObj)
                  if (rawHttp) {
                    const factoryExpr = ts.isIdentifier(unwrappedSpread)
                      ? `${unwrappedSpread.text}.http`
                      : rawHttp
                    lastSpreadWithHttp = { spread: prop, factoryExpr }
                  }
                }
              } else if (
                (ts.isShorthandPropertyAssignment(prop) && prop.name.text === 'http') ||
                (ts.isPropertyAssignment(prop) && isHttpPropertyName(prop.name)) ||
                (ts.isMethodDeclaration(prop) && isHttpPropertyName(prop.name))
              ) {
                // An explicit `http` property after the spread overrides it (and is visited below).
                lastSpreadWithHttp = null
              }
            }
            if (lastSpreadWithHttp) {
              const httpHelper = resolveResourceHttpForSite(lastSpreadWithHttp.spread)
              const viewerExpr = resolveViewerForSite(lastSpreadWithHttp.spread)
              edits.push({
                start: lastSpreadWithHttp.spread.getEnd(),
                end: lastSpreadWithHttp.spread.getEnd(),
                text: `, http: () => ${httpHelper}(${viewerExpr}, ${lastSpreadWithHttp.factoryExpr})`,
              })
              wrappedThisScope = true
            }
          }
          if (
            ts.isShorthandPropertyAssignment(inner) &&
            inner.name.text === 'http' &&
            findScopedBinding(inner, 'http', localHttpClientBindings)
          ) {
            const httpHelper = resolveResourceHttpForSite(inner)
            const viewerExpr = resolveViewerForSite(inner)
            edits.push({
              start: inner.getStart(sf),
              end: inner.getEnd(),
              text: `http: () => ${httpHelper}(${viewerExpr}, http)`,
            })
            wrappedThisScope = true
            return
          }
          if (ts.isMethodDeclaration(inner) && isHttpPropertyName(inner.name) && inner.body) {
            visitHttpFn(inner.body)
            return
          }
          if (ts.isPropertyAssignment(inner) && isHttpPropertyName(inner.name)) {
            const directHttp = resolveHttpClientExpr(inner.initializer)
            if (directHttp) {
              const httpHelper = resolveResourceHttpForSite(inner.initializer)
              const viewerExpr = resolveViewerForSite(inner.initializer)
              edits.push({
                start: inner.initializer.getStart(sf),
                end: inner.initializer.getEnd(),
                text: `() => ${httpHelper}(${viewerExpr}, ${directHttp})`,
              })
              wrappedThisScope = true
              return
            }
            // Shallow itemBase or arrow wrapper (`http: () => getHttpClient()` or
            // `http: () => { const client: ResourceHttp = getHttpClient(); ... }`).
            const unwrappedInit = unwrapValueExpr(inner.initializer)
            if (ts.isArrowFunction(unwrappedInit) || ts.isFunctionExpression(unwrappedInit)) {
              visitHttpFn(unwrappedInit)
              return
            }
          }
          ts.forEachChild(inner, visitBody)
        }
        visitBody(cb.body)

        if (wrappedThisScope) {
          needsHttpWrap = true
          if (cb.parameters.length === 0) {
            // Synthesize a parameter when the callback had zero parameters (`scopeResource(() => ...)`).
            const openParen = diskContent.indexOf('(', cb.getStart(sf))
            if (openParen >= 0) {
              edits.push({ start: openParen + 1, end: openParen + 1, text: viewerParamName })
            }
          } else if (isDestructuredViewerParam && viewerParam) {
            // Replace destructured parameter (e.g. `({ length })`) with a fresh identifier and
            // bind `let { length } = __mlclViewer` (preserving JS/TS parameter mutability!) at the
            // top of the callback body so destructured bindings and `resourceHttp(__mlclViewer, ...)`
            // compile and run cleanly!
            const patternText = viewerParam.name.getText(sf)
            edits.push({
              start: viewerParam.name.getStart(sf),
              end: viewerParam.name.getEnd(),
              text: viewerParamName,
            })
            if (ts.isBlock(cb.body)) {
              const bodyOpenBrace = cb.body.getStart(sf) + 1
              edits.push({
                start: bodyOpenBrace,
                end: bodyOpenBrace,
                text: `\nlet ${patternText} = ${viewerParamName}\n`,
              })
            } else {
              edits.push({
                start: cb.body.getStart(sf),
                end: cb.body.getStart(sf),
                text: `{ let ${patternText} = ${viewerParamName}; return (`,
              })
              edits.push({
                start: cb.body.getEnd(),
                end: cb.body.getEnd(),
                text: `) }`,
              })
            }
          } else if (aliasedViewerLocal && existingViewerName) {
            // Capture the outer viewer parameter at the top of `cb.body` when a nested callback
            // shadows `v` (e.g. `http: () => { const v = 5; return getClient() }`, avoiding TS2345).
            const viewerBindingSource = isRestViewerParam
              ? `${existingViewerName}[0]`
              : existingViewerName
            if (ts.isBlock(cb.body)) {
              const bodyOpenBrace = cb.body.getStart(sf) + 1
              edits.push({
                start: bodyOpenBrace,
                end: bodyOpenBrace,
                text: `\nconst ${aliasedViewerLocal} = ${viewerBindingSource}\n`,
              })
            } else {
              edits.push({
                start: cb.body.getStart(sf),
                end: cb.body.getStart(sf),
                text: `{ const ${aliasedViewerLocal} = ${viewerBindingSource}; return (`,
              })
              edits.push({
                start: cb.body.getEnd(),
                end: cb.body.getEnd(),
                text: `) }`,
              })
            }
          }
        }
      }
    }
    ts.forEachChild(node, visitScopeCalls)
  }
  visitScopeCalls(sf)

  const trailingImportSep = (pos: number): string =>
    /^[ \t]*(?:\r?\n|$)/.test(diskContent.slice(pos)) ? '' : '\n'

  // Repoint any managed type specifiers inside `import type { ... } from './_runtime*.js'` while
  // preserving custom user type exports on the original customized `./_runtime.js` module!
  let repointedTypeImport = false
  for (const typeImport of runtimeTypeOnlyImports) {
    if (
      !ts.isStringLiteral(typeImport.moduleSpecifier) ||
      typeImport.moduleSpecifier.text === targetRuntimeImport
    ) {
      continue
    }
    const origSpec = typeImport.moduleSpecifier.text
    const bindings = typeImport.importClause?.namedBindings
    if (bindings && ts.isNamedImports(bindings)) {
      const managedSpecs: string[] = []
      const customSpecs: string[] = []
      for (const el of bindings.elements) {
        const imported = (el.propertyName ?? el.name).text
        if (ALL_MANAGED_RUNTIME_EXPORTS.has(imported)) managedSpecs.push(el.getText(sf))
        else customSpecs.push(el.getText(sf))
      }
      if (managedSpecs.length === 0) continue
      repointedTypeImport = true
      if (customSpecs.length === 0) {
        edits.push({
          start: typeImport.moduleSpecifier.getStart(sf),
          end: typeImport.moduleSpecifier.getEnd(),
          text: `'${targetRuntimeImport}'`,
        })
      } else {
        const prefix = typeImport.importClause?.isTypeOnly ? 'import type' : 'import'
        edits.push({
          start: typeImport.getStart(sf),
          end: typeImport.getEnd(),
          text:
            `${prefix} { ${customSpecs.join(', ')} } from '${origSpec}'\n` +
            `${prefix} { ${managedSpecs.join(', ')} } from '${targetRuntimeImport}'` +
            trailingImportSep(typeImport.getEnd()),
        })
      }
    } else if (bindings && ts.isNamespaceImport(bindings)) {
      const nsName = bindings.name.text
      const usage = analyzeNamespaceImportUsage(sf, typeImport, nsName)
      if (usage.hasCustomOrOpaqueRef && usage.managedRefIdents.length === 0) continue
      repointedTypeImport = true
      if (usage.hasCustomOrOpaqueRef && usage.managedRefIdents.length > 0) {
        const managedTypeNs = pickFreshIdentifier(
          '__mlclRuntimeTypes',
          '__mlclRuntimeTypes',
          usedIdentifiers,
        )
        edits.push({
          start: typeImport.getEnd(),
          end: typeImport.getEnd(),
          text: `\nimport type * as ${managedTypeNs} from '${targetRuntimeImport}'${trailingImportSep(typeImport.getEnd())}`,
        })
        for (const ident of usage.managedRefIdents) {
          edits.push({ start: ident.getStart(sf), end: ident.getEnd(), text: managedTypeNs })
        }
      } else {
        edits.push({
          start: typeImport.moduleSpecifier.getStart(sf),
          end: typeImport.moduleSpecifier.getEnd(),
          text: `'${targetRuntimeImport}'`,
        })
      }
    } else if (!typeImport.importClause?.name) {
      edits.push({
        start: typeImport.moduleSpecifier.getStart(sf),
        end: typeImport.moduleSpecifier.getEnd(),
        text: `'${targetRuntimeImport}'`,
      })
      repointedTypeImport = true
    }
  }

  // Always detect and replace inline stock public viewer stubs (`getResourceViewer() { return 'public' }`,
  // `useResourceViewer`, `getWriteViewer`, `scopeResource`) EVEN WHEN the file already imports
  // another value helper such as `readPage` from `./_runtime.js`!
  const inlineViewerStmt = sf.statements.find(isInlinePublicViewerDecl)
  const removedStmts = new Set<ts.Statement>()
  const neededRuntimeHelpers = new Set<string>()
  let reexportKind: 'none' | 'named' | 'default' = 'none'
  if (inlineViewerStmt) {
    removedStmts.add(inlineViewerStmt)
    if (hasExportKeyword(inlineViewerStmt)) {
      reexportKind = hasDefaultKeyword(inlineViewerStmt) ? 'default' : 'named'
    }
  }
  for (const stmt of sf.statements) {
    const stockName = isStockInlineRuntimeHelper(stmt, sf)
    if (stockName) {
      removedStmts.add(stmt)
      neededRuntimeHelpers.add(stockName)
    }
  }

  if (runtimeValueImports.length === 0 && !inlineViewerStmt && !needsHttpWrap) {
    return null
  }

  if (needsNamedResourceHttp) {
    neededRuntimeHelpers.add('resourceHttp')
  }

  for (const stmt of removedStmts) {
    if (stmt === inlineViewerStmt && reexportKind === 'default') {
      edits.push({
        start: stmt.getStart(sf),
        end: stmt.getEnd(),
        text: 'export default getResourceViewer',
      })
    } else if (stmt === inlineViewerStmt && reexportKind === 'named') {
      edits.push({
        start: stmt.getStart(sf),
        end: stmt.getEnd(),
        text: 'export { getResourceViewer }',
      })
    } else {
      edits.push({ start: stmt.getStart(sf), end: stmt.getEnd(), text: '' })
    }
  }

  if (removedStmts.size > 0) {
    // Collect identifiers still referenced outside imports and removed stock stubs:
    // 1. If any remaining statement (including a custom export, customized `useResourceViewer`, or
    //    `export { getResourceViewer }` / `export default getResourceViewer`) references
    //    `getResourceViewer`, import it from `_runtime` so it never breaks with TS2304.
    // 2. Prune observer imports (`computed`, `readable`, `Signal`, `Readable`) that were ONLY
    //    used by the removed stock `useResourceViewer` function.
    const remainingIds = new Set<string>()
    const collectRemaining = (node: ts.Node): void => {
      if (ts.isIdentifier(node)) remainingIds.add(node.text)
      ts.forEachChild(node, collectRemaining)
    }
    for (const stmt of sf.statements) {
      if (ts.isImportDeclaration(stmt) || removedStmts.has(stmt)) continue
      collectRemaining(stmt)
    }
    if (inlineViewerStmt && (reexportKind !== 'none' || remainingIds.has('getResourceViewer'))) {
      neededRuntimeHelpers.add('getResourceViewer')
    }
    for (const stmt of sf.statements) {
      if (
        !ts.isImportDeclaration(stmt) ||
        !ts.isStringLiteral(stmt.moduleSpecifier) ||
        !OBSERVER_IMPORT_SOURCES.has(stmt.moduleSpecifier.text)
      ) {
        continue
      }
      const bindings = stmt.importClause?.namedBindings
      if (!bindings || !ts.isNamedImports(bindings)) continue
      const kept = bindings.elements.filter((el) => remainingIds.has(el.name.text))
      if (kept.length === bindings.elements.length) continue
      if (kept.length === 0) {
        edits.push({ start: stmt.getStart(sf), end: stmt.getEnd(), text: '' })
      } else {
        const prefix = stmt.importClause?.isTypeOnly ? 'import type' : 'import'
        edits.push({
          start: stmt.getStart(sf),
          end: stmt.getEnd(),
          text: `${prefix} { ${kept.map((el) => el.getText(sf)).join(', ')} } from '${stmt.moduleSpecifier.text}'${trailingImportSep(stmt.getEnd())}`,
        })
      }
    }
  }

  const missingRuntimeSpecs: string[] = []
  for (const helper of neededRuntimeHelpers) {
    if (helper === 'resourceHttp') {
      if (existingResourceHttpLocal !== null) continue
      missingRuntimeSpecs.push(
        resourceHttpLocal === 'resourceHttp'
          ? 'resourceHttp'
          : `resourceHttp as ${resourceHttpLocal}`,
      )
    } else {
      if (existingUnaliasedRuntimeHelpers.has(helper)) continue
      missingRuntimeSpecs.push(helper)
    }
  }
  if (aliasedResourceHttpLocal) {
    missingRuntimeSpecs.push(`resourceHttp as ${aliasedResourceHttpLocal}`)
  }

  if (runtimeValueImports.length > 0) {
    const allPointToTarget = runtimeValueImports.every(
      (decl) =>
        ts.isStringLiteral(decl.moduleSpecifier) &&
        decl.moduleSpecifier.text === targetRuntimeImport,
    )
    if (
      allPointToTarget &&
      !repointedTypeImport &&
      missingRuntimeSpecs.length === 0 &&
      !needsHttpWrap &&
      removedStmts.size === 0
    ) {
      return null
    }
    const primaryValueImport =
      runtimeValueImports.find(
        (decl) =>
          ts.isStringLiteral(decl.moduleSpecifier) &&
          decl.moduleSpecifier.text === targetRuntimeImport,
      ) ?? runtimeValueImports[0]!
    for (const valueImport of runtimeValueImports) {
      const origSpec = ts.isStringLiteral(valueImport.moduleSpecifier)
        ? valueImport.moduleSpecifier.text
        : targetRuntimeImport
      const defaultName = valueImport.importClause?.name?.text
      const bindings = valueImport.importClause?.namedBindings
      const splitManagedNs = splitNamespaceTarget.get(valueImport)
      if (bindings && ts.isNamedImports(bindings)) {
        const managedSpecs: string[] = []
        const customSpecs: string[] = []
        for (const el of bindings.elements) {
          const imported = (el.propertyName ?? el.name).text
          if (origSpec === targetRuntimeImport || ALL_MANAGED_RUNTIME_EXPORTS.has(imported)) {
            managedSpecs.push(el.getText(sf))
          } else {
            customSpecs.push(el.getText(sf))
          }
        }
        const nextManaged = [
          ...new Set([
            ...managedSpecs,
            ...(valueImport === primaryValueImport ? missingRuntimeSpecs : []),
          ]),
        ].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
        const lines: string[] = []
        if (origSpec === targetRuntimeImport) {
          if (defaultName && nextManaged.length > 0) {
            lines.push(`import ${defaultName}, { ${nextManaged.join(', ')} } from '${origSpec}'`)
          } else if (defaultName) {
            lines.push(`import ${defaultName} from '${origSpec}'`)
          } else if (nextManaged.length > 0) {
            lines.push(`import { ${nextManaged.join(', ')} } from '${targetRuntimeImport}'`)
          }
        } else {
          if (defaultName && customSpecs.length > 0) {
            lines.push(`import ${defaultName}, { ${customSpecs.join(', ')} } from '${origSpec}'`)
          } else if (defaultName) {
            lines.push(`import ${defaultName} from '${origSpec}'`)
          } else if (customSpecs.length > 0) {
            lines.push(`import { ${customSpecs.join(', ')} } from '${origSpec}'`)
          }
          if (nextManaged.length > 0) {
            lines.push(`import { ${nextManaged.join(', ')} } from '${targetRuntimeImport}'`)
          }
        }
        if (lines.length > 0) {
          edits.push({
            start: valueImport.getStart(sf),
            end: valueImport.getEnd(),
            text: `${lines.join('\n')}${trailingImportSep(valueImport.getEnd())}`,
          })
        }
      } else if (splitManagedNs) {
        // Mixed namespace import (`import * as rt from './_runtime.js'` with BOTH custom members
        // like `rt.myHelper()` and managed members like `rt.scopeResource(...)` or destructured
        // `const { useResourceViewer } = rt` / `export const a = 1, { useResourceViewer, ...rest } = rt, b = 2`):
        // preserve `rt` untouched on `origSpec`, add a fresh managed namespace import for
        // `targetRuntimeImport`, preserve `export` across split statements and multi-declarators,
        // omit moved managed keys when a rest pattern (`...rest`) is present, drop obsolete rest
        // bindings that have zero remaining references (zero TS6133 under `noUnusedLocals`), and
        // absorb inner `scopeResource(...)` edits cleanly inside split statements in one pass!
        const splitInfo = splitNamespaceImports.get(valueImport)!
        const renderCustomInit = (
          sourceNsName: string,
          managedElements: readonly ts.BindingElement[],
          customElements: readonly ts.BindingElement[],
        ): string => {
          const hasRest = customElements.some((el) => Boolean(el.dotDotDotToken))
          if (!hasRest) return sourceNsName
          const skipEntries = managedElements
            .map((el) => bindingElementPropertyKey(el))
            .filter((k): k is string => k !== null)
            .map((key) => {
              const skipId = pickFreshIdentifier('_mlclSkip', '_mlclSkip', usedIdentifiers)
              const keySyntax = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
              return `${keySyntax}: ${skipId}`
            })
          if (skipEntries.length === 0) return sourceNsName
          const restTemp = pickFreshIdentifier('_mlclRest', '_mlclRest', usedIdentifiers)
          return `(({ ${skipEntries.join(', ')}, ...${restTemp} }: typeof ${sourceNsName}) => ${restTemp})(${sourceNsName})`
        }

        const destructByVarStmt = new Map<
          ts.VariableStatement,
          Map<ts.VariableDeclaration, SplitNamespaceDestructuring>
        >()
        const standaloneDestructs: SplitNamespaceDestructuring[] = []
        const seenSplitDecls = new Set<ts.VariableDeclaration>()
        const enqueueDestruct = (item: SplitNamespaceDestructuring): void => {
          seenSplitDecls.add(item.decl)
          const declList = item.decl.parent
          const varStmt = declList?.parent
          if (
            declList &&
            ts.isVariableDeclarationList(declList) &&
            varStmt &&
            ts.isVariableStatement(varStmt)
          ) {
            let map = destructByVarStmt.get(varStmt)
            if (!map) {
              map = new Map()
              destructByVarStmt.set(varStmt, map)
            }
            map.set(item.decl, item)
          } else {
            standaloneDestructs.push(item)
          }
        }
        for (const item of splitInfo.managedDestructurings) {
          const obsoleteRestEl = splitInfo.obsoleteRestDecls.get(item.decl)
          const filteredCustom = obsoleteRestEl
            ? item.customElements.filter((el) => el !== obsoleteRestEl)
            : item.customElements
          enqueueDestruct({
            decl: item.decl,
            sourceNsName: item.sourceNsName,
            managedElements: item.managedElements,
            customElements: filteredCustom,
          })
        }
        for (const [obsoleteDecl, obsoleteRestEl] of splitInfo.obsoleteRestDecls) {
          if (seenSplitDecls.has(obsoleteDecl)) continue
          if (!ts.isObjectBindingPattern(obsoleteDecl.name)) continue
          const remainingCustom = obsoleteDecl.name.elements.filter((el) => el !== obsoleteRestEl)
          enqueueDestruct({
            decl: obsoleteDecl,
            sourceNsName: obsoleteDecl.initializer
              ? obsoleteDecl.initializer.getText(sf)
              : splitInfo.nsName,
            managedElements: [],
            customElements: remainingCustom,
          })
        }

        const replacedRanges: Array<{ start: number; end: number }> = [
          ...[...destructByVarStmt.keys()].map((vs) => ({
            start: vs.getStart(sf),
            end: vs.getEnd(),
          })),
          ...standaloneDestructs.map((sd) => ({
            start: sd.decl.getStart(sf),
            end: sd.decl.getEnd(),
          })),
        ]
        const isInsideReplacedRange = (start: number, end: number): boolean =>
          replacedRanges.some((r) => start >= r.start && end <= r.end)

        for (const ident of splitInfo.managedRefIdents) {
          const s = ident.getStart(sf)
          const e = ident.getEnd()
          if (isInsideReplacedRange(s, e)) continue
          edits.push({ start: s, end: e, text: splitManagedNs })
        }

        const absorbedEditIndices = new Set<number>()
        const absorbedManagedIdents = new Set<ts.Identifier>()
        const renderNodeWithAbsorbedEdits = (node: ts.Node): string => {
          const rStart = node.getStart(sf)
          const rEnd = node.getEnd()
          const subEdits: Array<{ start: number; end: number; text: string }> = []
          for (let idx = 0; idx < edits.length; idx++) {
            if (absorbedEditIndices.has(idx)) continue
            const ed = edits[idx]!
            if (ed.start >= rStart && ed.end <= rEnd) {
              absorbedEditIndices.add(idx)
              subEdits.push(ed)
            }
          }
          for (const id of splitInfo.managedRefIdents) {
            if (absorbedManagedIdents.has(id)) continue
            const idStart = id.getStart(sf)
            const idEnd = id.getEnd()
            if (idStart >= rStart && idEnd <= rEnd) {
              absorbedManagedIdents.add(id)
              subEdits.push({ start: idStart, end: idEnd, text: splitManagedNs })
            }
          }
          if (subEdits.length === 0) return node.getText(sf)
          let text = node.getText(sf)
          let minStart = Number.POSITIVE_INFINITY
          const seenSub = new Set<string>()
          for (const ed of subEdits.sort((a, b) => b.start - a.start || b.end - a.end)) {
            const key = `${ed.start}:${ed.end}:${ed.text}`
            if (seenSub.has(key) || ed.end > minStart) continue
            seenSub.add(key)
            text = `${text.slice(0, ed.start - rStart)}${ed.text}${text.slice(ed.end - rStart)}`
            minStart = ed.start
          }
          return text
        }

        const collectPatternBoundNames = (pattern: ts.BindingName, out: Set<string>): void => {
          if (ts.isIdentifier(pattern)) {
            out.add(pattern.text)
            return
          }
          for (const el of pattern.elements) {
            if (!ts.isOmittedExpression(el)) collectPatternBoundNames(el.name, out)
          }
        }
        const collectElementExprRefs = (el: ts.BindingElement, out: Set<string>): void => {
          const visitRef = (n: ts.Node): void => {
            if (ts.isIdentifier(n) && !isNonReferenceIdentifierPosition(n)) out.add(n.text)
            ts.forEachChild(n, visitRef)
          }
          if (el.initializer) visitRef(el.initializer)
          if (el.propertyName && ts.isComputedPropertyName(el.propertyName)) {
            visitRef(el.propertyName.expression)
          }
          const visitNestedDefaults = (pat: ts.BindingName): void => {
            if (ts.isIdentifier(pat)) return
            for (const sub of pat.elements) {
              if (ts.isOmittedExpression(sub)) continue
              if (sub.initializer) visitRef(sub.initializer)
              visitNestedDefaults(sub.name)
            }
          }
          visitNestedDefaults(el.name)
        }
        const buildOrderedSplitPieces = (
          split: SplitNamespaceDestructuring,
        ): Array<{
          kind: 'custom' | 'managed'
          elements: ts.BindingElement[]
          initExpr: string
        }> => {
          const customInit = renderCustomInit(
            split.sourceNsName,
            split.managedElements,
            split.customElements,
          )
          if (split.customElements.length === 0) {
            return split.managedElements.length > 0
              ? [{ kind: 'managed', elements: split.managedElements, initExpr: splitManagedNs }]
              : []
          }
          if (split.managedElements.length === 0) {
            return [{ kind: 'custom', elements: split.customElements, initExpr: customInit }]
          }
          const managedBound = new Set<string>()
          const customBound = new Set<string>()
          const managedRefs = new Set<string>()
          const customRefs = new Set<string>()
          for (const el of split.managedElements) {
            collectPatternBoundNames(el.name, managedBound)
            collectElementExprRefs(el, managedRefs)
          }
          for (const el of split.customElements) {
            collectPatternBoundNames(el.name, customBound)
            collectElementExprRefs(el, customRefs)
          }
          const customDependsOnManaged = [...customRefs].some((r) => managedBound.has(r))
          const managedDependsOnCustom = [...managedRefs].some((r) => customBound.has(r))
          if (customDependsOnManaged && !managedDependsOnCustom) {
            return [
              { kind: 'managed', elements: split.managedElements, initExpr: splitManagedNs },
              { kind: 'custom', elements: split.customElements, initExpr: customInit },
            ]
          }
          if (customDependsOnManaged && managedDependsOnCustom) {
            // Interleaved dependencies: preserve exact source left-to-right runs so every default
            // initializer sees earlier bindings in declaration order (zero TS2448 / TS2454).
            const managedSet = new Set(split.managedElements)
            const customSet = new Set(split.customElements)
            const runs: Array<{
              kind: 'custom' | 'managed'
              elements: ts.BindingElement[]
              initExpr: string
            }> = []
            if (ts.isObjectBindingPattern(split.decl.name)) {
              for (const el of split.decl.name.elements) {
                const kind = managedSet.has(el) ? 'managed' : customSet.has(el) ? 'custom' : null
                if (!kind) continue
                const last = runs.at(-1)
                if (last && last.kind === kind) {
                  last.elements.push(el)
                } else {
                  runs.push({
                    kind,
                    elements: [el],
                    initExpr: kind === 'managed' ? splitManagedNs : split.sourceNsName,
                  })
                }
              }
              const lastCustomRun = [...runs].reverse().find((r) => r.kind === 'custom')
              if (
                lastCustomRun &&
                lastCustomRun.elements.some((el) => Boolean(el.dotDotDotToken))
              ) {
                lastCustomRun.initExpr = customInit
              }
            }
            if (runs.length > 0) return runs
          }
          return [
            { kind: 'custom', elements: split.customElements, initExpr: customInit },
            { kind: 'managed', elements: split.managedElements, initExpr: splitManagedNs },
          ]
        }

        // Emit split VariableStatements and standalone destructurings strictly INNERMOST-FIRST
        // (ascending by span length) so nested destructurings inside a sibling declarator's
        // callback (e.g. `export const { scopeResource, myHelper } = rt, view = scopeResource(() => {
        // const { useResourceViewer, myHelper: h } = rt; ... })`) are cleanly absorbed into the
        // outer split in ONE single pass (pass 2 returns `null`, 0 TS diagnostics)!
        type SplitEmitUnit =
          | {
              kind: 'varStmt'
              start: number
              end: number
              varStmt: ts.VariableStatement
              declMap: Map<ts.VariableDeclaration, SplitNamespaceDestructuring>
            }
          | {
              kind: 'standalone'
              start: number
              end: number
              item: SplitNamespaceDestructuring
            }
        const splitUnits: SplitEmitUnit[] = [
          ...[...destructByVarStmt.entries()].map(([varStmt, declMap]) => ({
            kind: 'varStmt' as const,
            start: varStmt.getStart(sf),
            end: varStmt.getEnd(),
            varStmt,
            declMap,
          })),
          ...standaloneDestructs.map((item) => ({
            kind: 'standalone' as const,
            start: item.decl.getStart(sf),
            end: item.decl.getEnd(),
            item,
          })),
        ].sort((a, b) => a.end - a.start - (b.end - b.start) || b.start - a.start)

        for (const unit of splitUnits) {
          if (unit.kind === 'varStmt') {
            const { varStmt, declMap } = unit
            const declList = varStmt.declarationList
            const hasExport = Boolean(
              ts.getModifiers(varStmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword),
            )
            const kw =
              (declList.flags & ts.NodeFlags.Const) !== 0
                ? 'const'
                : (declList.flags & ts.NodeFlags.Let) !== 0
                  ? 'let'
                  : 'var'
            const prefix = `${hasExport ? 'export ' : ''}${kw}`
            const outLines: string[] = []
            for (const d of declList.declarations) {
              const split = declMap.get(d)
              if (!split) {
                outLines.push(`${prefix} ${renderNodeWithAbsorbedEdits(d)}`)
              } else {
                for (const piece of buildOrderedSplitPieces(split)) {
                  const elemText = piece.elements
                    .map((el) => renderNodeWithAbsorbedEdits(el))
                    .join(', ')
                  outLines.push(`${prefix} { ${elemText} } = ${piece.initExpr}`)
                }
              }
            }
            // Preserve a trailing semicolon (or insert one when another statement follows on the
            // same line, e.g. `const { useResourceViewer, myHelper } = rt; export const view = ...`)
            // so split statements NEVER fuse with a following statement on the same line!
            if (outLines.length === 0) {
              edits.push({ start: varStmt.getStart(sf), end: varStmt.getEnd(), text: '' })
            } else {
              const hadSemicolon = varStmt.getText(sf).trimEnd().endsWith(';')
              const trailingSameLineStmt = !/^[ \t]*(?:\r?\n|$|})/.test(
                diskContent.slice(varStmt.getEnd()),
              )
              const needsTrailingSemi = hadSemicolon || trailingSameLineStmt
              const replacement = needsTrailingSemi
                ? `${outLines.join(';\n')};`
                : outLines.join('\n')
              edits.push({
                start: varStmt.getStart(sf),
                end: varStmt.getEnd(),
                text: replacement,
              })
            }
          } else {
            const { item } = unit
            const parts = buildOrderedSplitPieces(item).map((piece) => {
              const elemText = piece.elements
                .map((el) => renderNodeWithAbsorbedEdits(el))
                .join(', ')
              return `{ ${elemText} } = ${piece.initExpr}`
            })
            edits.push({
              start: item.decl.getStart(sf),
              end: item.decl.getEnd(),
              text: parts.join(', '),
            })
          }
        }
        if (absorbedEditIndices.size > 0) {
          for (let idx = edits.length - 1; idx >= 0; idx--) {
            if (absorbedEditIndices.has(idx)) edits.splice(idx, 1)
          }
        }
        const extraImports = [`import * as ${splitManagedNs} from '${targetRuntimeImport}'`]
        if (valueImport === primaryValueImport && missingRuntimeSpecs.length > 0) {
          const sortedSpecs = [...missingRuntimeSpecs].sort((a, b) =>
            a.toLowerCase().localeCompare(b.toLowerCase()),
          )
          extraImports.push(`import { ${sortedSpecs.join(', ')} } from '${targetRuntimeImport}'`)
        }
        edits.push({
          start: valueImport.getEnd(),
          end: valueImport.getEnd(),
          text: `\n${extraImports.join('\n')}${trailingImportSep(valueImport.getEnd())}`,
        })
      } else if (valueImport === primaryValueImport) {
        if (origSpec !== targetRuntimeImport) {
          if (defaultName && bindings && ts.isNamespaceImport(bindings)) {
            edits.push({
              start: valueImport.getStart(sf),
              end: valueImport.getEnd(),
              text:
                `import ${defaultName} from '${origSpec}'\n` +
                `import * as ${bindings.name.text} from '${targetRuntimeImport}'` +
                trailingImportSep(valueImport.getEnd()),
            })
          } else {
            edits.push({
              start: valueImport.moduleSpecifier.getStart(sf),
              end: valueImport.moduleSpecifier.getEnd(),
              text: `'${targetRuntimeImport}'`,
            })
          }
        }
        if (missingRuntimeSpecs.length > 0) {
          const sortedSpecs = [...missingRuntimeSpecs].sort((a, b) =>
            a.toLowerCase().localeCompare(b.toLowerCase()),
          )
          const prefix = lastImportEnd === 0 ? '' : '\n'
          const suffix = lastImportEnd === 0 ? '\n' : trailingImportSep(lastImportEnd)
          edits.push({
            start: lastImportEnd,
            end: lastImportEnd,
            text: `${prefix}import { ${sortedSpecs.join(', ')} } from '${targetRuntimeImport}'${suffix}`,
          })
        }
      } else if (origSpec !== targetRuntimeImport) {
        if (defaultName && bindings && ts.isNamespaceImport(bindings)) {
          edits.push({
            start: valueImport.getStart(sf),
            end: valueImport.getEnd(),
            text:
              `import ${defaultName} from '${origSpec}'\n` +
              `import * as ${bindings.name.text} from '${targetRuntimeImport}'` +
              trailingImportSep(valueImport.getEnd()),
          })
        } else {
          edits.push({
            start: valueImport.moduleSpecifier.getStart(sf),
            end: valueImport.moduleSpecifier.getEnd(),
            text: `'${targetRuntimeImport}'`,
          })
        }
      }
    }
  } else {
    const sortedSpecs = [...missingRuntimeSpecs].sort((a, b) =>
      a.toLowerCase().localeCompare(b.toLowerCase()),
    )
    const prefix = lastImportEnd === 0 ? '' : '\n'
    const suffix = lastImportEnd === 0 ? '\n' : trailingImportSep(lastImportEnd)
    const importLine = `${prefix}import { ${sortedSpecs.join(', ')} } from '${targetRuntimeImport}'${suffix}`
    edits.push({ start: lastImportEnd, end: lastImportEnd, text: importLine })
  }

  // Enforce a strict non-overlapping edit invariant (defense-in-depth): deduplicate identical
  // edits and skip any edit whose span overlaps an already-applied later edit.
  const seenEdits = new Set<string>()
  let minAppliedStart = Number.POSITIVE_INFINITY
  let updated = diskContent
  for (const edit of edits.sort((a, b) => b.start - a.start || b.end - a.end)) {
    const key = `${edit.start}:${edit.end}:${edit.text}`
    if (seenEdits.has(key)) continue
    if (edit.end > minAppliedStart) continue
    seenEdits.add(key)
    updated = `${updated.slice(0, edit.start)}${edit.text}${updated.slice(edit.end)}`
    minAppliedStart = edit.start
  }
  return sortImportStatements(updated, targetPath)
}

async function upgradeGeneratedPublicClientForAuth(
  diskContent: string,
  clientResource: string,
  targetRuntimeImport: string,
  httpPackageName: string,
  httpClientName: string,
  targetPath: string,
): Promise<string | null> {
  const upgraded = upgradeGeneratedPublicClientForAuthSync(
    diskContent,
    clientResource,
    targetRuntimeImport,
    httpPackageName,
    httpClientName,
    targetPath,
  )
  if (upgraded === null) return null
  return formatGeneratedSource(upgraded, targetPath)
}

/** Whether `diskContent` is an mlcl-generated client importing `runtimeImport`. */
function isGeneratedClientUsingRuntime(
  diskContent: string,
  clientResource: string,
  runtimeImport: string,
): boolean {
  return (
    diskContent.includes(`Generated by mlcl for ${clientResource}`) &&
    (diskContent.includes(`'${runtimeImport}'`) || diskContent.includes(`"${runtimeImport}"`))
  )
}

/**
 * Precompute the SHA-256 digests of every unmodified canonical public template (plus any
 * registered ESLint digest) for `clientResource` so the final read-and-write critical section can
 * decide synchronously with ZERO awaits whether a file on disk is still unmodified.
 */
async function collectCanonicalPublicShas(
  projectRoot: string,
  registry: Registry,
  declaredWithoutAuth: readonly DeclaredPackage[],
  factory: ResourceModuleFactory,
  factoryPackage: string,
  workspace: string,
  clientResource: string,
  clientPath: string,
  registeredClients: readonly { packageName: string; path: string; sha256?: string }[],
  clientShared: SharedContractSource | undefined,
  clientOpts: PlanAppResourceModuleOptions | undefined,
  extraRuntimeImports: readonly (string | undefined)[] = [],
): Promise<Set<string>> {
  const shas = new Set<string>()
  const entry = registry.packages[clientResource]
  if (!entry) return shas
  const targetPath = join(projectRoot, clientPath)
  const clientWorkspaceRel = relative(join(projectRoot, workspace), targetPath).replaceAll(
    '\\',
    '/',
  )
  const registered = registeredClients.find(
    (item) => item.packageName === clientResource && item.path === clientWorkspaceRel,
  )
  if (registered?.sha256) shas.add(registered.sha256)

  const declaredNames = declaredWithoutAuth.map((item) => item.name)
  const currentEnabled = new Set<string>([
    ...selectOptionalFeatures(declaredNames),
    ...declaredNames.flatMap((name) => {
      const f = registry.packages[name]?.optionalFeature
      return typeof f === 'string' && f ? [f] : []
    }),
  ])
  const runtimeCandidates = [
    ...new Set<string | undefined>([
      undefined,
      SHARED_RESOURCE_RUNTIME_IMPORT,
      MANAGED_RESOURCE_RUNTIME_IMPORT,
      ...extraRuntimeImports,
    ]),
  ]
  for (const rtImport of runtimeCandidates) {
    for (const sharedVariant of clientShared ? [clientShared, undefined] : [undefined]) {
      const candidate = planAppResourceModule(
        clientResource,
        entry,
        factory,
        factoryPackage,
        workspace,
        false,
        currentEnabled,
        sharedVariant,
        rtImport,
        clientOpts,
      )
      if (!candidate) continue
      const formatted = await formatGeneratedSource(candidate.source, targetPath)
      shas.add(sha256Hex(formatted))
    }
  }
  return shas
}

/**
 * Final zero-await read-transform-write step for an existing resource client file: reads the
 * latest bytes on disk and computes any race-reconciled surgical upgrade SYNCHRONOUSLY before
 * calling `writeFile`, so a custom export appended during earlier async planning is NEVER
 * silently overwritten.
 */
async function commitResourceClientUpdate(options: {
  target: string
  clientResource: string
  snapshot: string | null
  plannedNextSource: string | null
  plannedCleanGenerated: boolean
  canonicalAuthSource: string
  canonicalPublicShas: ReadonlySet<string>
  activeRuntimeImport: string | undefined
  factory: ResourceModuleFactory | undefined
  useSharedRuntime: boolean
}): Promise<{ written: boolean; source?: string; cleanGenerated: boolean }> {
  const {
    target,
    clientResource,
    snapshot,
    plannedNextSource,
    plannedCleanGenerated,
    canonicalAuthSource,
    canonicalPublicShas,
    activeRuntimeImport,
    factory,
    useSharedRuntime,
  } = options
  const latest = await readFile(target, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (latest === null) return { written: false, cleanGenerated: false }
  const latestSha = sha256Hex(latest)
  const canonicalAuthSha = sha256Hex(canonicalAuthSource)
  if (latestSha === canonicalAuthSha) {
    return { written: false, cleanGenerated: true }
  }

  let nextSource: string | null = null
  let cleanGenerated = false
  if (snapshot !== null && latestSha === sha256Hex(snapshot)) {
    nextSource = plannedNextSource
    cleanGenerated = plannedCleanGenerated
  } else if (
    latest.includes(`Generated by mlcl for ${clientResource}`) &&
    canonicalPublicShas.has(latestSha)
  ) {
    nextSource = canonicalAuthSource
    cleanGenerated = true
  } else if (useSharedRuntime && factory && activeRuntimeImport) {
    nextSource = upgradeGeneratedPublicClientForAuthSync(
      latest,
      clientResource,
      activeRuntimeImport,
      factory.http.package,
      factory.http.client,
      target,
    )
    cleanGenerated = false
  }

  if (nextSource === null || sha256Hex(nextSource) === latestSha) {
    return { written: false, cleanGenerated: false }
  }
  await writeFile(target, nextSource, 'utf8')
  return { written: true, source: nextSource, cleanGenerated }
}

/**
 * Determine whether a resource client file currently on disk is an unmodified `mlcl`-generated
 * public client (matching its ESLint registration digest or current canonical public template).
 */
async function isUnmodifiedGeneratedPublicClient(
  projectRoot: string,
  registry: Registry,
  declaredWithoutAuth: readonly DeclaredPackage[],
  factory: ResourceModuleFactory,
  factoryPackage: string,
  workspace: string,
  clientResource: string,
  clientPath: string,
  diskContent: string,
  registeredClients: readonly { packageName: string; path: string; sha256?: string }[],
  clientShared: SharedContractSource | undefined,
  clientOpts: PlanAppResourceModuleOptions | undefined,
): Promise<boolean> {
  if (!diskContent.includes(`Generated by mlcl for ${clientResource}`)) return false
  const entry = registry.packages[clientResource]
  if (!entry) return false
  const targetPath = join(projectRoot, clientPath)
  const diskSha = sha256Hex(diskContent)
  const clientWorkspaceRel = relative(join(projectRoot, workspace), targetPath).replaceAll(
    '\\',
    '/',
  )
  const registered = registeredClients.find(
    (item) => item.packageName === clientResource && item.path === clientWorkspaceRel,
  )
  if (registered?.sha256 && diskSha === registered.sha256) {
    return true
  }

  const runtimeImport = /['"](\.\/_runtime(?:\.managed(?:\.\d+)?)?\.js)['"]/.exec(diskContent)?.[1]
  const declaredNames = declaredWithoutAuth.map((item) => item.name)
  const currentEnabled = new Set<string>([
    ...selectOptionalFeatures(declaredNames),
    ...declaredNames.flatMap((name) => {
      const f = registry.packages[name]?.optionalFeature
      return typeof f === 'string' && f ? [f] : []
    }),
  ])
  for (const sharedVariant of clientShared ? [clientShared, undefined] : [undefined]) {
    const candidate = planAppResourceModule(
      clientResource,
      entry,
      factory,
      factoryPackage,
      workspace,
      false,
      currentEnabled,
      sharedVariant,
      runtimeImport,
      clientOpts,
    )
    if (!candidate) continue
    const formatted = await formatGeneratedSource(candidate.source, targetPath)
    if (sha256Hex(formatted) === diskSha) return true
  }
  return false
}

const LEGACY_HEAD_SCOPED_RESOURCES = `function scopeResource<T, Args extends string[]>(
  create: (viewer: string, ...args: Args) => T,
): (viewer: string, ...args: Args) => T {
  let current: string | null = null
  const resources = new Map<string, T>()
  return (viewer, ...args) => {
    if (viewer !== current) {
      current = viewer
      resources.clear()
    }
    const key = JSON.stringify(args)
    const cached = resources.get(key)
    if (cached !== undefined) return cached
    const resource = create(viewer, ...args)
    resources.set(key, resource)
    return resource
  }
}`

const LEGACY_HEAD_OBSERVERS: Record<
  NonNullable<ResourceModuleFactory['recordPage']>['framework'],
  { from: string; imports: string[]; type: string; publicValue: string; body: string }
> = {
  react: {
    from: 'react',
    imports: ['useSyncExternalStore'],
    type: 'string | null',
    publicValue: 'getResourceViewer()',
    body: 'return useSyncExternalStore(watchResourceViewer, getResourceViewer, getResourceViewer)',
  },
  vue: {
    from: 'vue',
    imports: ['onScopeDispose', 'shallowRef'],
    type: '() => string | null',
    publicValue: 'getResourceViewer',
    body: `const viewer = shallowRef(getResourceViewer())
  onScopeDispose(watchResourceViewer((next) => { viewer.value = next }))
  return () => viewer.value`,
  },
  solid: {
    from: 'solid-js',
    imports: ['createSignal', 'onCleanup'],
    type: '() => string | null',
    publicValue: 'getResourceViewer',
    body: `const [viewer, setViewer] = createSignal(getResourceViewer())
  onCleanup(watchResourceViewer(setViewer))
  return viewer`,
  },
  svelte: {
    from: 'svelte/store',
    imports: ['readable'],
    type: 'Readable<string | null>',
    publicValue: 'readable(getResourceViewer())',
    body: 'return readable(getResourceViewer(), watchResourceViewer)',
  },
  angular: {
    from: '@angular/core',
    imports: ['DestroyRef', 'inject', 'signal', 'type Signal'],
    type: 'Signal<string | null>',
    publicValue: 'computed(getResourceViewer)',
    body: `const viewer = signal(getResourceViewer())
  inject(DestroyRef).onDestroy(watchResourceViewer((next) => viewer.set(next)))
  return viewer`,
  },
}

function legacyHeadResourceViewer(
  factory: ResourceModuleFactory,
  auth: boolean,
  reads: boolean,
  writes: boolean,
): { source: string; imports: [string, string[]][]; http: string } {
  const framework = factory.recordPage?.framework
  const observer = reads && framework ? LEGACY_HEAD_OBSERVERS[framework] : null
  const imports: [string, string[]][] = []
  if (auth) {
    imports.push([
      RESOURCE_AUTH_PACKAGE,
      ['getClient as getAuthClient', 'hasClient as hasAuthClient'],
    ])
    imports.push(['@molecule/app-query', ['type ResourceHttp']])
  }
  if (observer && auth) imports.push([observer.from, observer.imports])
  if (observer && !auth && framework === 'angular') {
    imports.push([observer.from, ['computed', 'type Signal']])
  }
  const source = auth
    ? `const identities = new WeakMap<object, number>()
let nextIdentity = 0

function resourceIdentity(object: object): number {
  const known = identities.get(object)
  if (known !== undefined) return known
  const id = ++nextIdentity
  identities.set(object, id)
  return id
}

function getResourceViewer(): string | null {
  if (!hasAuthClient()) return 'public'
  const client = getAuthClient<{ id?: string | number }>()
  const { status, user } = client.getState()
  if (status === 'unauthenticated') return 'public'
  if (status !== 'authenticated' || !user) return null
  const revision = 'getSessionRevision' in client && typeof client.getSessionRevision === 'function'
    ? client.getSessionRevision()
    : undefined
  const account = typeof revision === 'number'
    ? 'session:' + revision
    : user.id != null ? 'account:' + user.id : 'profile:' + resourceIdentity(user)
  return resourceIdentity(client) + ':' + account
}

async function resourceRequest<T>(
  viewer: string,
  send: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (getResourceViewer() !== viewer) throw new Error('The session changed.')
  const owner = new AbortController()
  const stop = watchResourceViewer((active) => {
    if (active !== viewer) owner.abort()
  })
  try {
    const requestSignal = signal ? AbortSignal.any([signal, owner.signal]) : owner.signal
    requestSignal.throwIfAborted()
    const response = await send(requestSignal)
    requestSignal.throwIfAborted()
    if (getResourceViewer() !== viewer) throw new Error('The session changed.')
    return response
  } finally {
    stop()
  }
}

function resourceHttp(viewer: string): ResourceHttp {
  const client: ResourceHttp & ReturnType<typeof ${factory.http.client}> = ${factory.http.client}()
  const writeOptions = (signal: AbortSignal): { signal: AbortSignal; timeoutWithSignal: boolean } =>
    ({ signal, timeoutWithSignal: true })
  return {
    get: (path, options) =>
      resourceRequest(viewer, (signal) => client.get(path, { ...options, signal }), options?.signal),
    post: (path, body) => resourceRequest(viewer, (signal) => client.post(path, body, writeOptions(signal))),
    put: (path, body) => resourceRequest(viewer, (signal) => client.put(path, body, writeOptions(signal))),
    patch: (path, body) => resourceRequest(viewer, (signal) => client.patch(path, body, writeOptions(signal))),
    delete: (path) => resourceRequest(viewer, (signal) => client.delete(path, writeOptions(signal))),
  }
}`
    : `function getResourceViewer(): string | null {
  return 'public'
}`
  const watch = auth
    ? `

function watchResourceViewer(notify: (viewer: string | null) => void): () => void {
  if (!hasAuthClient()) return () => {}
  const stop = getAuthClient().subscribe(() => notify(getResourceViewer()))
  notify(getResourceViewer())
  return stop
}`
    : ''
  const observe = observer
    ? `

function useResourceViewer(): ${observer.type} {
  ${auth ? observer.body : `return ${observer.publicValue}`}
}`
    : ''
  const write = writes
    ? `

function getWriteViewer(): string {
  const viewer = getResourceViewer()
  if (viewer === null) throw new Error('The session is not ready.')
  return viewer
}`
    : ''
  return {
    source: source + watch + observe + write,
    imports,
    http: auth ? '() => resourceHttp(viewer)' : factory.http.client,
  }
}

/**
 * Reconstruct the exact legacy inline-runtime client generated prior to shared `_runtime.ts`
 * extraction (committed HEAD format) so `--contract` recognizes and replaces untouched legacy
 * scaffold clients cleanly without matching any user-edited file.
 */
function planLegacyHeadAppResourceModule(
  resource: string,
  entry: RegistryEntry,
  factory: ResourceModuleFactory,
  factoryPackage: string,
  workspace: string,
  auth: boolean,
  enabledFeatures?: ReadonlySet<string>,
  sharedContracts?: SharedContractSource,
  cliCommand = CLI_COMMAND,
): string | null {
  const activeRoutes = (entry.routes ?? []).filter(
    (route) => !route.optional || !enabledFeatures || enabledFeatures.has(route.optional),
  )
  const collection = resourceCollection(activeRoutes)
  if (!collection) return null
  const name = collection.base.split('/').at(-1) ?? ''
  const short = entry.shortName ?? resource.replace(/^@molecule\/api-resource-/, '')
  if (!SEGMENT.test(name) || !SEGMENT.test(short)) return null
  const exportName = camel(name)
  const typeName = pascal(singular(name))
  const record = entry.responseRecord?.name === typeName ? entry.responseRecord : null
  const idField =
    record && record.fields.some((field) => field.name === collection.param)
      ? collection.param
      : 'id'
  const path = [workspace, factory.directory, `${name}.ts`].filter(Boolean).join('/')
  const itemPath = `${collection.itemBase}/:${collection.param}`
  const documentedRoutes = activeRoutes
    .filter(
      (route) =>
        route.path === collection.base ||
        route.path.startsWith(`${collection.base}/`) ||
        route.path === itemPath ||
        route.path.startsWith(`${itemPath}/`),
    )
    .map((route) => `${route.method.toUpperCase()} ${route.path}`)
  const usedParentArgs = new Set<string>()
  const parentArgs = collection.parents.map((key) => {
    let candidate = camel(key)
    if (RESERVED_PARENT_ARGS.has(candidate)) candidate = `parent${pascal(key)}`
    let unique = candidate
    let n = 2
    while (usedParentArgs.has(unique)) unique = `${candidate}${n++}`
    usedParentArgs.add(unique)
    return unique
  })
  const renderPath = (template: string, suffix = ''): string => {
    const rendered = template.replace(/:([A-Za-z_$][\w$]*)/g, (_m, key: string) => {
      const idx = collection.parents.indexOf(key)
      const argName = idx >= 0 ? parentArgs[idx]! : camel(key)
      return `\${encodeURIComponent(${argName}${suffix})}`
    })
    return rendered.includes('${') ? `\`${rendered}\`` : `'${rendered}'`
  }
  const httpNames = [factory.http.client, factory.http.readList, factory.http.readOne].sort(
    (a, b) => a.toLowerCase().localeCompare(b.toLowerCase()),
  )
  const fields = record
    ? record.fields
        .map((field) => `  ${field.name}${field.optional ? '?' : ''}: ${field.type}`)
        .join('\n')
    : '  id: string\n  [field: string]: unknown'
  const reuseContractType = Boolean(sharedContracts?.exportedTypes.has(typeName))
  const reusePaginatedType = Boolean(
    reuseContractType && sharedContracts?.exportedTypes.has('PaginatedResponse'),
  )
  const listHook = `use${pascal(name)}${pascal(name) === typeName ? 'Collection' : ''}`
  const pageHook = `use${pascal(name)}Page`
  const detailHook = `use${typeName}`
  const usedHookNames = new Set<string>([
    listHook,
    pageHook,
    ...(collection.detail ? [detailHook] : []),
  ])
  const subresourceHooks = collection.subresources.map((segment) => {
    let hookName = `use${typeName}${pascal(segment)}`
    while (usedHookNames.has(hookName)) hookName += 'Query'
    usedHookNames.add(hookName)
    return { segment, name: hookName }
  })
  const pageType = reusePaginatedType
    ? `PaginatedResponse<${typeName}>`
    : `{ data: ${typeName}[]; total: number; limit: number; offset: number }`
  const parentHookArgs = parentArgs.map((arg) => ({
    name: arg,
    type: 'string | null | undefined',
  }))
  const parentGuards = parentArgs.map((arg) => `${arg}Value == null || ${arg}Value === ''`)
  const resourceCall = `${exportName}(${['viewerValue', ...parentArgs.map((arg) => `${arg}Value`)].join(', ')})`
  const hooks = resourceHooks(
    factory,
    [
      {
        name: listHook,
        args: [
          ...parentHookArgs,
          { name: 'params', type: 'Record<string, unknown> | null', default: '{}' },
        ],
        result: `${typeName}[]`,
        read: `${['viewerValue === null', ...parentGuards, 'paramsValue === null'].join(' || ')} ? null : ${resourceCall}.list(viewerValue, paramsValue)`,
      },
      {
        name: pageHook,
        args: [
          ...parentHookArgs,
          { name: 'params', type: 'Record<string, unknown> | null', default: '{}' },
        ],
        result: pageType,
        read: `${['viewerValue === null', ...parentGuards, 'paramsValue === null'].join(' || ')} ? null : ${resourceCall}.listPage(viewerValue, paramsValue, (response) => { const body = response.data as Partial<${pageType}> | ${typeName}[]; const rows = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : ${factory.http.readList}<${typeName}>(response); return { data: rows, total: !Array.isArray(body) && typeof body?.total === 'number' ? body.total : rows.length, limit: !Array.isArray(body) && typeof body?.limit === 'number' ? body.limit : rows.length, offset: !Array.isArray(body) && typeof body?.offset === 'number' ? body.offset : 0 } }, undefined, (page, id) => { const rows = page.data.filter((row) => String(row.${idField}) !== id); return { ...page, data: rows, total: Math.max(0, page.total - (page.data.length - rows.length)) } })`,
      },
      ...(collection.detail
        ? [
            {
              name: detailHook,
              args: [...parentHookArgs, { name: 'id', type: 'string | number | null | undefined' }],
              result: `${typeName} | null`,
              read: `${['viewerValue === null', ...parentGuards].join(' || ')} ? null : ${resourceCall}.detail(viewerValue, idValue == null ? null : String(idValue))`,
            },
          ]
        : []),
      ...subresourceHooks.map(({ segment, name: subHook }) => ({
        name: subHook,
        generics: '<T = unknown>',
        args: [
          ...parentHookArgs,
          { name: 'params', type: 'Record<string, unknown> | null', default: '{}' },
        ],
        result: 'T',
        read: `${['viewerValue === null', ...parentGuards, 'paramsValue === null'].join(' || ')} ? null : ${resourceCall}.listPage<T>(viewerValue, paramsValue, (response) => response.data as T, ${renderPath(`${collection.base}/${segment}`, 'Value')})`,
      })),
    ],
    true,
  )
  const updateType =
    resource === '@molecule/api-resource-article'
      ? `Partial<${typeName}> & { preserveSlug?: boolean }`
      : undefined
  const namedWrites = resourceWrites({
    resource: exportName,
    type: typeName,
    parents: parentArgs,
    create: collection.create,
    update: collection.update !== null,
    updateType,
    remove: collection.remove,
    toggles: collection.toggles.map((action) => ({ action })),
    legacyHead: true,
  })
  const session = legacyHeadResourceViewer(factory, auth, !!hooks.source, !!namedWrites.source)
  const frameworkImports = new Map<string, string[]>()
  const addImport = (from: string, names: string[]): void => {
    frameworkImports.set(from, [...new Set([...(frameworkImports.get(from) ?? []), ...names])])
  }
  if (hooks.storePackage) addImport(hooks.storePackage, ['derived', 'type Readable', 'readable'])
  if (hooks.wrap) addImport(hooks.wrap.package, [hooks.wrap.name])
  if (collection.itemBase !== collection.base) {
    addImport('@molecule/app-query', ['type ResourceHttp'])
  }
  if (reuseContractType && sharedContracts) {
    addImport(sharedContracts.importPath, [
      `type ${typeName}`,
      ...(reusePaginatedType ? ['type PaginatedResponse'] : []),
    ])
  }
  for (const [from, names] of session.imports) addImport(from, names)
  const observerImports = [...frameworkImports]
    .map(([from, names]) =>
      names.every((n) => n.startsWith('type '))
        ? `import type { ${names.map((n) => n.slice(5)).join(', ')} } from '${from}'`
        : `import { ${names.join(', ')} } from '${from}'`,
    )
    .join('\n')
  const factoryNames = [factory.factory, ...hooks.values].sort()
  const typeDeclaration = reuseContractType
    ? `export type { ${typeName} }`
    : `/** ${
        record
          ? `A ${typeName} as ${resource} returns it. Change it if your API answers differently.`
          : `A ${typeName} record as the API returns it. Name its fields here.`
      } */
export interface ${typeName} {
${fields}
}`
  const hookDocsArgs = (tail: string): string => [...parentArgs, tail].join(', ')
  const hookDocs = [
    `\`${listHook}(${hookDocsArgs('params')})\``,
    `\`${pageHook}(${hookDocsArgs('params')})\``,
    ...(collection.detail ? [`\`${detailHook}(${hookDocsArgs(idField)})\``] : []),
    ...subresourceHooks.map(({ name: subHook }) => `\`${subHook}(${hookDocsArgs('params')})\``),
  ]
  const formattedHookDocs =
    hookDocs.length > 1
      ? `${hookDocs.slice(0, -1).join(', ')}, and ${hookDocs.at(-1)}`
      : (hookDocs[0] ?? '')
  const scopeParams = [
    auth ? 'viewer' : '_viewer',
    ...parentArgs.map((arg) => `${arg}: string`),
  ].join(', ')
  const resourceNameExpr =
    parentArgs.length > 0
      ? `\`${name}:${parentArgs.map((arg) => `\${encodeURIComponent(${arg})}`).join(':')}\``
      : `'${name}'`
  const collectionPathExpr = renderPath(collection.base)
  const resourceBody =
    collection.itemBase !== collection.base
      ? `{
  const collectionPath = ${collectionPathExpr}
  const itemBase = '${collection.itemBase}'
  const toItemPath = (path: string): string =>
    path.startsWith(\`\${collectionPath}/\`)
      ? \`\${itemBase}/\${path.slice(collectionPath.length + 1)}\`
      : path
  return ${factory.factory}<${typeName}>({
    name: ${resourceNameExpr},
    path: collectionPath,${idField === 'id' ? '' : `\n    id: '${idField}',`}${
      collection.update === 'patch' ? `\n    updateMethod: 'patch',` : ''
    }
    http: () => {
      const client: ResourceHttp = ${auth ? 'resourceHttp(viewer)' : `${factory.http.client}()`}
      return {
        get: (path, options) =>
          client.get(options?.params === undefined ? toItemPath(path) : path, options),
        post: (path, body) =>
          client.post(path === collectionPath ? path : toItemPath(path), body),
        put: (path, body) => client.put(toItemPath(path), body),
        patch: (path, body) => client.patch(toItemPath(path), body),
        delete: (path) => client.delete(toItemPath(path)),
      }
    },
    readList: (response) => ${factory.http.readList}<${typeName}>(response),
    readOne: (response) => ${factory.http.readOne}<${typeName}>(response),
  })
}`
      : `${factory.factory}<${typeName}>({
  name: ${resourceNameExpr},
  path: ${collectionPathExpr},${idField === 'id' ? '' : `\n  id: '${idField}',`}${
    collection.update === 'patch' ? `\n  updateMethod: 'patch',` : ''
  }
  http: ${session.http},
  readList: (response) => ${factory.http.readList}<${typeName}>(response),
  readOne: (response) => ${factory.http.readOne}<${typeName}>(response),
})`
  const source = `/**
 * ${typeName} records on the app's shared query cache.
 *
 * Generated by mlcl for ${resource}. This module is the supported client for its routes.
 * If the app serves a separate API contract, generate from it with \`${cliCommand} resources --contract <path>\`.
 *
${hooks.source ? ` * Pages import ${formattedHookDocs} from this file.\n * Read data, status and error from the query and retry with refetch().\n` : ''}${namedWrites.names.length ? ` * Named writes: ${namedWrites.names.map((n) => `\`${n}\``).join(', ')}.\n * Writes publish the saved detail and refresh recently read lists for this resource and session.\n` : ''} *
 * ${auth ? 'Reads and writes use the current auth session automatically. Reads pause until auth settles.' : 'Reads and writes share the public cache.'}
 *
 * Routes: ${documentedRoutes.join(', ')}
 */
import { ${httpNames.join(', ')} } from '${factory.http.package}'
import { ${factoryNames.join(', ')} } from '${factoryPackage}'
${observerImports}

${typeDeclaration}

${session.source}

${LEGACY_HEAD_SCOPED_RESOURCES}

const ${exportName} = scopeResource((${scopeParams}) => ${resourceBody})

${hooks.source}

${namedWrites.source}
`
  return sortImportStatements(source, path)
}

/**
 * Determine whether `diskContent` at project-relative `modulePath` is an untouched package-derived
 * scaffold client (supporting both current shared `_runtime*.ts` clients and legacy inline-runtime
 * clients, public or authenticated, with or without ESLint registration or shared contracts).
 */
export async function isUntouchedAppResourceClient(
  projectRoot: string,
  registry: Registry,
  declared: readonly DeclaredPackage[],
  modulePath: string,
  diskContent: string,
): Promise<boolean> {
  const initial = planAppResourceModules(registry, declared).find(
    (item) => item.path === modulePath,
  )
  if (!initial) return false
  if (!diskContent.includes(`Generated by mlcl for ${initial.resource}`)) return false

  const targetPath = join(projectRoot, modulePath)
  const diskSha = sha256Hex(diskContent)
  const workspaceRel = relative(join(projectRoot, initial.workspace), targetPath).replaceAll(
    '\\',
    '/',
  )
  const registered = readRegisteredResourceClientsSync(projectRoot, initial.workspace).find(
    (item) => item.packageName === initial.resource && item.path === workspaceRel,
  )
  if (registered?.sha256 && diskSha === registered.sha256) return true

  const diskRuntimeImport = /['"](\.\/_runtime(?:\.managed(?:\.\d+)?)?\.js)['"]/.exec(
    diskContent,
  )?.[1]
  const sharedContracts = await detectSharedContracts(projectRoot, initial.workspace, modulePath)
  const extraDecls = await readInstalledResourceDeclarations(projectRoot, initial.resource)
  const allowsMeta = await projectHandlerAllowsMetadata(projectRoot, initial.exportName)
  const moduleOpts: PlanAppResourceModuleOptions | undefined =
    extraDecls || allowsMeta
      ? {
          ...(extraDecls ? { extraDeclarationsSource: extraDecls } : {}),
          ...(allowsMeta ? { routerAllowsMetadata: allowsMeta } : {}),
        }
      : undefined

  const declaredWithoutAuth = declared.filter(
    (item) => !(item.name === RESOURCE_AUTH_PACKAGE && item.workspace === initial.workspace),
  )
  const declaredVariants =
    declaredWithoutAuth.length < declared.length ? [declared, declaredWithoutAuth] : [declared]
  const runtimeVariants = [
    ...new Set<string | undefined>([
      diskRuntimeImport,
      SHARED_RESOURCE_RUNTIME_IMPORT,
      MANAGED_RESOURCE_RUNTIME_IMPORT,
      undefined,
    ]),
  ]
  const sharedVariants = sharedContracts ? [sharedContracts, undefined] : [undefined]
  const optsVariants = moduleOpts
    ? [new Map([[initial.resource, moduleOpts]]), undefined]
    : [undefined]

  for (const decls of declaredVariants) {
    for (const rtImport of runtimeVariants) {
      for (const sharedVariant of sharedVariants) {
        for (const optsMap of optsVariants) {
          const candidate = planAppResourceModules(
            registry,
            decls,
            sharedVariant,
            rtImport,
            optsMap,
          ).find((item) => item.path === modulePath)
          if (!candidate) continue
          const formatted = await formatGeneratedSource(candidate.source, targetPath)
          if (sha256Hex(formatted) === diskSha) return true
        }
      }
    }
  }

  // Also recognize untouched legacy inline-runtime clients generated prior to shared `_runtime.ts`
  // extraction (both raw inline clients and legacy clients surgically migrated to `_runtime*.js`).
  const factoryDecl = declared.find(
    (item) =>
      item.workspace === initial.workspace &&
      Boolean(registry.packages[item.name]?.decisionGuide?.resourceModules),
  )
  const factory = factoryDecl
    ? registry.packages[factoryDecl.name]?.decisionGuide?.resourceModules
    : undefined
  const resourceEntry = registry.packages[initial.resource]
  if (factoryDecl && factory && resourceEntry) {
    const declaredNames = declared.map((item) => item.name)
    const enabledFeatures = new Set<string>([
      ...selectOptionalFeatures(declaredNames),
      ...declaredNames.flatMap((name) => {
        const f = registry.packages[name]?.optionalFeature
        return typeof f === 'string' && f ? [f] : []
      }),
    ])
    const authVariants = [false, true]
    const cliVariants = [...new Set([CLI_COMMAND, 'npx mlcl', 'mlcl'])]
    for (const authFlag of authVariants) {
      for (const sharedVariant of sharedVariants) {
        for (const cliVariant of cliVariants) {
          const legacySource = planLegacyHeadAppResourceModule(
            initial.resource,
            resourceEntry,
            factory,
            factoryDecl.name,
            initial.workspace,
            authFlag,
            enabledFeatures,
            sharedVariant,
            cliVariant,
          )
          if (!legacySource) continue
          const formatted = await formatGeneratedSource(legacySource, targetPath)
          if (sha256Hex(formatted) === diskSha) return true
          if (!authFlag && diskRuntimeImport) {
            const migrated = upgradeGeneratedPublicClientForAuthSync(
              formatted,
              initial.resource,
              diskRuntimeImport,
              factory.http.package,
              factory.http.client,
              targetPath,
            )
            if (migrated) {
              const migratedFormatted = await formatGeneratedSource(migrated, targetPath)
              if (sha256Hex(migratedFormatted) === diskSha) return true
            }
          }
        }
      }
    }
  }
  return false
}

/**
 * Write a client for a single declared resource once the app needs its routes.
 *
 * @param projectRoot - The project root.
 * @param registry - The registry whose metadata describes the packages.
 * @param declared - The project's declared packages with their workspaces.
 * @param resource - The declared API resource package to generate.
 * @returns The client written or kept, or the reason the package cannot supply one.
 */
export async function writeAppResourceModule(
  projectRoot: string,
  registry: Registry,
  declared: readonly DeclaredPackage[],
  resource: string,
): Promise<{
  written: AppResourceModule[]
  kept: string[]
  reason?: string
  warnings?: string[]
  diagnostics?: string[]
}> {
  const result = { written: [], kept: [] }
  const initial = planAppResourceModules(registry, declared).find(
    (item) => item.resource === resource,
  )
  if (!initial) {
    return { ...result, reason: `no app resource client available for ${resource}` }
  }
  const sharedContracts = await detectSharedContracts(projectRoot, initial.workspace, initial.path)
  const extraDeclarationsSource = await readInstalledResourceDeclarations(projectRoot, resource)
  const routerAllowsMetadata = await projectHandlerAllowsMetadata(projectRoot, initial.exportName)
  const moduleOptions: PlanAppResourceModuleOptions | undefined =
    extraDeclarationsSource || routerAllowsMetadata
      ? {
          ...(extraDeclarationsSource ? { extraDeclarationsSource } : {}),
          ...(routerAllowsMetadata ? { routerAllowsMetadata } : {}),
        }
      : undefined
  const factoryDecl = declared.find(
    (item) =>
      item.workspace === initial.workspace &&
      registry.packages[item.name]?.decisionGuide?.resourceModules,
  )
  const factory = factoryDecl
    ? registry.packages[factoryDecl.name]?.decisionGuide?.resourceModules
    : undefined
  const useSharedRuntime = Boolean(factory?.queryHook)
  const auth = declared.some(
    (item) => item.name === RESOURCE_AUTH_PACKAGE && item.workspace === initial.workspace,
  )
  if (!(await factoryIsDeclared(projectRoot, registry, declared))) {
    return {
      ...result,
      reason: 'the declared resource factory version does not support generated modules',
    }
  }

  const target = join(projectRoot, initial.path)
  const runtimeDir = dirname(target)

  // Determine read-only which canonical runtime slot (`./_runtime.js`, `./_runtime.managed.js`,
  // `./_runtime.managed.2.js`, ...) is active BEFORE touching disk.
  let plannedRuntimeImport: string | undefined = useSharedRuntime
    ? SHARED_RESOURCE_RUNTIME_IMPORT
    : undefined
  if (useSharedRuntime && factory) {
    const primaryTarget = join(runtimeDir, SHARED_RESOURCE_RUNTIME_FILE)
    const framework = sharedRuntimeFramework(factory)
    const publicRuntimeSha = sha256Hex(
      await formatGeneratedSource(buildSharedResourceRuntime(factory, false), primaryTarget),
    )
    const authRuntimeSha = sha256Hex(
      await formatGeneratedSource(buildSharedResourceRuntime(factory, true), primaryTarget),
    )
    const resolvedSlot = await resolveSharedRuntimeSlot(
      projectRoot,
      initial.workspace,
      runtimeDir,
      framework,
      auth,
      publicRuntimeSha,
      authRuntimeSha,
    )
    plannedRuntimeImport = resolvedSlot.importSpecifier
  }

  const module =
    planAppResourceModules(
      registry,
      declared,
      sharedContracts,
      plannedRuntimeImport,
      moduleOptions ? new Map([[resource, moduleOptions]]) : undefined,
    ).find((item) => item.resource === resource) ?? initial

  const source = await formatGeneratedSource(module.source, target)
  const existingTarget = await readFile(target, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null
    throw error
  })

  const registeredClients = readRegisteredResourceClientsSync(projectRoot, module.workspace)
  const declaredWithoutAuth = declared.filter(
    (item) => !(item.name === RESOURCE_AUTH_PACKAGE && item.workspace === initial.workspace),
  )

  const checkUnmodifiedPublic = async (
    clientResource: string,
    clientPath: string,
    diskContent: string,
    clientShared: SharedContractSource | undefined,
    clientOpts: PlanAppResourceModuleOptions | undefined,
  ): Promise<boolean> => {
    if (!factory || !factoryDecl) return false
    return isUnmodifiedGeneratedPublicClient(
      projectRoot,
      registry,
      declaredWithoutAuth,
      factory,
      factoryDecl.name,
      module.workspace,
      clientResource,
      clientPath,
      diskContent,
      registeredClients,
      clientShared,
      clientOpts,
    )
  }

  const targetAlreadyMatches =
    existingTarget !== null && sha256Hex(existingTarget) === sha256Hex(source)
  const targetIsUnmodifiedPublic =
    existingTarget !== null &&
    !targetAlreadyMatches &&
    auth &&
    (await checkUnmodifiedPublic(
      resource,
      module.path,
      existingTarget,
      sharedContracts,
      moduleOptions,
    ))
  const targetSurgicalUpgrade =
    existingTarget !== null &&
    !targetAlreadyMatches &&
    !targetIsUnmodifiedPublic &&
    auth &&
    useSharedRuntime &&
    factory &&
    plannedRuntimeImport
      ? await upgradeGeneratedPublicClientForAuth(
          existingTarget,
          resource,
          plannedRuntimeImport,
          factory.http.package,
          factory.http.client,
          target,
        )
      : null
  const targetUpgradeSource = targetIsUnmodifiedPublic ? source : targetSurgicalUpgrade
  const targetCanUpgradeAuth = targetUpgradeSource !== null
  const targetUsesPlannedRuntime = Boolean(
    existingTarget !== null &&
    useSharedRuntime &&
    plannedRuntimeImport &&
    isGeneratedClientUsingRuntime(existingTarget, resource, plannedRuntimeImport),
  )
  const targetOwnedByUser =
    existingTarget !== null &&
    !targetAlreadyMatches &&
    !targetCanUpgradeAuth &&
    !targetUsesPlannedRuntime

  // Preserve a user-owned target client untouched. When auth is active, still reconcile any
  // generated/legacy sibling clients and upgrade the shared runtime if siblings need it (without
  // creating an orphan runtime when every client in the workspace belongs to the user).
  if (targetOwnedByUser) {
    await writeResourceClientLint(
      projectRoot,
      module.workspace,
      ['--package', resource],
      [],
      [module.path],
      [...new Set(registry.packages[resource].routes?.map(({ path }) => path))],
    )
    if (auth) {
      const reconciled = await reconcileProjectResourceClients(projectRoot, registry, declared)
      const warnings = reconciled.diagnostics.length > 0 ? reconciled.diagnostics : undefined
      return {
        written: reconciled.written,
        kept: [module.path],
        ...(warnings ? { warnings, diagnostics: warnings } : {}),
      }
    }
    return { written: [], kept: [module.path] }
  }

  let runtimeMetadata: SharedResourceRuntimeRecord | undefined
  let runtimeNotice: string | undefined
  let activeModule = module
  let activeSource = source
  let activeRuntimeImport = plannedRuntimeImport

  if (useSharedRuntime && factory) {
    // We already handled `targetOwnedByUser` above, so the client on disk either will be
    // written/upgraded or already uses `plannedRuntimeImport`. Allocate or upgrade the shared
    // runtime FIRST, then re-read the target client FRESH from disk so concurrent client creation
    // or user edits during runtime allocation are never lost or left on a public runtime.
    const prepared = await prepareSharedRuntime(
      projectRoot,
      module.workspace,
      runtimeDir,
      factory,
      auth,
      true,
    )
    if (prepared.refusal) {
      return {
        written: [],
        kept: existingTarget !== null ? [module.path] : [],
        reason: prepared.refusal,
      }
    }
    runtimeMetadata = prepared.runtimeMetadata
    runtimeNotice = prepared.notice
    if (prepared.runtimeImport !== plannedRuntimeImport) {
      activeRuntimeImport = prepared.runtimeImport
      activeModule =
        planAppResourceModules(
          registry,
          declared,
          sharedContracts,
          activeRuntimeImport,
          moduleOptions ? new Map([[resource, moduleOptions]]) : undefined,
        ).find((item) => item.resource === resource) ?? activeModule
      activeSource = await formatGeneratedSource(activeModule.source, target)
    }
  }

  const planTargetUpdate = async (
    freshContent: string,
  ): Promise<{ upgradeSource: string | null; cleanGenerated: boolean }> => {
    if (sha256Hex(freshContent) === sha256Hex(activeSource)) {
      return { upgradeSource: null, cleanGenerated: true }
    }
    const freshUnmodifiedPublic = await checkUnmodifiedPublic(
      resource,
      activeModule.path,
      freshContent,
      sharedContracts,
      moduleOptions,
    )
    if (freshUnmodifiedPublic) {
      return { upgradeSource: activeSource, cleanGenerated: true }
    }
    if (useSharedRuntime && factory && activeRuntimeImport) {
      const surgical = await upgradeGeneratedPublicClientForAuth(
        freshContent,
        resource,
        activeRuntimeImport,
        factory.http.package,
        factory.http.client,
        target,
      )
      return { upgradeSource: surgical, cleanGenerated: false }
    }
    return { upgradeSource: null, cleanGenerated: false }
  }

  await mkdir(dirname(target), { recursive: true })
  const freshTarget = await readFile(target, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  const freshTargetRuntimeSpec = freshTarget
    ? /['"](\.\/_runtime(?:\.managed(?:\.\d+)?)?\.js)['"]/.exec(freshTarget)?.[1]
    : undefined
  const targetCanonicalPublicShas =
    factory && factoryDecl
      ? await collectCanonicalPublicShas(
          projectRoot,
          registry,
          declaredWithoutAuth,
          factory,
          factoryDecl.name,
          module.workspace,
          resource,
          activeModule.path,
          registeredClients,
          sharedContracts,
          moduleOptions,
          [freshTargetRuntimeSpec, activeRuntimeImport],
        )
      : new Set<string>()
  let written = false
  let writtenModule: AppResourceModule = { ...activeModule, source: activeSource }
  let activeTargetCleanGenerated = freshTarget === null
  if (freshTarget === null) {
    try {
      await writeFile(target, activeSource, { flag: 'wx' })
      written = true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      // A concurrent writer created `target` after our fresh read: perform a zero-await final
      // read-transform-write so any concurrently created public client is upgraded while
      // preserving custom exports verbatim.
      const racedCommit = await commitResourceClientUpdate({
        target,
        clientResource: resource,
        snapshot: null,
        plannedNextSource: null,
        plannedCleanGenerated: false,
        canonicalAuthSource: activeSource,
        canonicalPublicShas: targetCanonicalPublicShas,
        activeRuntimeImport,
        factory,
        useSharedRuntime,
      })
      activeTargetCleanGenerated = racedCommit.cleanGenerated
      if (racedCommit.written && racedCommit.source !== undefined) {
        written = true
        writtenModule = { ...activeModule, source: racedCommit.source }
      }
    }
  } else {
    const freshPlan = await planTargetUpdate(freshTarget)
    const targetCommit = await commitResourceClientUpdate({
      target,
      clientResource: resource,
      snapshot: freshTarget,
      plannedNextSource: freshPlan.upgradeSource,
      plannedCleanGenerated: freshPlan.cleanGenerated,
      canonicalAuthSource: activeSource,
      canonicalPublicShas: targetCanonicalPublicShas,
      activeRuntimeImport,
      factory,
      useSharedRuntime,
    })
    activeTargetCleanGenerated = targetCommit.cleanGenerated
    if (targetCommit.written && targetCommit.source !== undefined) {
      written = true
      writtenModule = { ...activeModule, source: targetCommit.source }
    }
  }

  const finalDiskContent = written ? writtenModule.source : await readFile(target, 'utf8')
  const recordTargetAsGenerated =
    (written && activeTargetCleanGenerated) ||
    (!written && sha256Hex(finalDiskContent) === sha256Hex(activeSource))
  const kept = written ? [] : [activeModule.path]
  // NEVER record a surgically-migrated custom client's digest as a generated file (otherwise a
  // second reconciliation would treat it as unmodified and overwrite user-added exports!).
  await writeResourceClientLint(
    projectRoot,
    activeModule.workspace,
    ['--package', resource],
    recordTargetAsGenerated ? [writtenModule] : [],
    recordTargetAsGenerated ? kept : [activeModule.path],
    [...new Set(registry.packages[resource].routes?.map(({ path }) => path))],
    runtimeMetadata,
  )

  const writtenModules: AppResourceModule[] = written ? [writtenModule] : []

  // Whenever auth is active, reconcile any public or legacy sibling clients on disk (including
  // committed-HEAD inline public clients, drifted contract/feature clients, and clients pointing
  // at a customized `./_runtime*.js` file) using the ACTUAL allocated `activeRuntimeImport` and
  // a zero-await final read-transform-write step before every `writeFile`.
  if (auth) {
    const siblingResources = planAppResourceModules(
      registry,
      declared,
      undefined,
      activeRuntimeImport,
    ).filter((item) => item.workspace === activeModule.workspace && item.resource !== resource)
    for (const siblingBase of siblingResources) {
      const siblingTarget = join(projectRoot, siblingBase.path)
      const siblingDisk = await readFile(siblingTarget, 'utf8').catch(
        (error: NodeJS.ErrnoException) => {
          if (error.code === 'ENOENT') return null
          throw error
        },
      )
      if (siblingDisk === null) continue
      const siblingContracts = await detectSharedContracts(
        projectRoot,
        siblingBase.workspace,
        siblingBase.path,
      )
      const siblingExtraDecls = await readInstalledResourceDeclarations(
        projectRoot,
        siblingBase.resource,
      )
      const siblingAllowsMetadata = await projectHandlerAllowsMetadata(
        projectRoot,
        siblingBase.exportName,
      )
      const siblingOpts: PlanAppResourceModuleOptions | undefined =
        siblingExtraDecls || siblingAllowsMetadata
          ? {
              ...(siblingExtraDecls ? { extraDeclarationsSource: siblingExtraDecls } : {}),
              ...(siblingAllowsMetadata ? { routerAllowsMetadata: siblingAllowsMetadata } : {}),
            }
          : undefined
      const siblingAuth =
        planAppResourceModules(
          registry,
          declared,
          siblingContracts,
          activeRuntimeImport,
          siblingOpts ? new Map([[siblingBase.resource, siblingOpts]]) : undefined,
        ).find((item) => item.resource === siblingBase.resource) ?? siblingBase
      const siblingAuthSource = await formatGeneratedSource(siblingAuth.source, siblingTarget)
      const siblingRuntimeSpec = /['"](\.\/_runtime(?:\.managed(?:\.\d+)?)?\.js)['"]/.exec(
        siblingDisk,
      )?.[1]
      const siblingPublicShas =
        factory && factoryDecl
          ? await collectCanonicalPublicShas(
              projectRoot,
              registry,
              declaredWithoutAuth,
              factory,
              factoryDecl.name,
              siblingAuth.workspace,
              siblingAuth.resource,
              siblingAuth.path,
              registeredClients,
              siblingContracts,
              siblingOpts,
              [siblingRuntimeSpec, activeRuntimeImport],
            )
          : new Set<string>()
      const siblingUnmodified =
        siblingDisk.includes(`Generated by mlcl for ${siblingAuth.resource}`) &&
        siblingPublicShas.has(sha256Hex(siblingDisk))
      const siblingNextSource = siblingUnmodified
        ? siblingAuthSource
        : useSharedRuntime && factory && activeRuntimeImport
          ? await upgradeGeneratedPublicClientForAuth(
              siblingDisk,
              siblingAuth.resource,
              activeRuntimeImport,
              factory.http.package,
              factory.http.client,
              siblingTarget,
            )
          : null
      const siblingCommit = await commitResourceClientUpdate({
        target: siblingTarget,
        clientResource: siblingAuth.resource,
        snapshot: siblingDisk,
        plannedNextSource: siblingNextSource,
        plannedCleanGenerated: siblingUnmodified,
        canonicalAuthSource: siblingAuthSource,
        canonicalPublicShas: siblingPublicShas,
        activeRuntimeImport,
        factory,
        useSharedRuntime,
      })
      if (!siblingCommit.written || siblingCommit.source === undefined) continue
      const upgradedSibling: AppResourceModule = { ...siblingAuth, source: siblingCommit.source }
      await writeResourceClientLint(
        projectRoot,
        upgradedSibling.workspace,
        ['--package', upgradedSibling.resource],
        siblingCommit.cleanGenerated ? [upgradedSibling] : [],
        siblingCommit.cleanGenerated ? [] : [upgradedSibling.path],
        [...new Set(registry.packages[upgradedSibling.resource].routes?.map(({ path }) => path))],
        runtimeMetadata,
      )
      writtenModules.push(upgradedSibling)
    }
  }

  const warnings = writtenModules.length > 0 && runtimeNotice ? [runtimeNotice] : undefined
  return {
    written: writtenModules,
    kept,
    ...(warnings ? { warnings, diagnostics: warnings } : {}),
  }
}

/** Result of reconciling existing generated resource clients after adding auth or upgrading runtime. */
export interface ReconcileResourceClientsResult {
  /** Existing generated clients that were cleanly upgraded on disk. */
  written: AppResourceModule[]
  /** Existing generated clients that were cleanly upgraded on disk (alias for `written`). */
  upgraded: AppResourceModule[]
  /** Existing resource client paths preserved untouched during reconciliation. */
  kept: string[]
  /** Whether the shared `_runtime.ts` (or `_runtime.managed.ts`) helper was upgraded. */
  runtimeUpgraded: boolean
  /** Actionable notices or incompatibility diagnostics (for example, preserving a customized `_runtime.ts`). */
  diagnostics: string[]
  /** Actionable notices or incompatibility diagnostics (alias for `diagnostics` consumed by CLI reporters). */
  reasons: string[]
}

/**
 * Reconcile existing generated app resource clients and `_runtime.ts` when authentication is
 * added incrementally to a project (for example, `mlcl add @molecule/app-auth` or
 * `mlcl add @molecule/api-resource-user` without adding a new resource).
 *
 * Unmodified generated public runtimes and clients are upgraded cleanly together to authenticated
 * mode. Customized `_runtime.ts` files and user-owned clients are never overwritten: when
 * `_runtime.ts` was hand-edited, unmodified generated clients are cleanly upgraded onto
 * `_runtime.managed.ts` with a clear notice so type safety and authenticated viewer cache
 * isolation are guaranteed by construction.
 *
 * @param projectRoot - Absolute project root.
 * @param registry - Raw registry metadata.
 * @param declared - Optional pre-read declared packages; read from manifests when omitted.
 * @returns Upgraded modules, runtime upgrade flag, and any notices/diagnostics.
 */
export async function reconcileProjectResourceClients(
  projectRoot: string,
  registry: Registry,
  declared?: readonly DeclaredPackage[],
): Promise<ReconcileResourceClientsResult> {
  const result: ReconcileResourceClientsResult = {
    written: [],
    upgraded: [],
    kept: [],
    runtimeUpgraded: false,
    diagnostics: [],
    reasons: [],
  }
  const declaredPackages = declared ?? (await readDeclaredPackages(projectRoot))
  if (!(await factoryIsDeclared(projectRoot, registry, declaredPackages))) return result

  const factoryDecl = declaredPackages.find(
    (item) => registry.packages[item.name]?.decisionGuide?.resourceModules,
  )
  const factory = factoryDecl
    ? registry.packages[factoryDecl.name]?.decisionGuide?.resourceModules
    : undefined
  if (!factoryDecl || !factory) return result

  const workspace = factoryDecl.workspace
  const auth = declaredPackages.some(
    (item) => item.name === RESOURCE_AUTH_PACKAGE && item.workspace === workspace,
  )
  if (!auth) return result

  const useSharedRuntime = Boolean(factory.queryHook)
  const runtimeDir = join(projectRoot, workspace, factory.directory)
  const primaryTarget = join(runtimeDir, SHARED_RESOURCE_RUNTIME_FILE)
  const framework = sharedRuntimeFramework(factory)

  let resolvedSlot: ResolvedRuntimeSlot | null = null
  if (useSharedRuntime) {
    const publicRuntimeSha = sha256Hex(
      await formatGeneratedSource(buildSharedResourceRuntime(factory, false), primaryTarget),
    )
    const authRuntimeSha = sha256Hex(
      await formatGeneratedSource(buildSharedResourceRuntime(factory, true), primaryTarget),
    )
    resolvedSlot = await resolveSharedRuntimeSlot(
      projectRoot,
      workspace,
      runtimeDir,
      framework,
      true,
      publicRuntimeSha,
      authRuntimeSha,
    )
  }
  const targetRuntimeImport: string | undefined = resolvedSlot?.importSpecifier

  const planned = planAppResourceModules(
    registry,
    declaredPackages,
    undefined,
    targetRuntimeImport,
  ).filter((item) => item.workspace === workspace)
  if (planned.length === 0) return result

  // Only reconcile clients that ALREADY exist on disk; never scaffold new clients or an
  // unused runtime when adding auth to a project with no generated resource clients.
  const existingPlanned: Array<{ base: AppResourceModule; diskContent: string }> = []
  for (const base of planned) {
    const diskContent = await readFile(join(projectRoot, base.path), 'utf8').catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return null
        throw error
      },
    )
    if (diskContent !== null) existingPlanned.push({ base, diskContent })
  }

  if (
    existingPlanned.length === 0 &&
    (!resolvedSlot ||
      (resolvedSlot.state.state === 'missing' && resolvedSlot.customizedPaths.length === 0))
  ) {
    return result
  }

  const registeredClients = readRegisteredResourceClientsSync(projectRoot, workspace)
  const declaredWithoutAuth = declaredPackages.filter(
    (item) => !(item.name === RESOURCE_AUTH_PACKAGE && item.workspace === workspace),
  )

  type UpgradeCandidate = {
    authModule: AppResourceModule
    snapshot: string
    plannedNextSource: string
    canonicalAuthSource: string
    canonicalPublicShas: Set<string>
    target: string
    isCleanGenerated: boolean
    activeRuntimeImport: string | undefined
  }

  const collectUpgradeCandidates = async (
    activeRuntimeImport: string | undefined,
  ): Promise<UpgradeCandidate[]> => {
    const candidates: UpgradeCandidate[] = []
    // Always read every planned client FRESH from disk (never reusing pre-allocation snapshots)
    // so concurrent client creation or user edits during runtime allocation are handled accurately.
    for (const base of planned) {
      const target = join(projectRoot, base.path)
      const diskContent = await readFile(target, 'utf8').catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return null
        throw error
      })
      if (diskContent === null) continue
      const contracts = await detectSharedContracts(projectRoot, workspace, base.path)
      const extraDecls = await readInstalledResourceDeclarations(projectRoot, base.resource)
      const allowsMeta = await projectHandlerAllowsMetadata(projectRoot, base.exportName)
      const opts: PlanAppResourceModuleOptions | undefined =
        extraDecls || allowsMeta
          ? {
              ...(extraDecls ? { extraDeclarationsSource: extraDecls } : {}),
              ...(allowsMeta ? { routerAllowsMetadata: allowsMeta } : {}),
            }
          : undefined
      const authModule =
        planAppResourceModules(
          registry,
          declaredPackages,
          contracts,
          activeRuntimeImport,
          opts ? new Map([[base.resource, opts]]) : undefined,
        ).find((item) => item.resource === base.resource) ?? base
      const authSource = await formatGeneratedSource(authModule.source, target)
      if (sha256Hex(diskContent) === sha256Hex(authSource)) continue
      if (!diskContent.includes(`Generated by mlcl for ${base.resource}`)) continue

      const diskRuntimeSpec = /['"](\.\/_runtime(?:\.managed(?:\.\d+)?)?\.js)['"]/.exec(
        diskContent,
      )?.[1]
      const canonicalPublicShas = await collectCanonicalPublicShas(
        projectRoot,
        registry,
        declaredWithoutAuth,
        factory,
        factoryDecl.name,
        workspace,
        base.resource,
        base.path,
        registeredClients,
        contracts,
        opts,
        [diskRuntimeSpec, activeRuntimeImport],
      )
      const isUnmodifiedPublic = canonicalPublicShas.has(sha256Hex(diskContent))
      const nextSource = isUnmodifiedPublic
        ? authSource
        : useSharedRuntime && activeRuntimeImport
          ? await upgradeGeneratedPublicClientForAuth(
              diskContent,
              base.resource,
              activeRuntimeImport,
              factory.http.package,
              factory.http.client,
              target,
            )
          : null
      if (nextSource !== null && sha256Hex(diskContent) !== sha256Hex(nextSource)) {
        candidates.push({
          authModule: { ...authModule, source: nextSource },
          snapshot: diskContent,
          plannedNextSource: nextSource,
          canonicalAuthSource: authSource,
          canonicalPublicShas,
          target,
          isCleanGenerated: isUnmodifiedPublic,
          activeRuntimeImport,
        })
      }
    }
    return candidates
  }

  let upgradeCandidates = await collectUpgradeCandidates(targetRuntimeImport)

  let runtimeMetadata: SharedResourceRuntimeRecord | undefined
  if (useSharedRuntime && resolvedSlot) {
    const targetRuntimeMissing = resolvedSlot.state.state === 'missing'
    const existingImportsMissingRuntime =
      targetRuntimeMissing &&
      Boolean(targetRuntimeImport) &&
      existingPlanned.some(
        ({ diskContent }) =>
          diskContent.includes(`'${targetRuntimeImport}'`) ||
          diskContent.includes(`"${targetRuntimeImport}"`),
      )
    const hasManagedClient = existingPlanned.some(({ base, diskContent }) =>
      diskContent.includes(`Generated by mlcl for ${base.resource}`),
    )
    const shouldPrepareRuntime =
      upgradeCandidates.length > 0 ||
      existingImportsMissingRuntime ||
      resolvedSlot.state.state === 'upgradeable-public'
    if (shouldPrepareRuntime) {
      const prepared = await prepareSharedRuntime(
        projectRoot,
        workspace,
        runtimeDir,
        factory,
        true,
        upgradeCandidates.length > 0 || existingImportsMissingRuntime || hasManagedClient,
      )
      if (prepared.refusal) {
        result.diagnostics.push(prepared.refusal)
        result.reasons.push(prepared.refusal)
        result.kept.push(...upgradeCandidates.map((c) => c.authModule.path))
        return result
      }
      runtimeMetadata = prepared.runtimeMetadata
      result.runtimeUpgraded = prepared.runtimeUpgraded
      // Always re-read clients FRESH from disk after runtime allocation (whether or not an
      // EEXIST race shifted slots) so concurrent edits are preserved and concurrently created
      // clients are bound to the actual allocated slot!
      upgradeCandidates = await collectUpgradeCandidates(prepared.runtimeImport)
      if (prepared.notice && (prepared.runtimeUpgraded || upgradeCandidates.length > 0)) {
        result.diagnostics.push(prepared.notice)
        result.reasons.push(prepared.notice)
      }
    }
  }

  for (const candidate of upgradeCandidates) {
    const commit = await commitResourceClientUpdate({
      target: candidate.target,
      clientResource: candidate.authModule.resource,
      snapshot: candidate.snapshot,
      plannedNextSource: candidate.plannedNextSource,
      plannedCleanGenerated: candidate.isCleanGenerated,
      canonicalAuthSource: candidate.canonicalAuthSource,
      canonicalPublicShas: candidate.canonicalPublicShas,
      activeRuntimeImport: candidate.activeRuntimeImport,
      factory,
      useSharedRuntime,
    })
    if (!commit.written || commit.source === undefined) continue
    const writtenMod: AppResourceModule = { ...candidate.authModule, source: commit.source }
    await writeResourceClientLint(
      projectRoot,
      writtenMod.workspace,
      ['--package', writtenMod.resource],
      commit.cleanGenerated ? [writtenMod] : [],
      commit.cleanGenerated ? [] : [writtenMod.path],
      [...new Set(registry.packages[writtenMod.resource].routes?.map(({ path }) => path))],
      runtimeMetadata,
    )
    result.written.push(writtenMod)
    result.upgraded.push(writtenMod)
  }

  // If the runtime was upgraded even though all sibling clients were user-owned (0 client rewrites),
  // keep any existing manifest runtime record synchronized with the new authenticated digest.
  if (result.runtimeUpgraded && result.upgraded.length === 0 && runtimeMetadata) {
    const firstRegistered = registeredClients[0]
    if (firstRegistered) {
      await writeResourceClientLint(
        projectRoot,
        workspace,
        ['--package', firstRegistered.packageName],
        [],
        [join(workspace, firstRegistered.path).replaceAll('\\', '/')],
        [
          ...new Set(
            registry.packages[firstRegistered.packageName]?.routes?.map(({ path }) => path) ?? [],
          ),
        ],
        runtimeMetadata,
      )
    }
  }

  return result
}
