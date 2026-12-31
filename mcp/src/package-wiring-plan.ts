// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/package-wiring-plan.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

/**
 * Canonical package wiring planner shared by CLI (`mlcl docs`), MCP (`read_package_doc`),
 * and the contract resolver (`package-contract-resolver.ts`).
 *
 * Pure module (zero filesystem or compiler runtime dependencies) so it mirrors cleanly into
 * standalone `molecule-mcp` via `scripts/generate-mcp-package-docs.mjs`.
 *
 * Hard invariant: NEVER fabricate an import name or setter that is not present in the
 * package's or core interface's declared exports (unless `*` is explicitly listed).
 * When exports cannot prove a valid wiring snippet, return `kind: 'unresolved'` with
 * `imports: []` and no executable snippet.
 *
 * @module
 */

import type { PackageWiringInfo } from './package-contract.js'

/** Minimal registry metadata shape required to plan package wiring. */
export interface WiringRegistryEntry {
  implements?: string
  type?: string
  category?: string
  stack?: string
  bondWiring?: {
    type: 'singleton' | 'named' | 'none'
    bondCategory: string
    nameExport?: string
    providerExports?: readonly string[]
  }
  bondSetter?: string
  providerExportName?: string
  exports?: readonly string[]
  secrets?: ReadonlyArray<{ name?: string; required?: boolean }>
  quickStart?: string
  /** Runtime dependencies recorded in registry metadata (used to compute `@molecule/*` install closures). */
  runtimeDependencies?: readonly string[]
  /** Required `@molecule/*` peer packages recorded in registry metadata. */
  moleculePeers?: readonly string[]
  /** Default provider package for a core interface, if any. */
  defaultProvider?: string
}

/** Classification of how a package wires into its core interface or app. */
export type WiringPlanKind =
  | 'direct'
  | 'named_bond'
  | 'single_setter'
  | 'multi_setter'
  | 'self_register'
  | 'factory'
  | 'framework_binding'
  | 'unresolved'

/** Verified import statement entry required by a wiring snippet. */
export interface WiringImportSpec {
  from: string
  names: string[]
}

/** Typed wiring plan for one package. */
export interface WiringPlan {
  kind: WiringPlanKind
  packageName: string
  implements?: string
  bondPackage?: string
  bondCategory?: string
  imports: WiringImportSpec[]
  /** Individual wiring call statements (e.g. `setNativeProvider('apn', provider)`). */
  calls?: string[]
  /** True when a factory call still requires an abstract runtime `options` placeholder. */
  requiresRuntimeOptions?: boolean
  /** Single-line executable wiring snippet (present ONLY when every import is verified). */
  snippet?: string
  /** Concise non-executable explanation (used for direct, framework_binding, factory, or unresolved). */
  note?: string
  /** Environment variables declared on this package. */
  envVars: Array<{ name: string; required: boolean }>
  /**
   * Transitive `@molecule/*` runtime install closure required so clean installs never hit
   * `ERR_MODULE_NOT_FOUND` on transitive `@molecule/*` runtime or peer dependencies.
   */
  installClosure: string[]
  /** Machine-readable reason when `kind === 'unresolved'`. */
  unresolvedReason?: string
}

function normalizeMoleculePackageName(specifier: string): string | undefined {
  const trimmed = specifier.trim()
  if (!trimmed.startsWith('@molecule/')) return undefined
  const parts = trimmed.split('/')
  return parts.length >= 2 && parts[1] ? `${parts[0]}/${parts[1]}` : undefined
}

/**
 * Compute the deterministic, cycle-safe transitive `@molecule/*` runtime install closure for a
 * package from registry metadata: includes the package itself, its `implements` core, any
 * `@molecule/*` modules imported by wiring snippets, all declared `@molecule/*` entries in
 * `runtimeDependencies` and `moleculePeers`, and any transitive `@molecule/*` dependencies
 * reachable via `coreEntry` or `registry`.
 */
export function resolveMoleculeInstallClosure(
  pkgName: string,
  entry: WiringRegistryEntry | undefined,
  options?: {
    coreEntry?: WiringRegistryEntry
    registry?: Readonly<Record<string, WiringRegistryEntry | undefined>>
    extraPackages?: readonly string[]
  },
): string[] {
  const rootName = normalizeMoleculePackageName(pkgName) ?? pkgName.trim()
  if (!rootName) return []
  const visited = new Set<string>([rootName])
  const queue: string[] = [rootName]
  const transitive: string[] = []

  const enqueue = (raw: string | undefined): void => {
    if (!raw) return
    const norm = normalizeMoleculePackageName(raw)
    if (!norm || visited.has(norm)) return
    visited.add(norm)
    transitive.push(norm)
    queue.push(norm)
  }

  for (const extra of options?.extraPackages ?? []) {
    enqueue(extra)
  }

  while (queue.length > 0) {
    const cur = queue.shift()!
    const meta =
      cur === rootName
        ? entry
        : cur === entry?.implements && options?.coreEntry
          ? options.coreEntry
          : options?.registry?.[cur]
    if (!meta) continue
    enqueue(meta.implements)
    if (Array.isArray(meta.runtimeDependencies)) {
      for (const dep of meta.runtimeDependencies) {
        if (typeof dep === 'string') enqueue(dep)
      }
    }
    if (Array.isArray(meta.moleculePeers)) {
      for (const peer of meta.moleculePeers) {
        if (typeof peer === 'string') enqueue(peer)
      }
    }
  }

  transitive.sort((a, b) => a.localeCompare(b))
  return [rootName, ...transitive]
}

function toPascalCase(str: string): string {
  return str
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
}

function hasDeclaredExport(exportsList: readonly string[], name: string): boolean {
  return exportsList.includes(name) || exportsList.includes('*')
}

function hasExactExport(exportsList: readonly string[], name: string): boolean {
  return exportsList.includes(name)
}

function derivedExportNameForSetter(setter: string): string {
  const concept = setter.replace(/^(set|register)/, '')
  return concept.length > 0 ? concept.charAt(0).toLowerCase() + concept.slice(1) : ''
}

function extractEnvVars(
  secrets?: ReadonlyArray<{ name?: string; required?: boolean }>,
): Array<{ name: string; required: boolean }> {
  if (!secrets || secrets.length === 0) return []
  return secrets
    .filter(
      (s): s is { name: string; required?: boolean } =>
        typeof s.name === 'string' && s.name.trim().length > 0,
    )
    .map((s) => ({ name: s.name.trim(), required: s.required !== false }))
}

function coreShortName(coreName: string): string {
  return coreName.replace(/^@molecule\//, '').replace(/^(api|app)-/, '')
}

function findFactoryExport(
  pkgExports: readonly string[],
  preferredSetter?: string,
): string | undefined {
  const factories = pkgExports.filter((sym) => /^create[A-Z]/.test(sym))
  if (factories.length === 0) return undefined

  if (preferredSetter) {
    const concept = preferredSetter.replace(/^(set|register)/, '')
    if (concept) {
      const exact = `create${concept}`
      if (hasExactExport(pkgExports, exact)) return exact
      const suffixMatches = factories.filter(
        (sym) => sym.endsWith(concept) && sym.length > exact.length,
      )
      if (suffixMatches.length === 1) return suffixMatches[0]
      if (suffixMatches.length > 1) {
        const dbMatch = suffixMatches.find((sym) => sym === `createDatabase${concept}`)
        return dbMatch
      }
      // For a specific non-`setProvider` setter (e.g. `setPool` or `setStore`), NEVER blindly fall
      // back to generic `createProvider` when multiple factories exist: `createProvider` may return
      // a different interface (for instance `DataStore` instead of `DatabasePool`).
      if (concept !== 'Provider') {
        if (factories.length === 1 && factories[0] === 'createProvider') return 'createProvider'
        return undefined
      }
    }
  }

  if (hasExactExport(pkgExports, 'createProvider')) return 'createProvider'
  const typedFactories = factories.filter((sym) =>
    /^create[A-Z].*(?:Provider|Pool|Client|Classifier|Sink|Transport|Router)$/.test(sym),
  )
  if (typedFactories.length === 1) return typedFactories[0]
  if (factories.length === 1) return factories[0]
  return undefined
}

/** Strip line and block comments from TypeScript example code without altering string literals. */
function stripJsComments(code: string): string {
  let out = ''
  let quote: "'" | '"' | '`' | null = null
  let inLineComment = false
  let inBlockComment = false
  for (let i = 0; i < code.length; i++) {
    const ch = code[i]!
    const next = code[i + 1]
    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false
        out += '\n'
      }
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false
        i++
      } else if (ch === '\n') {
        out += '\n'
      }
      continue
    }
    if (quote) {
      out += ch
      if (ch === '\\' && next !== undefined) {
        out += next
        i++
      } else if (ch === quote) {
        quote = null
      }
      continue
    }
    if (ch === '/' && next === '/') {
      inLineComment = true
      i++
      continue
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true
      i++
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    }
    out += ch
  }
  return out
}

function parseImportSpecifiers(specList: string): Array<{ imported: string; local: string }> {
  const result: Array<{ imported: string; local: string }> = []
  for (const rawItem of specList.split(',')) {
    const item = rawItem.trim()
    if (!item || /^type\s+/.test(item)) continue
    const asMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(item)
    if (asMatch) {
      result.push({ imported: asMatch[1]!, local: asMatch[2]! })
    } else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(item)) {
      result.push({ imported: item, local: item })
    }
  }
  return result
}

/** Verified wiring extracted from a package's own Quick Start or `@example` code. */
export interface ExtractedExampleWiring {
  kind: 'factory' | 'single_setter' | 'multi_setter'
  imports: WiringImportSpec[]
  calls: string[]
  snippet: string
  requiresRuntimeOptions: boolean
  hasKeyedCall: boolean
  note?: string
}

/** Extract the raw text inside balanced parentheses starting at `openParenIdx` (which must be `'('`). */
function extractBalancedParenContent(code: string, openParenIdx: number): string | undefined {
  if (code[openParenIdx] !== '(') return undefined
  let depth = 0
  let quote: "'" | '"' | '`' | null = null
  for (let i = openParenIdx; i < code.length; i++) {
    const ch = code[i]!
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
    if (ch === '(') depth++
    else if (ch === ')') {
      depth--
      if (depth === 0) return code.slice(openParenIdx + 1, i)
    }
  }
  return undefined
}

const WIRING_ARG_KEYWORDS = new Set([
  'true',
  'false',
  'null',
  'undefined',
  'as',
  'const',
  'string',
  'number',
  'boolean',
])

/**
 * Determine whether a factory argument list extracted from Quick Start / `@example` is
 * 100% self-contained (zero undeclared local variables) and concise enough to preserve verbatim
 * (e.g. `""`, `{ platform: 'apn' }`, `{ secret: process.env.JWT_SECRET!, expiresInSeconds: 60 * 60 * 24 * 7 }`).
 */
function normalizeFactoryArgs(
  rawArgs: string | undefined,
  options: { isKeyedCall?: boolean } = {},
): {
  argsText: string
  requiresRuntimeOptions: boolean
} {
  if (rawArgs === undefined) return { argsText: 'options', requiresRuntimeOptions: true }
  const collapsed = rawArgs
    .replace(/\s+/g, ' ')
    .replace(/,\s*([}\]])/g, ' $1')
    .replace(/\{\s+/g, '{ ')
    .replace(/\s+\}/g, ' }')
    .trim()
  if (collapsed === '') return { argsText: '', requiresRuntimeOptions: false }
  if (collapsed.length > 96) return { argsText: 'options', requiresRuntimeOptions: true }

  // Strip string literals and known env accessors (`process.env.FOO`, `import.meta.env.FOO`),
  // then verify no undeclared free identifiers remain outside object-literal property keys.
  const withoutStrings = collapsed
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/`(?:\\.|[^`\\])*`/g, '``')
  if (withoutStrings.includes('=>') || withoutStrings.includes('function')) {
    return { argsText: 'options', requiresRuntimeOptions: true }
  }
  const hasEnvAccessor = /\b(?:process|import\.meta)\.env\b/.test(withoutStrings)
  // Non-keyed 1-arg calls carrying pure hardcoded demo literals (e.g. `{ namespace: 'myapp' }`,
  // `{ url: 'https://api.molecule.dev/...' }`) are illustrative example data, not production
  // runtime defaults: require explicit options rather than baking demo literals into user apps.
  // Keyed 2-arg calls (e.g. `setNativeProvider('apn', createProvider({ platform: 'apn' }))`)
  // and env-backed calls (`{ secret: process.env.JWT_SECRET! }`) preserve their arguments.
  if (!options.isKeyedCall && !hasEnvAccessor) {
    return { argsText: 'options', requiresRuntimeOptions: true }
  }
  const withoutEnv = withoutStrings
    .replace(/\bprocess\.env\.[A-Za-z_$][A-Za-z0-9_$]*\b/g, '""')
    .replace(/\bimport\.meta\.env\.[A-Za-z_$][A-Za-z0-9_$]*\b/g, '""')
    .replace(/\bprocess\.env\b/g, '{}')
    .replace(/\bimport\.meta\.env\b/g, '{}')
  // Remove object property keys (`foo:` or `foo?:`) while preserving value expressions after `:`.
  const withoutPropKeys = withoutEnv.replace(/(^|[{,\s])([A-Za-z_$][A-Za-z0-9_$]*)\s*:/g, '$1:')
  const identRe = /\b([A-Za-z_$][A-Za-z0-9_$]*)\b/g
  let im: RegExpExecArray | null
  while ((im = identRe.exec(withoutPropKeys)) !== null) {
    const token = im[1]!
    if (!WIRING_ARG_KEYWORDS.has(token)) {
      return { argsText: 'options', requiresRuntimeOptions: true }
    }
  }
  return { argsText: collapsed, requiresRuntimeOptions: false }
}

/**
 * Extract an explicit, verified wiring call from a package's Quick Start or `@example` snippet.
 * Supports core root imports (`@molecule/api-database`), core subpath imports
 * (`@molecule/api-jwt/session.js`), 1-arg and 2-arg keyed setters (`setNativeProvider('apn', provider)`),
 * direct factory calls (`setNativeProvider('apn', createProvider({ platform: 'apn' }))`),
 * variable-bound factories (`const p = createProvider(...); setProvider(p)`), and singleton calls
 * (`setPool(pool); setStore(store)`).
 *
 * Preserves self-contained factory arguments (like `{ platform: 'apn' }` or `()`) verbatim so
 * emitted wiring compiles standalone with zero undeclared `options` and preserves discriminating
 * configuration. Deduplicates calls by `(from, setter, keyLiteral)` slot so Quick Starts showing
 * both default and custom-config examples never emit duplicate calls to the same setter slot.
 *
 * Every emitted symbol MUST be verified against `pkgExports` and `coreExportsLookup(specifier)`.
 */
export function extractVerifiedExampleWiring(
  pkgName: string,
  coreName: string,
  exampleCode: string | undefined,
  pkgExports: readonly string[],
  coreExportsLookup: (specifier: string) => readonly string[] | undefined,
): ExtractedExampleWiring | undefined {
  if (!exampleCode || !exampleCode.trim()) return undefined
  const clean = stripJsComments(exampleCode)

  const coreSetters = new Map<string, { imported: string; from: string }>()
  const pkgValues = new Map<string, { imported: string; isFactory: boolean }>()

  const importRe = /import\s+(?!type\b)\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g
  let match: RegExpExecArray | null
  while ((match = importRe.exec(clean)) !== null) {
    const from = match[2]!
    const specs = parseImportSpecifiers(match[1]!)
    if (from === coreName || from.startsWith(`${coreName}/`)) {
      for (const spec of specs) {
        if (/^(?:set|register)[A-Z]/.test(spec.imported)) {
          coreSetters.set(spec.local, { imported: spec.imported, from })
        }
      }
    } else if (from === pkgName) {
      for (const spec of specs) {
        if (isValueInstanceName(spec.imported) && hasDeclaredExport(pkgExports, spec.imported)) {
          pkgValues.set(spec.local, {
            imported: spec.imported,
            isFactory: /^create[A-Z]/.test(spec.imported),
          })
        }
      }
    }
  }

  if (coreSetters.size === 0 || pkgValues.size === 0) return undefined

  // Track simple `const x = createProvider(...)` assignments along with their raw arguments
  // so `setProvider(x)` / `setNativeProvider('apn', x)` normalize using the call's keyed context.
  const factoryVars = new Map<string, { pkgExport: string; rawArgs: string | undefined }>()
  const varAssignRe =
    /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:await\s+)?([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g
  while ((match = varAssignRe.exec(clean)) !== null) {
    const varName = match[1]!
    const callee = match[2]!
    const pkgVal = pkgValues.get(callee)
    if (pkgVal?.isFactory) {
      const openIdx = match.index + match[0].length - 1
      const rawArgs = extractBalancedParenContent(clean, openIdx)
      factoryVars.set(varName, {
        pkgExport: pkgVal.imported,
        rawArgs,
      })
    }
  }

  type MatchedPair = {
    from: string
    setter: string
    keyLiteral?: string
    pkgExport: string
    isFactory: boolean
    argsText?: string
    requiresRuntimeOptions: boolean
  }
  const matchedPairs: MatchedPair[] = []
  const slotToIndex = new Map<string, number>()

  // Match both 1-arg calls (`setProvider(provider)`, `setAsyncProvider(createProvider(...))`)
  // and 2-arg keyed calls (`setNativeProvider('apn', apnsProvider)`, `setNativeProvider('apn', createProvider({ platform: 'apn' }))`).
  const callRe =
    /\b([A-Za-z_$][A-Za-z0-9_$]*)\s*\(\s*(?:(['"][^'"]+['"])\s*,\s*)?([A-Za-z_$][A-Za-z0-9_$]*)\s*(\(|\))/g
  while ((match = callRe.exec(clean)) !== null) {
    const setterLocal = match[1]!
    const keyLiteral = match[2]
    const argIdent = match[3]!
    const afterArg = match[4]!
    const setterInfo = coreSetters.get(setterLocal)
    if (!setterInfo) continue

    const targetCoreExports = coreExportsLookup(setterInfo.from)
    if (!targetCoreExports || !hasDeclaredExport(targetCoreExports, setterInfo.imported)) continue

    let pkgExport: string | undefined
    let isFactory = false
    let argsText: string | undefined
    let requiresRuntimeOptions = false

    if (afterArg === '(') {
      const pkgVal = pkgValues.get(argIdent)
      if (pkgVal?.isFactory) {
        pkgExport = pkgVal.imported
        isFactory = true
        const openIdx = match.index + match[0].length - 1
        const rawArgs = extractBalancedParenContent(clean, openIdx)
        const norm = normalizeFactoryArgs(rawArgs, { isKeyedCall: Boolean(keyLiteral) })
        argsText = norm.argsText
        requiresRuntimeOptions = norm.requiresRuntimeOptions
      }
    } else if (afterArg === ')') {
      const varFactory = factoryVars.get(argIdent)
      if (varFactory) {
        pkgExport = varFactory.pkgExport
        isFactory = true
        const norm = normalizeFactoryArgs(varFactory.rawArgs, { isKeyedCall: Boolean(keyLiteral) })
        argsText = norm.argsText
        requiresRuntimeOptions = norm.requiresRuntimeOptions
      } else {
        const pkgVal = pkgValues.get(argIdent)
        if (pkgVal && !pkgVal.isFactory) {
          pkgExport = pkgVal.imported
          isFactory = false
        }
      }
    }

    if (!pkgExport || !hasDeclaredExport(pkgExports, pkgExport)) continue
    const slotKey = `${setterInfo.from}\0${setterInfo.imported}\0${keyLiteral ?? ''}`
    const candidate: MatchedPair = {
      from: setterInfo.from,
      setter: setterInfo.imported,
      ...(keyLiteral ? { keyLiteral } : {}),
      pkgExport,
      isFactory,
      ...(argsText !== undefined ? { argsText } : {}),
      requiresRuntimeOptions,
    }
    const existingIdx = slotToIndex.get(slotKey)
    if (existingIdx !== undefined) {
      const prev = matchedPairs[existingIdx]!
      // When a Quick Start demonstrates BOTH a factory and a zero-config singleton for the exact
      // same `(from, setter, keyLiteral)` slot, keep the singleton (never call the same slot twice).
      if (prev.isFactory && !candidate.isFactory) {
        matchedPairs[existingIdx] = candidate
      }
      continue
    }
    slotToIndex.set(slotKey, matchedPairs.length)
    matchedPairs.push(candidate)
  }

  if (matchedPairs.length === 0) return undefined

  const coreImportsByFrom = new Map<string, string[]>()
  const pkgImportNames: string[] = []
  const calls: string[] = []
  let hasFactory = false
  let requiresRuntimeOptions = false
  let hasKeyedCall = false

  for (const pair of matchedPairs) {
    const coreList = coreImportsByFrom.get(pair.from) ?? []
    if (!coreList.includes(pair.setter)) coreList.push(pair.setter)
    coreImportsByFrom.set(pair.from, coreList)
    if (!pkgImportNames.includes(pair.pkgExport)) pkgImportNames.push(pair.pkgExport)
    const argExpr = pair.isFactory
      ? `${pair.pkgExport}(${pair.argsText ?? 'options'})`
      : pair.pkgExport
    if (pair.isFactory) hasFactory = true
    if (pair.requiresRuntimeOptions) requiresRuntimeOptions = true
    if (pair.keyLiteral) hasKeyedCall = true
    calls.push(
      pair.keyLiteral
        ? `${pair.setter}(${pair.keyLiteral}, ${argExpr})`
        : `${pair.setter}(${argExpr})`,
    )
  }

  const imports: WiringImportSpec[] = []
  const importStmts: string[] = []
  for (const [from, names] of coreImportsByFrom) {
    imports.push({ from, names })
    importStmts.push(`import { ${names.join(', ')} } from '${from}'`)
  }
  imports.push({ from: pkgName, names: pkgImportNames })
  importStmts.push(`import { ${pkgImportNames.join(', ')} } from '${pkgName}'`)

  return {
    kind: hasFactory ? 'factory' : matchedPairs.length > 1 ? 'multi_setter' : 'single_setter',
    imports,
    calls,
    snippet: `${importStmts.join('; ')}; ${calls.join('; ')}`,
    requiresRuntimeOptions,
    hasKeyedCall,
    ...(requiresRuntimeOptions ? { note: 'Requires explicit runtime configuration options.' } : {}),
  }
}

function pickPrimarySetter(
  coreName: string,
  entry: WiringRegistryEntry,
  coreEntry: WiringRegistryEntry | undefined,
  setters: readonly string[],
  pkgExports: readonly string[],
): string | undefined {
  if (setters.length === 0) return undefined

  // 1. Explicit provider-level override.
  if (entry.bondSetter && setters.includes(entry.bondSetter)) {
    return entry.bondSetter
  }

  // 2. Provider implements a secondary category on the core interface (e.g. external state).
  if (entry.category && coreEntry?.category && entry.category !== coreEntry.category) {
    const secondary = `set${toPascalCase(entry.category)}`
    if (setters.includes(secondary)) return secondary
  }

  // 3. Explicit providerExportName matching a setter's derived name (e.g. pool -> setPool).
  if (entry.providerExportName && hasExactExport(pkgExports, entry.providerExportName)) {
    const match = setters.find(
      (s) =>
        derivedExportNameForSetter(s).toLowerCase() === entry.providerExportName!.toLowerCase(),
    )
    if (match) return match
  }

  // 4. Core-level declared bondSetter when the package exports `provider` or `createProvider`.
  const coreDeclared =
    coreEntry?.bondSetter && setters.includes(coreEntry.bondSetter)
      ? coreEntry.bondSetter
      : undefined

  if (setters.length === 1) return setters[0]

  // 5. When package does NOT export bare `provider`, match any setter whose derived name is exported
  //    (e.g. classMap -> setClassMap, font -> setFont, iconSet -> setIconSet, classifier -> setClassifier).
  if (!hasExactExport(pkgExports, 'provider')) {
    for (const setter of setters) {
      const derived = derivedExportNameForSetter(setter)
      if (derived && hasExactExport(pkgExports, derived)) {
        return setter
      }
    }
    // Check if a factory export specifically names a secondary setter concept
    // (e.g. createD1ExternalStateProvider -> setExternalStateProvider).
    for (const setter of setters) {
      if (setter === 'setProvider') continue
      const concept = setter.replace(/^(set|register)/, '')
      if (concept && pkgExports.some((e) => e.startsWith('create') && e.endsWith(concept))) {
        return setter
      }
    }
  }

  // 6. Standard provider / createProvider registration.
  if (hasExactExport(pkgExports, 'provider') || hasExactExport(pkgExports, 'createProvider')) {
    if (coreDeclared) return coreDeclared
    if (setters.includes('setProvider')) return 'setProvider'
    const coreSetter = `set${toPascalCase(coreShortName(coreName))}`
    if (setters.includes(coreSetter)) return coreSetter
    if (entry.category) {
      const catSetter = `set${toPascalCase(entry.category)}`
      if (setters.includes(catSetter)) return catSetter
    }
    // Prefer a "simple" setter whose derived name does not collide with a sibling export.
    const simpleSetters = setters.filter((s) => {
      const derived = derivedExportNameForSetter(s)
      return !derived || derived === 'provider' || !hasExactExport(pkgExports, derived)
    })
    if (simpleSetters.length > 0) return simpleSetters[0]
  }

  if (coreDeclared) return coreDeclared
  if (setters.includes('setProvider')) return 'setProvider'
  if (entry.category) {
    const catSetter = `set${toPascalCase(entry.category)}`
    if (setters.includes(catSetter)) return catSetter
  }
  return setters[0]
}

function isValueInstanceName(name: string): boolean {
  // Singleton provider instance exports are camelCase/lowercase identifiers (never PascalCase
  // interfaces, types, classes, or UI components such as `Router` or `Transport`).
  return /^[a-z_$][A-Za-z0-9_$]*$/.test(name)
}

function pickPrimaryProviderExport(
  entry: WiringRegistryEntry,
  primarySetter: string,
  pkgExports: readonly string[],
  settersCount: number,
  coreDeclaredSetter?: string,
): string | undefined {
  // 1. Explicit providerExportName if actually exported.
  if (entry.providerExportName && hasExactExport(pkgExports, entry.providerExportName)) {
    return entry.providerExportName
  }

  // 2. Exact camelCase setter-derived export name (e.g. setClassMap -> classMap, setPool -> pool,
  //    setFont -> font, setIconSet -> iconSet, setClassifier -> classifier).
  const derived = derivedExportNameForSetter(primarySetter)
  if (derived && isValueInstanceName(derived) && hasExactExport(pkgExports, derived)) {
    return derived
  }

  // 3. Canonical `provider` export (only when the setter is a provider setter, not a sibling utility setter).
  if (hasExactExport(pkgExports, 'provider')) {
    const setterAcceptsProvider =
      primarySetter === 'setProvider' ||
      primarySetter === coreDeclaredSetter ||
      settersCount === 1 ||
      !derived ||
      !hasExactExport(pkgExports, derived)
    if (setterAcceptsProvider) return 'provider'
  }

  // 4. Conventional singleton aliases when the core has a single setter.
  if (settersCount === 1) {
    const fallback = pkgExports.find((e) => /^(client|instance)$/.test(e))
    if (fallback) return fallback
  }

  return undefined
}

/**
 * Compute the canonical wiring plan for a package using registry metadata, including the
 * transitive `@molecule/*` runtime install closure (`installClosure`).
 *
 * Every symbol placed into `imports` and `snippet` is verified against `entry.exports`
 * and `coreEntry.exports` (or `'bond'` on `@molecule/api-bond`/`@molecule/app-bond`).
 */
export function planPackageWiring(
  pkgName: string,
  entry: WiringRegistryEntry | undefined,
  coreEntry?: WiringRegistryEntry,
  registry?: Readonly<Record<string, WiringRegistryEntry | undefined>>,
): WiringPlan {
  const basePlan = planPackageWiringCore(pkgName, entry, coreEntry)
  const installClosure = resolveMoleculeInstallClosure(pkgName, entry, {
    coreEntry,
    registry,
    extraPackages: basePlan.imports.map((imp) => imp.from),
  })
  return {
    ...basePlan,
    installClosure,
  }
}

function planPackageWiringCore(
  pkgName: string,
  entry: WiringRegistryEntry | undefined,
  coreEntry?: WiringRegistryEntry,
): Omit<WiringPlan, 'installClosure'> {
  if (!entry) {
    return {
      kind: 'unresolved',
      packageName: pkgName,
      imports: [],
      envVars: [],
      unresolvedReason: 'Package is not present in the registry.',
      note: `Wiring for ${pkgName} is unknown (package not in registry).`,
    }
  }

  const envVars = extractEnvVars(entry.secrets)
  const coreName = entry.implements
  const pkgExports = entry.exports ?? []
  const coreExports = coreEntry?.exports ?? []
  const bondPackage = entry.stack === 'app' ? '@molecule/app-bond' : '@molecule/api-bond'

  // 1. Direct packages (core interfaces, utilities, resources, features without `implements`).
  if (!coreName || coreName === pkgName) {
    return {
      kind: 'direct',
      packageName: pkgName,
      imports: [],
      envVars,
      note: 'Import directly (no provider wiring required).',
    }
  }

  // 2. Framework UI/binding packages (e.g. `@molecule/app-ui-react`, `@molecule/app-ui-vue`).
  //    These export components/bindings that consume a separate core bond (such as setClassMap).
  if (entry.type === 'framework') {
    const note = hasExactExport(coreExports, 'setClassMap')
      ? `Framework binding for ${coreName}: import directly; initialize setClassMap(...) via a styling bond.`
      : `Framework binding for ${coreName}: import directly; initialize the required ${coreName} bond.`
    return {
      kind: 'framework_binding',
      packageName: pkgName,
      implements: coreName,
      imports: [],
      envVars,
      note,
    }
  }

  const setters = coreExports.filter((e) => /^(set|register)[A-Z]/.test(e))

  // 3. Explicit `bondWiring.type === 'none'`: NEVER blindly guess `primarySetter(factory(options))`
  //    (runtime-specific providers may require a core subpath setter such as `setAsyncProvider`,
  //    a specific setter like `setStore`, or direct composition without a global setter).
  if (entry.bondWiring?.type === 'none') {
    const verifiedFromQuickStart = extractVerifiedExampleWiring(
      pkgName,
      coreName,
      entry.quickStart,
      pkgExports,
      (specifier) => (specifier === coreName ? coreExports : undefined),
    )
    if (verifiedFromQuickStart) {
      return {
        kind: verifiedFromQuickStart.kind,
        packageName: pkgName,
        implements: coreName,
        bondCategory: entry.bondWiring.bondCategory,
        imports: verifiedFromQuickStart.imports,
        calls: verifiedFromQuickStart.calls,
        requiresRuntimeOptions: verifiedFromQuickStart.requiresRuntimeOptions,
        snippet: verifiedFromQuickStart.snippet,
        ...(verifiedFromQuickStart.note ? { note: verifiedFromQuickStart.note } : {}),
        envVars,
      }
    }
    const hasFactoryExport = pkgExports.some((sym) => /^create[A-Z]/.test(sym))
    const quickStartCallsCoreSubpathSetter =
      Boolean(entry.quickStart) &&
      new RegExp(
        `import\\s+(?!type\\b)\\{[^}]*\\b(?:set|register)[A-Z][A-Za-z0-9_$]*\\b[^}]*\\}\\s*from\\s*['"]${coreName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^'"]+['"]`,
      ).test(stripJsComments(entry.quickStart!))
    if ((!entry.quickStart && hasFactoryExport) || quickStartCallsCoreSubpathSetter) {
      return {
        kind: 'unresolved',
        packageName: pkgName,
        implements: coreName,
        bondCategory: entry.bondWiring.bondCategory,
        imports: [],
        envVars,
        unresolvedReason: quickStartCallsCoreSubpathSetter
          ? 'Quick Start registers via a core subpath setter not listed in registry root exports; verify against installed declarations.'
          : 'Provider declares bondWiring "none" with factory export(s) and no verified Quick Start setter wiring.',
        note: `Runtime-specific factory provider for ${coreName}: inspect package Quick Start or declarations for exact setter, subpath, and configuration options.`,
      }
    }
    return {
      kind: 'direct',
      packageName: pkgName,
      implements: coreName,
      bondCategory: entry.bondWiring.bondCategory,
      imports: [],
      envVars,
      note: `Direct or runtime-specific provider for ${coreName} (no automatic default bond wiring; import exports directly).`,
    }
  }

  // 4. Explicit named bond (`bondWiring.type === 'named'`).
  if (entry.bondWiring?.type === 'named') {
    const bw = entry.bondWiring
    const declaredProviderExports = [...(bw.providerExports ?? [])]
    const requiredPkgImports = [
      ...new Set([...declaredProviderExports, ...(bw.nameExport ? [bw.nameExport] : [])]),
    ]
    const allVerified =
      declaredProviderExports.length > 0 &&
      requiredPkgImports.every((sym) => hasDeclaredExport(pkgExports, sym))

    if (allVerified) {
      const lastSegment = pkgName.split('-').pop() ?? pkgName
      const callExpr = bw.nameExport
        ? `bond('${bw.bondCategory}', ${bw.nameExport}, { ${declaredProviderExports.join(', ')} })`
        : `bond('${bw.bondCategory}', '${lastSegment}', ${declaredProviderExports[0]})`
      return {
        kind: 'named_bond',
        packageName: pkgName,
        implements: coreName,
        bondPackage,
        bondCategory: bw.bondCategory,
        imports: [
          { from: bondPackage, names: ['bond'] },
          { from: pkgName, names: requiredPkgImports },
        ],
        calls: [callExpr],
        requiresRuntimeOptions: false,
        snippet: `import { bond } from '${bondPackage}'; import { ${requiredPkgImports.join(', ')} } from '${pkgName}'; ${callExpr}`,
        envVars,
      }
    }

    // Declared `providerExports` is missing from actual exports: fall back ONLY to a verified
    // factory export, NEVER fabricating a nonexistent export.
    const factory = findFactoryExport(pkgExports)
    if (factory && hasDeclaredExport(pkgExports, factory)) {
      const lastSegment = pkgName.split('-').pop() ?? pkgName
      const callExpr = `bond('${bw.bondCategory}', '${lastSegment}', ${factory}(options))`
      return {
        kind: 'factory',
        packageName: pkgName,
        implements: coreName,
        bondPackage,
        bondCategory: bw.bondCategory,
        imports: [
          { from: bondPackage, names: ['bond'] },
          { from: pkgName, names: [factory] },
        ],
        calls: [callExpr],
        requiresRuntimeOptions: true,
        snippet: `import { bond } from '${bondPackage}'; import { ${factory} } from '${pkgName}'; ${callExpr}`,
        note: 'Requires explicit configuration options.',
        envVars,
      }
    }

    return {
      kind: 'unresolved',
      packageName: pkgName,
      implements: coreName,
      bondPackage,
      bondCategory: bw.bondCategory,
      imports: [],
      envVars,
      unresolvedReason: `Named bond exports (${requiredPkgImports.join(', ') || 'none'}) are not present in ${pkgName} exports.`,
      note: `Wiring for ${pkgName} -> ${coreName} could not be verified from registry exports; inspect package exports or Quick Start.`,
    }
  }

  // 5. Singleton / setter-based providers.
  if (!coreEntry) {
    return {
      kind: 'unresolved',
      packageName: pkgName,
      implements: coreName,
      imports: [],
      envVars,
      unresolvedReason: `Core interface ${coreName} is not present in the registry.`,
      note: `Wiring for ${pkgName} -> ${coreName} could not be verified (core interface missing from registry).`,
    }
  }

  const primarySetter = pickPrimarySetter(coreName, entry, coreEntry, setters, pkgExports)

  // 5a. App-side provider with required secrets and `createProvider`: app bundles never read
  //     process.env at runtime, so passing bare `provider` silently ships an unconfigured no-op.
  const cannotSelfConfigure =
    entry.stack === 'app' &&
    envVars.some((s) => s.required) &&
    hasExactExport(pkgExports, 'createProvider')
  if (cannotSelfConfigure && primarySetter && hasDeclaredExport(coreExports, primarySetter)) {
    const reqNames = envVars
      .filter((s) => s.required)
      .map((s) => s.name)
      .join(', ')
    return {
      kind: 'factory',
      packageName: pkgName,
      implements: coreName,
      imports: [
        { from: coreName, names: [primarySetter] },
        { from: pkgName, names: ['createProvider'] },
      ],
      calls: [`${primarySetter}(createProvider(options))`],
      requiresRuntimeOptions: true,
      snippet: `import { ${primarySetter} } from '${coreName}'; import { createProvider } from '${pkgName}'; ${primarySetter}(createProvider(options))`,
      note: `Pass ${reqNames} via createProvider(options); app-side providers do not read process.env.`,
      envVars,
    }
  }

  // 5a-ii. Explicit verified Quick Start setter calls take precedence over heuristic single-arg
  //        guessing when they prove a keyed 2-arg setter (e.g. `setNativeProvider('apn', provider)`
  //        or `setProvider('teams', provider)`), a different setter than `primarySetter`, a
  //        factory-only provider with no singleton export, or pure singleton wiring.
  //        Self-configuring singletons whose Quick Start merely shows optional custom `createProvider`
  //        config for the same 1-arg `primarySetter` keep their clean zero-config singleton wiring.
  const primaryProviderCandidate =
    primarySetter && hasDeclaredExport(coreExports, primarySetter)
      ? pickPrimaryProviderExport(
          entry,
          primarySetter,
          pkgExports,
          setters.length,
          coreEntry.bondSetter,
        )
      : undefined
  const verifiedFromQuickStart = extractVerifiedExampleWiring(
    pkgName,
    coreName,
    entry.quickStart,
    pkgExports,
    (specifier) => (specifier === coreName ? coreExports : undefined),
  )
  if (verifiedFromQuickStart) {
    const qsCoreSetters = verifiedFromQuickStart.imports
      .filter((imp) => imp.from === coreName || imp.from.startsWith(`${coreName}/`))
      .flatMap((imp) => imp.names)
    const usesDifferentSetter = Boolean(
      primarySetter && qsCoreSetters.some((s) => s !== primarySetter),
    )
    const shouldUseQuickStart =
      verifiedFromQuickStart.hasKeyedCall ||
      usesDifferentSetter ||
      !primaryProviderCandidate ||
      verifiedFromQuickStart.kind !== 'factory'
    if (shouldUseQuickStart) {
      return {
        kind: verifiedFromQuickStart.kind,
        packageName: pkgName,
        implements: coreName,
        imports: verifiedFromQuickStart.imports,
        calls: verifiedFromQuickStart.calls,
        requiresRuntimeOptions: verifiedFromQuickStart.requiresRuntimeOptions,
        snippet: verifiedFromQuickStart.snippet,
        ...(verifiedFromQuickStart.note ? { note: verifiedFromQuickStart.note } : {}),
        envVars,
      }
    }
  }

  // 5b. Verified single-setter or multi-setter pairing (e.g. setPool(pool); setStore(store)).
  if (primarySetter && hasDeclaredExport(coreExports, primarySetter)) {
    const primaryProvider = primaryProviderCandidate
    if (primaryProvider && hasDeclaredExport(pkgExports, primaryProvider)) {
      const pairs: Array<{ setter: string; provider: string }> = [
        { setter: primarySetter, provider: primaryProvider },
      ]
      for (const setter of setters) {
        if (setter === primarySetter) continue
        const derived = derivedExportNameForSetter(setter)
        if (!derived || !isValueInstanceName(derived)) continue
        const matchingExport = hasExactExport(pkgExports, derived) ? derived : undefined
        if (
          matchingExport &&
          matchingExport !== primaryProvider &&
          hasDeclaredExport(coreExports, setter) &&
          hasDeclaredExport(pkgExports, matchingExport)
        ) {
          pairs.push({ setter, provider: matchingExport })
        }
      }

      const importedSetters = [...new Set(pairs.map((p) => p.setter))]
      const importedProviders = [...new Set(pairs.map((p) => p.provider))]
      const callList = pairs.map((p) => `${p.setter}(${p.provider})`)
      return {
        kind: pairs.length > 1 ? 'multi_setter' : 'single_setter',
        packageName: pkgName,
        implements: coreName,
        imports: [
          { from: coreName, names: importedSetters },
          { from: pkgName, names: importedProviders },
        ],
        calls: callList,
        requiresRuntimeOptions: false,
        snippet: `import { ${importedSetters.join(', ')} } from '${coreName}'; import { ${importedProviders.join(', ')} } from '${pkgName}'; ${callList.join('; ')}`,
        envVars,
      }
    }

    // 5c. No static provider export: check for a verified factory export (e.g. createProvider).
    const factory = findFactoryExport(pkgExports, primarySetter)
    if (factory && hasDeclaredExport(pkgExports, factory)) {
      const callExpr = `${primarySetter}(${factory}(options))`
      return {
        kind: 'factory',
        packageName: pkgName,
        implements: coreName,
        imports: [
          { from: coreName, names: [primarySetter] },
          { from: pkgName, names: [factory] },
        ],
        calls: [callExpr],
        requiresRuntimeOptions: true,
        snippet: `import { ${primarySetter} } from '${coreName}'; import { ${factory} } from '${pkgName}'; ${callExpr}`,
        note: 'Requires configuration options or lifecycle handle.',
        envVars,
      }
    }
  }

  // 5d. Self-registering provider export (e.g. `registerTailwindClassMerger()`).
  const selfRegister = pkgExports.find(
    (e) => /^register[A-Z]/.test(e) && e !== 'registerLifecycleIntegration',
  )
  if (selfRegister && hasDeclaredExport(pkgExports, selfRegister)) {
    const callExpr = `${selfRegister}()`
    return {
      kind: 'self_register',
      packageName: pkgName,
      implements: coreName,
      imports: [{ from: pkgName, names: [selfRegister] }],
      calls: [callExpr],
      requiresRuntimeOptions: false,
      snippet: `import { ${selfRegister} } from '${pkgName}'; ${callExpr}`,
      envVars,
    }
  }

  // 6. Unresolved: never fabricate an import or setter.
  return {
    kind: 'unresolved',
    packageName: pkgName,
    implements: coreName,
    imports: [],
    envVars,
    unresolvedReason:
      setters.length === 0
        ? `Core interface ${coreName} exports no setter and package has no named bond metadata.`
        : `No verified provider export or factory in ${pkgName} matches ${coreName} setters (${setters.join(', ')}).`,
    note: `Wiring for ${pkgName} -> ${coreName} could not be inferred from exports; inspect package exports or Quick Start.`,
  }
}

/**
 * Convert a {@link WiringPlan} into the compact {@link PackageWiringInfo} attached to
 * a {@link PackageContract}.
 */
export function wiringInfoFromPlan(plan: WiringPlan): PackageWiringInfo | undefined {
  if (plan.kind === 'direct' && !plan.implements && plan.envVars.length === 0) {
    return undefined
  }
  const snippetOrNote =
    plan.snippet ??
    (plan.kind === 'framework_binding' ||
    plan.kind === 'unresolved' ||
    (plan.kind === 'direct' && plan.implements)
      ? plan.note
      : undefined)
  if (!plan.implements && !snippetOrNote && plan.envVars.length === 0) {
    return undefined
  }
  return {
    ...(plan.implements ? { implements: plan.implements } : {}),
    kind: plan.kind,
    ...(snippetOrNote ? { snippet: snippetOrNote } : {}),
    ...(plan.snippet && plan.note ? { note: plan.note } : {}),
    ...(plan.envVars.length > 0 ? { envVars: plan.envVars } : {}),
    ...(plan.installClosure.length > 1 ? { installClosure: plan.installClosure } : {}),
  }
}

/**
 * Validate that every import in a {@link WiringPlan} exists in the declared exports of
 * the provider package, its core interface, or the bond system package.
 *
 * Returns an empty array when valid, or human-readable error strings for any fabricated import.
 */
export function validateWiringPlanImports(
  plan: WiringPlan,
  pkgExports: readonly string[],
  coreExports?: readonly string[],
  coreSubpathExports?: ReadonlyMap<string, readonly string[]>,
): string[] {
  const errors: string[] = []
  const allowedBondExports = ['bond']

  const checkImport = (from: string, name: string, sourceLabel: string): void => {
    if (from === plan.packageName) {
      if (!hasDeclaredExport(pkgExports, name)) {
        errors.push(`${plan.packageName}: ${sourceLabel} imports nonexistent export "${name}"`)
      }
    } else if (plan.implements && from === plan.implements) {
      const targetExports = coreExports ?? []
      if (!hasDeclaredExport(targetExports, name)) {
        errors.push(
          `${plan.packageName}: ${sourceLabel} imports nonexistent core export "${name}" from ${from}`,
        )
      }
    } else if (plan.implements && from.startsWith(`${plan.implements}/`)) {
      const targetExports = coreSubpathExports?.get(from) ?? []
      if (!hasDeclaredExport(targetExports, name)) {
        errors.push(
          `${plan.packageName}: ${sourceLabel} imports nonexistent core subpath export "${name}" from ${from}`,
        )
      }
    } else if (from === '@molecule/api-bond' || from === '@molecule/app-bond') {
      if (!allowedBondExports.includes(name)) {
        errors.push(
          `${plan.packageName}: ${sourceLabel} imports unexpected symbol "${name}" from ${from}`,
        )
      }
    }
  }

  for (const imp of plan.imports) {
    for (const name of imp.names) {
      checkImport(imp.from, name, 'wiring')
    }
  }

  // Also parse any `import { ... } from '...'` in `plan.snippet` so snippet and `imports` cannot diverge.
  if (plan.snippet) {
    const importRe = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g
    let match: RegExpExecArray | null
    while ((match = importRe.exec(plan.snippet)) !== null) {
      const names = parseImportSpecifiers(match[1]!).map((spec) => spec.imported)
      const from = match[2]!
      for (const name of names) {
        checkImport(from, name, 'snippet')
      }
    }
  }

  return errors
}

/** Options for re-verifying wiring metadata against installed TypeScript declarations. */
export interface InstalledWiringVerificationOptions {
  /**
   * Lookup installed exports for any referenced module specifier (core root, core subpath such as
   * `@molecule/api-jwt/session.js`, or bond package).
   * - Return `undefined` when the referenced package is not installed on disk.
   * - Return `[]` when the package IS installed, but the requested subpath is missing or exports nothing.
   */
  resolveModuleExports?: (specifier: string) => readonly string[] | undefined
  /** Installed Quick Start or module `@example` code for resolving `unresolved` wiring plans. */
  installedExampleCode?: string
  /**
   * Optional TypeScript assignability & arity check for a candidate wiring snippet against actual
   * installed `.d.ts` declarations (catches TS2345 / TS2554 such as passing a `NativePushProvider`
   * to web `setProvider`, or passing `DataStore` to `setPool`).
   */
  verifySnippetTypeCompatibility?: (snippet: string) => { ok: boolean; reason?: string }
}

/**
 * Re-verify an attached {@link PackageWiringInfo} against actual installed exports AND TypeScript
 * call assignability/arity discovered by the contract resolver (BOTH the provider package AND
 * referenced core/subpath packages).
 *
 * - If a registry plan was `unresolved` (or fails TypeScript compatibility against installed types),
 *   attempts to derive and verify exact wiring from the installed `@example`/Quick Start.
 * - If an installed package or core/subpath lacks ANY referenced export OR the setter call fails
 *   TypeScript type/arity compatibility, downgrades cleanly to `unresolved` with `snippet: undefined`.
 */
export function verifyWiringInfoAgainstInstalledExports(
  pkgName: string,
  wiring: PackageWiringInfo | undefined,
  installedExports: readonly string[],
  options: InstalledWiringVerificationOptions = {},
): PackageWiringInfo | undefined {
  if (!wiring || installedExports.length === 0) return wiring

  const lookupExports = (specifier: string): readonly string[] | undefined =>
    specifier === pkgName ? installedExports : options.resolveModuleExports?.(specifier)

  const tryUpgradeFromInstalledExample = (): PackageWiringInfo | undefined => {
    if (!wiring.implements || !options.installedExampleCode) return undefined
    const verified = extractVerifiedExampleWiring(
      pkgName,
      wiring.implements,
      options.installedExampleCode,
      installedExports,
      lookupExports,
    )
    if (!verified) return undefined
    if (options.verifySnippetTypeCompatibility) {
      const check = options.verifySnippetTypeCompatibility(verified.snippet)
      if (!check.ok) return undefined
    }
    return {
      ...wiring,
      kind: verified.kind,
      snippet: verified.snippet,
      ...(verified.note ? { note: verified.note } : { note: undefined }),
    }
  }

  // 1. Upgrade `unresolved` registry plans when installed `@example`/Quick Start proves exact,
  //    export-verified and type-compatible wiring on BOTH provider and core (root or subpath).
  if (wiring.kind === 'unresolved') {
    const upgraded = tryUpgradeFromInstalledExample()
    if (upgraded) return upgraded
  }

  if (!wiring.snippet) return wiring

  // 2. Verify EVERY `import { ... } from '...'` in `wiring.snippet` against installed exports.
  const importRe = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g
  let match: RegExpExecArray | null
  const missingByModule: Array<{ from: string; names: string[] }> = []
  while ((match = importRe.exec(wiring.snippet)) !== null) {
    const from = match[2]!
    const targetExports = lookupExports(from)
    if (targetExports === undefined) continue
    const names = parseImportSpecifiers(match[1]!).map((spec) => spec.imported)
    const missing = names.filter((name) => !targetExports.includes(name))
    if (missing.length > 0) {
      missingByModule.push({ from, names: missing })
    }
  }

  if (missingByModule.length > 0) {
    const upgraded = tryUpgradeFromInstalledExample()
    if (upgraded) return upgraded
    const detail = missingByModule
      .map((entry) => `installed ${entry.from} does not export ${entry.names.join(', ')}`)
      .join('; ')
    return {
      ...wiring,
      kind: 'unresolved',
      snippet: undefined,
      note: `${detail}; inspect exported symbols below for wiring.`,
    }
  }

  // 3. Verify setter call arity and argument assignability against installed TypeScript types.
  if (options.verifySnippetTypeCompatibility) {
    const compat = options.verifySnippetTypeCompatibility(wiring.snippet)
    if (!compat.ok) {
      const upgraded = tryUpgradeFromInstalledExample()
      if (upgraded) return upgraded
      return {
        ...wiring,
        kind: 'unresolved',
        snippet: undefined,
        note: `${compat.reason ?? 'wiring snippet is incompatible with installed types'}; inspect exported symbols below for wiring.`,
      }
    }
  }

  return wiring
}
