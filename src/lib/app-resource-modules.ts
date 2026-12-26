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

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

import type { DeclaredPackage } from './capability-map.js'
import { formatGeneratedSource, sortImportStatements } from './format.js'
import { selectOptionalFeatures } from './optional-features.js'
import { type ResourceClientRoute, writeResourceClientLint } from './resource-client-lint.js'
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
  optional?: string
}

const SEGMENT = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

const pascal = (name: string): string =>
  name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
const camel = (name: string): string => {
  const value = pascal(name)
  return value.charAt(0).toLowerCase() + value.slice(1)
}

/** `addresses` → `address`, `properties` → `property`, `room-types` → `room-type`. */
const singular = (name: string): string =>
  name.endsWith('ies')
    ? `${name.slice(0, -3)}y`
    : /(?:ss|x|ch|sh)es$/.test(name)
      ? name.slice(0, -2)
      : name.endsWith('s') && !name.endsWith('ss')
        ? name.slice(0, -1)
        : name

/**
 * The plain collection a resource's routes describe: a static base path with a list read and a
 * detail read addressed by one parameter. A resource nested under another record
 * (`/:resourceType/:resourceId/comments`) or with no list is not one, and gets no module.
 *
 * @param routes - The resource's declared routes.
 * @returns The collection, or null when the routes do not describe one.
 */
export function resourceCollection(routes: readonly Route[]): {
  base: string
  param: string
  create: boolean
  update: 'put' | 'patch' | null
  remove: boolean
  toggles: string[]
} | null {
  const has = (method: string, path: string): boolean =>
    routes.some((route) => route.method.toLowerCase() === method && route.path === path)
  const bases = routes
    .filter((route) => route.method.toLowerCase() === 'get')
    .map((route) => route.path)
    .filter((path) =>
      path
        .split('/')
        .slice(1)
        .every((segment) => SEGMENT.test(segment)),
    )
    .sort((a, b) => a.length - b.length)
  for (const base of bases) {
    const detail = routes.find((route) => {
      const rest = route.path.startsWith(`${base}/:`) ? route.path.slice(base.length + 2) : null
      return route.method.toLowerCase() === 'get' && rest !== null && IDENTIFIER.test(rest)
    })
    if (!detail) continue
    const item = detail.path
    const toggles = routes
      .filter((route) => route.method.toLowerCase() === 'post' && route.path.startsWith(`${item}/`))
      .map((route) => route.path.slice(item.length + 1))
      .filter((action) => SEGMENT.test(action) && has('delete', `${item}/${action}`))
    return {
      base,
      param: item.slice(base.length + 2),
      create: has('post', base),
      update: has('put', item) ? 'put' : has('patch', item) ? 'patch' : null,
      remove: has('delete', item),
      toggles: [...new Set(toggles)],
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
}

/** Collect exported interface and type names declared or re-exported by a TypeScript file. */
function collectExportedTypeNames(source: string): Set<string> {
  const names = new Set<string>()
  for (const match of source.matchAll(/export\s+(?:interface|type)\s+([A-Za-z_$][\w$]*)\b/g)) {
    names.add(match[1]!)
  }
  for (const match of source.matchAll(/export\s+(?:type\s+)?\{([^}]+)\}/g)) {
    for (const part of match[1]!.split(',')) {
      const cleaned = part.replace(/^\s*type\s+/, '').trim()
      if (!cleaned) continue
      const alias = /\bas\s+([A-Za-z_$][\w$]*)$/.exec(cleaned)
      const name = alias?.[1] ?? cleaned.split(/\s+/)[0]
      if (name && IDENTIFIER.test(name)) names.add(name)
    }
  }
  return names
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
  const exportedTypes = collectExportedTypeNames(apiTypesSource)
  for (const match of apiTypesSource.matchAll(/export\s+type\s+\*\s+from\s+['"]([^'"]+)['"]/g)) {
    const spec = match[1]!
    const targetPath = resolve(dirname(apiTypesPath), spec.replace(/\.js$/, '.ts'))
    const targetSource = await readFile(targetPath, 'utf8').catch(() => '')
    for (const name of collectExportedTypeNames(targetSource)) exportedTypes.add(name)
  }
  if (exportedTypes.size === 0) return undefined
  const rel = relative(
    dirname(join(projectRoot, modulePath)),
    join(projectRoot, workspace, 'src', 'types', 'api.js'),
  )
    .split(sep)
    .join('/')
  const importPath = rel.startsWith('.') ? rel : `./${rel}`
  return { importPath, exportedTypes }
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
    collection.param === 'id' ||
    (record && !record.fields.some((field) => field.name === collection.param))
      ? 'id'
      : collection.param
  const path = [workspace, factory.directory, `${name}.ts`].filter(Boolean).join('/')
  const operations = [
    'list',
    'detail',
    ...(collection.create ? ['create'] : []),
    ...(collection.update ? ['update'] : []),
    ...(collection.remove ? ['remove'] : []),
    ...collection.toggles.map((action) => `toggle(${idField}, '${action}', on)`),
  ]
  const documentedRoutes = activeRoutes
    .filter(
      (route) => route.path === collection.base || route.path.startsWith(`${collection.base}/`),
    )
    .map((route) => `${route.method.toUpperCase()} ${route.path}`)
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
  const pageType = reusePaginatedType
    ? `PaginatedResponse<${typeName}>`
    : `{ data: ${typeName}[]; total: number; limit: number; offset: number }`
  const hooks = resourceHooks(factory, [
    {
      name: listHook,
      args: [{ name: 'params', type: 'Record<string, unknown> | null', default: '{}' }],
      result: `${typeName}[]`,
      read: `viewerValue === null || paramsValue === null ? null : ${exportName}(viewerValue).list(viewerValue, paramsValue)`,
    },
    {
      name: pageHook,
      args: [{ name: 'params', type: 'Record<string, unknown> | null', default: '{}' }],
      result: pageType,
      read: `viewerValue === null || paramsValue === null ? null : ${exportName}(viewerValue).listPage(viewerValue, paramsValue, (response) => { const body = response.data as Partial<${pageType}> | ${typeName}[]; const rows = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : ${factory.http.readList}<${typeName}>(response); return { data: rows, total: !Array.isArray(body) && typeof body?.total === 'number' ? body.total : rows.length, limit: !Array.isArray(body) && typeof body?.limit === 'number' ? body.limit : rows.length, offset: !Array.isArray(body) && typeof body?.offset === 'number' ? body.offset : 0 } }, undefined, (page, id) => { const rows = page.data.filter((row) => String(row.${idField}) !== id); return { ...page, data: rows, total: Math.max(0, page.total - (page.data.length - rows.length)) } })`,
    },
    {
      name: `use${typeName}`,
      args: [{ name: 'id', type: 'string | number | null | undefined' }],
      result: `${typeName} | null`,
      read: `viewerValue === null ? null : ${exportName}(viewerValue).detail(viewerValue, idValue == null ? null : String(idValue))`,
    },
  ])
  const updateType =
    resource === '@molecule/api-resource-article'
      ? `Partial<${typeName}> & { preserveSlug?: boolean }`
      : undefined
  const namedWrites = resourceWrites({
    resource: exportName,
    type: typeName,
    parents: [],
    create: collection.create,
    update: collection.update !== null,
    updateType,
    remove: collection.remove,
    toggles: collection.toggles.map((action) => ({ action })),
  })
  const itemPath = `${collection.base}/:${collection.param}`
  const clientRoutes: ResourceClientRoute[] = []
  const route = (path: string, methods: string, exportName: string | undefined): void => {
    if (exportName) clientRoutes.push({ path, methods, exportName })
  }
  if (hooks.source) {
    route(collection.base, 'GET', listHook)
    route(itemPath, 'GET', `use${typeName}`)
  }
  const { calls } = namedWrites
  route(collection.base, 'POST', calls.create)
  if (collection.update) route(itemPath, collection.update.toUpperCase(), calls.update)
  route(itemPath, 'DELETE', calls.remove)
  for (const [action, name] of calls.toggles) route(`${itemPath}/${action}`, 'POST/DELETE', name)

  const session = resourceViewer(factory, auth, !!hooks.source, false, !!namedWrites.source)
  const frameworkImports = new Map<string, string[]>()
  const addImport = (from: string, names: string[]): void => {
    frameworkImports.set(from, [...new Set([...(frameworkImports.get(from) ?? []), ...names])])
  }
  if (hooks.storePackage) addImport(hooks.storePackage, ['derived', 'type Readable', 'readable'])
  if (hooks.wrap) addImport(hooks.wrap.package, [hooks.wrap.name])
  if (reuseContractType && sharedContracts) {
    addImport(sharedContracts.importPath, [
      `type ${typeName}`,
      ...(reusePaginatedType ? ['type PaginatedResponse'] : []),
    ])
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
  const source = `/**
 * ${typeName} records on the app's shared query cache.
 *
 * Generated by mlcl for ${resource}. This module is the supported client for its routes.
 * If the app serves a separate API contract, generate from it with \`${CLI_COMMAND} resources --contract <path>\`.
 *
${hooks.source ? ` * Pages import \`${listHook}(params)\`, \`${pageHook}(params)\`, and \`use${typeName}(${idField})\` from this file.\n * Read data, status and error from the query and retry with refetch().\n` : ''}${namedWrites.names.length ? ` * Named writes: ${namedWrites.names.map((name) => `\`${name}\``).join(', ')}.\n * Writes publish the saved detail and refresh recently read lists for this resource and session.\n` : ''} *
 * ${auth ? 'Reads and writes use the current auth session automatically. Reads pause until auth settles.' : 'Reads and writes share the public cache.'}
 *
 * Routes: ${documentedRoutes.join(', ')}
 */
import { ${httpNames.join(', ')} } from '${factory.http.package}'
import { ${factoryNames.join(', ')} } from '${factoryPackage}'
${observerImports}

${typeDeclaration}

${session.source}

${scopedResources}

const ${exportName} = scopeResource((${auth ? 'viewer' : '_viewer'}) => ${factory.factory}<${typeName}>({
  name: '${name}',
  path: '${collection.base}',${idField === 'id' ? '' : `\n  id: '${idField}',`}${
    collection.update === 'patch' ? `\n  updateMethod: 'patch',` : ''
  }
  http: ${session.http},
  readList: (response) => ${factory.http.readList}<${typeName}>(response),
  readOne: (response) => ${factory.http.readOne}<${typeName}>(response),
}))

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
): Promise<{ written: AppResourceModule[]; kept: string[]; reason?: string }> {
  const result = { written: [], kept: [] }
  const initial = planAppResourceModules(registry, declared).find(
    (item) => item.resource === resource,
  )
  if (!initial) {
    return { ...result, reason: `no app resource client available for ${resource}` }
  }
  const sharedContracts = await detectSharedContracts(projectRoot, initial.workspace, initial.path)
  const module = sharedContracts
    ? (planAppResourceModules(registry, declared, sharedContracts).find(
        (item) => item.resource === resource,
      ) ?? initial)
    : initial
  if (!(await factoryIsDeclared(projectRoot, registry, declared))) {
    return {
      ...result,
      reason: 'the declared resource factory version does not support generated modules',
    }
  }
  const target = join(projectRoot, module.path)
  const source = await formatGeneratedSource(module.source, target)
  await mkdir(dirname(target), { recursive: true })
  let written = true
  try {
    await writeFile(target, source, { flag: 'wx' })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    written = false
  }
  const generated = written || (await readFile(target, 'utf8')) === source
  const kept = written ? [] : [module.path]
  await writeResourceClientLint(
    projectRoot,
    module.workspace,
    ['--package', resource],
    generated ? [module] : [],
    kept,
    [...new Set(registry.packages[resource].routes?.map(({ path }) => path))],
  )
  return { written: written ? [module] : [], kept }
}
