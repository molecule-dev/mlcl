/**
 * Decision-time capability guidance derived from the registry and a project's
 * own package manifests. Packages opt in with `decisionGuide` metadata; this
 * module contains no package-specific list or configuration.
 *
 * @module
 */

import { readFileSync } from 'node:fs'
import { lstat, mkdir, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, posix, relative as relativePath, resolve, sep } from 'node:path'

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
  let projectBoundary: string | null
  try {
    projectBoundary = await realpath(projectRoot)
  } catch (_error) {
    projectBoundary = null
  }
  for (const workspace of new Set(declared.map((item) => item.workspace))) {
    for (const subdir of ['recipes', 'src/recipes']) {
      const directory = prefixed(workspace, subdir)
      const absDir = join(projectRoot, directory)
      let names: string[]
      try {
        const dirStat = await lstat(absDir)
        if (dirStat.isSymbolicLink() || !dirStat.isDirectory()) continue
        if (projectBoundary) {
          const relDir = relativePath(projectBoundary, await realpath(absDir))
          if (relDir === '..' || relDir.startsWith(`..${sep}`) || isAbsolute(relDir)) continue
        }
        names = await readdir(absDir)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
        throw error
      }
      for (const name of names.filter((file) => /\.tsx?$/.test(file)).sort()) {
        const absFile = join(absDir, name)
        let source: string
        try {
          const fileStat = await lstat(absFile)
          if (fileStat.isSymbolicLink() || !fileStat.isFile()) continue
          if (projectBoundary) {
            const relFile = relativePath(projectBoundary, await realpath(absFile))
            if (relFile === '..' || relFile.startsWith(`..${sep}`) || isAbsolute(relFile)) continue
          }
          source = await readFile(absFile, 'utf8')
        } catch (_error) {
          continue
        }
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

/** Maximum serialized UTF-8 byte target for generated `declared-capabilities.md` on-demand index. */
export const CAPABILITY_MAP_MAX_BYTES = 2_500

/** Options controlling `renderCapabilityMap` verbosity. */
export interface RenderCapabilityMapOptions {
  /**
   * `'compact'` (default) emits a scannable index with wired bond paths, config exports,
   * resource modules, binding pointers, and targeted `read_package_doc` lookup calls.
   * `'full'` renders the expanded multi-line configuration and guidance prose.
   */
  detail?: 'compact' | 'full'
  /** Optional cap on lookup symbol names emitted per entry in compact mode (default 5). */
  maxLookupSymbols?: number
  /** When true, render each guided package as one compact bullet to stay within the 2.5 KB index budget without dropping lookups. */
  singleLineEntries?: boolean
  /** When true, omit `- Lookup:` on entries without wired bonds/config as a last-resort fit for the 2.5 KB index budget. */
  omitUnwiredLookup?: boolean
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

  const maxSymbols = options.maxLookupSymbols ?? 5
  const intro = options.singleLineEntries
    ? `Index of wired packages (\`read_package_doc({ name, symbols })\` or \`${CLI_COMMAND} docs <pkg>\`).`
    : `Compact index of wired packages. Use \`read_package_doc({ name, symbols })\` or \`${CLI_COMMAND} docs <pkg>\` for full APIs; if bypassing a package, note \`not using @molecule/<name> because <reason>\`.`
  const lines = [CAPABILITY_MAP_MARKER, '', intro, '']
  for (const entry of entries) {
    const callsByPath = new Map(
      (entry.resourceModuleCalls ?? []).map((mod) => [mod.path, mod.names]),
    )
    const isWiredOrConfigured =
      (entry.wiredBonds?.length ?? 0) > 0 ||
      entry.configNames.length > 0 ||
      (entry.resourceModules?.length ?? 0) > 0
    const lookupCall =
      !options.omitUnwiredLookup || isWiredOrConfigured
        ? (() => {
            const rawSymbols =
              entry.lookupSymbols && entry.lookupSymbols.length > 0
                ? entry.lookupSymbols
                : extractDeclarationSymbolNames(entry.declarations ?? [])
            const symbols = maxSymbols > 0 ? rawSymbols.slice(0, maxSymbols) : []
            return symbols.length > 0
              ? `read_package_doc({ name: '${entry.name}', symbols: [${symbols.map((s) => `'${s}'`).join(', ')}] })`
              : `read_package_doc({ name: '${entry.name}' })`
          })()
        : undefined
    if (options.singleLineEntries) {
      const parts: string[] = []
      if (entry.wiredBonds?.length) {
        parts.push(`Wired bond: ${entry.wiredBonds.map((p) => `\`${p}\``).join(', ')}`)
      }
      if (entry.configNames.length > 0) {
        const exports = (names: string[]): string => names.map((name) => `\`${name}\``).join(', ')
        if (entry.configFiles?.length) {
          for (const file of entry.configFiles) {
            parts.push(`cfg \`${file.path}\`: ${exports(file.names)}`)
          }
        } else {
          parts.push(`cfg: ${exports(entry.configNames)}`)
        }
      }
      for (const path of entry.resourceModules ?? []) {
        const names = callsByPath.get(path)
        if (names && names.length > 0) {
          parts.push(
            `res \`${path}\` (${names
              .slice(0, 2)
              .map((n) => `\`${n}\``)
              .join(', ')})`,
          )
        } else {
          parts.push(`res \`${path}\``)
        }
      }
      if (lookupCall) parts.push(`\`${lookupCall}\``)
      if (entry.bindingPointers && entry.bindingPointers.length > 0) {
        const renderedBindings = entry.bindingPointers.map((bp) => {
          const shownSyms = bp.symbols.slice(0, 1)
          const symSuffix =
            shownSyms.length > 0 ? ` (${shownSyms.map((s) => `\`${s}\``).join(', ')})` : ''
          return `\`${bp.packageName}\`${symSuffix}`
        })
        parts.push(`bind: ${renderedBindings.join('; ')}`)
      }
      if (isWiredOrConfigured) {
        lines.push(`### ${stripEmDashes(entry.label)}: \`${entry.name}\``)
        if (parts.length > 0) lines.push(`- ${parts.join('; ')}.`)
      } else if (lookupCall && parts.length === 1) {
        lines.push(`- ${parts[0]}.`)
      } else if (lookupCall && parts[0] === `\`${lookupCall}\``) {
        lines.push(`- ${parts.join('; ')}.`)
      } else {
        lines.push(
          parts.length > 0 ? `- \`${entry.name}\`: ${parts.join('; ')}.` : `- \`${entry.name}\`.`,
        )
      }
      continue
    }
    lines.push(`### ${stripEmDashes(entry.label)}: \`${entry.name}\``)
    for (const path of entry.wiredBonds ?? []) lines.push(`- Wired bond: \`${path}\`.`)
    if (entry.configNames.length > 0) {
      const exports = (names: string[]): string => names.map((name) => `\`${name}\``).join(', ')
      for (const file of entry.configFiles ?? [])
        lines.push(`- Configure in \`${file.path}\`: ${exports(file.names)}.`)
      if (!entry.configFiles?.length)
        lines.push(`- Configuration exports: ${exports(entry.configNames)}.`)
    }
    for (const path of entry.resourceModules ?? []) {
      const names = callsByPath.get(path)
      if (names && names.length > 0) {
        const shown = names.slice(0, 3).map((name) => `\`${name}\``)
        const suffix = names.length > 3 ? `, +${names.length - 3}` : ''
        lines.push(`- Resource module: \`${path}\` (${shown.join(', ')}${suffix}).`)
      } else {
        lines.push(`- Resource module: \`${path}\`.`)
      }
    }
    for (const path of entry.recipeModules ?? []) lines.push(`- Executable recipe: \`${path}\`.`)
    if (lookupCall) lines.push(`- Lookup: \`${lookupCall}\`.`)
    if (entry.bindingPointers && entry.bindingPointers.length > 0) {
      const renderedBindings = entry.bindingPointers.map((bp) => {
        const wsPrefix = bp.workspace ? `in \`${bp.workspace}\`: ` : ''
        const shownSyms = bp.symbols.slice(0, 2)
        const symSuffix =
          shownSyms.length > 0 ? ` (${shownSyms.map((s) => `\`${s}\``).join(', ')})` : ''
        return `${wsPrefix}\`${bp.packageName}\`${symSuffix}`
      })
      lines.push(`- Binding: ${renderedBindings.join('; ')}.`)
    }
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

/** Per-export provider requirement classification for `@molecule/*` core packages. */
export type CoreExportProviderRequirement =
  | { kind: 'none' }
  | { kind: 'setter' }
  | { kind: 'global' }
  | {
      kind: 'conditional'
      /** Option property names whose non-nullish value injects a direct provider. */
      directProviderKeys?: readonly string[]
      /** Option property names whose non-nullish value supplies precomputed data without a global provider. */
      precomputedInputKeys?: readonly string[]
      /** Zero-based argument indices where the options object may appear. */
      optionsArgIndices?: readonly number[]
    }

/** Resolved runtime provider requirement verdict for one installed core package. */
export interface CoreProviderUsageVerdict {
  /**
   * - `'unused'`: core package is not imported anywhere in production source files.
   * - `'none'`: only type-only imports, pure runtime helpers, or direct-provider / precomputed calls.
   * - `'registered'`: production code registers a provider via `setProvider(...)` or `bond(...)`.
   * - `'requires-global'`: at least one production call consumes the global bonded provider.
   * - `'unresolved-dynamic'`: dynamic member access, dynamic options, or dynamic import where static analysis cannot prove global state is avoided.
   */
  requirement: 'unused' | 'none' | 'registered' | 'requires-global' | 'unresolved-dynamic'
  /** Concrete offending call or expression label when a provider or wiring is needed. */
  consumerDetail?: string
}

const PURE_EXPORT: CoreExportProviderRequirement = { kind: 'none' }
const SETTER_EXPORT: CoreExportProviderRequirement = { kind: 'setter' }
const GLOBAL_EXPORT: CoreExportProviderRequirement = { kind: 'global' }

function pureExports(names: readonly string[]): Record<string, CoreExportProviderRequirement> {
  const out: Record<string, CoreExportProviderRequirement> = {}
  for (const name of names) out[name] = PURE_EXPORT
  return out
}

/**
 * Declarative per-export provider requirements for `@molecule/*` core packages whose exports
 * include pure runtime helpers or conditional exports accepting direct providers / precomputed
 * inputs. Shared between `mlcl check`, `mlcl remove --unused`, and the IDE static quality script.
 */
export const CORE_EXPORT_PROVIDER_METADATA: Readonly<
  Record<string, Readonly<Record<string, CoreExportProviderRequirement>>>
> = {
  '@molecule/api-text-provenance': {
    ...pureExports([
      'serializeAttributionProjection',
      'withAuxiliaryContent',
      'appendAuxiliaryContent',
      'collectAuthorshipModels',
      'withPublishedAuxiliary',
      'projectAuxiliarySpans',
      'projectPublishedProvenance',
      'ProvenancePublicationError',
      'assertServerOnly',
      'hasProvider',
    ]),
    createAttributionProjection: {
      kind: 'conditional',
      directProviderKeys: ['provider'],
      precomputedInputKeys: ['attribution'],
      optionsArgIndices: [0],
    },
    createPublishedProvenance: {
      kind: 'conditional',
      directProviderKeys: ['provider'],
      precomputedInputKeys: ['attribution'],
      optionsArgIndices: [0],
    },
    setProvider: SETTER_EXPORT,
    getProvider: GLOBAL_EXPORT,
    attributeText: GLOBAL_EXPORT,
  },
  '@molecule/api-ai-summarization': {
    ...pureExports([
      'countWords',
      'countCharacters',
      'normalizeSummaryPolicyId',
      'combineSummaryPolicyIds',
      'evaluateSummaryValidator',
      'composeSummaryValidators',
      'resolveEffectiveConstraints',
      'firstSentences',
      'meetsCap',
      'satisfiesSummaryCaps',
      'classifySummaryFailure',
      'isProviderMissingError',
      'isAbortError',
      'throwIfAborted',
      'hasProvider',
      'assertServerOnly',
    ]),
    summarizeStrict: {
      kind: 'conditional',
      directProviderKeys: ['provider', 'providers'],
      optionsArgIndices: [1],
    },
    setProvider: SETTER_EXPORT,
    getProvider: GLOBAL_EXPORT,
    getProviderByName: GLOBAL_EXPORT,
    getAllProviders: GLOBAL_EXPORT,
    requireProvider: GLOBAL_EXPORT,
  },
  '@molecule/api-ai': {
    ...pureExports(['estimateImageInputTokens', 'hasProvider', 'assertServerOnly']),
    setProvider: SETTER_EXPORT,
    getProvider: GLOBAL_EXPORT,
    getProviderByName: GLOBAL_EXPORT,
    getAllProviders: GLOBAL_EXPORT,
    requireProvider: GLOBAL_EXPORT,
  },
  '@molecule/api-archive': {
    ...pureExports([
      'quoteArchivePath',
      'archiveErrorKey',
      'ArchiveError',
      'isArchiveError',
      'DEFAULT_ARCHIVE_EXTRACT_LIMITS',
      'ARCHIVE_RATIO_GRACE_BYTES',
      'resolveArchiveExtractLimits',
      'formatArchiveBytes',
      'ArchiveLimitGuard',
      'normalizeArchivePath',
      'ArchivePathSet',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-directions': {
    ...pureExports([
      'POLYLINE_PRECISION',
      'encodePolyline',
      'decodePolyline',
      'TRAVEL_MODES',
      'DEFAULT_TRAVEL_MODE',
      'INVALID_POINT_ERROR_KEY',
      'INVALID_OPTIONS_ERROR_KEY',
      'TOO_MANY_POINTS_ERROR_KEY',
      'directionsInputError',
      'isGeoPoint',
      'assertGeoPoint',
      'assertGeoPoints',
      'isTravelMode',
      'assertDirectionsOptions',
      'assertDistanceMatrixOptions',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-email-marketing': {
    ...pureExports(['MarketingContactNotFoundError', 'hasProvider', 'assertServerOnly']),
  },
  '@molecule/api-email-verification': {
    ...pureExports(['isEmailVerificationPurpose', 'hasProvider', 'assertServerOnly']),
  },
  '@molecule/api-encryption': {
    ...pureExports([
      'ENCRYPTED_STREAM_FORMAT',
      'ENCRYPTION_STREAM_ERROR_NAME',
      'EncryptionStreamError',
      'isEncryptionStreamError',
      'hasStreamEncryption',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-impersonation': {
    ...pureExports([
      'ImpersonationError',
      'isImpersonationError',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-ip-geolocation': {
    ...pureExports([
      'normalizeCountryCode',
      'countryNameFromCode',
      'normalizeTimeZone',
      'normalizeCoordinate',
      'normalizeGeoFields',
      'extractGeoFromHeaders',
      'normalizeIp',
      'isBogonIp',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-magic-link': {
    ...pureExports([
      'MagicLinkError',
      'isMagicLinkError',
      'DEFAULT_MAGIC_LINK_TTL_SECONDS',
      'MAX_MAGIC_LINK_TTL_SECONDS',
      'MAX_MAGIC_LINK_EMAIL_LENGTH',
      'MAX_MAGIC_LINK_REDIRECT_LENGTH',
      'normalizeMagicLinkEmail',
      'validateMagicLinkRedirect',
      'isSafeMagicLinkRedirect',
      'resolveMagicLinkTtl',
      'hideMagicLinkToken',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-malware-scan': {
    ...pureExports([
      'MALWARE_DETECTED_ERROR_KEY',
      'MALWARE_SCAN_UNAVAILABLE_ERROR_KEY',
      'MalwareDetectedError',
      'MalwareScanUnavailableError',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-payments': {
    ...pureExports([
      'isConfigNotConfiguredError',
      'DEFAULT_PLAN_UPDATED_PATH',
      'resolveAppOrigin',
      'resolveCheckoutRedirectUrls',
      'resolveBillingPortalReturnUrl',
      'isActiveStatus',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-phone-verification': {
    ...pureExports([
      'PhoneVerificationError',
      'isPhoneVerificationError',
      'maskPhoneNumber',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-referral': {
    ...pureExports([
      'ReferralError',
      'isReferralError',
      'MIN_REFERRAL_CODE_LENGTH',
      'MAX_REFERRAL_CODE_LENGTH',
      'REFERRAL_CODE_PATTERN',
      'normalizeReferralCode',
      'validateReferralCode',
      'getReferralCodeUnavailableReason',
      'isReferralCodeUsable',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-short-links': {
    ...pureExports([
      'ShortLinkError',
      'isShortLinkError',
      'normalizeShortCode',
      'validateShortLinkUrl',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-spreadsheets': {
    ...pureExports([
      'parseA1Range',
      'formatA1Range',
      'columnToIndex',
      'indexToColumn',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-staging': {
    ...pureExports(['slugify', 'hasProvider', 'assertServerOnly']),
  },
  '@molecule/api-store-credit': {
    ...pureExports(['StoreCreditError', 'isStoreCreditError', 'hasProvider', 'assertServerOnly']),
  },
  '@molecule/api-tax': {
    ...pureExports([
      'validateTaxId',
      'normalizeTaxJurisdiction',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/api-uptime': {
    ...pureExports([
      'isPublicIpv4',
      'ipv6ToBytes',
      'isPublicIpv6',
      'isDialable',
      'resolvePublicAddress',
      'UPTIME_LIMITS',
      'validateProbeSpec',
      'deriveProbeStatus',
      'hasProvider',
      'assertServerOnly',
    ]),
  },
  '@molecule/app-client-search': {
    ...pureExports([
      'parseQuery',
      'tokenize',
      'unquote',
      'filterFieldsOf',
      'extractFieldText',
      'matchesFilter',
      'matchesFilters',
      'matchesText',
      'formatQuery',
      'highlightMatches',
      'hasProvider',
    ]),
  },
  '@molecule/app-e2e': {
    ...pureExports([
      'E2EUnsupportedError',
      'E2ETimeoutError',
      'E2EStrictModeError',
      'DEV_SERVER_TIMEOUT_MS',
      'e2eDevServers',
      'SANDBOX_TEST_TIMEOUT_MS',
      'DEFAULT_TEST_TIMEOUT_MS',
      'SANDBOX_WORKERS',
      'SANDBOX_MAX_FAILURES',
      'e2eRunnerDefaults',
      'hasProvider',
    ]),
  },
  '@molecule/app-live-preview': {
    ...pureExports([
      'PREVIEW_CACHE_BUSTER_PARAM',
      'withCacheBuster',
      'stripCacheBuster',
      'hasProvider',
    ]),
  },
  '@molecule/app-local-blob-store': {
    ...pureExports([
      'LocalBlobError',
      'isBlobQuotaError',
      'toLocalBlobError',
      'toBlobWire',
      'fromBlobWire',
      'describeBlobError',
      'hasProvider',
    ]),
  },
  '@molecule/app-local-database': {
    ...pureExports([
      'LocalDbError',
      'isQuotaError',
      'toLocalDbError',
      'toWire',
      'fromWire',
      'describeError',
      'orderMigrations',
      'hasProvider',
    ]),
  },
  '@molecule/app-markdown': {
    ...pureExports([
      'MARKDOWN_ELEMENTS',
      'checkElementAttributes',
      'escapeAttributeValue',
      'createHeadingSlugger',
      'isSafeMarkdownUrl',
      'isRefusedMarkdownUrl',
      'hasProvider',
    ]),
  },
  '@molecule/app-query': {
    ...pureExports(['hashQueryKey', 'keyStartsWith', 'shouldPrefetch', 'whenIdle', 'hasProvider']),
  },
  '@molecule/app-ui': {
    ...pureExports([
      'molId',
      'MOL_ID_ATTR',
      'molIdProps',
      'molSelector',
      'molSelectorPrefix',
      'DEFAULT_TYPING_PULSE',
      'isFieldChangeEvent',
      'fieldLayout',
      'collectFormSubmission',
      'calculateOverlayPosition',
      'moleculeSpinnerMarkSvg',
      'ToastCountdown',
      'extendClassMap',
      'createEchoClassMap',
      'hasProvider',
      'hasClassMap',
    ]),
    setProvider: SETTER_EXPORT,
    setClassMap: SETTER_EXPORT,
    getProvider: GLOBAL_EXPORT,
    getClassMap: GLOBAL_EXPORT,
  },
  '@molecule/app-virtual-scroll': {
    ...pureExports(['createTestProvider', 'hasProvider']),
  },
}

const UNIVERSAL_PROVIDER_SETTERS = new Set([
  'setProvider',
  'setPool',
  'setClient',
  'setStore',
  'setSink',
  'setLogger',
  'setClassMap',
  'registerProvider',
])

const UNIVERSAL_PROVIDER_GETTERS = new Set([
  'getProvider',
  'getProviderByName',
  'getAllProviders',
  'requireProvider',
  'getPool',
  'getClient',
  'requireClient',
  'getStore',
  'getSink',
  'getClassMap',
])

const UNIVERSAL_PURE_EXPORTS = new Set([
  'hasProvider',
  'hasPool',
  'hasClient',
  'hasStore',
  'hasSink',
  'hasLogger',
  'hasClassMap',
  'assertServerOnly',
  'BOND_TYPE',
])

/**
 * Resolve the provider requirement policy for one exported symbol of a `@molecule/*` core package.
 * Uses declarative per-export metadata first, then general naming conventions for universal
 * setters, getters, pure presence checks, error classes, and constants.
 */
export function resolveCoreExportProviderRequirement(
  core: string,
  exportName: string,
  registryEntry?: { bondSetter?: string },
): CoreExportProviderRequirement | null {
  const declared = CORE_EXPORT_PROVIDER_METADATA[core]?.[exportName]
  if (declared) return declared
  if (UNIVERSAL_PROVIDER_SETTERS.has(exportName) || registryEntry?.bondSetter === exportName) {
    return SETTER_EXPORT
  }
  if (UNIVERSAL_PROVIDER_GETTERS.has(exportName)) {
    return GLOBAL_EXPORT
  }
  if (
    UNIVERSAL_PURE_EXPORTS.has(exportName) ||
    /^[A-Z][A-Z0-9_]{2,}$/.test(exportName) ||
    /^[A-Z][A-Za-z0-9]*Error$/.test(exportName) ||
    /^is[A-Z][A-Za-z0-9]*Error$/.test(exportName)
  ) {
    return PURE_EXPORT
  }
  return null
}

function unwrapProviderAstExpr(expr: ts.Expression): ts.Expression {
  let cur = expr
  while (
    ts.isParenthesizedExpression(cur) ||
    ts.isAsExpression(cur) ||
    ts.isNonNullExpression(cur) ||
    ts.isSatisfiesExpression(cur)
  ) {
    cur = cur.expression
  }
  return cur
}

function normalizeProviderModuleKey(filePath: string): string {
  return resolve(filePath)
    .replace(/\\/g, '/')
    .replace(/\.[cm]?[jt]sx?$/i, '')
}

function resolveLocalModuleKey(
  fromFile: string,
  specifier: string,
  knownKeys: ReadonlySet<string>,
): string | null {
  if (!specifier.startsWith('.')) return null
  const base = normalizeProviderModuleKey(resolve(dirname(fromFile), specifier))
  if (knownKeys.has(base)) return base
  if (knownKeys.has(`${base}/index`)) return `${base}/index`
  return null
}

type ProviderLocalBinding =
  | { kind: 'core-export'; exportName: string }
  | { kind: 'core-namespace' }
  | { kind: 'bond-fn' }
  | { kind: 'bond-namespace' }
  | { kind: 'const-object'; node: ts.ObjectLiteralExpression; declScope: ProviderScope }
  | { kind: 'const-string'; value: string }
  | { kind: 'other' }

interface ProviderScope {
  parent: ProviderScope | null
  bindings: Map<string, ProviderLocalBinding>
}

function lookupProviderBinding(scope: ProviderScope, name: string): ProviderLocalBinding | null {
  let cur: ProviderScope | null = scope
  while (cur) {
    const found = cur.bindings.get(name)
    if (found) return found
    cur = cur.parent
  }
  return null
}

function isAstTypeOnlyPosition(node: ts.Identifier): boolean {
  let cur: ts.Node = node
  while (cur.parent) {
    const p = cur.parent
    if (
      ts.isTypeReferenceNode(p) ||
      ts.isTypeQueryNode(p) ||
      ts.isImportTypeNode(p) ||
      ts.isTypeAliasDeclaration(p) ||
      ts.isInterfaceDeclaration(p) ||
      ts.isTypeLiteralNode(p) ||
      ts.isTypeParameterDeclaration(p) ||
      ts.isTypePredicateNode(p) ||
      ts.isIndexedAccessTypeNode(p) ||
      ts.isMappedTypeNode(p) ||
      ts.isConditionalTypeNode(p) ||
      ts.isInferTypeNode(p) ||
      ts.isFunctionTypeNode(p) ||
      ts.isConstructorTypeNode(p)
    ) {
      return true
    }
    if ((ts.isAsExpression(p) || ts.isSatisfiesExpression(p)) && p.type === cur) {
      return true
    }
    if (ts.isTypeAssertionExpression(p) && p.type === cur) {
      return true
    }
    if (
      (ts.isParameter(p) ||
        ts.isVariableDeclaration(p) ||
        ts.isPropertyDeclaration(p) ||
        ts.isPropertySignature(p)) &&
      p.type === cur
    ) {
      return true
    }
    if (ts.isCallExpression(p) && p.typeArguments?.some((t) => t === cur)) {
      return true
    }
    if (ts.isNewExpression(p) && p.typeArguments?.some((t) => t === cur)) {
      return true
    }
    if (ts.isJsxOpeningLikeElement(p) && p.typeArguments?.some((t) => t === cur)) {
      return true
    }
    if (ts.isExportSpecifier(p)) {
      return (
        p.isTypeOnly ||
        Boolean(
          p.parent?.parent && ts.isExportDeclaration(p.parent.parent) && p.parent.parent.isTypeOnly,
        )
      )
    }
    if (ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p)) {
      return true
    }
    cur = p
  }
  return false
}

function isAstDeclarationOrPropertyName(node: ts.Identifier): boolean {
  const p = node.parent
  if (!p) return false
  if (ts.isPropertyAccessExpression(p) && p.name === node) return true
  if (ts.isPropertyAssignment(p) && p.name === node) return true
  if (ts.isMethodDeclaration(p) && p.name === node) return true
  if (ts.isGetAccessorDeclaration(p) && p.name === node) return true
  if (ts.isSetAccessorDeclaration(p) && p.name === node) return true
  if (ts.isVariableDeclaration(p) && p.name === node) return true
  if (ts.isParameter(p) && p.name === node) return true
  if (ts.isFunctionDeclaration(p) && p.name === node) return true
  if (ts.isFunctionExpression(p) && p.name === node) return true
  if (ts.isClassDeclaration(p) && p.name === node) return true
  if (ts.isClassExpression(p) && p.name === node) return true
  if (ts.isBindingElement(p) && (p.name === node || p.propertyName === node)) return true
  if (ts.isImportClause(p) || ts.isImportSpecifier(p) || ts.isNamespaceImport(p)) return true
  if (ts.isExportSpecifier(p)) return true
  if (ts.isLabeledStatement(p) && p.label === node) return true
  if (ts.isJsxAttribute(p) && p.name === node) return true
  return false
}

function isProviderNonNullishExpr(expr: ts.Expression, scope: ProviderScope): boolean {
  const node = unwrapProviderAstExpr(expr)
  if (node.kind === ts.SyntaxKind.NullKeyword) return false
  if (ts.isVoidExpression(node)) return false
  if (ts.isIdentifier(node)) {
    if (node.text === 'undefined') return false
    const binding = lookupProviderBinding(scope, node.text)
    if (binding?.kind === 'const-string') return true
    if (binding?.kind === 'const-object') return true
    return true
  }
  return true
}

function providerStringLiteralValue(expr: ts.Expression, scope: ProviderScope): string | null {
  const node = unwrapProviderAstExpr(expr)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text
  }
  if (ts.isIdentifier(node)) {
    const binding = lookupProviderBinding(scope, node.text)
    if (binding?.kind === 'const-string') return binding.value
  }
  return null
}

function evaluateProviderObjectOptions(
  expr: ts.Expression,
  scope: ProviderScope,
  depth = 0,
):
  | { status: 'object'; keys: Map<string, boolean>; hasDynamicSpread: boolean }
  | { status: 'dynamic' } {
  if (depth > 4) return { status: 'dynamic' }
  const node = unwrapProviderAstExpr(expr)
  if (ts.isIdentifier(node)) {
    const binding = lookupProviderBinding(scope, node.text)
    if (binding?.kind === 'const-object') {
      return evaluateProviderObjectOptions(binding.node, binding.declScope, depth + 1)
    }
    return { status: 'dynamic' }
  }
  if (!ts.isObjectLiteralExpression(node)) {
    return { status: 'dynamic' }
  }
  const keys = new Map<string, boolean>()
  let hasDynamicSpread = false
  for (const prop of node.properties) {
    if (ts.isSpreadAssignment(prop)) {
      const spreadEval = evaluateProviderObjectOptions(prop.expression, scope, depth + 1)
      if (spreadEval.status === 'object') {
        for (const [k, v] of spreadEval.keys) keys.set(k, v)
        if (spreadEval.hasDynamicSpread) hasDynamicSpread = true
      } else {
        hasDynamicSpread = true
      }
    } else if (ts.isPropertyAssignment(prop)) {
      const name =
        ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
      if (!name) continue
      const val = unwrapProviderAstExpr(prop.initializer)
      if (name === 'providers' && ts.isArrayLiteralExpression(val)) {
        keys.set(
          name,
          val.elements.length > 0 && val.elements.some((el) => isProviderNonNullishExpr(el, scope)),
        )
      } else {
        keys.set(name, isProviderNonNullishExpr(val, scope))
      }
    } else if (ts.isShorthandPropertyAssignment(prop)) {
      keys.set(prop.name.text, isProviderNonNullishExpr(prop.name, scope))
    } else if (ts.isMethodDeclaration(prop) || ts.isGetAccessorDeclaration(prop)) {
      const name =
        ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null
      if (name) keys.set(name, true)
    }
  }
  return { status: 'object', keys, hasDynamicSpread }
}

function collectPatternIdentifiers(pattern: ts.BindingName, out: string[]): void {
  if (ts.isIdentifier(pattern)) {
    out.push(pattern.text)
    return
  }
  for (const el of pattern.elements) {
    if (ts.isOmittedExpression(el)) continue
    collectPatternIdentifiers(el.name, out)
  }
}

/**
 * Evaluate via TypeScript AST and lexical binding resolution across non-test production files
 * whether an installed `@molecule/*` core package requires a global provider bond at runtime.
 *
 * Handles:
 * - type-only imports and value-syntax imports referenced only in type positions;
 * - pure runtime helper exports (via declarative per-export metadata and universal conventions);
 * - explicit direct `provider` / `providers` options and precomputed inputs (such as `attribution`);
 * - local `const` option objects, object spreads, aliases, namespaces, local re-exports, and shadowing;
 * - explicit custom provider registration (`setProvider(...)` / `bond(category, ...)`);
 * - global-provider consumers and unresolved dynamic usage.
 */
export function evaluateCoreProviderUsage(
  core: string,
  prodFiles: readonly string[],
  registryEntry?: { bondSetter?: string; category?: string },
): CoreProviderUsageVerdict {
  const bondCategories = new Set<string>()
  if (registryEntry?.category) {
    const cat = registryEntry.category.toLowerCase()
    bondCategories.add(cat)
    bondCategories.add(cat.replace(/-/g, ''))
  }
  const coreSuffix = core.replace(/^@molecule\/(?:api|app)-/, '').toLowerCase()
  if (coreSuffix) {
    bondCategories.add(coreSuffix)
    bondCategories.add(coreSuffix.replace(/-/g, ''))
  }

  interface ParsedProdFile {
    file: string
    key: string
    raw: string
    sf: ts.SourceFile
  }

  const parsedFiles: ParsedProdFile[] = []
  const knownKeys = new Set<string>()
  for (const file of prodFiles) {
    let raw: string
    try {
      raw = readFileSync(file, 'utf8')
    } catch (_error) {
      continue
    }
    const kind = /\.tsx$/i.test(file)
      ? ts.ScriptKind.TSX
      : /\.jsx$/i.test(file)
        ? ts.ScriptKind.JSX
        : /\.[cm]?js$/i.test(file)
          ? ts.ScriptKind.JS
          : ts.ScriptKind.TS
    const sf = ts.createSourceFile(file, raw, ts.ScriptTarget.Latest, true, kind)
    const key = normalizeProviderModuleKey(file)
    knownKeys.add(key)
    parsedFiles.push({ file, key, raw, sf })
  }

  // Pass 1: resolve direct & local re-exports of core symbols across production modules.
  type ExportedCoreRef = { kind: 'core-export'; exportName: string } | { kind: 'core-namespace' }
  const exportedCoreByModule = new Map<string, Map<string, ExportedCoreRef>>()
  const starReExportsCore = new Set<string>()
  const localReExportEdges = new Map<
    string,
    Array<{ targetKey: string; exportedName: string; sourceName: string }>
  >()
  const localStarEdges = new Map<string, string[]>()
  const reExportedCoreConsumers = new Set<string>()

  let hasAnyCoreImportOrReExport = false
  let hasRegisteredCustomProvider = false
  let requiresGlobal = false
  let globalDetail: string | undefined
  let hasUnresolvedDynamic = false
  let dynamicDetail: string | undefined

  const isCoreSpec = (spec: string): boolean => spec === core || spec.startsWith(`${core}/`)

  for (const pf of parsedFiles) {
    const fileDirectImports = new Map<string, ExportedCoreRef>()
    const modExports = new Map<string, ExportedCoreRef>()
    const edges: Array<{ targetKey: string; exportedName: string; sourceName: string }> = []
    const stars: string[] = []

    for (const stmt of pf.sf.statements) {
      if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
        const spec = stmt.moduleSpecifier.text
        const clause = stmt.importClause
        if (!clause || !isCoreSpec(spec)) continue
        hasAnyCoreImportOrReExport = true
        if (clause.isTypeOnly) continue
        if (clause.name) {
          fileDirectImports.set(clause.name.text, { kind: 'core-export', exportName: 'default' })
        }
        const nb = clause.namedBindings
        if (nb && ts.isNamespaceImport(nb)) {
          fileDirectImports.set(nb.name.text, { kind: 'core-namespace' })
        } else if (nb && ts.isNamedImports(nb)) {
          for (const el of nb.elements) {
            if (el.isTypeOnly) continue
            const imported = (el.propertyName ?? el.name).text
            fileDirectImports.set(el.name.text, { kind: 'core-export', exportName: imported })
          }
        }
      } else if (ts.isExportDeclaration(stmt)) {
        if (stmt.isTypeOnly) {
          if (
            stmt.moduleSpecifier &&
            ts.isStringLiteral(stmt.moduleSpecifier) &&
            isCoreSpec(stmt.moduleSpecifier.text)
          ) {
            hasAnyCoreImportOrReExport = true
          }
          continue
        }
        if (stmt.moduleSpecifier && ts.isStringLiteral(stmt.moduleSpecifier)) {
          const spec = stmt.moduleSpecifier.text
          if (isCoreSpec(spec)) {
            hasAnyCoreImportOrReExport = true
            if (!stmt.exportClause) {
              starReExportsCore.add(pf.key)
            } else if (ts.isNamespaceExport(stmt.exportClause)) {
              modExports.set(stmt.exportClause.name.text, { kind: 'core-namespace' })
            } else if (ts.isNamedExports(stmt.exportClause)) {
              for (const el of stmt.exportClause.elements) {
                if (el.isTypeOnly) continue
                const imported = (el.propertyName ?? el.name).text
                modExports.set(el.name.text, { kind: 'core-export', exportName: imported })
              }
            }
          } else {
            const targetKey = resolveLocalModuleKey(pf.file, spec, knownKeys)
            if (targetKey) {
              if (!stmt.exportClause) {
                stars.push(targetKey)
              } else if (ts.isNamedExports(stmt.exportClause)) {
                for (const el of stmt.exportClause.elements) {
                  if (el.isTypeOnly) continue
                  edges.push({
                    targetKey,
                    exportedName: el.name.text,
                    sourceName: (el.propertyName ?? el.name).text,
                  })
                }
              }
            }
          }
        } else if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
          for (const el of stmt.exportClause.elements) {
            if (el.isTypeOnly) continue
            const local = (el.propertyName ?? el.name).text
            const ref = fileDirectImports.get(local)
            if (ref) modExports.set(el.name.text, ref)
          }
        }
      }
    }

    if (modExports.size > 0) exportedCoreByModule.set(pf.key, modExports)
    if (edges.length > 0) localReExportEdges.set(pf.key, edges)
    if (stars.length > 0) localStarEdges.set(pf.key, stars)
  }

  // Propagate local barrel re-exports up to 4 hops.
  for (let pass = 0; pass < 4; pass++) {
    let changed = false
    for (const [modKey, edges] of localReExportEdges) {
      let modMap = exportedCoreByModule.get(modKey)
      for (const edge of edges) {
        const targetMap = exportedCoreByModule.get(edge.targetKey)
        const ref =
          targetMap?.get(edge.sourceName) ??
          (starReExportsCore.has(edge.targetKey)
            ? ({ kind: 'core-export', exportName: edge.sourceName } as const)
            : undefined)
        if (ref && !modMap?.has(edge.exportedName)) {
          if (!modMap) {
            modMap = new Map()
            exportedCoreByModule.set(modKey, modMap)
          }
          modMap.set(edge.exportedName, ref)
          changed = true
        }
      }
    }
    for (const [modKey, targets] of localStarEdges) {
      let modMap = exportedCoreByModule.get(modKey)
      for (const targetKey of targets) {
        if (starReExportsCore.has(targetKey) && !starReExportsCore.has(modKey)) {
          starReExportsCore.add(modKey)
          changed = true
        }
        const targetMap = exportedCoreByModule.get(targetKey)
        if (!targetMap) continue
        for (const [expName, ref] of targetMap) {
          if (!modMap?.has(expName)) {
            if (!modMap) {
              modMap = new Map()
              exportedCoreByModule.set(modKey, modMap)
            }
            modMap.set(expName, ref)
            changed = true
          }
        }
      }
    }
    if (!changed) break
  }

  // Pass 2: lexically analyze every production file.
  const evaluateCoreCall = (
    exportName: string,
    call: ts.CallExpression,
    scope: ProviderScope,
  ): void => {
    const policy = resolveCoreExportProviderRequirement(core, exportName, registryEntry)
    if (policy?.kind === 'setter') {
      if (
        call.arguments.length >= 2 &&
        providerStringLiteralValue(call.arguments[0]!, scope) !== null
      ) {
        if (isProviderNonNullishExpr(call.arguments[1]!, scope)) {
          hasRegisteredCustomProvider = true
        }
      } else if (
        call.arguments.length >= 1 &&
        isProviderNonNullishExpr(call.arguments[0]!, scope)
      ) {
        hasRegisteredCustomProvider = true
      }
      return
    }
    if (policy?.kind === 'none') {
      return
    }
    if (policy?.kind === 'global') {
      requiresGlobal = true
      globalDetail ??= `${exportName}()`
      return
    }
    if (policy?.kind === 'conditional') {
      const directKeys = policy.directProviderKeys ?? ['provider', 'providers']
      const precomputedKeys = policy.precomputedInputKeys ?? []
      const indices =
        policy.optionsArgIndices ?? Array.from({ length: call.arguments.length }, (_, idx) => idx)
      let foundArg = false
      let satisfied = false
      let dynamic = false
      for (const idx of indices) {
        const arg = call.arguments[idx]
        if (!arg) continue
        foundArg = true
        const evalRes = evaluateProviderObjectOptions(arg, scope)
        if (evalRes.status === 'object') {
          const hasDirect = directKeys.some((k) => evalRes.keys.get(k) === true)
          const hasPrecomputed = precomputedKeys.some((k) => evalRes.keys.get(k) === true)
          if (hasDirect || hasPrecomputed) {
            satisfied = true
            break
          }
          if (evalRes.hasDynamicSpread) {
            dynamic = true
          }
        } else {
          dynamic = true
        }
      }
      if (satisfied) return
      if (!foundArg) {
        requiresGlobal = true
        globalDetail ??= `${exportName}()`
        return
      }
      if (dynamic) {
        hasUnresolvedDynamic = true
        dynamicDetail ??= `${exportName}(dynamic options)`
        return
      }
      requiresGlobal = true
      globalDetail ??= `${exportName}()`
      return
    }
    // Unknown runtime export on a core package: satisfied if any options arg explicitly injects
    // a non-nullish direct `provider` / `providers` key; otherwise requires global provider.
    for (const arg of call.arguments) {
      const evalRes = evaluateProviderObjectOptions(arg, scope)
      if (
        evalRes.status === 'object' &&
        (evalRes.keys.get('provider') === true || evalRes.keys.get('providers') === true)
      ) {
        return
      }
    }
    requiresGlobal = true
    globalDetail ??= `${exportName}()`
  }

  for (const pf of parsedFiles) {
    const rootScope: ProviderScope = { parent: null, bindings: new Map() }
    let fileRelevant = false

    for (const stmt of pf.sf.statements) {
      if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
        const spec = stmt.moduleSpecifier.text
        const clause = stmt.importClause
        if (!clause) continue
        if (isCoreSpec(spec)) {
          if (clause.isTypeOnly) continue
          if (clause.name) {
            rootScope.bindings.set(clause.name.text, { kind: 'core-export', exportName: 'default' })
            fileRelevant = true
          }
          const nb = clause.namedBindings
          if (nb && ts.isNamespaceImport(nb)) {
            rootScope.bindings.set(nb.name.text, { kind: 'core-namespace' })
            fileRelevant = true
          } else if (nb && ts.isNamedImports(nb)) {
            for (const el of nb.elements) {
              if (el.isTypeOnly) continue
              const imported = (el.propertyName ?? el.name).text
              rootScope.bindings.set(el.name.text, { kind: 'core-export', exportName: imported })
              fileRelevant = true
            }
          }
        } else if (
          (spec === '@molecule/api-bond' || spec === '@molecule/app-bond') &&
          !clause.isTypeOnly
        ) {
          const nb = clause.namedBindings
          if (nb && ts.isNamespaceImport(nb)) {
            rootScope.bindings.set(nb.name.text, { kind: 'bond-namespace' })
            fileRelevant = true
          } else if (nb && ts.isNamedImports(nb)) {
            for (const el of nb.elements) {
              if (el.isTypeOnly) continue
              const imported = (el.propertyName ?? el.name).text
              if (imported === 'bond' || imported === 'bondSingleton') {
                rootScope.bindings.set(el.name.text, { kind: 'bond-fn' })
                fileRelevant = true
              }
            }
          }
        } else if (!clause.isTypeOnly && spec.startsWith('.')) {
          const targetKey = resolveLocalModuleKey(pf.file, spec, knownKeys)
          if (!targetKey) continue
          const targetExports = exportedCoreByModule.get(targetKey)
          const targetStar = starReExportsCore.has(targetKey)
          if (!targetExports && !targetStar) continue
          const nb = clause.namedBindings
          if (nb && ts.isNamedImports(nb)) {
            for (const el of nb.elements) {
              if (el.isTypeOnly) continue
              const imported = (el.propertyName ?? el.name).text
              const ref =
                targetExports?.get(imported) ??
                (targetStar ? ({ kind: 'core-export', exportName: imported } as const) : undefined)
              if (ref) {
                rootScope.bindings.set(el.name.text, ref)
                reExportedCoreConsumers.add(`${targetKey}:${imported}`)
                fileRelevant = true
              }
            }
          } else if (nb && ts.isNamespaceImport(nb) && targetStar) {
            rootScope.bindings.set(nb.name.text, { kind: 'core-namespace' })
            reExportedCoreConsumers.add(`${targetKey}:*`)
            fileRelevant = true
          }
        }
      }
    }

    // Check dynamic `import(core)` even if there were no static imports.
    if (!fileRelevant && !pf.raw.includes(core)) continue

    const registerDeclBindings = (decl: ts.VariableDeclaration, scope: ProviderScope): void => {
      if (ts.isIdentifier(decl.name)) {
        const name = decl.name.text
        if (decl.initializer) {
          const init = unwrapProviderAstExpr(decl.initializer)
          if (ts.isObjectLiteralExpression(init)) {
            scope.bindings.set(name, { kind: 'const-object', node: init, declScope: scope })
            return
          }
          if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
            scope.bindings.set(name, { kind: 'const-string', value: init.text })
            return
          }
          if (ts.isIdentifier(init)) {
            const target = lookupProviderBinding(scope, init.text)
            if (target) {
              scope.bindings.set(name, target)
              return
            }
          }
          if (
            ts.isPropertyAccessExpression(init) &&
            ts.isIdentifier(unwrapProviderAstExpr(init.expression))
          ) {
            const obj = unwrapProviderAstExpr(init.expression) as ts.Identifier
            const target = lookupProviderBinding(scope, obj.text)
            if (target?.kind === 'core-namespace') {
              scope.bindings.set(name, { kind: 'core-export', exportName: init.name.text })
              return
            }
          }
        }
        scope.bindings.set(name, { kind: 'other' })
        return
      }
      if (ts.isObjectBindingPattern(decl.name) && decl.initializer) {
        const init = unwrapProviderAstExpr(decl.initializer)
        const initBinding = ts.isIdentifier(init) ? lookupProviderBinding(scope, init.text) : null
        for (const el of decl.name.elements) {
          if (ts.isIdentifier(el.name)) {
            if (initBinding?.kind === 'core-namespace' && !el.dotDotDotToken) {
              const propName =
                el.propertyName &&
                (ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName))
                  ? el.propertyName.text
                  : el.name.text
              scope.bindings.set(el.name.text, { kind: 'core-export', exportName: propName })
            } else {
              scope.bindings.set(el.name.text, { kind: 'other' })
            }
          } else {
            const nested: string[] = []
            collectPatternIdentifiers(el.name, nested)
            for (const n of nested) scope.bindings.set(n, { kind: 'other' })
          }
        }
        return
      }
      const names: string[] = []
      collectPatternIdentifiers(decl.name, names)
      for (const n of names) scope.bindings.set(n, { kind: 'other' })
    }

    const predeclareScopeDecls = (container: ts.Node, scope: ProviderScope): void => {
      const statements =
        ts.isSourceFile(container) || ts.isBlock(container) || ts.isModuleBlock(container)
          ? container.statements
          : ts.isCaseClause(container) || ts.isDefaultClause(container)
            ? container.statements
            : null
      if (!statements) return
      for (const s of statements) {
        if (ts.isFunctionDeclaration(s) && s.name) {
          scope.bindings.set(s.name.text, { kind: 'other' })
        } else if (ts.isClassDeclaration(s) && s.name) {
          scope.bindings.set(s.name.text, { kind: 'other' })
        } else if (ts.isVariableStatement(s)) {
          for (const d of s.declarationList.declarations) {
            registerDeclBindings(d, scope)
          }
        }
      }
    }

    predeclareScopeDecls(pf.sf, rootScope)

    const visit = (node: ts.Node, scope: ProviderScope): void => {
      // Dynamic import(`@molecule/...`)
      if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments.length >= 1
      ) {
        const dynSpec = providerStringLiteralValue(node.arguments[0]!, scope)
        if (dynSpec && isCoreSpec(dynSpec)) {
          hasAnyCoreImportOrReExport = true
          hasUnresolvedDynamic = true
          dynamicDetail ??= `import('${dynSpec}')`
        }
      }

      // Create nested lexical scopes for functions, blocks, loops, and catch clauses.
      if (
        ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isMethodDeclaration(node) ||
        ts.isConstructorDeclaration(node) ||
        ts.isGetAccessorDeclaration(node) ||
        ts.isSetAccessorDeclaration(node)
      ) {
        const fnScope: ProviderScope = { parent: scope, bindings: new Map() }
        if ((ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) && node.name) {
          fnScope.bindings.set(node.name.text, { kind: 'other' })
        }
        for (const param of node.parameters) {
          const pNames: string[] = []
          collectPatternIdentifiers(param.name, pNames)
          for (const pn of pNames) fnScope.bindings.set(pn, { kind: 'other' })
        }
        if (node.body) {
          if (ts.isBlock(node.body)) {
            predeclareScopeDecls(node.body, fnScope)
            ts.forEachChild(node.body, (child) => visit(child, fnScope))
          } else {
            visit(node.body, fnScope)
          }
        }
        return
      }
      if (ts.isBlock(node)) {
        const blockScope: ProviderScope = { parent: scope, bindings: new Map() }
        predeclareScopeDecls(node, blockScope)
        ts.forEachChild(node, (child) => visit(child, blockScope))
        return
      }
      if (ts.isCatchClause(node)) {
        const catchScope: ProviderScope = { parent: scope, bindings: new Map() }
        if (node.variableDeclaration) {
          const cNames: string[] = []
          collectPatternIdentifiers(node.variableDeclaration.name, cNames)
          for (const cn of cNames) catchScope.bindings.set(cn, { kind: 'other' })
        }
        predeclareScopeDecls(node.block, catchScope)
        ts.forEachChild(node.block, (child) => visit(child, catchScope))
        return
      }
      if (ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)) {
        const loopScope: ProviderScope = { parent: scope, bindings: new Map() }
        if (node.initializer && ts.isVariableDeclarationList(node.initializer)) {
          for (const d of node.initializer.declarations) registerDeclBindings(d, loopScope)
        }
        ts.forEachChild(node, (child) => visit(child, loopScope))
        return
      }

      if (ts.isCallExpression(node)) {
        const callee = unwrapProviderAstExpr(node.expression)
        if (ts.isIdentifier(callee)) {
          const binding = lookupProviderBinding(scope, callee.text)
          if (binding?.kind === 'core-export') {
            evaluateCoreCall(binding.exportName, node, scope)
            for (const arg of node.arguments) visit(arg, scope)
            return
          }
          if (binding?.kind === 'bond-fn' && node.arguments.length >= 2) {
            const cat = providerStringLiteralValue(node.arguments[0]!, scope)?.toLowerCase()
            if (
              cat &&
              (bondCategories.has(cat) || bondCategories.has(cat.replace(/-/g, ''))) &&
              isProviderNonNullishExpr(node.arguments[1]!, scope)
            ) {
              hasRegisteredCustomProvider = true
            }
            for (const arg of node.arguments) visit(arg, scope)
            return
          }
        } else if (ts.isPropertyAccessExpression(callee)) {
          const obj = unwrapProviderAstExpr(callee.expression)
          if (ts.isIdentifier(obj)) {
            const binding = lookupProviderBinding(scope, obj.text)
            const propName = callee.name.text
            if (binding?.kind === 'core-namespace') {
              evaluateCoreCall(propName, node, scope)
              for (const arg of node.arguments) visit(arg, scope)
              return
            }
            if (
              binding?.kind === 'bond-namespace' &&
              (propName === 'bond' || propName === 'bondSingleton') &&
              node.arguments.length >= 2
            ) {
              const cat = providerStringLiteralValue(node.arguments[0]!, scope)?.toLowerCase()
              if (
                cat &&
                (bondCategories.has(cat) || bondCategories.has(cat.replace(/-/g, ''))) &&
                isProviderNonNullishExpr(node.arguments[1]!, scope)
              ) {
                hasRegisteredCustomProvider = true
              }
              for (const arg of node.arguments) visit(arg, scope)
              return
            }
          }
        } else if (ts.isElementAccessExpression(callee)) {
          const obj = unwrapProviderAstExpr(callee.expression)
          if (ts.isIdentifier(obj)) {
            const binding = lookupProviderBinding(scope, obj.text)
            if (binding?.kind === 'core-namespace') {
              const litKey = providerStringLiteralValue(callee.argumentExpression, scope)
              if (litKey) {
                evaluateCoreCall(litKey, node, scope)
              } else {
                hasUnresolvedDynamic = true
                dynamicDetail ??= `${obj.text}[dynamic]()`
              }
              for (const arg of node.arguments) visit(arg, scope)
              return
            }
          }
        }
      }

      // Dynamic computed property access on core namespace outside direct call: `ns[key]`.
      if (ts.isElementAccessExpression(node)) {
        const obj = unwrapProviderAstExpr(node.expression)
        if (ts.isIdentifier(obj)) {
          const binding = lookupProviderBinding(scope, obj.text)
          if (binding?.kind === 'core-namespace') {
            const litKey = providerStringLiteralValue(node.argumentExpression, scope)
            if (!litKey) {
              hasUnresolvedDynamic = true
              dynamicDetail ??= `${obj.text}[dynamic]`
            }
          }
        }
      }

      // Standalone runtime value reference (e.g. passed as callback or returned without being called).
      if (
        ts.isIdentifier(node) &&
        !isAstDeclarationOrPropertyName(node) &&
        !isAstTypeOnlyPosition(node)
      ) {
        const parent = node.parent
        const isAliasingInit =
          parent && ts.isVariableDeclaration(parent) && parent.initializer === node
        const isMemberAccessTarget =
          parent &&
          ((ts.isPropertyAccessExpression(parent) && parent.expression === node) ||
            (ts.isElementAccessExpression(parent) && parent.expression === node))
        const isCallTarget =
          parent && ts.isCallExpression(parent) && unwrapProviderAstExpr(parent.expression) === node
        if (!isAliasingInit && !isMemberAccessTarget && !isCallTarget) {
          const binding = lookupProviderBinding(scope, node.text)
          if (binding?.kind === 'core-export') {
            const policy = resolveCoreExportProviderRequirement(
              core,
              binding.exportName,
              registryEntry,
            )
            if (policy?.kind === 'none' || policy?.kind === 'setter') {
              // Pure export or setter reference does not require a global provider.
            } else if (policy?.kind === 'global') {
              requiresGlobal = true
              globalDetail ??= binding.exportName
            } else {
              hasUnresolvedDynamic = true
              dynamicDetail ??= binding.exportName
            }
          } else if (binding?.kind === 'core-namespace') {
            hasUnresolvedDynamic = true
            dynamicDetail ??= node.text
          }
        }
      }

      ts.forEachChild(node, (child) => visit(child, scope))
    }

    visit(pf.sf, rootScope)
  }

  // Check unconsumed re-exports of core symbols (library barrels exposed externally).
  for (const modKey of starReExportsCore) {
    if (!reExportedCoreConsumers.has(`${modKey}:*`)) {
      hasUnresolvedDynamic = true
      dynamicDetail ??= `export * from '${core}'`
    }
  }
  for (const [modKey, modMap] of exportedCoreByModule) {
    for (const [expName, ref] of modMap) {
      if (reExportedCoreConsumers.has(`${modKey}:${expName}`)) continue
      if (ref.kind === 'core-namespace') {
        hasUnresolvedDynamic = true
        dynamicDetail ??= `export * as ${expName} from '${core}'`
      } else {
        const policy = resolveCoreExportProviderRequirement(core, ref.exportName, registryEntry)
        if (policy?.kind === 'none' || policy?.kind === 'setter') continue
        if (policy?.kind === 'global') {
          requiresGlobal = true
          globalDetail ??= ref.exportName
        } else {
          hasUnresolvedDynamic = true
          dynamicDetail ??= ref.exportName
        }
      }
    }
  }

  if (hasRegisteredCustomProvider) return { requirement: 'registered' }
  if (!hasAnyCoreImportOrReExport) return { requirement: 'unused' }
  if (requiresGlobal) return { requirement: 'requires-global', consumerDetail: globalDetail }
  if (hasUnresolvedDynamic)
    return { requirement: 'unresolved-dynamic', consumerDetail: dynamicDetail }
  return { requirement: 'none' }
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
  const compactRegular = regularEntries.length > 12
  const lines = compactRegular
    ? ['## Installed packages', '', ...unbondedItems]
    : [
        '## Installed packages',
        '',
        `Other \`@molecule/*\` packages (use \`read_package_doc\` or \`${CLI_COMMAND} docs <pkg>\`):`,
        '',
        ...unbondedItems,
      ]
  if (!compactRegular) {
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
    const isNotableFeature = (name: string): boolean => {
      const entry = registry.packages[name]
      if (!entry) return false
      return (
        name.startsWith('@molecule/api-resource-') ||
        entry.type === 'resource' ||
        entry.type === 'feature'
      )
    }
    for (const [scopeKey, names] of [...byScope].sort(([a], [b]) => a.localeCompare(b))) {
      const heading = scopeKey ? `\`${scopeKey}\`` : 'root'
      const notable = names.filter(isNotableFeature)
      const shown = (notable.length > 0 ? notable : names).slice(0, 2)
      const rest = names.length - shown.length
      const suffix = rest > 0 ? `, +${rest} in pkg.json` : ''
      lines.push(
        `- ${heading} (${names.length}): ${shown.map((n) => `\`${n}\``).join(', ')}${suffix}.`,
      )
    }
  }
  return lines.join('\n')
}

/** Source-derived project contracts scanned only from files present on disk. */
export interface ProjectSourceContracts {
  /** Existing editable entry points (API, app, or static-node). */
  editPoints: string[]
  /** Shared DTO/schema ownership verified from `contracts.ts` (and optional `api.d.ts` re-export). */
  dtoOwnership?: {
    sourceFile: string
    reexportedBy?: string
    exports: string[]
  }
  /** Mounted route defaults derived from `handlers/*.ts` factory calls and route registrations. */
  mountedRoutes: Array<{
    file: string
    factory?: string
    options?: Record<string, string>
    defaults?: string[]
    routes: string[]
  }>
  /** Caller-visible HTTP error shape and status codes verified from `contracts.ts` / `server.ts`. */
  callerVisibleErrors?: {
    shapeFile?: string
    fields?: string[]
    statuses: number[]
    sourceFile?: string
  }
  /** Auth callbacks, config options, and verified UI auth-page and control rules. */
  authCallbacks?: {
    bondFiles: string[]
    callbacks: string[]
    configFile?: string
    configOptions: Record<string, string>
    userMenuOmitsAuthPaths?: boolean
    /** Verified UserMenu rendered control pattern (direct logout button with no dropdown vs settings drawer). */
    userMenuControls?: 'direct-logout' | 'drawer'
    /** True when `App.tsx` declares explicit route `access` policies. */
    declaresRouteAccess?: boolean
    /** True when the app wires `AuthGuard` (component or `App.tsx`). */
    hasAuthGuard?: boolean
    /** True when `App.tsx` keeps `awaitSession` on `MoleculeProvider`. */
    hasAwaitSession?: boolean
    /** True when `Login.tsx` and `Signup.tsx` return to safe `location.state.from` or `/`. */
    authPagesReturnToFrom?: boolean
  }
  /** Local runtime URL & API base contract verified from workspace layout and config. */
  runtimeUrls?: string
  /** Starter API test helpers verified from `test-utils/testServer.ts`. */
  apiTestHelpers?: {
    file: string
    entry: string
    helpers: Array<{ name: string; signature: string }>
    responseType?: string
    /** True when `startTestApi()` provisions an isolated temporary SQLite database. */
    isolatedTempSqlite?: boolean
  }
  /** Starter UI test helpers verified from `test-utils/renderApp.tsx`. */
  appTestHelpers?: {
    file: string
    helpers: string[]
    autoSetupProviders?: boolean
    autoClearQueryCache?: boolean
    /** True when `renderRoute(path, { session, fetch })` mounts the routed app with provider init, query clear, and async `unmount()`. */
    routedRenderContract?: boolean
  }
  /** Page-facing resource module calls verified via {@link resourceModuleCallsFromSource}. */
  resourceModuleCalls: Array<{ path: string; names: string[] }>
}

async function readFileIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

async function pathIsFile(path: string): Promise<boolean> {
  try {
    return (await lstat(path)).isFile()
  } catch (_error) {
    return false
  }
}

async function pathIsDir(path: string): Promise<boolean> {
  try {
    return (await lstat(path)).isDirectory()
  } catch (_error) {
    return false
  }
}

function unwrapExpression(expr: ts.Expression): ts.Expression {
  let cur: ts.Expression = expr
  while (
    ts.isParenthesizedExpression(cur) ||
    ts.isAsExpression(cur) ||
    ts.isSatisfiesExpression(cur) ||
    ts.isTypeAssertionExpression(cur) ||
    ts.isNonNullExpression(cur)
  ) {
    cur = cur.expression
  }
  return cur
}

function literalValueText(expr: ts.Expression): string | null {
  const node = unwrapExpression(expr)
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return `'${node.text}'`
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return 'true'
  if (node.kind === ts.SyntaxKind.FalseKeyword) return 'false'
  if (ts.isNumericLiteral(node)) return node.text
  return null
}

function propertyNameText(name: ts.PropertyName): string | null {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text
  }
  return null
}

function hasExportKeyword(node: ts.Node): boolean {
  return (
    ts.canHaveModifiers(node) &&
    Boolean(
      ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword),
    )
  )
}

function formatContractApiPath(prefix: string, routePath: string): string {
  const cleanPrefix = prefix.replace(/\/+$/, '')
  const normalizedRoute = routePath.startsWith('/') ? routePath : `/${routePath}`
  const combined =
    normalizedRoute === '/'
      ? cleanPrefix || '/'
      : `${cleanPrefix}${normalizedRoute}`.replace(/\/{2,}/g, '/')
  if (combined === '/api' || combined.startsWith('/api/')) return combined
  return combined === '/' ? '/api' : `/api${combined}`
}

function extractContractsExportsAndErrorFields(source: string): {
  exports: string[]
  errorFields?: string[]
} {
  const ast = ts.createSourceFile('contracts.ts', source, ts.ScriptTarget.Latest, true)
  const exports: string[] = []
  let errorFields: string[] | undefined
  const push = (name: string): void => {
    if (name && !exports.includes(name)) exports.push(name)
  }
  for (const stmt of ast.statements) {
    if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
      for (const el of stmt.exportClause.elements) push(el.name.text)
      continue
    }
    if (!hasExportKeyword(stmt)) continue
    if (ts.isInterfaceDeclaration(stmt)) {
      push(stmt.name.text)
      if (stmt.name.text === 'ApiErrorResponse') {
        const fields: string[] = []
        for (const member of stmt.members) {
          if (!ts.isPropertySignature(member) || !member.name) continue
          const prop = propertyNameText(member.name)
          if (prop) fields.push(`${prop}${member.questionToken ? '?' : ''}`)
        }
        if (fields.length > 0) errorFields = fields
      }
    } else if (ts.isTypeAliasDeclaration(stmt)) {
      push(stmt.name.text)
      if (stmt.name.text === 'ApiErrorResponse' && ts.isTypeLiteralNode(stmt.type)) {
        const fields: string[] = []
        for (const member of stmt.type.members) {
          if (!ts.isPropertySignature(member) || !member.name) continue
          const prop = propertyNameText(member.name)
          if (prop) fields.push(`${prop}${member.questionToken ? '?' : ''}`)
        }
        if (fields.length > 0) errorFields = fields
      }
    }
  }
  return { exports, ...(errorFields ? { errorFields } : {}) }
}

function apiDtsReexportsContracts(source: string): boolean {
  const ast = ts.createSourceFile('api.d.ts', source, ts.ScriptTarget.Latest, true)
  for (const stmt of ast.statements) {
    if (
      ts.isExportDeclaration(stmt) &&
      stmt.moduleSpecifier &&
      ts.isStringLiteral(stmt.moduleSpecifier)
    ) {
      if (/(?:^|\/)contracts(?:\.[cm]?[jt]s)?$/.test(stmt.moduleSpecifier.text)) return true
    }
  }
  return false
}

function extractServerErrorStatuses(source: string): number[] {
  const ast = ts.createSourceFile('server.ts', source, ts.ScriptTarget.Latest, true)
  const statuses = new Set<number>()
  const collectConditionStatuses = (node: ts.Node, identName: string): void => {
    if (
      ts.isBinaryExpression(node) &&
      (node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
        node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken)
    ) {
      const left = unwrapExpression(node.left)
      const right = unwrapExpression(node.right)
      if (ts.isIdentifier(left) && left.text === identName && ts.isNumericLiteral(right)) {
        const n = Number(right.text)
        if (n >= 400 && n < 600) statuses.add(n)
      } else if (ts.isIdentifier(right) && right.text === identName && ts.isNumericLiteral(left)) {
        const n = Number(left.text)
        if (n >= 400 && n < 600) statuses.add(n)
      }
    }
    ts.forEachChild(node, (child) => collectConditionStatuses(child, identName))
  }
  const visit = (node: ts.Node, enclosingIfs: readonly ts.IfStatement[]): void => {
    const nextIfs = ts.isIfStatement(node) ? [...enclosingIfs, node] : enclosingIfs
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'json' &&
      node.arguments.length >= 1
    ) {
      const receiver = unwrapExpression(node.expression.expression)
      if (
        ts.isCallExpression(receiver) &&
        ts.isPropertyAccessExpression(receiver.expression) &&
        receiver.expression.name.text === 'status' &&
        receiver.arguments.length === 1
      ) {
        const arg = unwrapExpression(receiver.arguments[0]!)
        const payload = unwrapExpression(node.arguments[0]!)
        const hasErrorField =
          ts.isObjectLiteralExpression(payload) &&
          payload.properties.some(
            (prop) =>
              (ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop)) &&
              propertyNameText(prop.name) === 'error',
          )
        if (hasErrorField) {
          if (ts.isNumericLiteral(arg)) {
            const n = Number(arg.text)
            if (n >= 400 && n < 600) statuses.add(n)
          } else if (ts.isIdentifier(arg)) {
            for (const ifStmt of enclosingIfs) {
              collectConditionStatuses(ifStmt.expression, arg.text)
            }
          }
        }
      }
    }
    ts.forEachChild(node, (child) => visit(child, nextIfs))
  }
  visit(ast, [])
  return [...statuses].sort((a, b) => a - b)
}

function extractHandlerMountPrefixes(indexSource: string): Map<string, string> {
  const ast = ts.createSourceFile('index.ts', indexSource, ts.ScriptTarget.Latest, true)
  const identToFile = new Map<string, string>()
  const prefixes = new Map<string, string>()
  for (const stmt of ast.statements) {
    if (ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)) {
      const spec = stmt.moduleSpecifier.text
      if (!spec.startsWith('./')) continue
      const file = spec.replace(/^\.\//, '').replace(/\.[cm]?[jt]s$/, '.ts')
      const clause = stmt.importClause
      if (clause?.name) identToFile.set(clause.name.text, file)
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) identToFile.set(el.name.text, file)
      }
    }
  }
  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'use' &&
      node.arguments.length >= 2
    ) {
      const first = unwrapExpression(node.arguments[0]!)
      if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
        for (const arg of node.arguments.slice(1)) {
          const target = unwrapExpression(arg)
          if (ts.isIdentifier(target)) {
            const file = identToFile.get(target.text)
            if (file && !prefixes.has(file)) prefixes.set(file, first.text)
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  return prefixes
}

const HTTP_ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options'])

const INTERNAL_ROUTER_OPTION_RE = /^(?:middleware|before\w*Routes|after\w*Routes|hooks|logger|db)$/

async function extractFactoryRouterDefaults(
  pkg: string,
  entry:
    | (RegistryEntry & {
        routerDefaults?: Record<string, string | boolean | number>
        expressRouter?: string
      })
    | undefined,
  explicitOptions: Readonly<Record<string, string>>,
  searchRoots: readonly string[],
): Promise<string[]> {
  const defaults = new Map<string, string>()
  const addDefault = (key: string, value: string): void => {
    if (key in explicitOptions || INTERNAL_ROUTER_OPTION_RE.test(key) || defaults.has(key)) return
    defaults.set(key, value)
  }

  for (const root of searchRoots) {
    const pkgDir = join(root, 'node_modules', ...pkg.split('/'))
    const routerJs = await readFileIfPresent(join(pkgDir, 'dist', 'router.js'))
    if (routerJs) {
      for (const m of routerJs.matchAll(
        /\boptions\.([a-z][A-Za-z0-9]+)\s*\?\?\s*('[^']+'|"[^"]+"|true|false)/g,
      )) {
        addDefault(m[1]!, m[2]!.replace(/^"(.*)"$/, "'$1'"))
      }
      if (defaults.size > 0) break
    }
    const routerDts = await readFileIfPresent(join(pkgDir, 'dist', 'router.d.ts'))
    if (routerDts) {
      for (const m of routerDts.matchAll(
        /\/\*\*[\s\S]*?[Dd]efaults?\s+to\s+`?('[^']+'|true|false)`?[\s\S]*?\*\/\s*([a-z][A-Za-z0-9]+)\??:/g,
      )) {
        addDefault(m[2]!, m[1]!)
      }
      if (defaults.size > 0) break
    }
  }

  if (entry?.routerDefaults && typeof entry.routerDefaults === 'object') {
    for (const [key, value] of Object.entries(entry.routerDefaults)) {
      addDefault(key, typeof value === 'string' ? `'${value}'` : String(value))
    }
  }
  for (const line of entry?.decisionGuide?.configuration ?? []) {
    for (const m of line.matchAll(
      /`([a-z][A-Za-z0-9]+)`[^.;]*?\bdefaults?(?:\s+to)?\s+`?('[^']+'|true|false)`?/gi,
    )) {
      addDefault(m[1]!, m[2]!)
    }
  }
  if (entry?.declarations && typeof entry.declarations === 'object') {
    for (const [declName, declText] of Object.entries(entry.declarations)) {
      if (typeof declText !== 'string') continue
      for (const m of declText.matchAll(
        /\/\*\*[\s\S]*?[Dd]efaults?\s+to\s+`?('[^']+'|true|false)`?[\s\S]*?\*\/\s*([a-z][A-Za-z0-9]+)\??:/g,
      )) {
        addDefault(m[2]!, m[1]!)
      }
      if (/^(?:Update\w*Input|\w*RouterOptions)$/.test(declName)) {
        for (const m of declText.matchAll(/\b([a-z][A-Za-z0-9]+)\?:\s*boolean\s*\|\s*('[^']+')/g)) {
          addDefault(m[1]!, m[2]!)
        }
      }
    }
  }
  if (defaults.size === 0 && entry?.expressRouter) {
    for (const m of entry.expressRouter.matchAll(
      /\b([a-z][A-Za-z0-9]+):\s*[A-Za-z0-9_.]+\.\1\s*\?\?\s*('[^']+'|true|false)/g,
    )) {
      addDefault(m[1]!, m[2]!)
    }
  }
  return [...defaults.entries()].map(([k, v]) => `${k}:${v}`)
}

async function extractMountedHandlerFact(
  file: string,
  source: string,
  mountPrefix: string,
  registry: Registry,
  searchRoots: readonly string[],
): Promise<ProjectSourceContracts['mountedRoutes'][number] | null> {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const importedFactories = new Map<string, { pkg: string; importedName: string }>()
  for (const stmt of ast.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue
    const mod = stmt.moduleSpecifier.text
    const basePkg = mod.replace(/^(@molecule\/[^/]+)\/.*$/, '$1')
    if (!basePkg.startsWith('@molecule/api-resource-')) continue
    const bindings = stmt.importClause?.namedBindings
    if (bindings && ts.isNamedImports(bindings)) {
      for (const el of bindings.elements) {
        const importedName = (el.propertyName ?? el.name).text
        if (/^create[A-Z]\w*Router$/.test(importedName)) {
          importedFactories.set(el.name.text, { pkg: basePkg, importedName })
        }
      }
    }
  }

  let factory: string | undefined
  let factoryPkg: string | undefined
  const options: Record<string, string> = {}
  const routes: string[] = []
  const enabledOptionals = new Set<string>()

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = unwrapExpression(node.expression)
      if (ts.isIdentifier(callee) && importedFactories.has(callee.text)) {
        const info = importedFactories.get(callee.text)!
        factory = info.importedName
        factoryPkg = info.pkg
        const firstArg = node.arguments[0] ? unwrapExpression(node.arguments[0]) : undefined
        if (firstArg && ts.isObjectLiteralExpression(firstArg)) {
          for (const prop of firstArg.properties) {
            if (!ts.isPropertyAssignment(prop)) continue
            const key = propertyNameText(prop.name)
            const val = literalValueText(prop.initializer)
            if (key && val !== null) options[key] = val
          }
        }
      } else if (ts.isPropertyAccessExpression(callee)) {
        const method = callee.name.text.toLowerCase()
        const recv = unwrapExpression(callee.expression)
        if (ts.isIdentifier(recv) && importedFactories.has(recv.text)) {
          enabledOptionals.add(callee.name.text)
        } else if (HTTP_ROUTE_METHODS.has(method) && node.arguments.length >= 2) {
          const first = unwrapExpression(node.arguments[0]!)
          if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
            const label = `${method.toUpperCase()} ${formatContractApiPath(mountPrefix, first.text)}`
            if (!routes.includes(label)) routes.push(label)
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)

  let defaults: string[] = []
  if (factoryPkg) {
    const entry = registry.packages[factoryPkg] as
      | (RegistryEntry & {
          routerDefaults?: Record<string, string | boolean | number>
          expressRouter?: string
          routes?: Array<{ method: string; path: string; optional?: string }>
        })
      | undefined
    defaults = await extractFactoryRouterDefaults(factoryPkg, entry, options, searchRoots)
    if (routes.length === 0 && Array.isArray(entry?.routes)) {
      for (const route of entry.routes) {
        if (route.optional && !enabledOptionals.has(route.optional)) continue
        const label = `${route.method.toUpperCase()} ${formatContractApiPath(mountPrefix, route.path)}`
        if (!routes.includes(label)) routes.push(label)
      }
    }
  }

  if (!factory && routes.length === 0) return null
  return {
    file,
    ...(factory ? { factory } : {}),
    ...(Object.keys(options).length > 0 ? { options } : {}),
    ...(defaults.length > 0 ? { defaults } : {}),
    routes,
  }
}

const AUTH_CONFIG_KEYS = new Set([
  'storage',
  'autoRefresh',
  'authScheme',
  'loginEndpoint',
  'registerEndpoint',
  'currentUserEndpoint',
  'profileEndpoint',
  'profileUpdateMethod',
  'tokenKey',
])

function extractAuthBondCallbacks(source: string): string[] {
  const ast = ts.createSourceFile('bond.ts', source, ts.ScriptTarget.Latest, true)
  const found: string[] = []
  const push = (label: string): void => {
    if (!found.includes(label)) found.push(label)
  }
  const hasNestedCallName = (node: ts.Node, targetName: string): boolean => {
    let matched = false
    const scan = (cur: ts.Node): void => {
      if (matched) return
      if (ts.isCallExpression(cur)) {
        const expr = unwrapExpression(cur.expression)
        if (ts.isIdentifier(expr) && expr.text === targetName) matched = true
        else if (ts.isPropertyAccessExpression(expr) && expr.name.text === targetName) {
          matched = true
        }
      }
      if (!matched) ts.forEachChild(cur, scan)
    }
    scan(node)
    return matched
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = unwrapExpression(node.expression)
      if (ts.isIdentifier(callee)) {
        if (callee.text === 'setAuthTokenSource') push('setAuthTokenSource')
        else if (callee.text === 'setAuthGate') {
          push(
            node.arguments[0] && hasNestedCallName(node.arguments[0], 'whenRestored')
              ? 'setAuthGate(whenRestored)'
              : 'setAuthGate',
          )
        } else if (callee.text === 'createDefaultAuthClientWithFetchClient') {
          push('createDefaultAuthClientWithFetchClient')
        }
      } else if (ts.isPropertyAccessExpression(callee)) {
        const method = callee.name.text
        if (method === 'onAuthError') {
          push(
            node.arguments[0] && hasNestedCallName(node.arguments[0], 'validateSession')
              ? 'onAuthError(validateSession)'
              : 'onAuthError',
          )
        } else if (method === 'addEventListener') {
          const recv = unwrapExpression(callee.expression)
          if (ts.isIdentifier(recv) && /auth/i.test(recv.text)) {
            push(
              node.arguments[0] && hasNestedCallName(node.arguments[0], 'clear')
                ? 'authEvents->queryCache.clear'
                : 'authEvents',
            )
          }
        } else if (method === 'addResponseInterceptor') {
          if (
            node.arguments[0] &&
            (hasNestedCallName(node.arguments[0], 'invalidate') ||
              hasNestedCallName(node.arguments[0], 'clear'))
          ) {
            push('responseInterceptor->queryCache')
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  return found
}

function extractAuthConfigOptions(source: string): Record<string, string> {
  const ast = ts.createSourceFile('config.ts', source, ts.ScriptTarget.Latest, true)
  const options: Record<string, string> = {}
  for (const stmt of ast.statements) {
    if (!ts.isVariableStatement(stmt) || !hasExportKeyword(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.name.text !== 'authConfig' || !decl.initializer) {
        continue
      }
      const init = unwrapExpression(decl.initializer)
      if (!ts.isObjectLiteralExpression(init)) continue
      for (const prop of init.properties) {
        if (!ts.isPropertyAssignment(prop)) continue
        const key = propertyNameText(prop.name)
        if (!key || !AUTH_CONFIG_KEYS.has(key)) continue
        const val = literalValueText(prop.initializer)
        if (val !== null) options[key] = val
      }
    }
  }
  return options
}

const TRACKED_TEST_SERVER_HELPERS = [
  'client',
  'signupUser',
  'createClient',
  'assertLogoutRevokes',
  'restart',
  'resetRateLimits',
  'cleanup',
] as const

const DEFAULT_TEST_SERVER_SIGNATURES: Record<string, string> = {
  client: 'client()',
  signupUser: 'signupUser(input, client?)',
  createClient: 'createClient(options?)',
  assertLogoutRevokes: 'assertLogoutRevokes(tokenOrOptions?)',
  restart: 'restart()',
  resetRateLimits: 'resetRateLimits()',
  cleanup: 'cleanup()',
}

function formatParamsSignature(
  sf: ts.SourceFile,
  params: readonly ts.ParameterDeclaration[],
): string {
  return params
    .map((param) => {
      const rest = param.dotDotDotToken ? '...' : ''
      const name = param.name.getText(sf)
      const opt = param.questionToken || param.initializer ? '?' : ''
      return `${rest}${name}${opt}`
    })
    .join(', ')
}

const TEST_SERVER_BUILTIN_PROPS = new Set([
  'app',
  'dbPath',
  'baseUrl',
  'url',
  'server',
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
  'request',
  'fetch',
  'getCookies',
  'clearCookies',
  'setCookie',
  'setHeader',
  'clearHeaders',
])

function extractApiTestServerHelpers(source: string): {
  entry: string
  helpers: Array<{ name: string; signature: string }>
  responseType?: string
  isolatedTempSqlite?: boolean
} | null {
  if (!source.trim()) return null
  const ast = ts.createSourceFile('testServer.ts', source, ts.ScriptTarget.Latest, true)
  let exportsStartTestApi = false
  const foundSignatures = new Map<string, string>()
  const customSignatures = new Map<string, string>()
  const hasTestResponse = /\bTestResponse\b/.test(source)
  const isolatedTempSqlite = /\bSQLITE_PATH\b/.test(source) && /\bmkdtemp(?:Sync)?\b/.test(source)

  const recordMember = (name: string, params?: readonly ts.ParameterDeclaration[]): void => {
    if ((TRACKED_TEST_SERVER_HELPERS as readonly string[]).includes(name)) {
      if (foundSignatures.has(name)) return
      if (params) {
        foundSignatures.set(name, `${name}(${formatParamsSignature(ast, params)})`)
      } else {
        foundSignatures.set(name, DEFAULT_TEST_SERVER_SIGNATURES[name] ?? `${name}()`)
      }
      return
    }
    if (TEST_SERVER_BUILTIN_PROPS.has(name) || name.startsWith('_') || customSignatures.has(name)) {
      return
    }
    if (params) {
      customSignatures.set(name, `${name}(${formatParamsSignature(ast, params)})`)
    }
  }

  for (const stmt of ast.statements) {
    if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
      if (stmt.exportClause.elements.some((el) => el.name.text === 'startTestApi')) {
        exportsStartTestApi = true
      }
    }
    if (ts.isFunctionDeclaration(stmt) && stmt.name?.text === 'startTestApi') {
      if (hasExportKeyword(stmt)) exportsStartTestApi = true
    }
    if (ts.isVariableStatement(stmt) && hasExportKeyword(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.name.text === 'startTestApi') {
          exportsStartTestApi = true
        }
      }
    }
    if (ts.isInterfaceDeclaration(stmt) && stmt.name.text === 'TestApiHandle') {
      for (const member of stmt.members) {
        if (!member.name) continue
        const prop = propertyNameText(member.name)
        if (!prop) continue
        if (ts.isMethodSignature(member)) {
          recordMember(prop, member.parameters)
        } else if (ts.isPropertySignature(member)) {
          if (member.type && ts.isFunctionTypeNode(member.type)) {
            recordMember(prop, member.type.parameters)
          } else {
            recordMember(prop)
          }
        }
      }
    }
  }

  if (!exportsStartTestApi) return null

  // Also scan returned object literals inside `startTestApi` for projects that omit `interface TestApiHandle`.
  const scanReturnObjectProps = (body: ts.Node): void => {
    const objectVars = new Map<string, ts.ObjectLiteralExpression>()
    const returnedObjects: ts.ObjectLiteralExpression[] = []
    const collect = (node: ts.Node): void => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        const init = unwrapExpression(node.initializer)
        if (ts.isObjectLiteralExpression(init)) objectVars.set(node.name.text, init)
      }
      if (ts.isReturnStatement(node) && node.expression) {
        const ret = unwrapExpression(node.expression)
        if (ts.isObjectLiteralExpression(ret)) returnedObjects.push(ret)
        else if (ts.isIdentifier(ret) && objectVars.has(ret.text)) {
          returnedObjects.push(objectVars.get(ret.text)!)
        }
      }
      if (
        node !== body &&
        (ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isArrowFunction(node) ||
          ts.isMethodDeclaration(node))
      ) {
        return
      }
      ts.forEachChild(node, collect)
    }
    collect(body)
    for (const obj of returnedObjects) {
      for (const prop of obj.properties) {
        if (ts.isMethodDeclaration(prop)) {
          const name = propertyNameText(prop.name)
          if (name) recordMember(name, prop.parameters)
        } else if (ts.isPropertyAssignment(prop)) {
          const name = propertyNameText(prop.name)
          if (!name) continue
          const init = unwrapExpression(prop.initializer)
          if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
            recordMember(name, init.parameters)
          } else {
            recordMember(name)
          }
        } else if (ts.isShorthandPropertyAssignment(prop)) {
          recordMember(prop.name.text)
        }
      }
    }
  }
  for (const stmt of ast.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name?.text === 'startTestApi' && stmt.body) {
      scanReturnObjectProps(stmt.body)
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.name.text === 'startTestApi' && decl.initializer) {
          const init = unwrapExpression(decl.initializer)
          if (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) {
            scanReturnObjectProps(init.body)
          }
        }
      }
    }
  }

  const helpers = [
    ...TRACKED_TEST_SERVER_HELPERS.filter((name) => foundSignatures.has(name)).map((name) => ({
      name,
      signature: foundSignatures.get(name)!,
    })),
    ...[...customSignatures.entries()].slice(0, 4).map(([name, signature]) => ({
      name,
      signature,
    })),
  ]
  return {
    entry: 'startTestApi()',
    helpers,
    ...(hasTestResponse
      ? { responseType: 'TestResponse<T>{status,ok,body,headers,text,setCookies}' }
      : {}),
    ...(isolatedTempSqlite ? { isolatedTempSqlite: true } : {}),
  }
}

const TRACKED_APP_TEST_HELPERS = new Set([
  'renderRoute',
  'renderApp',
  'waitForCondition',
  'createTestSession',
  'jsonResponse',
  'mockFetch',
  'cleanupMountedApps',
])

function extractAppTestHelperNames(source: string): string[] {
  if (!source.trim()) return []
  const ast = ts.createSourceFile('renderApp.tsx', source, ts.ScriptTarget.Latest, true)
  const names: string[] = []
  for (const stmt of ast.statements) {
    if (!hasExportKeyword(stmt)) continue
    if (
      ts.isFunctionDeclaration(stmt) &&
      stmt.name &&
      TRACKED_APP_TEST_HELPERS.has(stmt.name.text)
    ) {
      if (!names.includes(stmt.name.text)) names.push(stmt.name.text)
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && TRACKED_APP_TEST_HELPERS.has(decl.name.text)) {
          if (!names.includes(decl.name.text)) names.push(decl.name.text)
        }
      }
    }
  }
  return names
}

/**
 * Derive compact project contracts directly from source files present on disk
 * (edit points, DTO ownership, mounted route defaults, caller-visible errors,
 * auth callbacks, starter test helpers, and resource module calls). Omits any
 * seam not verified in source so customized or incomplete projects never get
 * fabricated facts.
 */
export async function readProjectSourceContracts(
  projectRoot: string,
  registry: Registry = getRawRegistry(),
  declarations?: readonly DeclaredPackage[],
): Promise<ProjectSourceContracts> {
  const packages = declarations ?? (await readDeclaredPackages(projectRoot))
  const hasApiSubdir = await pathIsDir(join(projectRoot, 'api', 'src'))
  const hasAppSubdir = await pathIsDir(join(projectRoot, 'app', 'src'))
  const isStaticNode =
    !hasApiSubdir &&
    !hasAppSubdir &&
    (await pathIsFile(join(projectRoot, 'src', 'site.ts'))) &&
    (await pathIsFile(join(projectRoot, 'src', 'build.ts')))
  const hasRootApi =
    !hasApiSubdir &&
    !isStaticNode &&
    ((await pathIsFile(join(projectRoot, 'src', 'server.ts'))) ||
      (await pathIsDir(join(projectRoot, 'src', 'handlers'))) ||
      (await pathIsFile(join(projectRoot, 'src', 'types', 'contracts.ts'))))
  const hasRootApp =
    !hasAppSubdir &&
    !isStaticNode &&
    !hasRootApi &&
    ((await pathIsFile(join(projectRoot, 'src', 'App.tsx'))) ||
      (await pathIsFile(join(projectRoot, 'src', 'App.vue'))) ||
      (await pathIsFile(join(projectRoot, 'src', 'App.svelte'))) ||
      (await pathIsFile(join(projectRoot, 'src', 'config.ts'))) ||
      (await pathIsDir(join(projectRoot, 'src', 'resources'))))

  const apiPrefix = hasApiSubdir ? 'api/' : hasRootApi ? '' : null
  const appPrefix = hasAppSubdir ? 'app/' : hasRootApp ? '' : null

  const editPoints: string[] = []
  const pushIfFile = async (rel: string): Promise<void> => {
    if (await pathIsFile(join(projectRoot, rel))) editPoints.push(rel)
  }
  if (isStaticNode) {
    for (const rel of [
      'src/site.ts',
      'src/content.ts',
      'src/render.ts',
      'src/site-hooks.ts',
      'src/build.ts',
    ]) {
      await pushIfFile(rel)
    }
  }
  if (apiPrefix !== null) {
    for (const rel of [
      `${apiPrefix}src/handlers/index.ts`,
      `${apiPrefix}src/types/contracts.ts`,
      `${apiPrefix}src/devSeed.ts`,
    ]) {
      await pushIfFile(rel)
    }
  }
  const appSharedDirs = new Set<string>()
  for (const pkg of packages) {
    const fw = registry.packages[pkg.name]?.framework
    const shared = fw && registry.appFrameworks?.[fw]?.sharedCodeDir
    if (shared) appSharedDirs.add(shared)
  }
  if (appPrefix !== null) {
    for (const rel of [
      `${appPrefix}src/App.tsx`,
      `${appPrefix}src/App.vue`,
      `${appPrefix}src/App.svelte`,
      `${appPrefix}src/pages/Home.tsx`,
      `${appPrefix}src/branding.ts`,
    ]) {
      await pushIfFile(rel)
    }
    const localeBases = [
      ...[...appSharedDirs].map((dir) => `${appPrefix}src/${dir}/locales`),
      `${appPrefix}src/locales`,
    ]
    for (const base of localeBases) {
      if (await pathIsFile(join(projectRoot, base, 'en', 'ui.ts'))) {
        editPoints.push(`${base}/en/ui.ts`)
        break
      }
      try {
        const dirs = (await readdir(join(projectRoot, base))).sort()
        let foundLocale = false
        for (const loc of dirs) {
          if (await pathIsFile(join(projectRoot, base, loc, 'ui.ts'))) {
            editPoints.push(`${base}/${loc}/ui.ts`)
            foundLocale = true
            break
          }
        }
        if (foundLocale) break
      } catch (_error) {
        // Locale directory absent.
      }
    }
  }

  let dtoOwnership: ProjectSourceContracts['dtoOwnership']
  let errorShapeFile: string | undefined
  let errorFields: string[] | undefined
  if (apiPrefix !== null) {
    const contractsRel = `${apiPrefix}src/types/contracts.ts`
    const contractsSrc = await readFileIfPresent(join(projectRoot, contractsRel))
    if (contractsSrc !== null && contractsSrc.trim()) {
      const parsedContracts = extractContractsExportsAndErrorFields(contractsSrc)
      if (parsedContracts.exports.length > 0) {
        let reexportedBy: string | undefined
        if (appPrefix !== null) {
          const apiDtsRel = `${appPrefix}src/types/api.d.ts`
          const apiDtsSrc = await readFileIfPresent(join(projectRoot, apiDtsRel))
          if (apiDtsSrc && apiDtsReexportsContracts(apiDtsSrc)) {
            reexportedBy = apiDtsRel
          }
        }
        dtoOwnership = {
          sourceFile: contractsRel,
          ...(reexportedBy ? { reexportedBy } : {}),
          exports: parsedContracts.exports,
        }
      }
      if (parsedContracts.errorFields) {
        errorShapeFile = contractsRel
        errorFields = parsedContracts.errorFields
      }
    }
  }

  const mountedRoutes: ProjectSourceContracts['mountedRoutes'] = []
  if (apiPrefix !== null) {
    const handlersRel = `${apiPrefix}src/handlers`
    const handlersAbs = join(projectRoot, handlersRel)
    let handlerFiles: string[]
    try {
      handlerFiles = (await readdir(handlersAbs)).filter((name) => name.endsWith('.ts')).sort()
    } catch (_error) {
      handlerFiles = []
    }
    if (handlerFiles.length > 0) {
      const indexSrc = await readFileIfPresent(join(handlersAbs, 'index.ts'))
      const mountPrefixes = indexSrc
        ? extractHandlerMountPrefixes(indexSrc)
        : new Map<string, string>()
      for (const file of handlerFiles) {
        if (file === 'index.ts') continue
        const src = await readFileIfPresent(join(handlersAbs, file))
        if (!src || !src.trim()) continue
        const fact = await extractMountedHandlerFact(
          `${handlersRel}/${file}`,
          src,
          mountPrefixes.get(file) ?? '',
          registry,
          apiPrefix
            ? [join(projectRoot, apiPrefix.replace(/\/$/, '')), projectRoot]
            : [projectRoot],
        )
        if (fact) mountedRoutes.push(fact)
      }
    }
  }

  let callerVisibleErrors: ProjectSourceContracts['callerVisibleErrors']
  if (apiPrefix !== null) {
    const serverRel = `${apiPrefix}src/server.ts`
    const serverSrc = await readFileIfPresent(join(projectRoot, serverRel))
    const statuses = serverSrc ? extractServerErrorStatuses(serverSrc) : []
    if ((errorFields && errorFields.length > 0) || statuses.length > 0) {
      callerVisibleErrors = {
        ...(errorShapeFile ? { shapeFile: errorShapeFile } : {}),
        ...(errorFields ? { fields: errorFields } : {}),
        statuses,
        ...(statuses.length > 0 ? { sourceFile: serverRel } : {}),
      }
    }
  }

  let authCallbacks: ProjectSourceContracts['authCallbacks']
  if (appPrefix !== null) {
    const sourceRoots = ['src', ...[...appSharedDirs].map((dir) => `src/${dir}`)]
    const bondFiles: string[] = []
    const callbacks: string[] = []
    let configFile: string | undefined
    let configOptions: Record<string, string> = {}
    for (const srcRoot of sourceRoots) {
      const bondsRel = `${appPrefix}${srcRoot}/bonds`
      let files: string[]
      try {
        files = (await readdir(join(projectRoot, bondsRel)))
          .filter((name) => /\.tsx?$/.test(name))
          .sort()
      } catch (_error) {
        files = []
      }
      for (const file of files) {
        const rel = `${bondsRel}/${file}`
        const src = await readFileIfPresent(join(projectRoot, rel))
        if (!src) continue
        const found = extractAuthBondCallbacks(src)
        if (found.length > 0) {
          bondFiles.push(rel)
          for (const cb of found) {
            if (!callbacks.includes(cb)) callbacks.push(cb)
          }
        }
      }
      if (!configFile) {
        const cfgRel = `${appPrefix}${srcRoot}/config.ts`
        const cfgSrc = await readFileIfPresent(join(projectRoot, cfgRel))
        if (cfgSrc) {
          const parsedOpts = extractAuthConfigOptions(cfgSrc)
          if (Object.keys(parsedOpts).length > 0) {
            configFile = cfgRel
            configOptions = parsedOpts
          }
        }
      }
    }
    const userMenuSrc = await readFileIfPresent(
      join(projectRoot, `${appPrefix}src/components/UserMenu.tsx`),
    )
    const userMenuOmitsAuthPaths = Boolean(
      userMenuSrc &&
      /\b(?:isAuthPath|AUTH_PATHS)\b/.test(userMenuSrc) &&
      /\breturn\s+null\b/.test(userMenuSrc),
    )
    const userMenuControls: 'direct-logout' | 'drawer' | undefined = userMenuSrc
      ? /\bMoleculeUserMenu\b|\bSettingsPanel\b|data-mol-id\s*=\s*['"]user-menu['"]/.test(
          userMenuSrc,
        )
        ? 'drawer'
        : /data-mol-id\s*=\s*['"]log-out['"]|\blogout\b/.test(userMenuSrc)
          ? 'direct-logout'
          : undefined
      : undefined
    const appTsxSrc = await readFileIfPresent(join(projectRoot, `${appPrefix}src/App.tsx`))
    const authGuardSrc = await readFileIfPresent(
      join(projectRoot, `${appPrefix}src/components/AuthGuard.tsx`),
    )
    const loginSrc = await readFileIfPresent(join(projectRoot, `${appPrefix}src/pages/Login.tsx`))
    const signupSrc = await readFileIfPresent(join(projectRoot, `${appPrefix}src/pages/Signup.tsx`))
    const declaresRouteAccess = Boolean(
      appTsxSrc &&
      (/\baccess\s*:\s*['"](?:public|private)['"]/.test(appTsxSrc) ||
        (/\bAppRoute\b/.test(appTsxSrc) &&
          authGuardSrc &&
          /\baccess\s*:\s*['"]public['"]\s*\|\s*['"]private['"]/.test(authGuardSrc))),
    )
    const hasAuthGuard = Boolean(
      (authGuardSrc && /\bAuthGuard\b/.test(authGuardSrc)) ||
      (appTsxSrc && /\bAuthGuard\b/.test(appTsxSrc)),
    )
    const hasAwaitSession = Boolean(appTsxSrc && /\bawaitSession\b/.test(appTsxSrc))
    const authPagesReturnToFrom = Boolean(
      loginSrc &&
      signupSrc &&
      /\bgetSafeRedirectFrom\b|\blocation\.state\b/.test(loginSrc) &&
      /\bgetSafeRedirectFrom\b|\blocation\.state\b/.test(signupSrc),
    )
    if (
      callbacks.length > 0 ||
      Object.keys(configOptions).length > 0 ||
      userMenuOmitsAuthPaths ||
      userMenuControls ||
      declaresRouteAccess ||
      hasAuthGuard ||
      hasAwaitSession ||
      authPagesReturnToFrom
    ) {
      authCallbacks = {
        bondFiles,
        callbacks,
        ...(configFile ? { configFile } : {}),
        configOptions,
        ...(userMenuOmitsAuthPaths ? { userMenuOmitsAuthPaths: true } : {}),
        ...(userMenuControls ? { userMenuControls } : {}),
        ...(declaresRouteAccess ? { declaresRouteAccess: true } : {}),
        ...(hasAuthGuard ? { hasAuthGuard: true } : {}),
        ...(hasAwaitSession ? { hasAwaitSession: true } : {}),
        ...(authPagesReturnToFrom ? { authPagesReturnToFrom: true } : {}),
      }
    }
  }

  let runtimeUrls: string | undefined
  if (apiPrefix !== null && appPrefix !== null) {
    const appCfgSrc = await readFileIfPresent(join(projectRoot, `${appPrefix}src/config.ts`))
    const hasViteApiUrl = Boolean(appCfgSrc && /VITE_API_URL/.test(appCfgSrc))
    runtimeUrls = hasViteApiUrl ? ':3000/:4000,/api(VITE_API_URL+/api)' : ':3000/:4000,/api'
  }

  let apiTestHelpers: ProjectSourceContracts['apiTestHelpers']
  if (apiPrefix !== null) {
    const testServerRel = `${apiPrefix}src/test-utils/testServer.ts`
    const testServerSrc = await readFileIfPresent(join(projectRoot, testServerRel))
    if (testServerSrc) {
      const parsed = extractApiTestServerHelpers(testServerSrc)
      if (parsed) {
        apiTestHelpers = {
          file: testServerRel,
          entry: parsed.entry,
          helpers: parsed.helpers,
          ...(parsed.responseType ? { responseType: parsed.responseType } : {}),
          ...(parsed.isolatedTempSqlite ? { isolatedTempSqlite: true } : {}),
        }
      }
    }
  }

  let appTestHelpers: ProjectSourceContracts['appTestHelpers']
  if (appPrefix !== null) {
    for (const rel of [
      `${appPrefix}src/test-utils/renderApp.tsx`,
      `${appPrefix}src/test-utils/renderApp.ts`,
    ]) {
      const src = await readFileIfPresent(join(projectRoot, rel))
      if (!src) continue
      const helpers = extractAppTestHelperNames(src)
      if (helpers.length > 0) {
        const autoSetupProviders = /\bensureProviders\s*\(|\bsetupProviders\s*\(/.test(src)
        const autoClearQueryCache = /\bclearQueryCache\s*\(/.test(src)
        const routedRenderContract =
          helpers.includes('renderRoute') &&
          autoSetupProviders &&
          autoClearQueryCache &&
          /\bsession\??\s*:/.test(src) &&
          /\bfetch\??\s*:/.test(src) &&
          /\bunmount\b/.test(src) &&
          /<App\b|\bMemoryRouter\b/.test(src)
        appTestHelpers = {
          file: rel,
          helpers,
          ...(autoSetupProviders ? { autoSetupProviders: true } : {}),
          ...(autoClearQueryCache ? { autoClearQueryCache: true } : {}),
          ...(routedRenderContract ? { routedRenderContract: true } : {}),
        }
        break
      }
    }
  }

  const resourceModuleCalls: Array<{ path: string; names: string[] }> = []
  if (appPrefix !== null) {
    const resDirRel = `${appPrefix}src/resources`
    let files: string[]
    try {
      files = (await readdir(join(projectRoot, resDirRel)))
        .filter((name) => /\.[cm]?tsx?$/.test(name) && !name.startsWith('_'))
        .sort()
    } catch (_error) {
      files = []
    }
    for (const file of files) {
      const src = await readFileIfPresent(join(projectRoot, resDirRel, file))
      if (!src) continue
      const names = resourceModuleCallsFromSource(file, src)
      if (names.length > 0) resourceModuleCalls.push({ path: `${resDirRel}/${file}`, names })
    }
  }

  return {
    editPoints,
    ...(dtoOwnership ? { dtoOwnership } : {}),
    mountedRoutes,
    ...(callerVisibleErrors ? { callerVisibleErrors } : {}),
    ...(authCallbacks ? { authCallbacks } : {}),
    ...(runtimeUrls ? { runtimeUrls } : {}),
    ...(apiTestHelpers ? { apiTestHelpers } : {}),
    ...(appTestHelpers ? { appTestHelpers } : {}),
    resourceModuleCalls,
  }
}

/**
 * Render source-derived project contracts into a compact Markdown section for
 * `declared-capabilities.md`. Returns an empty string when no source facts exist.
 */
export function renderProjectSourceContracts(
  contracts: ProjectSourceContracts,
  coveredResourcePaths: ReadonlySet<string> = new Set(),
): string {
  const bullets: string[] = []
  if (contracts.editPoints.length > 0) {
    bullets.push(
      `- Edit: ${contracts.editPoints
        .slice(0, 4)
        .map((p) => `\`${p}\``)
        .join(', ')}.`,
    )
  }
  if (contracts.dtoOwnership) {
    const { sourceFile, reexportedBy, exports } = contracts.dtoOwnership
    const shown = exports.slice(0, 4).map((name) => `\`${name}\``)
    const suffix = exports.length > 4 ? `, +${exports.length - 4}` : ''
    const owner = reexportedBy ? `\`${sourceFile}\` -> \`${reexportedBy}\`` : `\`${sourceFile}\``
    bullets.push(`- DTOs: ${owner} (${shown.join(', ')}${suffix}).`)
  }
  if (contracts.mountedRoutes.length > 0) {
    const routeSummaries = contracts.mountedRoutes.slice(0, 2).map((item) => {
      const detail: string[] = []
      if (item.factory) detail.push(`\`${item.factory}\``)
      if (item.options && Object.keys(item.options).length > 0) {
        const pairs = Object.entries(item.options)
          .slice(0, 2)
          .map(([k, v]) => `${k}:${v}`)
          .join(',')
        detail.push(`opts(${pairs})`)
      }
      if (item.defaults && item.defaults.length > 0) {
        detail.push(`defaults(${item.defaults.slice(0, 2).join(',')})`)
      }
      if (item.routes.length > 0) {
        const listed = item.routes.slice(0, 2).join(', ')
        const extra = item.routes.length > 2 ? `, +${item.routes.length - 2}` : ''
        detail.push(`${listed}${extra}`)
      }
      return `\`${item.file}\` (${detail.join('; ')})`
    })
    bullets.push(`- Routes: ${routeSummaries.join('; ')}.`)
  }
  if (contracts.callerVisibleErrors) {
    const parts: string[] = []
    if (contracts.callerVisibleErrors.fields?.length) {
      parts.push(
        `\`{ ${contracts.callerVisibleErrors.fields.join(', ')} }\` (\`${contracts.callerVisibleErrors.shapeFile}\`)`,
      )
    }
    if (contracts.callerVisibleErrors.statuses.length > 0) {
      parts.push(`statuses \`${contracts.callerVisibleErrors.statuses.join('/')}\``)
    }
    if (parts.length > 0) bullets.push(`- Errors: ${parts.join('; ')}.`)
  }
  if (contracts.authCallbacks) {
    const parts: string[] = []
    if (contracts.authCallbacks.callbacks.length > 0) {
      const bondLabel = contracts.authCallbacks.bondFiles
        .slice(0, 2)
        .map((f) => `\`${f}\``)
        .join(', ')
      parts.push(`${bondLabel} (${contracts.authCallbacks.callbacks.slice(0, 4).join(', ')})`)
    }
    const cfgEntries = Object.entries(contracts.authCallbacks.configOptions)
    if (cfgEntries.length > 0 && contracts.authCallbacks.configFile) {
      const summary = cfgEntries
        .slice(0, 3)
        .map(([k, v]) => `${k}:${v}`)
        .join(', ')
      parts.push(`\`${contracts.authCallbacks.configFile}\` (${summary})`)
    }
    if (contracts.authCallbacks.userMenuOmitsAuthPaths) {
      parts.push('UserMenu:null on auth')
    }
    if (contracts.authCallbacks.userMenuControls === 'direct-logout') {
      parts.push('UserMenu authed:direct button[data-mol-id="log-out"] (no dropdown)')
    } else if (contracts.authCallbacks.userMenuControls === 'drawer') {
      parts.push('UserMenu authed:drawer button[data-mol-id="user-menu"]')
    }
    const authScaffoldSentences: string[] = []
    if (contracts.authCallbacks.declaresRouteAccess) {
      authScaffoldSentences.push('Declare route `access` in `App.tsx`.')
    }
    if (contracts.authCallbacks.hasAuthGuard && contracts.authCallbacks.hasAwaitSession) {
      authScaffoldSentences.push('Keep `AuthGuard` and `awaitSession`.')
    } else if (contracts.authCallbacks.hasAuthGuard) {
      authScaffoldSentences.push('Keep `AuthGuard`.')
    } else if (contracts.authCallbacks.hasAwaitSession) {
      authScaffoldSentences.push('Keep `awaitSession`.')
    }
    if (contracts.authCallbacks.authPagesReturnToFrom) {
      authScaffoldSentences.push('Login and Signup return to safe `location.state.from` or `/`.')
    }
    const authParts = parts.length > 0 ? `${parts.join('; ')}.` : ''
    const authScaffoldLine = authScaffoldSentences.join(' ')
    const combinedAuth = [authParts, authScaffoldLine].filter(Boolean).join(' ')
    if (combinedAuth) bullets.push(`- Auth: ${combinedAuth}`)
  }
  if (contracts.runtimeUrls) {
    bullets.push(`- URLs: ${contracts.runtimeUrls}.`)
  }
  if (contracts.apiTestHelpers) {
    const helperNames = new Set(contracts.apiTestHelpers.helpers.map((h) => h.name))
    const hasStandardScaffoldApiHelpers =
      Boolean(contracts.apiTestHelpers.isolatedTempSqlite) &&
      helperNames.has('client') &&
      helperNames.has('signupUser') &&
      helperNames.has('restart') &&
      helperNames.has('resetRateLimits') &&
      helperNames.has('cleanup')
    if (hasStandardScaffoldApiHelpers) {
      bullets.push(
        `- API tests (\`${contracts.apiTestHelpers.file}\`): \`await startTestApi()\` provides isolated temporary SQLite, \`client()\`, \`signupUser({ email, password })\`, \`restart()\`, \`resetRateLimits()\` and \`cleanup()\`.`,
      )
    } else {
      const helperList =
        contracts.apiTestHelpers.helpers.length > 0
          ? ` -> ${contracts.apiTestHelpers.helpers.map((h) => `\`${h.signature}\``).join(', ')}`
          : ''
      bullets.push(
        `- API tests (\`${contracts.apiTestHelpers.file}\`): \`${contracts.apiTestHelpers.entry}\`${helperList}.`,
      )
    }
  }
  if (contracts.appTestHelpers) {
    if (contracts.appTestHelpers.routedRenderContract) {
      bullets.push(
        `- UI tests (\`${contracts.appTestHelpers.file}\`): \`await renderRoute(path, { session, fetch })\` mounts the routed app, initializes providers and clears query state. Await \`unmount()\` for cleanup.`,
      )
    } else {
      const autoNotes: string[] = []
      if (contracts.appTestHelpers.autoSetupProviders) autoNotes.push('auto setupProviders')
      if (contracts.appTestHelpers.autoClearQueryCache) autoNotes.push('auto clearQueryCache')
      const autoSuffix = autoNotes.length > 0 ? ` (${autoNotes.join(', ')})` : ''
      bullets.push(
        `- UI tests (\`${contracts.appTestHelpers.file}\`): ${contracts.appTestHelpers.helpers
          .slice(0, 4)
          .map((h) => `\`${h}\``)
          .join(', ')}${autoSuffix}.`,
      )
    }
  }
  const uncoveredResources = contracts.resourceModuleCalls.filter(
    (mod) => !coveredResourcePaths.has(mod.path),
  )
  if (uncoveredResources.length > 0) {
    const formatted = uncoveredResources.slice(0, 3).map((mod) => {
      const shown = mod.names.slice(0, 3).map((n) => `\`${n}\``)
      const extra = mod.names.length > 3 ? `, +${mod.names.length - 3}` : ''
      return `\`${mod.path}\` (${shown.join(', ')}${extra})`
    })
    bullets.push(`- Resources: ${formatted.join('; ')}.`)
  }
  if (bullets.length === 0) return ''
  return stripEmDashes(['## Project contracts', '', ...bullets].join('\n'))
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
  const coveredResources = new Set(entries.flatMap((entry) => entry.resourceModules ?? []))
  const sourceContractsSection =
    packages.length > 0
      ? renderProjectSourceContracts(
          await readProjectSourceContracts(projectRoot, registry, packages),
          coveredResources,
        )
      : ''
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
  const joinSections = (
    mapText: string,
    contractsText: string,
    installedText: string,
    resourcesText: string,
  ): string => [mapText, contractsText, installedText, resourcesText].filter(Boolean).join('\n\n')

  let rendered = joinSections(map, sourceContractsSection, installedSummary, resourceGuide)
  if (Buffer.byteLength(rendered, 'utf8') <= CAPABILITY_MAP_MAX_BYTES) return rendered

  // Under large package counts, compact headings to single-line entries and shed redundant
  // `Project contracts` before ever dropping guided package `read_package_doc` lookups, wired
  // bond paths, config exports, or unresolved unbonded cores within the 2.5 KB index target.
  const tiers: Array<{ opts: RenderCapabilityMapOptions; includeContracts: boolean }> = [
    { opts: { maxLookupSymbols: 4 }, includeContracts: true },
    { opts: { maxLookupSymbols: 4, singleLineEntries: true }, includeContracts: true },
    { opts: { maxLookupSymbols: 4, singleLineEntries: true }, includeContracts: false },
    { opts: { maxLookupSymbols: 3, singleLineEntries: true }, includeContracts: false },
    { opts: { maxLookupSymbols: 2, singleLineEntries: true }, includeContracts: false },
    {
      opts: { maxLookupSymbols: 2, singleLineEntries: true, omitUnwiredLookup: true },
      includeContracts: false,
    },
    {
      opts: { maxLookupSymbols: 1, singleLineEntries: true, omitUnwiredLookup: true },
      includeContracts: false,
    },
  ]
  for (const tier of tiers) {
    const tighterMap = renderCapabilityMap(entries, tier.opts)
    rendered = joinSections(
      tighterMap,
      tier.includeContracts ? sourceContractsSection : '',
      installedSummary,
      resourceGuide,
    )
    if (Buffer.byteLength(rendered, 'utf8') <= CAPABILITY_MAP_MAX_BYTES) return rendered
  }
  return rendered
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
  const section = `${CAPABILITY_MAP_MARKER}\n\nIndex: [declared-capabilities.md](${path}) (bonds/config; APIs: \`read_package_doc\` / \`${CLI_COMMAND} docs\`).`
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
