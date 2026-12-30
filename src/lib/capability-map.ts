/**
 * Decision-time capability guidance derived from the registry and a project's
 * own package manifests. Packages opt in with `decisionGuide` metadata; this
 * module contains no package-specific list or configuration.
 *
 * @module
 */

import { lstat, mkdir, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, posix, relative as relativePath, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { ts } from 'ts-morph'

import { AGENT_SKILLS_DIR } from './agent-skills.js'
import { factoryIsDeclared, planAppResourceModules } from './app-resource-modules.js'
import { CAPABILITY_MAP_MARKER, renderSection, withoutSection } from './instruction-section.js'
import { getRawRegistry } from './registry.js'
import type { Registry, RegistryEntry } from './schema.js'

/** One package declaration and its workspace relative to the project root. */
export interface DeclaredPackage {
  name: string
  /** Empty for the root package; otherwise a path such as `app` or `api`. */
  workspace: string
}

/** The reusable guidance one declared package contributes to the map. */
export interface CapabilityMapEntry {
  name: string
  label: string
  description: string
  capabilities: string[]
  configuration: string[]
  guidance: string[]
  workspaces: string[]
  defaultBond?: string
  /** Existing bond files with imported, called capability factories or setters. */
  wiredBonds?: string[]
  /** Existing configuration files beside the declaring workspace's bonds. */
  configFiles?: Array<{ path: string; names: string[] }>
  configNames: string[]
  documentation: string
  /** Existing workspace-relative JS/TS files that carry this package's recipes. */
  sourceFiles?: string[]
  /** Existing project-relative resource modules built on this package's factory. */
  resourceModules?: string[]
  /** Named page-facing functions scanned from the modules that actually exist. */
  resourceModuleCalls?: Array<{ path: string; names: string[] }>
  /** Existing executable framework compositions using this package. */
  recipeModules?: string[]
  /**
   * Declarations the bond header shows (registry `declarations`, scanned from source): the
   * package's own `defaultBondSetup.declare` names, then each declared binding's
   * `decisionGuide.bindingDeclare` names.
   */
  declarations?: string[]
  /** Verified exported symbol names recommended for targeted `read_package_doc` lookups. */
  lookupSymbols?: string[]
  /** Declared framework/default-bond bindings contributing usage guidance for this package. */
  bindingPointers?: Array<{ packageName: string; symbols: string[]; workspace?: string }>
}

/** The parts of a registry entry its bond header's declarations come from. */
export interface BondDeclarationSource {
  /** Exports of the package whose declarations its generated file shows. */
  declare?: readonly string[]
  /** Exports each framework binding is asked to show beside it. */
  decisionGuide?: { bindingDeclare?: Record<string, readonly string[]> }
  /** The scanned declaration texts, by export name. */
  declarations?: Record<string, string>
}

/**
 * The scanned declarations a bond header shows for one package and its declared bindings.
 * A name the registry has no scanned text for is skipped (the drift check names it).
 *
 * @param entry - The bond's package entry.
 * @param bindings - Framework binding packages declared beside it.
 * @param packages - The registry's packages, for each binding's scanned declarations.
 * @returns Declaration texts, own first, without repeats.
 */
export function bondDeclarations(
  entry: BondDeclarationSource,
  bindings: readonly string[],
  packages: Record<string, Pick<RegistryEntry, 'declarations'>> | undefined,
): string[] {
  const own = (entry.declare ?? []).map((n) => entry.declarations?.[n])
  const bound = bindings.flatMap((binding) =>
    (entry.decisionGuide?.bindingDeclare?.[binding] ?? []).map(
      (n) => packages?.[binding]?.declarations?.[n],
    ),
  )
  return [...new Set([...own, ...bound].filter((text): text is string => Boolean(text)))]
}

const DEPENDENCY_SECTIONS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies',
] as const

function workspaceOf(value: string): string {
  return value.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '')
}

function extractCodeIdentifiers(lines: readonly string[]): string[] {
  const found: string[] = []
  const seen = new Set<string>()
  const pushFrom = (snippet: string): void => {
    for (const ident of snippet.matchAll(/\b([A-Za-z_$][A-Za-z0-9_$]*)\b/g)) {
      const name = ident[1]
      if (name && !seen.has(name)) {
        seen.add(name)
        found.push(name)
      }
    }
  }
  for (const line of lines) {
    // Match fenced code blocks (```...```) before inline backtick spans (`...`) so triple
    // backticks never produce empty/misaligned single-backtick matches.
    const withoutFences = line.replace(/```[^\n]*\n?([\s\S]*?)```/g, (_m, body: string) => {
      pushFrom(body)
      return ' '
    })
    for (const inline of withoutFences.matchAll(/`([^`]+)`/g)) {
      pushFrom(inline[1] ?? '')
    }
  }
  return found
}

function extractReferencedIdentifiers(lines: readonly string[]): string[] {
  const found = extractCodeIdentifiers(lines)
  const seen = new Set(found)
  for (const line of lines) {
    // Second pass picks PascalCase or camelCase API identifiers mentioned outside backticks
    // (skipping plain lowercase English words like "routes", "create", or "list").
    for (const ident of line.matchAll(
      /\b([A-Z][A-Za-z0-9_$]+|[a-z][a-z0-9]*[A-Z][A-Za-z0-9_$]*)\b/g,
    )) {
      const name = ident[1]
      if (name && !seen.has(name)) {
        seen.add(name)
        found.push(name)
      }
    }
  }
  return found
}

function resolveLookupSymbols(
  entry: RegistryEntry,
  guidanceLines: readonly string[],
  declarations: readonly string[],
  limit = 6,
): string[] {
  const exported = (entry.exports ?? []).filter((sym) => sym !== '*' && !sym.startsWith('_'))
  const exportSet = new Set(exported)
  const declaredNames = extractDeclarationSymbolNames(declarations)
  const validSet = new Set([...exportSet, ...declaredNames])
  const chosen: string[] = []
  const push = (sym: string): void => {
    if (!sym || sym === '*' || chosen.includes(sym) || chosen.length >= limit) return
    chosen.push(sym)
  }

  // Prefer exported symbols explicitly referenced in configuration/header guidance (including
  // fenced code blocks and JSX tags), intersecting with real package exports so prose words
  // are never selected.
  for (const ident of extractReferencedIdentifiers([
    ...(entry.decisionGuide?.configuration ?? []),
    ...guidanceLines,
  ])) {
    if (exportSet.has(ident)) push(ident)
  }
  for (const sym of declaredNames) {
    if (validSet.has(sym)) push(sym)
  }
  for (const sym of exported) {
    push(sym)
  }
  return chosen
}

function resolveBindingPointer(
  binding: string,
  guidanceLines: readonly string[],
  packages: Record<string, RegistryEntry> | undefined,
  workspace?: string,
): { packageName: string; symbols: string[]; workspace?: string } {
  const bindingExports = new Set(
    (packages?.[binding]?.exports ?? []).filter((sym) => sym !== '*' && !sym.startsWith('_')),
  )
  const symbols: string[] = []
  for (const ident of extractReferencedIdentifiers(guidanceLines)) {
    if (bindingExports.has(ident) && !symbols.includes(ident)) {
      symbols.push(ident)
      if (symbols.length >= 4) break
    }
  }
  return {
    packageName: binding,
    symbols,
    ...(workspace ? { workspace } : {}),
  }
}

/**
 * Build one entry directly from registry metadata.
 *
 * `decisionGuide` is the opt-in: packages without it still appear in the normal
 * catalog and search, but do not create a noisy decision-time entry.
 */
export function capabilityEntryFromRegistry(
  name: string,
  entry: RegistryEntry | undefined,
  workspaces: readonly string[] = [''],
  bindings: readonly string[] = [],
  packages?: Record<string, RegistryEntry>,
): CapabilityMapEntry | null {
  const configuration = entry?.decisionGuide?.configuration
  if (!entry || !configuration?.length) return null
  const setup = entry.defaultBondSetup
  const configNames = [
    ...new Set([
      ...(setup?.configImport ? [setup.configImport] : []),
      ...(setup?.configImports ?? []),
      ...(setup?.authBridge?.schemeConfig ? [setup.authBridge.schemeConfig] : []),
    ]),
  ]
  const declarations = bondDeclarations(entry, bindings, packages)
  const ownHeader = setup?.header ?? []
  const bindingPointers = bindings
    .filter((binding) => (entry.decisionGuide?.bindingGuidance?.[binding]?.length ?? 0) > 0)
    .map((binding) =>
      resolveBindingPointer(
        binding,
        entry.decisionGuide?.bindingGuidance?.[binding] ?? [],
        packages,
      ),
    )
  return {
    name,
    label: entry.label,
    description: entry.description,
    capabilities:
      entry.intentHints && entry.intentHints.length > 0
        ? [...entry.intentHints]
        : [entry.description],
    configuration: [...configuration],
    guidance: [
      ...ownHeader,
      ...bindings.flatMap((binding) => entry.decisionGuide?.bindingGuidance?.[binding] ?? []),
    ],
    workspaces: [...new Set(workspaces.map(workspaceOf))].sort(),
    defaultBond: entry.defaultBond,
    configNames,
    documentation: `https://www.molecule.dev/packages/${name.replace('@molecule/', '')}`,
    ...(entry.decisionGuide?.sourceFiles ? { sourceFiles: entry.decisionGuide.sourceFiles } : {}),
    declarations,
    lookupSymbols: resolveLookupSymbols(entry, ownHeader, declarations),
    ...(bindingPointers.length > 0 ? { bindingPointers } : {}),
  }
}

/**
 * Compose the map from declared packages, never from a hardcoded project or
 * package list. Repeated declarations in root/workspace manifests are folded
 * into one entry carrying every declaring workspace.
 */
export function buildCapabilityMap(
  registry: Registry,
  declared: Iterable<DeclaredPackage | string>,
): CapabilityMapEntry[] {
  const workspacesByPackage = new Map<string, Set<string>>()
  for (const declaration of declared) {
    const name = typeof declaration === 'string' ? declaration : declaration.name
    const workspace = typeof declaration === 'string' ? '' : declaration.workspace
    if (!name.startsWith('@molecule/')) continue
    const workspaces = workspacesByPackage.get(name) ?? new Set<string>()
    workspaces.add(workspaceOf(workspace))
    workspacesByPackage.set(name, workspaces)
  }
  return [...workspacesByPackage]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, workspaces]) => {
      // Bindings declared in a workspace that declares this package, for its declarations.
      const bindings = [...workspacesByPackage]
        .filter(([, bindingWorkspaces]) => [...workspaces].some((w) => bindingWorkspaces.has(w)))
        .map(([binding]) => binding)
      const entry = capabilityEntryFromRegistry(name, registry.packages[name], [...workspaces])
      if (!entry) return null
      entry.declarations = bondDeclarations(registry.packages[name], bindings, registry.packages)
      entry.lookupSymbols = resolveLookupSymbols(
        registry.packages[name],
        registry.packages[name]?.defaultBondSetup?.header ?? [],
        entry.declarations,
      )
      const bindingPointers: Array<{ packageName: string; symbols: string[]; workspace?: string }> =
        []
      for (const workspace of entry.workspaces) {
        for (const [binding, bindingWorkspaces] of workspacesByPackage) {
          if (!bindingWorkspaces.has(workspace)) continue
          const guidance = registry.packages[name]?.decisionGuide?.bindingGuidance?.[binding] ?? []
          if (guidance.length > 0) {
            bindingPointers.push(
              resolveBindingPointer(
                binding,
                guidance,
                registry.packages,
                entry.workspaces.length > 1 ? workspace || '.' : undefined,
              ),
            )
          }
          entry.guidance.push(
            ...guidance.map((line) =>
              entry.workspaces.length > 1 ? `In \`${workspace || '.'}\`: ${line}` : line,
            ),
          )
        }
      }
      if (bindingPointers.length > 0) entry.bindingPointers = bindingPointers
      return entry
    })
    .filter((entry): entry is CapabilityMapEntry => entry !== null)
}

/** Read the root, `api`, and `app` manifests written by mlcl scaffolds. */
export async function readDeclaredPackages(projectRoot: string): Promise<DeclaredPackage[]> {
  const declarations = new Map<string, DeclaredPackage>()
  for (const workspace of ['', 'api', 'app']) {
    let manifest: Record<string, unknown>
    try {
      manifest = JSON.parse(
        await readFile(join(projectRoot, workspace, 'package.json'), 'utf8'),
      ) as Record<string, unknown>
    } catch (_error) {
      // A non-Node directory, an absent workspace, or an invalid manifest does
      // not make the generic agent-init guidance unusable.
      continue
    }
    for (const section of DEPENDENCY_SECTIONS) {
      const dependencies = manifest[section]
      if (!dependencies || typeof dependencies !== 'object' || Array.isArray(dependencies)) {
        continue
      }
      for (const name of Object.keys(dependencies)) {
        if (!name.startsWith('@molecule/')) continue
        const key = `${workspace}\0${name}`
        declarations.set(key, { name, workspace })
      }
    }
  }
  return [...declarations.values()]
}

/** Compose a project's map from its manifests and the current registry. */
export async function readProjectCapabilityMap(
  projectRoot: string,
  registry: Registry = getRawRegistry(),
  declarations?: Iterable<DeclaredPackage | string>,
): Promise<CapabilityMapEntry[]> {
  const declared = declarations
    ? [...declarations].map((item) =>
        typeof item === 'string' ? { name: item, workspace: '' } : item,
      )
    : await readDeclaredPackages(projectRoot)
  const entries = buildCapabilityMap(registry, declared)
  const wiring = new Map<string, Map<string, string[]>>()
  const configFiles = new Map<string, Array<{ path: string; names: string[] }>>()
  for (const workspace of new Set(declared.map((item) => item.workspace))) {
    const sourceDirs = new Set(['src'])
    for (const declaration of declared.filter((item) => item.workspace === workspace)) {
      const framework = registry.packages[declaration.name]?.framework
      const sharedCodeDir = framework && registry.appFrameworks?.[framework]?.sharedCodeDir
      if (sharedCodeDir) sourceDirs.add(`src/${sharedCodeDir}`)
    }
    const sources = new Map<string, string>()
    const configs: Array<{ path: string; names: string[] }> = []
    for (const sourceDir of sourceDirs) {
      const config = prefixed(workspace, `${sourceDir}/config.ts`)
      try {
        configs.push({
          path: config,
          names: exportedConfiguration(await readFile(join(projectRoot, config), 'utf8')),
        })
      } catch (_error) {
        // No configuration file is supplied by this source layout.
      }
      const bonds = prefixed(workspace, `${sourceDir}/bonds`)
      let names: string[]
      try {
        names = (await readdir(join(projectRoot, bonds)))
          .filter((name) => /\.tsx?$/.test(name))
          .sort()
      } catch (_error) {
        continue
      }
      for (const name of names) {
        const relative = `${bonds}/${name}`
        const source = await readFile(join(projectRoot, relative), 'utf8')
        sources.set(relative, source)
      }
    }
    wiring.set(workspace, resolveBondWiring(sources, registry))
    configFiles.set(workspace, configs)
  }
  // The resource modules already in the project, for the package whose factory they call.
  const resourceModules = new Map<string, string[]>()
  const resourceModuleCalls = new Map<string, Array<{ path: string; names: string[] }>>()
  for (const entry of entries) {
    const factory = registry.packages[entry.name]?.decisionGuide?.resourceModules
    if (!factory) continue
    const found: string[] = []
    for (const workspace of entry.workspaces) {
      const directory = prefixed(workspace, factory.directory)
      let names: string[]
      try {
        names = await readdir(join(projectRoot, directory))
      } catch (_error) {
        // The project has no resource modules in this workspace.
        continue
      }
      for (const name of names.filter((file) => /\.[cm]?tsx?$/.test(file)).sort()) {
        const source = await readFile(join(projectRoot, directory, name), 'utf8')
        if (source.includes(factory.factory)) {
          const path = `${directory}/${name}`
          found.push(path)
          const names = resourceModuleCallsFromSource(name, source)
          if (names.length)
            resourceModuleCalls.set(entry.name, [
              ...(resourceModuleCalls.get(entry.name) ?? []),
              { path, names },
            ])
        }
      }
    }
    if (found.length > 0) resourceModules.set(entry.name, found)
  }
  const recipeModules = new Map<string, string[]>()
  for (const workspace of new Set(declared.map((item) => item.workspace))) {
    for (const subdir of ['recipes', 'src/recipes']) {
      const directory = prefixed(workspace, subdir)
      let names: string[]
      try {
        names = await readdir(join(projectRoot, directory))
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
        throw error
      }
      for (const name of names.filter((file) => /\.tsx?$/.test(file)).sort()) {
        const source = await readFile(join(projectRoot, directory, name), 'utf8')
        const ast = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true)
        const imports = ast.statements
          .filter(ts.isImportDeclaration)
          .map((node) => (node.moduleSpecifier as ts.StringLiteral).text)
        for (const entry of entries.filter(
          (entry) => entry.workspaces.includes(workspace) && imports.includes(entry.name),
        ))
          recipeModules.set(entry.name, [
            ...(recipeModules.get(entry.name) ?? []),
            `${directory}/${name}`,
          ])
      }
    }
  }
  return entries.map((entry) => ({
    ...entry,
    ...(recipeModules.has(entry.name) ? { recipeModules: recipeModules.get(entry.name) } : {}),
    ...(resourceModules.has(entry.name)
      ? { resourceModules: resourceModules.get(entry.name) }
      : {}),
    ...(resourceModuleCalls.has(entry.name)
      ? { resourceModuleCalls: resourceModuleCalls.get(entry.name) }
      : {}),
    wiredBonds: [
      ...new Set(
        entry.workspaces.flatMap((workspace) => wiring.get(workspace)?.get(entry.name) ?? []),
      ),
    ],
    configFiles: entry.workspaces
      .flatMap((workspace) => configFiles.get(workspace) ?? [])
      .map((file) => ({
        path: file.path,
        names: entry.configNames.filter((name) => file.names.includes(name)),
      }))
      .filter((file) => file.names.length > 0),
    configNames: entry.configNames.filter((name) =>
      entry.workspaces.some((workspace) =>
        configFiles.get(workspace)?.some((file) => file.names.includes(name)),
      ),
    ),
  }))
}

/**
 * List the named functions a generated resource module actually lets a page import.
 *
 * @param path - The module's filename.
 * @param source - The module's TypeScript source.
 * @returns Public function names in source order.
 */
export function resourceModuleCallsFromSource(path: string, source: string): string[] {
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  return ast.statements.flatMap((node) =>
    ts.isFunctionDeclaration(node) &&
    node.name &&
    node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
      ? [node.name.text]
      : [],
  )
}

/** Read actual exports before directing a project to edit a configuration variable. */
function exportedConfiguration(source: string): string[] {
  const file = ts.createSourceFile('config.ts', source, ts.ScriptTarget.Latest, true)
  const names = new Set<string>()
  function binding(name: ts.BindingName): void {
    if (ts.isIdentifier(name)) names.add(name.text)
    else
      for (const element of name.elements) if (ts.isBindingElement(element)) binding(element.name)
  }
  for (const statement of file.statements) {
    if (
      ts.isExportDeclaration(statement) &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause)
    ) {
      for (const name of statement.exportClause.elements) names.add(name.name.text)
    }
    if (
      !ts.canHaveModifiers(statement) ||
      !ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    )
      continue
    if (ts.isVariableStatement(statement))
      for (const declaration of statement.declarationList.declarations) binding(declaration.name)
    if (ts.isFunctionDeclaration(statement) && statement.name) names.add(statement.name.text)
  }
  return [...names]
}

type CallToken = object
interface BondContext {
  capabilities: Set<string>
  calls: Set<CallToken>
}
interface BondSyntax {
  root: CallToken
  contexts: Map<CallToken, BondContext>
  exports: Map<string, CallToken>
  imports: Map<CallToken, { path: string; name: string }>
}

/** Resolve import bindings, including shadows, instead of matching source text. */
function readBondSyntax(path: string, source: string, registry: Registry): BondSyntax {
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.Latest,
    noResolve: true,
    noLib: true,
  }
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const host = ts.createCompilerHost(options)
  host.getSourceFile = (name) => (name === path ? file : undefined)
  const checker = ts.createProgram([path], options, host).getTypeChecker()
  const root = {}
  const model: BondSyntax = { root, contexts: new Map(), exports: new Map(), imports: new Map() }
  const namedFactories = new Map<CallToken, { capabilities: string[]; setup: string }>()
  const namespaceFactories = new Map<
    CallToken,
    Map<string, { capabilities: string[]; setup: string }>
  >()
  const setters = new Map<CallToken, string[]>()
  const namespaceSetters = new Map<CallToken, Map<string, string[]>>()
  const namespaceImports = new Map<CallToken, string>()
  const properties = new Map<CallToken, Map<string, CallToken>>()
  const symbol = (node: ts.Node): CallToken | undefined => checker.getSymbolAtLocation(node)
  function property(object: CallToken, name: string): CallToken {
    const values = properties.get(object) ?? new Map<string, CallToken>()
    const token = values.get(name) ?? {}
    values.set(name, token)
    properties.set(object, values)
    return token
  }
  function context(token: CallToken): BondContext {
    const value = model.contexts.get(token) ?? {
      capabilities: new Set<string>(),
      calls: new Set<CallToken>(),
    }
    model.contexts.set(token, value)
    return value
  }
  function token(expression: ts.Expression): CallToken | undefined {
    if (ts.isIdentifier(expression)) return symbol(expression)
    if (ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression)) {
      const object = symbol(expression.expression)
      if (!object) return undefined
      const result = property(object, expression.name.text)
      const imported = namespaceImports.get(object)
      if (imported) model.imports.set(result, { path: imported, name: expression.name.text })
      return result
    }
    return undefined
  }
  function factory(
    expression: ts.Expression,
  ): { capabilities: string[]; setup: string } | undefined {
    const direct = token(expression)
    if (direct && namedFactories.has(direct)) return namedFactories.get(direct)
    if (ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression)) {
      const object = symbol(expression.expression)
      if (object) return namespaceFactories.get(object)?.get(expression.name.text)
    }
    return undefined
  }
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue
    const clause = statement.importClause
    if (!clause || clause.isTypeOnly) continue
    const packageName = statement.moduleSpecifier.text
    const metadata = registry.packages[packageName]
    const factories = new Map(Object.entries(metadata?.capabilityFactories ?? {}))
    const set = new Map<string, string[]>()
    if (metadata?.defaultBondSetup) set.set(metadata.defaultBondSetup.setter, [packageName])
    const bindings = clause.namedBindings
    if (bindings && ts.isNamedImports(bindings)) {
      for (const binding of bindings.elements) {
        if (binding.isTypeOnly) continue
        const key = symbol(binding.name)
        if (!key) continue
        const name = (binding.propertyName ?? binding.name).text
        const composition = factories.get(name)
        if (composition) namedFactories.set(key, composition)
        const capabilities = set.get(name)
        if (capabilities) setters.set(key, capabilities)
        if (packageName.startsWith('.')) model.imports.set(key, { path: packageName, name })
      }
    } else if (bindings && ts.isNamespaceImport(bindings)) {
      const key = symbol(bindings.name)
      if (!key) continue
      namespaceFactories.set(key, factories)
      namespaceSetters.set(key, set)
      if (packageName.startsWith('.')) namespaceImports.set(key, packageName)
    }
  }
  function expose(name: ts.BindingName): void {
    if (ts.isIdentifier(name)) {
      const key = symbol(name)
      if (key) model.exports.set(name.text, key)
    } else {
      for (const element of name.elements) if (ts.isBindingElement(element)) expose(element.name)
    }
  }
  for (const statement of file.statements) {
    if (
      !ts.canHaveModifiers(statement) ||
      !ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    )
      continue
    if (ts.isFunctionDeclaration(statement) && statement.name) expose(statement.name)
    if (ts.isVariableStatement(statement))
      for (const declaration of statement.declarationList.declarations) expose(declaration.name)
  }
  function visit(node: ts.Node, owner: CallToken): void {
    if (
      ts.isFunctionDeclaration(node) ||
      ts.isFunctionExpression(node) ||
      ts.isArrowFunction(node)
    ) {
      const name =
        node.name ??
        (ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)
          ? node.parent.name
          : undefined)
      owner = name ? (symbol(name) ?? {}) : {}
    }
    if (ts.isCallExpression(node)) {
      const key = token(node.expression)
      let provided = key && setters.get(key)
      if (
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression)
      ) {
        const object = symbol(node.expression.expression)
        provided ??= object
          ? namespaceSetters.get(object)?.get(node.expression.name.text)
          : undefined
      }
      for (const capability of provided ?? []) context(owner).capabilities.add(capability)
      if (key) context(owner).calls.add(key)
      const composition = factory(node.expression)
      if (composition && ts.isVariableDeclaration(node.parent)) {
        const binding = node.parent.name
        if (ts.isObjectBindingPattern(binding)) {
          for (const element of binding.elements) {
            const name = element.propertyName ?? element.name
            if (
              !ts.isIdentifier(name) ||
              name.text !== composition.setup ||
              !ts.isIdentifier(element.name)
            )
              continue
            const setup = symbol(element.name)
            if (setup)
              for (const capability of composition.capabilities)
                context(setup).capabilities.add(capability)
          }
        } else if (ts.isIdentifier(binding)) {
          const object = symbol(binding)
          if (object)
            for (const capability of composition.capabilities)
              context(property(object, composition.setup)).capabilities.add(capability)
        }
      }
    }
    ts.forEachChild(node, (child) => visit(child, owner))
  }
  visit(file, root)
  return model
}

/** Follow module calls and the generated bond entry point's setup calls. */
function resolveBondWiring(
  sources: Map<string, string>,
  registry: Registry,
): Map<string, string[]> {
  const models = new Map(
    [...sources].map(([path, source]) => [path, readBondSyntax(path, source, registry)]),
  )
  const byPackage = new Map<string, Set<string>>()
  const seen = new Map<string, Set<CallToken>>()
  function visit(path: string, key: CallToken): void {
    const model = models.get(path)
    if (!model) return
    const visited = seen.get(path) ?? new Set<CallToken>()
    if (visited.has(key)) return
    visited.add(key)
    seen.set(path, visited)
    const imported = model.imports.get(key)
    if (imported) {
      const target = posix
        .normalize(posix.join(posix.dirname(path), imported.path))
        .replace(/\.js$/, '.ts')
      const exported = models.get(target)?.exports.get(imported.name)
      if (exported) visit(target, exported)
    }
    const active = model.contexts.get(key)
    if (!active) return
    for (const capability of active.capabilities) {
      const files = byPackage.get(capability) ?? new Set<string>()
      files.add(path)
      byPackage.set(capability, files)
    }
    for (const called of active.calls) visit(path, called)
  }
  for (const [path, model] of models) {
    visit(path, model.root)
    if (posix.basename(path) === 'index.ts')
      for (const key of model.exports.values()) visit(path, key)
  }
  return new Map([...byPackage].map(([name, paths]) => [name, [...paths].sort()]))
}

function prefixed(workspace: string, path: string): string {
  return workspace ? `${workspace}/${path}` : path
}

function stripEmDashes(text: string): string {
  return text.replace(/\s*\u2014\s*/g, ': ')
}

function conciseOneLine(text: string, maxChars = 140): string {
  const cleaned = stripEmDashes(text).replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const firstSentence = cleaned.match(/^(.+?[.!?])(?:\s|$)/)?.[1] ?? cleaned
  const base = firstSentence.length <= maxChars ? firstSentence : cleaned
  if (base.length <= maxChars) return base.endsWith('.') ? base : `${base}.`
  return `${base.slice(0, maxChars - 3).trimEnd()}...`
}

/** Options controlling `renderCapabilityMap` verbosity. */
export interface RenderCapabilityMapOptions {
  /**
   * `'compact'` (default) emits a scannable index with wired bond paths, config exports,
   * resource modules, binding pointers, and targeted `read_package_doc` lookup calls.
   * `'full'` renders the expanded multi-line configuration and guidance prose.
   */
  detail?: 'compact' | 'full'
}

/** Render the declared capability index (or full reference when `detail: 'full'`). */
export function renderCapabilityMap(
  entries: readonly CapabilityMapEntry[],
  options: RenderCapabilityMapOptions = {},
): string {
  if (entries.length === 0) return ''
  const detail = options.detail ?? 'compact'
  if (detail === 'full') {
    const lines = [
      CAPABILITY_MAP_MARKER,
      '',
      'On-demand reference for wired packages. Grep for a specific package only when reconfiguring or swapping a provider (do not read this entire file up front); if bypassing a fitting declared package, note `not using @molecule/<name> because <reason>`.',
      '',
    ]
    for (const entry of entries) {
      lines.push(`### ${stripEmDashes(entry.label)}: \`${entry.name}\``)
      for (const path of entry.wiredBonds ?? []) lines.push(`- Wired bond: \`${path}\`.`)
      if (entry.configNames.length > 0) {
        const exports = (names: string[]): string => names.map((name) => `\`${name}\``).join(', ')
        for (const file of entry.configFiles ?? [])
          lines.push(`- Configure in \`${file.path}\`: ${exports(file.names)}.`)
        if (!entry.configFiles?.length)
          lines.push(`- Configuration exports: ${exports(entry.configNames)}.`)
      }
      for (const path of entry.resourceModules ?? [])
        lines.push(`- Resource module, already written (build pages on it): \`${path}\`.`)
      for (const module of entry.resourceModuleCalls ?? [])
        lines.push(
          `- Page imports from \`${module.path}\`: ${module.names.map((name) => `\`${name}\``).join(', ')}.`,
        )
      for (const path of entry.recipeModules ?? [])
        lines.push(`- Executable framework recipe: \`${path}\`.`)
      for (const guidance of entry.guidance) lines.push(`- ${stripEmDashes(guidance)}`)
      lines.push('- Configuration by API shape:')
      for (const configuration of entry.configuration)
        lines.push(`  - ${stripEmDashes(configuration)}`)
      lines.push('')
    }
    return lines.join('\n').trimEnd()
  }

  const lines = [
    CAPABILITY_MAP_MARKER,
    '',
    'Compact index of wired packages. Call `read_package_doc({ name, symbols: [...] })` for exact signatures and recipes; if bypassing a fitting declared package, note `not using @molecule/<name> because <reason>`.',
    '',
  ]
  for (const entry of entries) {
    lines.push(`### ${stripEmDashes(entry.label)}: \`${entry.name}\``)
    for (const path of entry.wiredBonds ?? []) lines.push(`- Wired bond: \`${path}\`.`)
    if (entry.configNames.length > 0) {
      const exports = (names: string[]): string => names.map((name) => `\`${name}\``).join(', ')
      for (const file of entry.configFiles ?? [])
        lines.push(`- Configure in \`${file.path}\`: ${exports(file.names)}.`)
      if (!entry.configFiles?.length)
        lines.push(`- Configuration exports: ${exports(entry.configNames)}.`)
    }
    const callsByPath = new Map(
      (entry.resourceModuleCalls ?? []).map((mod) => [mod.path, mod.names]),
    )
    for (const path of entry.resourceModules ?? []) {
      const names = callsByPath.get(path)
      if (names && names.length > 0) {
        const shown = names.slice(0, 5).map((name) => `\`${name}\``)
        const suffix = names.length > 5 ? `, +${names.length - 5} more` : ''
        lines.push(`- Resource module: \`${path}\` (${shown.join(', ')}${suffix}).`)
      } else {
        lines.push(`- Resource module: \`${path}\`.`)
      }
    }
    for (const path of entry.recipeModules ?? []) lines.push(`- Executable recipe: \`${path}\`.`)
    const symbols =
      entry.lookupSymbols && entry.lookupSymbols.length > 0
        ? entry.lookupSymbols
        : extractDeclarationSymbolNames(entry.declarations ?? []).slice(0, 6)
    const lookupCall =
      symbols.length > 0
        ? `read_package_doc({ name: '${entry.name}', symbols: [${symbols.map((s) => `'${s}'`).join(', ')}] })`
        : `read_package_doc({ name: '${entry.name}' })`
    lines.push(`- Lookup: \`${lookupCall}\`.`)
    if (entry.bindingPointers && entry.bindingPointers.length > 0) {
      const renderedBindings = entry.bindingPointers.map((bp) => {
        const wsPrefix = bp.workspace ? `in \`${bp.workspace}\`: ` : ''
        const symSuffix =
          bp.symbols.length > 0 ? ` (${bp.symbols.map((s) => `\`${s}\``).join(', ')})` : ''
        return `${wsPrefix}\`${bp.packageName}\`${symSuffix}`
      })
      lines.push(`- Binding: ${renderedBindings.join('; ')}.`)
    }
    const decisionLine = conciseOneLine(entry.description || entry.configuration[0] || '', 140)
    if (decisionLine) lines.push(`- Use: ${decisionLine}`)
    lines.push('')
  }
  return lines.join('\n').trimEnd()
}

/**
 * Doc-comment lines for scanned declarations: a heading, then each declaration indented.
 * A `*\/` inside a type (never seen, but possible in a string literal type) is broken so it
 * cannot end the comment.
 *
 * @param declarations - Declaration texts, as `CapabilityMapEntry.declarations` carries them.
 * @returns The lines, or none when there is nothing to declare.
 */
export function renderBondDeclarations(declarations: readonly string[]): string[] {
  if (declarations.length === 0) return []
  return [
    'Declarations (generated from the package types; the README has the docs):',
    ...declarations.flatMap((text) =>
      text.split('\n').map((line) => `  ${line.replace(/\*\//g, '* /')}`),
    ),
  ]
}

/**
 * The doc comment a generated file that wires a package (an API resource module) opens with:
 * the package name, then its scanned declarations.
 *
 * @param name - The package.
 * @param entry - Its registry entry.
 * @returns The comment and a blank line, or an empty string when the entry declares nothing.
 */
export function renderPackageDeclarationsComment(
  name: string,
  entry: BondDeclarationSource | undefined,
): string {
  const lines = renderBondDeclarations(entry ? bondDeclarations(entry, [], undefined) : [])
  if (lines.length === 0) return ''
  return `/**\n * ${name}\n *\n${lines.map((line) => ` * ${line}`).join('\n')}\n */\n\n`
}

function extractDeclarationSymbolNames(declarations: readonly string[]): string[] {
  const names: string[] = []
  for (const decl of declarations) {
    const match =
      /^(?:export\s+)?(?:declare\s+)?(?:interface|type|function|const|class|enum)\s+([A-Za-z_$][\w$]*)/.exec(
        decl.trim(),
      )
    if (match?.[1] && !names.includes(match[1])) names.push(match[1])
  }
  return names
}

/** Render the compact in-file header shared by injected and copied bond files. */
export function renderCapabilityBondHeader(entry: CapabilityMapEntry, title?: string): string {
  const sanitize = (text: string): string => stripEmDashes(text).replace(/\*\//g, '* /')
  const configLine =
    entry.configNames.length > 0
      ? `Local config: ${entry.configNames.join(', ')} (../config.js).`
      : null
  const symbolNames = extractDeclarationSymbolNames(entry.declarations ?? [])
  const exportsLine =
    symbolNames.length > 0 ? `Key types/exports: ${symbolNames.join(', ')}.` : null
  const lines = [
    `Declared capability: ${entry.name} (${sanitize(entry.label)}).`,
    ...(configLine ? [sanitize(configLine)] : []),
    ...(exportsLine ? [sanitize(exportsLine)] : []),
    `Full API shapes & contract: ${CAPABILITY_MAP_PATH} or read_package_doc({ name: '${entry.name}' }).`,
    `Read the package documentation before replacing this client; if you choose not to use ${entry.name}, record the reason after that read.`,
  ]
  return `/**\n${title ? ` * ${sanitize(title)}\n *\n` : ''}${lines
    .map((line) => ` * ${line}`)
    .join('\n')}\n */\n\n`
}

const SOURCE_HEADER_START = '/* @molecule/capability-recipes:start\n'
const SOURCE_HEADER_END = ' * @molecule/capability-recipes:end */\n\n'

/** Maximum serialized length of a generated capability header in an editable source file. */
export const MAX_CAPABILITY_SOURCE_HEADER_CHARS = 600

function describeCapabilitySourcePurpose(relativeFile: string): string {
  const normalized = relativeFile.replace(/\\/g, '/')
  if (/(?:^|\/)src\/App\.tsx$/i.test(normalized)) return 'App entry point and routes'
  if (/(?:^|\/)src\/main\.ts$/i.test(normalized)) return 'App bootstrap and framework providers'
  if (/(?:^|\/)src\/(?:app\/providers|components\/Providers)\.tsx$/i.test(normalized))
    return 'Framework providers'
  if (/(?:^|\/)src\/routes\/\+layout\.ts$/i.test(normalized)) return 'Root layout and route loaders'
  if (/(?:^|\/)src\/(?:lib\/)?config\.ts$/i.test(normalized)) return 'Client and auth configuration'
  if (/(?:^|\/)src\/App\/router\.ts$/i.test(normalized)) return 'API router and mounted resources'
  if (/(?:^|\/)src\/handlers\/[^/]+\.ts$/i.test(normalized)) return 'API resource handlers'
  return 'Editable capability entry point'
}

function formatBoundedHeaderList(
  label: string,
  items: readonly string[],
  maxChars: number,
): string | null {
  if (items.length === 0 || maxChars <= label.length + 4) return null
  const prefix = `${label}: `
  const full = `${prefix}${items.join(', ')}`
  if (full.length <= maxChars) return full
  const kept: string[] = []
  for (let i = 0; i < items.length; i++) {
    const remaining = items.length - (i + 1)
    const suffix = remaining > 0 ? `, +${remaining} more` : ''
    const candidate = `${prefix}${[...kept, items[i]].join(', ')}${suffix}`
    if (candidate.length <= maxChars) {
      kept.push(items[i]!)
    } else {
      break
    }
  }
  if (kept.length > 0) {
    const omitted = items.length - kept.length
    return omitted > 0
      ? `${prefix}${kept.join(', ')}, +${omitted} more`
      : `${prefix}${kept.join(', ')}`
  }
  const fallback = `${prefix}+${items.length} item${items.length === 1 ? '' : 's'}`
  return fallback.length <= maxChars ? fallback : null
}

function renderCompactCapabilitySourceHeader(
  relativeFile: string,
  recipes: readonly CapabilityMapEntry[],
  referencePath: string,
): string {
  if (recipes.length === 0) return ''
  const sanitize = (line: string): string => line.replace(/\*\//g, '* /').replace(/\u2014/g, '-')
  const purposeLine = sanitize(`Purpose: ${describeCapabilitySourcePurpose(relativeFile)}.`)
  const refLine = sanitize(`Full recipes: ${referencePath}`)

  const fixedChars =
    SOURCE_HEADER_START.length +
    SOURCE_HEADER_END.length +
    ` * ${purposeLine}\n`.length +
    ` * ${refLine}\n`.length
  let budget = MAX_CAPABILITY_SOURCE_HEADER_CHARS - fixedChars

  const middleLines: string[] = []
  const addBounded = (label: string, items: readonly string[]): void => {
    if (items.length === 0 || budget <= 12) return
    // Reserve 4 chars per rendered comment line (` * ` + `\n`).
    const rendered = formatBoundedHeaderList(label, items, budget - 4)
    if (!rendered) return
    const safe = sanitize(rendered)
    const cost = ` * ${safe}\n`.length
    if (cost <= budget) {
      middleLines.push(safe)
      budget -= cost
    }
  }

  const packages = [...new Set(recipes.map((entry) => entry.name))]
  const resourceModules = [...new Set(recipes.flatMap((entry) => entry.resourceModules ?? []))]
  const recipeModules = [...new Set(recipes.flatMap((entry) => entry.recipeModules ?? []))]
  const isConfigFile = /(?:^|\/)config\.ts$/i.test(relativeFile.replace(/\\/g, '/'))
  const configExports = isConfigFile
    ? [...new Set(recipes.flatMap((entry) => entry.configNames ?? []))]
    : []

  addBounded('Capabilities', packages)
  addBounded('Config exports', configExports)
  addBounded('Resources', resourceModules)
  addBounded('Recipes', recipeModules)

  const lines = [purposeLine, ...middleLines, refLine]
  return (
    SOURCE_HEADER_START + lines.map((line) => ` * ${line}`).join('\n') + '\n' + SOURCE_HEADER_END
  )
}

/**
 * Stamp compact capability headers beside the code an app author edits, keeping
 * full recipes in `.agents/skills/capability-first/references/declared-capabilities.md`.
 * Only an exact generated prefix is replaced; the rest of the module is unchanged.
 * Missing sources are normal (another framework or a static app).
 *
 * @param projectRoot - The scaffold's root or app workspace.
 * @param registry - Registry generation whose metadata selects the source files.
 * @param declared - Optional declarations already resolved by the caller.
 * @returns Project-relative source paths changed by this call.
 * @throws When a selected source resolves outside the project.
 */
export async function stampCapabilitySourceHeaders(
  projectRoot: string,
  registry: Registry = getRawRegistry(),
  declared?: Iterable<DeclaredPackage | string>,
  options: { existingOnly?: boolean } = {},
): Promise<string[]> {
  const entries = await readProjectCapabilityMap(projectRoot, registry, declared)
  const referencePath = await capabilityMapPath(projectRoot)
  const byPath = new Map<string, CapabilityMapEntry[]>()
  for (const entry of entries)
    for (const workspace of entry.workspaces)
      for (const file of entry.sourceFiles ?? []) {
        const path = prefixed(workspace, file)
        byPath.set(path, [...(byPath.get(path) ?? []), entry])
      }

  // Include inactive declarations' targets to remove our own stale header when
  // a package is removed. These are the same three manifests the map reads.
  const candidates = new Set(byPath.keys())
  for (const entry of Object.values(registry.packages))
    for (const file of entry.decisionGuide?.sourceFiles ?? [])
      for (const workspace of ['', 'api', 'app']) candidates.add(prefixed(workspace, file))

  const changed: string[] = []
  const ownedRoot = await realpath(projectRoot)
  for (const relative of candidates) {
    const path = join(projectRoot, relative)
    let source: string
    try {
      source = await readFile(path, 'utf8')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw error
    }
    const shebang = /^#![^\n]*(?:\n|$)/.exec(source)?.[0] ?? ''
    const directive =
      /^(?:['"]use (?:client|server)['"];?[ \t]*(?:\r?\n|$))+(?:[ \t]*\r?\n)*/.exec(
        source.slice(shebang.length),
      )?.[0] ?? ''
    const prefix = shebang + directive
    let body = source.slice(prefix.length)
    let hadExistingHeader = false
    if (body.startsWith(SOURCE_HEADER_START)) {
      const end = body.indexOf(SOURCE_HEADER_END, SOURCE_HEADER_START.length)
      if (end !== -1) {
        hadExistingHeader = true
        body = body.slice(end + SOURCE_HEADER_END.length)
      }
    }
    if (options.existingOnly && !hadExistingHeader) continue
    const recipes = byPath.get(relative) ?? []
    const header = renderCompactCapabilitySourceHeader(relative, recipes, referencePath)
    const next = prefix + header + body
    if (next === source) continue
    const ownedPath = relativePath(ownedRoot, await realpath(path))
    if (ownedPath === '..' || ownedPath.startsWith(`..${sep}`) || isAbsolute(ownedPath))
      throw new Error(`Refusing a capability header outside the project: ${relative}`)
    await writeFile(path, next, 'utf8')
    changed.push(relative)
  }
  return changed
}

/**
 * Add decision headers to bond files copied from a flagship template. Injected
 * bonds render the same header directly. Missing files are normal: a template
 * may wire a default client through a composed provider instead.
 *
 * @returns Project-relative bond paths changed by this call.
 */
export async function stampCapabilityBondHeaders(
  projectRoot: string,
  registry: Registry = getRawRegistry(),
): Promise<string[]> {
  const changed: string[] = []
  for (const entry of await readProjectCapabilityMap(projectRoot, registry)) {
    for (const relative of entry.wiredBonds ?? []) {
      const path = join(projectRoot, relative)
      let source: string
      try {
        source = await readFile(path, 'utf8')
      } catch (_error) {
        // A caller may remove a bond between map creation and stamping.
        continue
      }
      if (source.includes(`Declared capability: ${entry.name}`)) continue
      await writeFile(path, renderCapabilityBondHeader(entry) + source, 'utf8')
      changed.push(relative)
    }
  }
  return changed
}

/** Project-relative reference read by the capability-first skill. */
export const CAPABILITY_MAP_PATH = `${AGENT_SKILLS_DIR}/capability-first/references/declared-capabilities.md`

const FALLBACK_CAPABILITY_MAP_PATH = 'MOLECULE-CAPABILITIES.md'
const MAP_FILE_HEADER = '<!-- Generated by mlcl from this project. -->'
const RESOURCE_CLIENTS_HEADING = '## API resource clients'
const RESOURCE_CLIENTS_INTRO =
  'Generate a client for the API collection your page uses. Import the client from the path the command reports.'

// Older scaffolds appended this generated section beside the inline map.
// Match the complete generated section so a user-edited section stays in place.
const LEGACY_RESOURCE_CLIENTS = new RegExp(
  String.raw`^${RESOURCE_CLIENTS_HEADING}\r?\n\r?\n${RESOURCE_CLIENTS_INTRO.replaceAll('.', '\\.')}\r?\n\r?\n` +
    `(?:- \`${CLI_COMMAND} resources --package @molecule/[a-z0-9-]+\`\\r?\\n)+(?:\\r?\\n)?(?=## |(?![\\s\\S]))`,
  'm',
)

/** A core interface package installed without any matching provider bond. */
export interface UnbondedCore {
  core: string
  providers: string[]
}

/**
 * Core packages that ship a built-in default implementation inside the core
 * package itself (or wire their own default bond) and do not require an
 * external provider package to function at runtime.
 */
const SELF_DEFAULTING_CORES = new Set([
  '@molecule/api-i18n',
  '@molecule/api-logger',
  '@molecule/app-analytics',
  '@molecule/app-auth',
  '@molecule/app-country-flags',
  '@molecule/app-fonts',
  '@molecule/app-http',
  '@molecule/app-i18n',
  '@molecule/app-logger',
  '@molecule/app-routing',
  '@molecule/app-state',
  '@molecule/app-storage',
  '@molecule/app-styling',
  '@molecule/app-theme',
])

/**
 * Find installed `type: 'core'` packages that require an external provider
 * bond according to the registry, yet have no matching provider installed.
 *
 * @param installed - Declared `@molecule/*` package names in a project or workspace.
 * @param registry - Raw registry catalog.
 * @returns Unbonded cores paired with their available provider package names.
 */
export function findUnbondedCores(
  installed: Iterable<string>,
  registry: Registry = getRawRegistry(),
): UnbondedCore[] {
  const present = new Set(installed)
  if ([...present].some((name) => /^@molecule\/(?:app|api)-bonds-default\b/.test(name))) {
    return []
  }
  // Providers bundled directly in an installed `@molecule/*` package's own `runtimeDependencies`
  // (e.g. `@molecule/api-static-site` depending on `@molecule/api-sitemap-xml`) already satisfy
  // their core at runtime without requiring a redundant root manifest dependency.
  const runtimeProvided = new Set<string>()
  for (const name of present) {
    const deps = registry.packages[name]?.runtimeDependencies
    if (!deps) continue
    for (const dep of deps) {
      if (dep.startsWith('@molecule/')) runtimeProvided.add(dep)
    }
  }
  const providersByCore = new Map<string, string[]>()
  for (const [pkgName, entry] of Object.entries(registry.packages)) {
    if (entry.implements && entry.type !== 'framework') {
      const list = providersByCore.get(entry.implements) ?? []
      list.push(pkgName)
      providersByCore.set(entry.implements, list)
    }
  }
  const unbonded: UnbondedCore[] = []
  for (const name of [...present].sort()) {
    if (SELF_DEFAULTING_CORES.has(name)) continue
    const entry = registry.packages[name]
    if (!entry || entry.type !== 'core') continue
    if (entry.defaultBond || entry.defaultBondSetup) continue
    const providers = providersByCore.get(name)
    if (!providers || providers.length === 0) continue
    if (providers.some((provider) => present.has(provider) || runtimeProvided.has(provider))) {
      continue
    }
    // A newly published provider/bus package installed before `mlcl` itself is upgraded may be
    // absent from the static registry; treat unregistered `@molecule/<core>-*` packages
    // (excluding locales/e2e/testing companions) as bonding that core.
    const hasUnregisteredProvider = [...present].some(
      (installedName) =>
        !registry.packages[installedName] &&
        installedName.startsWith(`${name}-`) &&
        !installedName.includes('-locales-') &&
        !installedName.includes('-e2e-') &&
        !installedName.includes('-testing-'),
    )
    if (hasUnregisteredProvider) continue
    const sorted = [...providers].sort((a, b) => {
      if (a === entry.defaultProvider) return -1
      if (b === entry.defaultProvider) return 1
      return a.localeCompare(b)
    })
    unbonded.push({ core: name, providers: sorted })
  }
  return unbonded
}

/**
 * Render a concise inventory of installed non-locale `@molecule/*` feature,
 * provider, resource, utility, middleware, and core packages that do not have
 * a dedicated decision-guide section, so agents never lose track of packages
 * already in `package.json`.
 */
export function renderInstalledPackagesSummary(
  packages: readonly DeclaredPackage[],
  registry: Registry = getRawRegistry(),
  guidedNames: ReadonlySet<string> = new Set(),
): string {
  const workspacesByPkg = new Map<string, Set<string>>()
  for (const pkg of packages) {
    if (!pkg.name.startsWith('@molecule/')) continue
    const set = workspacesByPkg.get(pkg.name) ?? new Set<string>()
    set.add(workspaceOf(pkg.workspace))
    workspacesByPkg.set(pkg.name, set)
  }
  const allInstalled = new Set(workspacesByPkg.keys())
  const unbondedByCore = new Map(
    findUnbondedCores(allInstalled, registry).map((item) => [item.core, item.providers]),
  )
  const unbondedItems: string[] = []
  const regularEntries: Array<{ name: string; scopeKey: string; scopeLabel: string }> = []
  for (const name of [...allInstalled].sort()) {
    if (guidedNames.has(name)) continue
    const entry = registry.packages[name]
    if (!entry) continue
    if (
      entry.type === 'locales' ||
      entry.type === 'infrastructure' ||
      entry.type === 'framework' ||
      name.includes('-locales-') ||
      name.includes('-e2e-') ||
      name.includes('-testing-') ||
      name.includes('-vite-config-')
    ) {
      continue
    }
    const ws = [...(workspacesByPkg.get(name) ?? [])].filter(Boolean).sort()
    const scopeKey = ws.join(', ')
    const scopeLabel = ws.length > 0 ? ` (\`${scopeKey}\`)` : ''
    const missingProviders = unbondedByCore.get(name)
    if (missingProviders) {
      unbondedItems.push(
        `- \`${name}\`${scopeLabel}: Needs provider: \`${CLI_COMMAND} add ${missingProviders[0]} --inject\`.`,
      )
    } else {
      regularEntries.push({ name, scopeKey, scopeLabel })
    }
  }
  if (unbondedItems.length === 0 && regularEntries.length === 0) return ''
  const lines = [
    '## Installed packages',
    '',
    'Other `@molecule/*` packages already installed in this project (call `read_package_doc({ name })` before writing custom equivalents):',
    '',
    ...unbondedItems,
  ]
  if (regularEntries.length <= 15) {
    for (const item of regularEntries) {
      lines.push(`- \`${item.name}\`${item.scopeLabel}.`)
    }
  } else {
    const byScope = new Map<string, string[]>()
    for (const item of regularEntries) {
      const list = byScope.get(item.scopeKey) ?? []
      list.push(item.name)
      byScope.set(item.scopeKey, list)
    }
    for (const [scopeKey, names] of [...byScope].sort(([a], [b]) => a.localeCompare(b))) {
      const heading = scopeKey ? `\`${scopeKey}\`` : 'root'
      lines.push(`- ${heading} (${names.length}): ${names.map((n) => `\`${n}\``).join(', ')}.`)
    }
  }
  return lines.join('\n')
}

/** Render the project detail that grows with the package set. */
export async function renderProjectCapabilityMap(
  projectRoot: string,
  registry: Registry = getRawRegistry(),
  declarations?: readonly DeclaredPackage[],
): Promise<string> {
  const packages = declarations ?? (await readDeclaredPackages(projectRoot))
  const entries = await readProjectCapabilityMap(projectRoot, registry, packages)
  const map = renderCapabilityMap(entries)
  const guidedNames = new Set(entries.map((entry) => entry.name))
  const installedSummary = renderInstalledPackagesSummary(packages, registry, guidedNames)
  const modules = planAppResourceModules(registry, packages)
  const resourceGuide =
    modules.length > 0 && (await factoryIsDeclared(projectRoot, registry, packages))
      ? [
          RESOURCE_CLIENTS_HEADING,
          '',
          RESOURCE_CLIENTS_INTRO,
          '',
          ...modules.map(({ resource }) => `- \`${CLI_COMMAND} resources --package ${resource}\``),
        ].join('\n')
      : ''
  return [map, installedSummary, resourceGuide].filter(Boolean).join('\n\n')
}

async function capabilityMapPath(projectRoot: string): Promise<string> {
  let parent = projectRoot
  try {
    for (const part of CAPABILITY_MAP_PATH.split('/').slice(0, -1)) {
      parent = join(parent, part)
      // A non-directory or a shared symlink cannot hold project-specific detail.
      if (!(await lstat(parent)).isDirectory()) return FALLBACK_CAPABILITY_MAP_PATH
    }
    if (!(await lstat(join(projectRoot, CAPABILITY_MAP_PATH))).isFile())
      return FALLBACK_CAPABILITY_MAP_PATH
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  return CAPABILITY_MAP_PATH
}

/**
 * Refresh the project's generated reference and return its fixed-size AGENTS.md section.
 *
 * @param projectRoot - The project root.
 * @param map - Its full capability Markdown, or an empty string to remove the reference.
 * @returns The section to link from AGENTS.md and whether the reference changed.
 */
export async function writeCapabilityMapReference(
  projectRoot: string,
  map: string,
): Promise<{ section: string; changed: boolean }> {
  const path = await capabilityMapPath(projectRoot)
  const target = join(projectRoot, path)
  let existing = ''
  try {
    if (!(await lstat(target)).isFile()) {
      throw new Error(`Cannot write the capability reference to ${target}: expected a file`)
    }
    existing = await readFile(target, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  if (!map) {
    const changed = existing.startsWith(MAP_FILE_HEADER)
    if (changed) await rm(target, { force: true })
    return { section: '', changed }
  }
  const section = `${CAPABILITY_MAP_MARKER}\n\nUse \`read_package_doc({ name, symbols: [...] })\` for package APIs; grep [declared capability map](${path}) only when checking wired bonds or reconfiguring a provider.`
  const text = `${MAP_FILE_HEADER}\n\n${map.trimEnd()}\n`
  const changed = text !== existing
  if (changed) {
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, text)
  }
  return { section, changed }
}

/** Write the project reference and replace any legacy inline generated sections with its link. */
export async function writeAgentsCapabilityMap(
  projectRoot: string,
  map: string,
  existing?: string,
): Promise<boolean> {
  const target = join(projectRoot, 'AGENTS.md')
  const current = existing ?? (await readFile(target, 'utf8'))
  const cleaned = current.replace(LEGACY_RESOURCE_CLIENTS, '')
  const { section, changed } = await writeCapabilityMapReference(projectRoot, map)
  const next = section
    ? renderSection(cleaned, section, true, CAPABILITY_MAP_MARKER).text
    : withoutSection(cleaned, CAPABILITY_MAP_MARKER)
  if (next === current) return changed
  await writeFile(target, next)
  return true
}

/** Refresh the reference and compact source headers for a scaffold or an AGENTS.md with a generated map section. */
export async function refreshAgentsCapabilityMap(projectRoot: string): Promise<boolean> {
  let existing: string
  try {
    existing = await readFile(join(projectRoot, 'AGENTS.md'), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return false
  }
  if (
    !existing.includes('<!-- mlcl:scaffold -->') &&
    !new RegExp(`^${CAPABILITY_MAP_MARKER}[\t ]*\r?$`, 'm').test(existing)
  )
    return false
  const mapChanged = await writeAgentsCapabilityMap(
    projectRoot,
    await renderProjectCapabilityMap(projectRoot),
    existing,
  )
  let headersChanged = false
  try {
    headersChanged =
      (
        await stampCapabilitySourceHeaders(projectRoot, undefined, undefined, {
          existingOnly: true,
        })
      ).length > 0
  } catch (_error) {
    // Source header refresh is best-effort alongside AGENTS.md refresh.
  }
  return mapChanged || headersChanged
}
