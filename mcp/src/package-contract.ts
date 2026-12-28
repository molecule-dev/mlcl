// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/package-contract.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

/**
 * Canonical installed-version TypeScript contract types, specifier normalization,
 * symbol matching, and copy-sanitization helpers shared by CLI, MCP, and IDE.
 *
 * Pure module (zero filesystem or compiler runtime dependencies) so it can be
 * mirrored cleanly into standalone packages (`molecule-mcp`, `molecule-dev`).
 *
 * @module
 */

/** Default character budget for a single-package contract view. */
export const CONTRACT_SINGLE_MAX_CHARS = 5_000

/** Default character budget for a multi-package batched contract view. */
export const CONTRACT_BATCH_MAX_CHARS = 5_500

/** Default maximum number of symbols auto-selected when callers omit `symbols`. */
export const CONTRACT_DEFAULT_MAX_AUTO_SYMBOLS = 8

/** Default and hard-capped transitive type-following depth. */
export const CONTRACT_DEFAULT_MAX_DEPTH = 3
export const CONTRACT_HARD_MAX_DEPTH = 5

/** Default and hard-capped count of automatically followed referenced types. */
export const CONTRACT_DEFAULT_MAX_REFERENCED_TYPES = 24
export const CONTRACT_HARD_MAX_REFERENCED_TYPES = 48

/** Resolution source of a package contract. */
export type PackageContractSource = 'installed' | 'registry' | 'missing'

/** Wiring metadata explaining how a package integrates into a project. */
export interface PackageWiringInfo {
  /** Core package implemented by this provider, if any. */
  implements?: string
  /** Whether the scaffold or project has already wired this package, if known. */
  wired?: boolean
  /** Startup wiring call when manual wiring is needed. */
  snippet?: string
  /** Provider packages available when a core has no provider installed yet. */
  needsProvider?: string[]
  /** Environment variables read by this package. */
  envVars?: Array<{ name: string; required: boolean }>
}

/** A single resolved member on a symbol's props, return, or object type. */
export interface ContractMemberSummary {
  name: string
  optional: boolean
  readonly?: boolean
  /** Resolved TypeScript type text for this member. */
  type: string
  /** Optional concise JSDoc summary. */
  doc?: string
}

/** Category of an exported symbol for prioritization and rendering. */
export type ContractSymbolKind =
  | 'function'
  | 'component'
  | 'hook'
  | 'class'
  | 'const'
  | 'interface'
  | 'type'
  | 'enum'
  | 'namespace'
  | 'unknown'

/** One resolved public export of a package entry point. */
export interface ContractSymbol {
  /** Exported name as imported from `importPath`. */
  name: string
  /** Symbol kind. */
  kind: ContractSymbolKind
  /** Exact import specifier for this symbol. */
  importPath: string
  /** True when the symbol is a type-only export. */
  typeOnly?: boolean
  /** Complete, whole TypeScript declaration(s), preserving every overload. */
  declarations: string[]
  /**
   * Expanded resolved contract when the raw declaration wraps props or members
   * behind a mapped/utility/component wrapper type.
   */
  expanded?: {
    label: string
    declaration: string
    omittedMembers?: string[]
    omittedMemberCount?: number
  }
  /** Focused member signatures when the caller requested specific `members`. */
  selectedMembers?: ContractMemberSummary[]
  /** Requested `members` not present on this symbol's type. */
  missingMembers?: string[]
  /** Concise behavioral defaults, thrown errors, and constraints from JSDoc. */
  notes?: string[]
  /** Owning package name when re-exported from another package. */
  definedInPackage?: string
}

/** A referenced input, output, or nested type followed automatically from selected symbols. */
export interface ContractReferencedType {
  /** Type name. */
  name: string
  /** Package that defines this type. */
  packageName: string
  /** Complete, whole TypeScript declaration text. */
  declaration: string
  /** BFS depth from the selected root symbol (1 = direct input/output, 2+ = nested). */
  depth: number
  /** Omitted member names when a large interface was summarized at a member boundary. */
  omittedMembers?: string[]
  /** Total count of omitted members when summarized. */
  omittedMemberCount?: number
  /** Short behavioral note from JSDoc, if present. */
  note?: string
}

/** Machine-readable diagnostic code surfaced on contracts. */
export type ContractDiagnosticCode =
  | 'invalid_specifier'
  | 'missing_package'
  | 'missing_subpath'
  | 'missing_symbol'
  | 'missing_member'
  | 'unresolved_type'
  | 'cycle_detected'
  | 'depth_limit'
  | 'scan_incomplete'
  | 'no_declarations'

/** Explicit warning or limitation surfaced by the resolver. */
export interface ContractDiagnostic {
  code: ContractDiagnosticCode
  message: string
  target?: string
  suggestions?: string[]
}

/** Complete resolved contract for one package entry point. */
export interface PackageContract {
  /** Package name (e.g. `@molecule/app-ui-react`). */
  packageName: string
  /** Exact import specifier (e.g. `@molecule/app-ui-react` or `@molecule/app-react/link`). */
  importPath: string
  /** Normalized export subpath (`'.'` or `'./subpath'`). */
  subpath: string
  /** Installed version from package.json, if resolved. */
  version?: string
  /** Source of this contract. */
  source: PackageContractSource
  /** Real path of the resolved package directory (internal metadata; omitted from user output). */
  packageRoot?: string
  /** Public subpaths declared by `package.json` `exports`. */
  availableSubpaths: string[]
  /** All public export names discovered at this entry point. */
  allExports: string[]
  /** Wiring and environment metadata. */
  wiring?: PackageWiringInfo
  /** Selected symbols in requested/priority order. */
  symbols: ContractSymbol[]
  /** Automatically followed input, output, and nested types (including cross-package types). */
  referencedTypes: ContractReferencedType[]
  /** Complete, minimal runnable example (never sliced mid-code). */
  example?: {
    sourcePackage: string
    code: string
  }
  /** Explicit diagnostics for missing symbols, missing subpaths, cycles, or caps. */
  diagnostics: ContractDiagnostic[]
  /** Export names not included in `symbols`. */
  omittedExports: string[]
  /** Referenced type names whose definitions could not be resolved. */
  unresolvedTypes: string[]
  /** True when any file, byte, depth, or scan cap stopped full resolution. */
  incomplete: boolean
  /** Content-hash cache key for this resolved package and dependency graph. */
  cacheKey?: string
}

/** Input describing one package contract to resolve. */
export interface PackageContractRequest {
  /** Package name or specifier with optional subpath (e.g. `@molecule/app-react/link`). */
  name: string
  /** Optional explicit subpath (e.g. `./link` or `link`). */
  subpath?: string
  /** Specific exported symbols to resolve; omit to auto-select primary public callables. */
  symbols?: readonly string[]
  /** Specific members on the selected symbol(s)' return/props/object type to focus on. */
  members?: readonly string[]
  /** Optional priority symbol hints (such as Quick Start imports) when auto-selecting. */
  prioritySymbols?: readonly string[]
  /** Maximum auto-selected symbols when `symbols` is omitted (default 8). */
  maxAutoSymbols?: number
  /** Maximum transitive type-following depth (default 3, max 5). */
  maxDepth?: number
  /** Maximum referenced types to collect (default 24, max 48). */
  maxReferencedTypes?: number
  /** Export conditions to prefer (default `['types', 'browser', 'import', 'node', 'default']`). */
  conditions?: readonly string[]
  /** Optional wiring metadata to attach. */
  wiring?: PackageWiringInfo
  /** Optional complete minimal runnable example to attach. */
  example?: { sourcePackage: string; code: string }
}

/** Normalized package specifier parts. */
export interface NormalizedPackageSpecifier {
  valid: boolean
  packageName: string
  subpath: string
  importPath: string
  error?: string
}

const SEGMENT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const SCOPE_RE = /^@[a-z0-9][a-z0-9._-]*$/

/**
 * Remove em-dashes (`\u2014`) from extracted JSDoc or copy so generated output never emits them.
 */
export function stripEmDashes(text: string): string {
  return text.replace(/\s*\u2014\s*/g, ': ').replace(/\u2014/g, '-')
}

/**
 * Validate and normalize a subpath relative to a package root (`'.'` or `'./foo/bar'`).
 * Rejects traversal (`..`), null bytes, backslashes, and empty segments.
 */
export function normalizeSubpath(raw: string | undefined): {
  valid: boolean
  subpath: string
  error?: string
} {
  if (raw === undefined) return { valid: true, subpath: '.' }
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '.') return { valid: true, subpath: '.' }
  if (trimmed.includes('\0') || trimmed.includes('\\') || /[\r\n]/.test(trimmed)) {
    return { valid: false, subpath: '.', error: `Invalid subpath "${trimmed}".` }
  }
  const withoutLead = trimmed.startsWith('./')
    ? trimmed.slice(2)
    : trimmed.startsWith('/')
      ? ''
      : trimmed
  if (!withoutLead) {
    return { valid: false, subpath: '.', error: `Invalid subpath "${trimmed}".` }
  }
  const parts = withoutLead.split('/')
  for (const part of parts) {
    if (!part || part === '.' || part === '..' || !/^[A-Za-z0-9._-]+$/.test(part)) {
      return { valid: false, subpath: '.', error: `Invalid subpath "${trimmed}".` }
    }
  }
  return { valid: true, subpath: `./${parts.join('/')}` }
}

/**
 * Parse and validate a package specifier (`@scope/pkg`, `@scope/pkg/sub`, `pkg`, `pkg/sub`)
 * plus an optional explicit `subpath`. Optionally defaults bare names to `@molecule/<name>`.
 */
export function normalizePackageSpecifier(
  rawName: string,
  explicitSubpath?: string,
  options: { defaultScope?: string } = {},
): NormalizedPackageSpecifier {
  const trimmed = rawName.trim()
  if (!trimmed || trimmed.includes('\0') || trimmed.includes('\\') || /[\r\n]/.test(trimmed)) {
    return {
      valid: false,
      packageName: trimmed,
      subpath: '.',
      importPath: trimmed,
      error: `Invalid package name "${trimmed}".`,
    }
  }

  let packageName: string
  let inlineSubpath: string | undefined

  if (trimmed.startsWith('@')) {
    const parts = trimmed.split('/')
    if (parts.length < 2) {
      return {
        valid: false,
        packageName: trimmed,
        subpath: '.',
        importPath: trimmed,
        error: `Invalid scoped package name "${trimmed}".`,
      }
    }
    const [scope, pkg, ...rest] = parts
    if (!SCOPE_RE.test(scope!) || !SEGMENT_RE.test(pkg!)) {
      return {
        valid: false,
        packageName: trimmed,
        subpath: '.',
        importPath: trimmed,
        error: `Invalid package name "${trimmed}".`,
      }
    }
    packageName = `${scope}/${pkg}`
    if (rest.length > 0) inlineSubpath = `./${rest.join('/')}`
  } else {
    const parts = trimmed.split('/')
    const [pkg, ...rest] = parts
    if (!SEGMENT_RE.test(pkg!)) {
      return {
        valid: false,
        packageName: trimmed,
        subpath: '.',
        importPath: trimmed,
        error: `Invalid package name "${trimmed}".`,
      }
    }
    packageName = options.defaultScope ? `${options.defaultScope}/${pkg}` : pkg!
    if (rest.length > 0) inlineSubpath = `./${rest.join('/')}`
  }

  if (inlineSubpath && explicitSubpath && explicitSubpath.trim() !== '.') {
    const normInline = normalizeSubpath(inlineSubpath)
    const normExplicit = normalizeSubpath(explicitSubpath)
    if (!normInline.valid || !normExplicit.valid) {
      return {
        valid: false,
        packageName,
        subpath: '.',
        importPath: packageName,
        error: normExplicit.error ?? normInline.error ?? 'Invalid subpath.',
      }
    }
    if (normInline.subpath !== normExplicit.subpath) {
      return {
        valid: false,
        packageName,
        subpath: normExplicit.subpath,
        importPath: `${packageName}/${normExplicit.subpath.slice(2)}`,
        error: `Conflicting subpaths "${normInline.subpath}" and "${normExplicit.subpath}" for ${packageName}.`,
      }
    }
  }

  const normalizedSub = normalizeSubpath(explicitSubpath ?? inlineSubpath)
  if (!normalizedSub.valid) {
    return {
      valid: false,
      packageName,
      subpath: '.',
      importPath: packageName,
      error: normalizedSub.error,
    }
  }

  const importPath =
    normalizedSub.subpath === '.' ? packageName : `${packageName}/${normalizedSub.subpath.slice(2)}`

  return {
    valid: true,
    packageName,
    subpath: normalizedSub.subpath,
    importPath,
  }
}

function splitIdentifierTokens(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

function singularToken(token: string): string {
  if (token.length <= 3 || token.endsWith('ss') || !token.endsWith('s')) return token
  if (token.endsWith('ies')) return `${token.slice(0, -3)}y`
  return token.slice(0, -1)
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1
  if (singularToken(a) === singularToken(b)) return 0.95
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.75
  return 0
}

/**
 * Find the closest candidate symbol names to a missed lookup, preferring case-only
 * matches first, then strong token overlap.
 */
export function findClosestSymbols(
  query: string,
  candidates: readonly string[],
  limit = 5,
): string[] {
  const trimmed = query.trim()
  if (!trimmed || candidates.length === 0) return []
  const lower = trimmed.toLowerCase()
  const queryTokens = splitIdentifierTokens(trimmed)
  const scored: Array<{ name: string; score: number }> = []

  for (const candidate of candidates) {
    if (candidate === trimmed) continue
    const candLower = candidate.toLowerCase()
    if (candLower === lower) {
      scored.push({ name: candidate, score: 2 })
      continue
    }
    if (candLower.includes(lower) || lower.includes(candLower)) {
      const ratio =
        Math.min(candLower.length, lower.length) / Math.max(candLower.length, lower.length)
      scored.push({ name: candidate, score: 1 + ratio * 0.5 })
      continue
    }
    const candTokens = splitIdentifierTokens(candidate)
    if (queryTokens.length === 0 || candTokens.length === 0) continue
    let qSum = 0
    for (const qt of queryTokens) {
      let best = 0
      for (const ct of candTokens) best = Math.max(best, tokenSimilarity(qt, ct))
      qSum += best
    }
    let cSum = 0
    for (const ct of candTokens) {
      let best = 0
      for (const qt of queryTokens) best = Math.max(best, tokenSimilarity(ct, qt))
      cSum += best
    }
    const qScore = qSum / queryTokens.length
    const cScore = cSum / candTokens.length
    const f1 = qScore + cScore > 0 ? (2 * qScore * cScore) / (qScore + cScore) : 0
    if (f1 >= 0.45) scored.push({ name: candidate, score: f1 })
  }

  scored.sort(
    (a, b) => b.score - a.score || a.name.length - b.name.length || a.name.localeCompare(b.name),
  )
  return scored.slice(0, limit).map((item) => item.name)
}
