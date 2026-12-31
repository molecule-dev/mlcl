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

/** Wave 29d content allowance for a bare prospective package (not installed). */
export const DOC_ALLOWANCE_BARE_PROSPECTIVE = 2_000

/** Wave 29d content allowance for a bare installed package. */
export const DOC_ALLOWANCE_BARE_INSTALLED = 3_000

/** Wave 29d base content allowance for 1 targeted symbol/member selector. */
export const DOC_ALLOWANCE_TARGETED_BASE = 4_000

/** Wave 29d incremental content allowance per extra targeted symbol/member selector. */
export const DOC_ALLOWANCE_TARGETED_STEP = 600

/** Wave 29d content allowance for section or search requests. */
export const DOC_ALLOWANCE_SECTION_OR_SEARCH = 4_000

/** Wave 29d content allowance for explicit `view: "full"` and maximum per package. */
export const DOC_ALLOWANCE_MAX_PER_PACKAGE = 7_800

/** Wave 29d automatic multi-package batch soft ceiling (documentation content chars). */
export const DOC_BATCH_SOFT_MAX_CHARS = 16_000

/** Wave 29d expanded multi-package batch hard ceiling when required floors exceed soft ceiling. */
export const DOC_BATCH_HARD_MAX_CHARS = 24_000

/** Wave 29d final serialized single-package response cap (envelope + escaping). */
export const DOC_SERIALIZED_SINGLE_MAX_CHARS = 10_000

/** Wave 29d final serialized multi-package batch response cap (envelope + escaping). */
export const DOC_SERIALIZED_BATCH_MAX_CHARS = 32_000

/** Default character budget for a single-package installed contract view. */
export const CONTRACT_SINGLE_MAX_CHARS = DOC_ALLOWANCE_BARE_INSTALLED

/** Hard character ceiling for a single-package contract view. */
export const CONTRACT_SINGLE_HARD_MAX_CHARS = DOC_ALLOWANCE_MAX_PER_PACKAGE

/** Default aggregate soft ceiling for a bare prospective multi-package batch (not installed). */
export const CONTRACT_PROSPECTIVE_BATCH_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/** Default aggregate soft ceiling for a multi-package batched contract view. */
export const CONTRACT_BATCH_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/** Minimum automatic aggregate character budget for a targeted `symbols`/`members` batch. */
export const CONTRACT_TARGETED_BATCH_MIN_CHARS = DOC_ALLOWANCE_TARGETED_BASE

/** Standard automatic aggregate soft ceiling for a targeted `symbols`/`members` batch. */
export const CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/** Hard automatic expansion ceiling for batches whose required floors exceed soft ceiling. */
export const CONTRACT_TARGETED_BATCH_HARD_MAX_CHARS = DOC_BATCH_HARD_MAX_CHARS

/** Default automatic aggregate soft ceiling for a detailed mixed batch (`sections`/`search` + `symbols`). */
export const CONTRACT_MIXED_BATCH_DEFAULT_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/**
 * Automatic aggregate soft ceiling for a detailed mixed multi-package contract/doc batch.
 */
export const CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/** Hard aggregate content ceiling for expanded multi-package reference batches. */
export const CONTRACT_BATCH_HARD_MAX_CHARS = DOC_BATCH_HARD_MAX_CHARS

/** Default aggregate content allowance for scalar `read_package_doc` section/search responses. */
export const SCALAR_DOC_DEFAULT_MAX_CHARS = DOC_ALLOWANCE_SECTION_OR_SEARCH

/** Hard per-page content allowance for explicit `view: "full"` scalar doc responses (with continuation). */
export const SCALAR_DOC_FULL_MAX_CHARS = DOC_ALLOWANCE_MAX_PER_PACKAGE

/** Hard single-entry content ceiling accepted for `max_chars` / `--max-chars` across CLI and MCP. */
export const DOC_MAX_CHARS_HARD_CAP = DOC_ALLOWANCE_MAX_PER_PACKAGE

/**
 * Clamp an optional caller-supplied `max_chars` value to `[500, hardCap]`, returning `undefined`
 * when omitted or non-finite. Defaults to the single-entry ceiling ({@link DOC_MAX_CHARS_HARD_CAP}, 7,800);
 * pass {@link DOC_BATCH_HARD_MAX_CHARS} (24,000) for explicit multi-package aggregate budgets.
 */
export function clampExplicitDocMaxChars(
  requested: number | undefined,
  hardCap: number = DOC_MAX_CHARS_HARD_CAP,
): number | undefined {
  if (requested === undefined || !Number.isFinite(requested)) return undefined
  const safeCap = Math.max(500, Math.min(Math.floor(hardCap), DOC_BATCH_HARD_MAX_CHARS))
  return Math.max(500, Math.min(Math.floor(requested), safeCap))
}

/**
 * Combine two optional explicit `max_chars` limits (e.g. outer and nested item ceilings):
 * clamps each explicit limit to `[500, hardCap]` and keeps the smaller when both are specified.
 */
export function combineExplicitMaxChars(
  outer: number | undefined,
  inner: number | undefined,
  hardCap: number = DOC_MAX_CHARS_HARD_CAP,
): number | undefined {
  const clampedOuter = clampExplicitDocMaxChars(outer, hardCap)
  const clampedInner = clampExplicitDocMaxChars(inner, hardCap)
  if (clampedOuter !== undefined && clampedInner !== undefined) {
    return Math.min(clampedOuter, clampedInner)
  }
  return clampedOuter ?? clampedInner
}

/**
 * Clamp a caller-supplied `max_chars` budget against a mode's default and hard ceiling.
 * When omitted, returns `defaultMax` (keeping default responses compact). When explicitly
 * provided, permits both tightening and expanding within `[500, hardMax]` up to
 * {@link DOC_BATCH_HARD_MAX_CHARS} (24,000), with single-entry callers passing
 * {@link DOC_MAX_CHARS_HARD_CAP} (7,800) as `hardMax`.
 */
export function clampDocMaxChars(
  requested: number | undefined,
  defaultMax: number,
  hardMax: number = defaultMax,
): number {
  const safeHard = Math.max(500, Math.min(hardMax, DOC_BATCH_HARD_MAX_CHARS))
  const safeDefault = Math.max(500, Math.min(defaultMax, safeHard))
  const clamped = clampExplicitDocMaxChars(requested, safeHard)
  if (clamped === undefined) return safeDefault
  return Math.min(clamped, safeHard)
}

/** Minimal selector shape inspected to compute Wave 29d content allowances and batch budgets. */
export interface DocBudgetRequestLike {
  maxChars?: number
  symbols?: readonly string[]
  members?: readonly string[]
  sections?: readonly string[]
  search?: readonly string[]
  fullView?: boolean
  /** True when this package entry is prospective (not installed on disk). */
  prospective?: boolean
  /** Minimum content characters required for this item's atomic required declarations or Quick Start. */
  requiredFloor?: number
}

/**
 * True when a package entry in a multi-package batch explicitly requests detailed material
 * (`symbols`, `members`, `section`/`sections`, `search`, or `view: "full"`).
 * Supplying `max_chars` is strictly a hard output ceiling, never a request for more detail.
 */
export function isDetailedDocBatchRequest(req: DocBudgetRequestLike): boolean {
  return (
    req.fullView === true ||
    (req.symbols?.length ?? 0) > 0 ||
    (req.members?.length ?? 0) > 0 ||
    (req.sections?.length ?? 0) > 0 ||
    (req.search?.length ?? 0) > 0
  )
}

/**
 * Compute the Wave 29d documentation content allowance for one package request:
 * - Explicit item `maxChars`: authoritative within `[500, hardSingle]`
 * - Explicit `view: "full"`: `7_800`
 * - Targeted `symbols`/`members`: `Math.min(7_800, 4_000 + 600 * Math.max(0, selectorCount - 1))`
 * - Section or search: `4_000`
 * - Bare prospective package: `2_000`
 * - Bare installed package: `3_000`
 */
export function computeDocItemAllowance(
  req: DocBudgetRequestLike,
  options: { prospective?: boolean; hardSingle?: number } = {},
): number {
  const hardSingle = Math.max(
    500,
    Math.min(options.hardSingle ?? DOC_ALLOWANCE_MAX_PER_PACKAGE, DOC_ALLOWANCE_MAX_PER_PACKAGE),
  )
  const explicit = clampExplicitDocMaxChars(req.maxChars, hardSingle)
  if (explicit !== undefined) return explicit
  if (req.fullView === true) return hardSingle
  const selectorCount = (req.symbols?.length ?? 0) + (req.members?.length ?? 0)
  if (selectorCount > 0) {
    return Math.min(
      hardSingle,
      DOC_ALLOWANCE_TARGETED_BASE + DOC_ALLOWANCE_TARGETED_STEP * Math.max(0, selectorCount - 1),
    )
  }
  const hasDocSelectors = (req.sections?.length ?? 0) > 0 || (req.search?.length ?? 0) > 0
  if (hasDocSelectors) {
    return Math.min(hardSingle, DOC_ALLOWANCE_SECTION_OR_SEARCH)
  }
  const isProspective =
    req.prospective === true || (options.prospective === true && req.prospective !== false)
  return Math.min(
    hardSingle,
    isProspective ? DOC_ALLOWANCE_BARE_PROSPECTIVE : DOC_ALLOWANCE_BARE_INSTALLED,
  )
}

/** Resolved Wave 29d documentation content budget and independent serialized ceiling. */
export interface ResolvedDocBatchBudgets {
  /** Authoritative documentation content character allowance for the response. */
  totalBudget: number
  /** Per-entry hard content caps (explicit item `max_chars`, or `hardSingle` when batch exceeds it). */
  entryCaps: Array<number | undefined>
  /** Per-entry Wave 29d content allowances (used for order-independent fair floor allocation). */
  itemAllowances: number[]
  /** Independent final serialized response ceiling (10,000 single / 32,000 batch, or explicit `max_chars`). */
  serializedCap: number
  /** Present when the caller supplied an authoritative explicit aggregate ceiling. */
  explicitTotal?: number
}

/**
 * Compute unified Wave 29d documentation content budgets and independent serialized ceilings
 * for `read_package_doc` and `mlcl docs`:
 * - Bare prospective package: 2,000c
 * - Bare installed package: 3,000c
 * - Targeted symbols/members: `min(7_800, 4_000 + 600 * max(0, selectorCount - 1))`
 * - Section or search: 4,000c
 * - Explicit `view: "full"`: 7,800c (maximum per package: 7,800c)
 * - Automatic batch soft ceiling: `min(16_000, sum(itemAllowances))`
 * - Expanded batch hard ceiling: `min(24_000, max(automaticBatch, sum(requiredFloors)))`
 * - Final serialized response caps: 10,000c single / 32,000c batch
 * - Explicit aggregate `max_chars` remains authoritative (never pads responses to allowance).
 */
export function resolveDocBatchBudgets(
  requests: ReadonlyArray<DocBudgetRequestLike>,
  outerMaxChars: number | undefined,
  defaults: {
    defaultSingle?: number
    defaultBatch?: number
    softBatch?: number
    defaultProspectiveBatch?: number
    defaultTargetedBatch?: number
    defaultExplicitBatch?: number
    hardSingle?: number
    hardBatch?: number
    /** True when this batch resolves prospective (not installed) packages. */
    prospective?: boolean
    /** Optional per-entry minimum content chars required for atomic declarations or Quick Starts. */
    requiredFloors?: ReadonlyArray<number | undefined>
  } = {},
): ResolvedDocBatchBudgets {
  const hardSingle = Math.max(
    500,
    Math.min(defaults.hardSingle ?? DOC_ALLOWANCE_MAX_PER_PACKAGE, DOC_ALLOWANCE_MAX_PER_PACKAGE),
  )
  if (requests.length <= 1) {
    const clampedOuter = clampExplicitDocMaxChars(outerMaxChars, hardSingle)
    const inner = clampExplicitDocMaxChars(requests[0]?.maxChars, hardSingle)
    const explicit = combineExplicitMaxChars(clampedOuter, inner, hardSingle)
    const computedDefault =
      requests.length === 1
        ? computeDocItemAllowance(
            { ...requests[0]!, maxChars: undefined },
            { prospective: defaults.prospective, hardSingle },
          )
        : Math.max(
            500,
            Math.min(defaults.defaultSingle ?? DOC_ALLOWANCE_BARE_INSTALLED, hardSingle),
          )
    const totalBudget = explicit !== undefined ? Math.min(explicit, hardSingle) : computedDefault
    const serializedCap =
      explicit !== undefined
        ? Math.min(totalBudget, DOC_SERIALIZED_SINGLE_MAX_CHARS)
        : DOC_SERIALIZED_SINGLE_MAX_CHARS
    return {
      totalBudget,
      entryCaps: requests.length === 1 ? [totalBudget] : [],
      itemAllowances: requests.length === 1 ? [computedDefault] : [],
      serializedCap,
      ...(explicit !== undefined ? { explicitTotal: totalBudget } : {}),
    }
  }

  const hardBatch = Math.max(
    500,
    Math.min(defaults.hardBatch ?? DOC_BATCH_HARD_MAX_CHARS, DOC_BATCH_HARD_MAX_CHARS),
  )
  const softBatch = Math.max(
    500,
    Math.min(defaults.softBatch ?? DOC_BATCH_SOFT_MAX_CHARS, hardBatch),
  )
  const clampedOuter = clampExplicitDocMaxChars(outerMaxChars, hardBatch)
  const itemAllowances = requests.map((req) =>
    computeDocItemAllowance(req, { prospective: defaults.prospective, hardSingle }),
  )
  const sumItemAllowances = itemAllowances.reduce((sum, n) => sum + n, 0)
  const automaticBatch = Math.max(500, Math.min(softBatch, sumItemAllowances))
  const sumRequiredFloors = requests.reduce((sum, req, idx) => {
    const rawFloor = defaults.requiredFloors?.[idx] ?? req.requiredFloor
    if (rawFloor === undefined || !Number.isFinite(rawFloor) || rawFloor <= 0) return sum
    const itemHard = clampExplicitDocMaxChars(req.maxChars, hardSingle) ?? hardSingle
    return sum + Math.min(Math.floor(rawFloor), itemHard)
  }, 0)
  const expandedBatch = Math.max(
    500,
    Math.min(hardBatch, Math.max(automaticBatch, sumRequiredFloors)),
  )

  let totalBudget = expandedBatch
  if (clampedOuter !== undefined) {
    totalBudget = clampedOuter
  }
  const allExplicitItemCaps = requests.every((req) => req.maxChars !== undefined)
  if (allExplicitItemCaps) {
    const sepReserve = Math.max(0, requests.length - 1) * 7
    const sumExplicitItemCaps = requests.reduce(
      (sum, req) => sum + (clampExplicitDocMaxChars(req.maxChars, hardSingle) ?? hardSingle),
      0,
    )
    totalBudget = Math.max(500, Math.min(totalBudget, sumExplicitItemCaps + sepReserve))
  }

  const entryCaps = requests.map((req) => {
    const itemCap = clampExplicitDocMaxChars(req.maxChars, hardSingle)
    if (itemCap !== undefined) return Math.min(itemCap, totalBudget)
    return totalBudget > hardSingle ? hardSingle : undefined
  })
  const serializedCap =
    clampedOuter !== undefined
      ? Math.min(totalBudget, DOC_SERIALIZED_BATCH_MAX_CHARS)
      : DOC_SERIALIZED_BATCH_MAX_CHARS
  return {
    totalBudget,
    entryCaps,
    itemAllowances,
    serializedCap,
    ...(clampedOuter !== undefined ? { explicitTotal: totalBudget } : {}),
  }
}

/** Default maximum number of symbols auto-selected when callers omit `symbols`. */
export const CONTRACT_DEFAULT_MAX_AUTO_SYMBOLS = 8

/** Default and hard-capped transitive type-following depth. */
export const CONTRACT_DEFAULT_MAX_DEPTH = 2
export const CONTRACT_HARD_MAX_DEPTH = 5

/** Default and hard-capped count of automatically followed referenced types. */
export const CONTRACT_DEFAULT_MAX_REFERENCED_TYPES = 10
export const CONTRACT_HARD_MAX_REFERENCED_TYPES = 48

/**
 * Framework HTTP/routing plumbing types deprioritized in `Referenced types:` budget
 * allocation so they never evict explicitly requested domain symbols or input/output types.
 */
export const FRAMEWORK_PLUMBING_TYPE_NAMES: ReadonlySet<string> = new Set([
  'MoleculeRequest',
  'MoleculeResponse',
  'MoleculeNextFunction',
  'MoleculeRequestHandler',
  'MoleculeRouter',
  'Router',
  'RequestHandler',
  'NextFunction',
])

/** Resolution source of a package contract. */
export type PackageContractSource =
  'installed' | 'local-overlay' | 'catalog' | 'registry' | 'missing'

/** Input fields defining a canonical documentation, cursor, deduplication, and cache scope key. */
export interface DocScopeKeyInput {
  packageName: string
  version?: string
  resolvedSubpath: string
  source?: string
  selectors?: {
    view?: string
    symbols?: readonly string[]
    members?: readonly string[]
    sections?: readonly string[]
    search?: readonly string[]
    page?: number
  }
  contentDigest?: string
}

/**
 * Build a deterministic scope key over `(packageName, version, resolvedSubpath, selectors, contentDigest)`
 * so documentation caches, cursors, and deduplication never alias distinct subpaths, versions,
 * or overlay artifacts onto each other.
 */
export function buildDocScopeKey(input: DocScopeKeyInput): string {
  // Preserve caller selector order while deduplicating: symbol order determines shared-member
  // ownership during inherited member deduplication, and section/search order governs output order.
  const normList = (items: readonly string[] | undefined): string[] =>
    items ? [...new Set(items.map((s) => s.trim()).filter(Boolean))] : []
  const normSubpath = normalizeSubpath(input.resolvedSubpath)
  const resolvedSubpath = normSubpath.valid ? normSubpath.subpath : input.resolvedSubpath.trim()
  return JSON.stringify({
    packageName: input.packageName.trim(),
    version: input.version?.trim() || '',
    resolvedSubpath,
    ...(input.source ? { source: input.source } : {}),
    selectors: {
      view: input.selectors?.view ?? '',
      symbols: normList(input.selectors?.symbols),
      members: normList(input.selectors?.members),
      sections: normList(input.selectors?.sections),
      search: normList(input.selectors?.search),
      page: input.selectors?.page ?? 1,
    },
    contentDigest: input.contentDigest ?? '',
  })
}

/** Wiring metadata explaining how a package integrates into a project. */
export interface PackageWiringInfo {
  /** Core package implemented by this provider, if any. */
  implements?: string
  /** Canonical wiring kind from `package-wiring-plan.ts`. */
  kind?: string
  /** Whether the scaffold or project has already wired this package, if known. */
  wired?: boolean
  /** Startup wiring call when manual wiring is needed (verified against exports). */
  snippet?: string
  /** Optional concise wiring note (e.g. configuration requirement or unresolved explanation). */
  note?: string
  /** Provider packages available when a core has no provider installed yet. */
  needsProvider?: string[]
  /** Environment variables read by this package. */
  envVars?: Array<{ name: string; required: boolean }>
  /** Transitive `@molecule/*` runtime install closure required for clean installs. */
  installClosure?: string[]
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
  /**
   * Requested symbol names in the same contract that expose this identical resolved member
   * (same canonical declaration identity, normalized signature, optionality, readonly flag,
   * and overload set). Set during resolution-time deduplication when 2+ symbols share it.
   */
  sharedBy?: string[]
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

/** Resolved inherited public members grouped by ancestor interface. */
export interface ContractInheritedGroup {
  /** Ancestor interface name (e.g. `BaseConfig`, `UIClassMapPrimitives`). */
  parentName: string
  /** Owning package name when inherited from another package. */
  packageName?: string
  /** Exact member signatures (all members when compact; representative signatures when large). */
  signatures: string[]
  /** Inherited public method names from this ancestor (excluding overridden members). */
  methodNames: string[]
  /** Inherited public property names from this ancestor (excluding overridden members). */
  propertyNames: string[]
  /** Total inherited public members from this ancestor (excluding overridden members). */
  totalMembers: number
}

/**
 * Summarize a list of member names cleanly within `budget` characters:
 * - Lists every name verbatim when the joined list fits.
 * - Otherwise groups camelCase families sharing a leading word stem (`>= 3` members) into
 *   compact `stem*(a, b, +N)` entries and ranks concise core tokens ahead of verbose compound
 *   names while preserving declaration order on ties.
 */
export function summarizeGroupedMemberNames(names: readonly string[], budget: number): string {
  if (names.length === 0 || budget <= 0) return ''
  const full = names.join(', ')
  if (full.length <= budget) return full

  const byPrefix = new Map<string, string[]>()
  for (const name of names) {
    const match = /^([a-z]+)/.exec(name)
    const stem = match ? match[1]! : name
    const list = byPrefix.get(stem) ?? []
    list.push(name)
    byPrefix.set(stem, list)
  }

  const items: Array<{ text: string; rankLen: number; order: number }> = []
  const emittedPrefix = new Set<string>()
  for (let i = 0; i < names.length; i++) {
    const name = names[i]!
    const match = /^([a-z]+)/.exec(name)
    const stem = match ? match[1]! : name
    const group = byPrefix.get(stem)!
    if (group.length >= 3) {
      if (emittedPrefix.has(stem)) continue
      emittedPrefix.add(stem)
      const byShort = [...group].sort((a, b) => a.length - b.length)
      const sample = byShort.slice(0, 2).join(', ')
      items.push({
        text: `${stem}*(${sample}, +${group.length - 2})`,
        rankLen: byShort[0]!.length,
        order: i,
      })
    } else {
      items.push({ text: name, rankLen: name.length, order: i })
    }
  }

  items.sort((a, b) => a.rankLen - b.rankLen || a.order - b.order)
  const out: string[] = []
  let len = 0
  let omitted = 0
  for (const item of items) {
    const add = (out.length > 0 ? 2 : 0) + item.text.length
    if (len + add + 16 > budget) {
      omitted++
      continue
    }
    out.push(item.text)
    len += add
  }
  if (out.length === 0) {
    const first = items[0]!.text
    return first.length <= budget ? first : `${first.slice(0, Math.max(1, budget - 3))}...`
  }
  return omitted > 0 ? `${out.join(', ')}, +${omitted} more` : out.join(', ')
}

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
    /** Package-owned props omitted for budget (strictly separate from inherited HTML/ARIA props). */
    omittedOwnMembers?: string[]
    /** Count of genuinely inherited HTML/ARIA/DOM plumbing props collapsed from the summary. */
    omittedInheritedDomCount?: number
    /** True when `declaration` already includes an inline summary comment for omitted/inherited props. */
    summarizedInheritedDom?: boolean
  }
  /** Resolved inherited public members grouped by ancestor interface (for `interface X extends ...`). */
  inheritedGroups?: ContractInheritedGroup[]
  /** Compact own member-name inventory when a large interface/class has many own members. */
  ownMemberIndex?: {
    methods: string[]
    properties: string[]
  }
  /** Focused member signatures when the caller requested specific `members`. */
  selectedMembers?: ContractMemberSummary[]
  /**
   * Requested member names whose identical inherited signatures were deduplicated onto
   * another requested symbol in the same contract (annotated via `sharedBy`).
   */
  sharedSelectedMembers?: string[]
  /** Requested `members` not present on this symbol's type. */
  missingMembers?: string[]
  /** Concise behavioral defaults, thrown errors, and constraints from JSDoc. */
  notes?: string[]
  /** Names of depth-1 referenced types directly required by this symbol's signature or members. */
  directReferencedTypes?: string[]
  /** Owning package name when re-exported from another package. */
  definedInPackage?: string
  /** True when the caller explicitly requested this symbol via `symbols`. */
  requested?: boolean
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
  | 'declaration_mismatch'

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
  /**
   * Concise installed-package runtime behavior notes (~500-900 chars when present in the
   * installed README or module JSDoc: CSS custom properties, data-* selectors, built-in client
   * interactions, documented router HTTP statuses, and detail section names).
   */
  behaviorNotes?: string[]
  /** Compact topic index of substantive README section headings for bare contract discovery. */
  topics?: string[]
  /** Complete, minimal runnable example (never sliced mid-code). */
  example?: {
    sourcePackage: string
    /** Exact import specifier this example targets (e.g. `@molecule/api-static-site/annotated`). */
    importPath?: string
    /** Package version this example was authored for, when known. */
    version?: string
    /** Provenance of this example. */
    source?: 'installed' | 'local-overlay' | 'registry'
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
  /** Content digest of the resolved entry point and its manifest/README/dependencies. */
  contentDigest?: string
  /** Exact overlay artifact digest when resolved from an opt-in local dev overlay. */
  overlayDigest?: string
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
  example?: {
    sourcePackage: string
    importPath?: string
    version?: string
    source?: 'installed' | 'local-overlay' | 'registry'
    code: string
  }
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
 * Remove em-dashes (`\u2014`) strictly inside JS/TS single-line (`//`) and block (`/* ... *\/`)
 * comments while preserving literal string data (`'...'`, `"..."`, and template literal text).
 */
export function stripCommentEmDashes(code: string): string {
  if (!code.includes('\u2014')) return code
  let out = ''
  let i = 0
  const len = code.length
  while (i < len) {
    const ch = code[i]!
    const next = code[i + 1]
    if (ch === "'" || ch === '"') {
      const quote = ch
      out += ch
      i++
      while (i < len) {
        const c = code[i]!
        out += c
        i++
        if (c === '\\' && i < len) {
          out += code[i]!
          i++
          continue
        }
        if (c === quote) break
      }
      continue
    }
    if (ch === '`') {
      out += ch
      i++
      while (i < len) {
        const c = code[i]!
        out += c
        i++
        if (c === '\\' && i < len) {
          out += code[i]!
          i++
          continue
        }
        if (c === '`') break
      }
      continue
    }
    if (ch === '/' && next === '/') {
      const start = i
      i += 2
      while (i < len && code[i] !== '\n') i++
      out += stripEmDashes(code.slice(start, i))
      continue
    }
    if (ch === '/' && next === '*') {
      const start = i
      i += 2
      while (i < len) {
        if (code[i] === '*' && code[i + 1] === '/') {
          i += 2
          break
        }
        i++
      }
      out += stripEmDashes(code.slice(start, i))
      continue
    }
    out += ch
    i++
  }
  return out
}

/**
 * Remove em-dashes (`\u2014`) from Markdown prose outside fenced code blocks and from JS/TS
 * comments inside fenced code blocks, while preserving literal program string data.
 */
export function stripMarkdownEmDashes(markdown: string): string {
  if (!markdown.includes('\u2014')) return markdown
  const lines = markdown.split('\n')
  const out: string[] = []
  let fenceChar: string | null = null
  let fenceLen = 0
  let fenceBuf: string[] = []
  const flushFence = (): void => {
    if (fenceBuf.length === 0) return
    out.push(stripCommentEmDashes(fenceBuf.join('\n')))
    fenceBuf = []
  }
  for (const line of lines) {
    const openMatch = /^\s*(?:\d+:\s*)?(`{3,}|~{3,})/.exec(line)
    if (fenceChar === null) {
      if (openMatch?.[1]) {
        fenceChar = openMatch[1][0]!
        fenceLen = openMatch[1].length
        out.push(line)
        continue
      }
      out.push(stripEmDashes(line))
    } else {
      const closeMatch = /^\s*(?:\d+:\s*)?(`{3,}|~{3,})\s*$/.exec(line)
      if (closeMatch?.[1] && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
        flushFence()
        out.push(line)
        fenceChar = null
        fenceLen = 0
      } else {
        fenceBuf.push(line)
      }
    }
  }
  flushFence()
  return out.join('\n')
}

/**
 * Extract all unique module specifiers imported or required by a JS/TS snippet
 * (`from '...'`, `import('...')`, `require('...')`), ignoring comments.
 */
export function extractImportSpecifiersFromCode(code: string): string[] {
  const withoutComments = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const out: string[] = []
  const add = (spec: string | undefined): void => {
    const clean = spec?.trim()
    if (clean && !out.includes(clean)) out.push(clean)
  }
  for (const m of withoutComments.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) add(m[1])
  for (const m of withoutComments.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) add(m[1])
  for (const m of withoutComments.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) add(m[1])
  return out
}

/**
 * Verify that a candidate Quick Start example matches the exact resolved package, import path,
 * subpath, version (when declared on both sides), and exported symbols. Rejects root-only
 * examples for subpath requests, mismatched versions, and examples importing removed symbols.
 */
export function isExampleCompatibleWithTarget(
  example: {
    sourcePackage: string
    importPath?: string
    version?: string
    source?: 'installed' | 'local-overlay' | 'registry'
    code: string
  },
  target: {
    packageName: string
    importPath: string
    subpath: string
    version?: string
    allExports: readonly string[]
    implementsTarget?: string
  },
): boolean {
  const code = example.code.trim()
  if (!code) return false
  if (example.version && target.version && example.version !== target.version) {
    return false
  }
  const allowedTargets = new Set<string>([target.importPath])
  if (target.subpath === '.' && target.implementsTarget) {
    allowedTargets.add(target.implementsTarget)
  }
  if (example.importPath && !allowedTargets.has(example.importPath)) {
    return false
  }
  const specifiers = extractImportSpecifiersFromCode(code)
  if (target.subpath !== '.') {
    // Subpath requests MUST NEVER receive root-only examples (e.g. `defineSiteHooks` from root
    // `@molecule/api-static-site` for `@molecule/api-static-site/annotated`).
    if (specifiers.length > 0) {
      if (!specifiers.includes(target.importPath)) return false
    } else if (example.source === 'registry' || example.importPath !== target.importPath) {
      return false
    }
  } else if (specifiers.length > 0) {
    const importsThisPackageSubpathOnly =
      specifiers.some((s) => s.startsWith(`${target.packageName}/`)) &&
      !specifiers.some((s) => allowedTargets.has(s))
    if (importsThisPackageSubpathOnly) return false
  }
  if (target.allExports.length > 0) {
    const exportSet = new Set(target.allExports)
    const imported = extractQuickStartImportSymbols(code, target.importPath)
    const allImported = [...imported.values, ...imported.types]
    if (allImported.some((sym) => !exportSet.has(sym))) {
      return false
    }
  }
  return true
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

function boundedEditDistance(a: string, b: string, maxDist: number): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const curr = new Array<number>(b.length + 1)
    curr[0] = i
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      const val = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost)
      curr[j] = val
      if (val < rowMin) rowMin = val
    }
    if (rowMin > maxDist) return maxDist + 1
    prev = curr
  }
  return prev[b.length]!
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1
  if (singularToken(a) === singularToken(b)) return 0.95
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.75
  const minLen = Math.min(a.length, b.length)
  if (minLen >= 5) {
    const maxDist = minLen >= 8 ? 2 : 1
    const dist = boundedEditDistance(a, b, maxDist)
    if (dist === 1) return 0.7
    if (dist === 2 && minLen >= 8) return 0.55
  }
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

/**
 * Extract imported symbol names from Quick Start or `@example` code snippets so callers
 * can feed verified primary APIs into `prioritySymbols`.
 *
 * When `targetImportPath` is provided, only imports whose specifier matches it (or its
 * bare package when `targetImportPath` has no subpath) are collected. Value imports are
 * returned separately from `type`-only imports so value callables rank ahead of types.
 */
export function extractQuickStartImportSymbols(
  source: string,
  targetImportPath?: string,
): { values: string[]; types: string[] } {
  const values: string[] = []
  const types: string[] = []
  const seenValues = new Set<string>()
  const seenTypes = new Set<string>()
  const addValue = (name: string): void => {
    const clean = name.trim()
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(clean) && !seenValues.has(clean)) {
      seenValues.add(clean)
      values.push(clean)
    }
  }
  const addType = (name: string): void => {
    const clean = name.trim()
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(clean) && !seenTypes.has(clean)) {
      seenTypes.add(clean)
      types.push(clean)
    }
  }

  const importRe = /\bimport\s+(type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g
  let match: RegExpExecArray | null
  while ((match = importRe.exec(source)) !== null) {
    const isImportType = Boolean(match[1])
    const clause = match[2] ?? ''
    const specifier = match[3] ?? ''
    if (targetImportPath && specifier !== targetImportPath) continue
    const braceStart = clause.indexOf('{')
    const braceEnd = clause.lastIndexOf('}')
    if (braceStart === -1 || braceEnd <= braceStart) continue
    const inner = clause.slice(braceStart + 1, braceEnd)
    for (const rawItem of inner.split(',')) {
      const item = rawItem
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '')
        .trim()
      if (!item) continue
      const isItemType = isImportType || /^type\s+/.test(item)
      const withoutType = item.replace(/^type\s+/, '').trim()
      const orig = withoutType.split(/\s+as\s+/)[0]?.trim() ?? ''
      if (!orig) continue
      if (isItemType) addType(orig)
      else addValue(orig)
    }
  }

  return { values, types }
}

/** Raw single-entry request accepted by CLI, stdio MCP, and hosted MCP doc tools. */
export interface RawPackageDocRequest {
  name: string
  subpath?: string
  view?: 'contract' | 'doc' | 'full'
  symbols?: readonly string[]
  members?: readonly string[]
  search?: string | readonly string[]
  section?: string
  sections?: readonly string[]
  /** Optional per-entry character budget ceiling (camelCase or snake_case `max_chars`). */
  maxChars?: number
  max_chars?: number
}

/** One entry in a `packages` batch before top-level default `name` resolution. */
export type BatchPackageDocInputItem =
  string | (Omit<RawPackageDocRequest, 'name'> & { name?: string })

/** Top-level arguments accepted by `read_package_doc` across stdio and hosted MCP. */
export interface RawReadPackageDocCall {
  name?: string
  subpath?: string
  view?: 'contract' | 'doc' | 'full'
  symbols?: readonly string[]
  members?: readonly string[]
  search?: string | readonly string[]
  section?: string
  sections?: readonly string[]
  maxChars?: number
  max_chars?: number
  packages?: readonly BatchPackageDocInputItem[]
}

function cleanOptionalString(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function cleanOptionalStringList(values: readonly string[] | undefined): string[] | undefined {
  if (values === undefined) return undefined
  const out: string[] = []
  for (const raw of values) {
    const trimmed = raw.trim()
    if (trimmed && !out.includes(trimmed)) out.push(trimmed)
  }
  return out.length > 0 ? out : undefined
}

function cleanOptionalSearchValue(
  value: string | readonly string[] | undefined,
): string | string[] | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'string') return cleanOptionalString(value)
  return cleanOptionalStringList(value)
}

function hasAnyValidSelectorFields(fields: {
  view?: 'contract' | 'doc' | 'full'
  subpath?: string
  symbols?: readonly string[]
  members?: readonly string[]
  section?: string
  sections?: readonly string[]
  search?: string | readonly string[]
}): boolean {
  return (
    fields.view !== undefined ||
    fields.subpath !== undefined ||
    (fields.symbols?.length ?? 0) > 0 ||
    (fields.members?.length ?? 0) > 0 ||
    fields.section !== undefined ||
    (fields.sections?.length ?? 0) > 0 ||
    (typeof fields.search === 'string'
      ? fields.search.length > 0
      : (fields.search?.length ?? 0) > 0)
  )
}

function normalizeOptionalSelectors(
  raw: Omit<RawPackageDocRequest, 'name'>,
  hasSiblingBatchEntry = false,
  maxCharsHardCap: number = DOC_MAX_CHARS_HARD_CAP,
): { ok: true; cleaned: Omit<RawPackageDocRequest, 'name'> } | { ok: false; error: string } {
  const cleanedMaxChars = combineExplicitMaxChars(raw.maxChars, raw.max_chars, maxCharsHardCap)
  const cleaned: Omit<RawPackageDocRequest, 'name'> = {
    subpath: cleanOptionalString(raw.subpath),
    view: raw.view,
    symbols: cleanOptionalStringList(raw.symbols),
    members: cleanOptionalStringList(raw.members),
    section: cleanOptionalString(raw.section),
    sections: cleanOptionalStringList(raw.sections),
    search: cleanOptionalSearchValue(raw.search),
    ...(cleanedMaxChars !== undefined ? { maxChars: cleanedMaxChars } : {}),
  }

  const searchWasBlank = raw.search !== undefined && cleaned.search === undefined
  if (searchWasBlank && !hasAnyValidSelectorFields(cleaned) && !hasSiblingBatchEntry) {
    return {
      ok: false,
      error:
        '`search` must be a non-empty string or non-empty array of up to 6 search terms (or omit `search` for contract view).',
    }
  }
  return { ok: true, cleaned }
}

/**
 * Normalize top-level `name` and `packages` inputs into a concrete list of
 * {@link RawPackageDocRequest} entries. Matches the IDE's default-name normalization when
 * both `name` and `packages` are passed unambiguously:
 * - If any object entry in `packages` omits `name`, top-level `name` provides the default.
 * - If every entry in `packages` already provides `name` and top-level `name` matches one
 *   of them (same normalized package name), merges cleanly without error.
 * - If top-level `name` conflicts with every explicit package in `packages`, returns an
 *   actionable error instead of guessing.
 * - Treats blank optional selectors (`section: ""`, whitespace strings, empty optional arrays)
 *   as absent when a valid package/selector is present, while still rejecting truly invalid
 *   requests (missing package, empty batch, or bare blank `search`).
 */
export function resolveReadPackageDocRawInputs(
  call: RawReadPackageDocCall,
  options: { defaultScope?: string } = {},
):
  | { ok: true; isBatchCall: boolean; inputs: RawPackageDocRequest[] }
  | { ok: false; error: string } {
  const { name, packages } = call
  const hasPackages = packages !== undefined
  const trimmedDefaultName = name?.trim()
  const hasName = trimmedDefaultName !== undefined && trimmedDefaultName.length > 0

  if (!hasPackages && !hasName) {
    return {
      ok: false,
      error: 'Provide `name` (a package) or `packages` (a batch of up to 8 packages).',
    }
  }

  if (hasPackages && packages.length === 0) {
    return {
      ok: false,
      error: '`packages` must contain 1 to 8 package entries.',
    }
  }

  const hasBatchSiblings = Boolean(hasPackages && packages.length > 1)
  const topSelectors = normalizeOptionalSelectors(
    {
      subpath: call.subpath,
      view: call.view,
      symbols: call.symbols,
      members: call.members,
      search: call.search,
      section: call.section,
      sections: call.sections,
      maxChars: call.maxChars,
      max_chars: call.max_chars,
    },
    hasBatchSiblings,
    hasBatchSiblings ? DOC_BATCH_HARD_MAX_CHARS : DOC_MAX_CHARS_HARD_CAP,
  )
  if (!topSelectors.ok) {
    return topSelectors
  }
  const {
    subpath,
    view,
    symbols,
    members,
    search,
    section,
    sections,
    maxChars: outerMaxChars,
  } = topSelectors.cleaned

  if (!hasPackages) {
    return {
      ok: true,
      isBatchCall: false,
      inputs: [
        {
          name: trimmedDefaultName!,
          subpath,
          view,
          symbols,
          members,
          search,
          section,
          sections,
          ...(outerMaxChars !== undefined ? { maxChars: outerMaxChars } : {}),
        },
      ],
    }
  }

  let defaultSpec: NormalizedPackageSpecifier | undefined
  if (hasName) {
    defaultSpec = normalizePackageSpecifier(trimmedDefaultName!, undefined, options)
    if (!defaultSpec.valid) {
      return {
        ok: false,
        error: defaultSpec.error ?? `Invalid default package name "${trimmedDefaultName}".`,
      }
    }
  }

  let usedDefaultName = false
  const resolved: RawPackageDocRequest[] = []
  const explicitPackageNames = new Set<string>()
  const hasSiblings = packages.length > 1

  for (const raw of packages) {
    if (typeof raw === 'string') {
      const trimmedPkg = raw.trim()
      if (!trimmedPkg) {
        return {
          ok: false,
          error: 'Each entry in `packages` must specify a non-empty package name.',
        }
      }
      const spec = normalizePackageSpecifier(trimmedPkg, subpath, options)
      if (spec.valid) explicitPackageNames.add(spec.packageName)
      resolved.push({
        name: trimmedPkg,
        subpath,
        view,
        symbols,
        members,
        search,
        section,
        sections,
        ...(!hasSiblings && outerMaxChars !== undefined ? { maxChars: outerMaxChars } : {}),
      })
      continue
    }
    const itemName = raw.name?.trim()
    const itemExplicitMax = combineExplicitMaxChars(
      raw.maxChars,
      raw.max_chars,
      DOC_MAX_CHARS_HARD_CAP,
    )
    const effectiveItemMax = hasSiblings
      ? itemExplicitMax
      : combineExplicitMaxChars(outerMaxChars, itemExplicitMax, DOC_MAX_CHARS_HARD_CAP)
    const itemSelectors = normalizeOptionalSelectors(
      {
        subpath: raw.subpath ?? subpath,
        view: raw.view ?? view,
        symbols: raw.symbols ?? symbols,
        members: raw.members ?? members,
        search: raw.search !== undefined ? raw.search : !itemName ? search : undefined,
        section: raw.section !== undefined ? raw.section : !itemName ? section : undefined,
        sections: raw.sections !== undefined ? raw.sections : !itemName ? sections : undefined,
        ...(effectiveItemMax !== undefined ? { maxChars: effectiveItemMax } : {}),
      },
      hasSiblings,
      DOC_MAX_CHARS_HARD_CAP,
    )
    if (!itemSelectors.ok) {
      return itemSelectors
    }
    if (!itemName) {
      if (!hasName) {
        return {
          ok: false,
          error:
            'Each object entry in `packages` must specify `name` unless a top-level default `name` is provided.',
        }
      }
      usedDefaultName = true
      resolved.push({
        ...itemSelectors.cleaned,
        name: trimmedDefaultName!,
      })
      continue
    }
    const spec = normalizePackageSpecifier(itemName, itemSelectors.cleaned.subpath, options)
    if (spec.valid) explicitPackageNames.add(spec.packageName)
    resolved.push({
      ...itemSelectors.cleaned,
      name: itemName,
    })
  }

  if (hasName && defaultSpec && !usedDefaultName) {
    if (!explicitPackageNames.has(defaultSpec.packageName)) {
      return {
        ok: false,
        error: `Top-level \`name\` ("${defaultSpec.packageName}") does not match any entry in \`packages\`. Omit \`name\` when every \`packages\` entry specifies its own package, or include "${defaultSpec.packageName}" inside \`packages\`.`,
      }
    }
    const hasTopLevelDocSelectors =
      section !== undefined || (sections?.length ?? 0) > 0 || search !== undefined
    if (hasTopLevelDocSelectors) {
      resolved.unshift({
        name: trimmedDefaultName!,
        subpath,
        view,
        symbols,
        members,
        search,
        section,
        sections,
        ...(!hasSiblings && outerMaxChars !== undefined ? { maxChars: outerMaxChars } : {}),
      })
    }
  }

  return { ok: true, isBatchCall: true, inputs: resolved }
}

/** Normalized, coalesced request processed by the single shared doc/contract pipeline. */
export interface NormalizedPackageDocRequest {
  rawName: string
  packageName: string
  subpath: string
  importPath: string
  valid: boolean
  error?: string
  includeContract: boolean
  /** True when the caller explicitly asked for contract mode (`view: "contract"` or `symbols`/`members`). */
  explicitContract: boolean
  /** Explicitly requested symbols (deduplicated). */
  symbols?: string[]
  /** True when at least one merged contract request asked for auto-selected symbols. */
  autoSelectSymbols: boolean
  /** Explicitly requested members (deduplicated). */
  members?: string[]
  /** Requested README sections (deduplicated, preserving order). */
  sections: string[]
  /** Requested literal search terms (deduplicated, preserving order). */
  search: string[]
  /** True when the caller explicitly requested `view: "full"`. */
  fullView?: boolean
  /** Optional explicit per-entry character budget ceiling (clamped to `[500, 7800]`). */
  maxChars?: number
}

/** True when a raw request explicitly selects contract mode via `view: "contract"` or `symbols`/`members`. */
export function isExplicitContractDocRequest(req: RawPackageDocRequest): boolean {
  if (req.view === 'contract') return true
  if (req.view === 'doc' || req.view === 'full') return false
  return (
    Boolean(req.symbols?.some((s) => s.trim().length > 0)) ||
    Boolean(req.members?.some((m) => m.trim().length > 0))
  )
}

/**
 * True when a raw `read_package_doc` / `mlcl docs` request should run contract resolution.
 * Bare `{ name }` requests default to contract-first view (principal exports, Quick Start,
 * behavioral defaults, and compact topic index) unless an explicit doc selector (`section`,
 * `sections`, `search`) or explicit `view: "doc"` / `view: "full"` was requested.
 * Explicit `symbols`/`members` selectors always trigger contract resolution even when combined
 * with `section`/`sections`/`search`, so selector coalescing is order-independent.
 */
export function isContractModeDocRequest(req: RawPackageDocRequest): boolean {
  if (req.view === 'contract') return true
  if (req.view === 'doc' || req.view === 'full') return false
  if (
    Boolean(req.symbols?.some((s) => s.trim().length > 0)) ||
    Boolean(req.members?.some((m) => m.trim().length > 0))
  ) {
    return true
  }
  const hasDocSelector =
    Boolean(req.section?.trim()) ||
    Boolean(req.sections && req.sections.some((s) => s.trim().length > 0)) ||
    (typeof req.search === 'string'
      ? req.search.trim().length > 0
      : Boolean(req.search && req.search.some((s) => s.trim().length > 0)))
  return !hasDocSelector
}

/**
 * Validate `page` pagination parameters so ambiguous page-only requests (e.g. `{ name, page: 2 }`
 * without `view: "full"`, or `page` on a multi-package batch) receive a crisp correction instead
 * of silently returning page 1 repeatedly.
 */
export function validateDocPageRequest(params: {
  page?: number
  view?: 'contract' | 'doc' | 'full'
  isBatchCall: boolean
  toolStyle?: 'mcp' | 'cli'
}): { ok: true } | { ok: false; error: string } {
  if (params.page === undefined) return { ok: true }
  const isCli = params.toolStyle === 'cli'
  if (params.isBatchCall) {
    return {
      ok: false,
      error: isCli
        ? '--page pagination only applies to a single package with --view full. For multi-package calls, pass --symbols/--members, --section, or --search.'
        : '`page` pagination only applies to a single package with `view: "full"`. For batches, request targeted `symbols`/`members`, `section`, or `search` per package.',
    }
  }
  if (params.view !== 'full') {
    return {
      ok: false,
      error: isCli
        ? '--page requires explicit --view full on a single package (default output is a compact contract, not paginated pages). Use --symbols/--members, --section, or --search for targeted lookups, or pass --view full with --section and --page.'
        : '`page` requires explicit `view: "full"` on a single package (bare `read_package_doc` returns a compact contract, not paginated pages). Use `symbols`/`members`, `section`, or `search` for targeted lookups, or pass `view: "full"` with `section` and `page` to paginate a long README section.',
    }
  }
  return { ok: true }
}

function appendUniqueStrings(target: string[], items: readonly string[] | undefined): void {
  if (!items) return
  for (const raw of items) {
    const trimmed = raw.trim()
    if (trimmed && !target.includes(trimmed)) target.push(trimmed)
  }
}

function appendUniqueCaseInsensitive(target: string[], items: readonly string[] | undefined): void {
  if (!items) return
  const seen = new Set(target.map((t) => t.toLowerCase()))
  for (const raw of items) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      target.push(trimmed)
    }
  }
}

/**
 * Normalize pure, mixed, and scalar package-doc requests through ONE shared pipeline,
 * coalescing repeated `(packageName, subpath)` entries in first-seen order without ever
 * discarding accompanying `sections` or `search` selectors on contract entries.
 */
export function normalizePackageDocRequests(
  inputs: readonly RawPackageDocRequest[],
  options: { defaultScope?: string } = {},
): NormalizedPackageDocRequest[] {
  const out: NormalizedPackageDocRequest[] = []
  const byKey = new Map<string, NormalizedPackageDocRequest>()

  for (const raw of inputs) {
    const spec = normalizePackageSpecifier(raw.name, raw.subpath, options)
    const includeContract = isContractModeDocRequest(raw)
    const explicitContract = isExplicitContractDocRequest(raw)
    const cleanSymbols: string[] = []
    appendUniqueStrings(cleanSymbols, raw.symbols)
    const cleanMembers: string[] = []
    appendUniqueStrings(cleanMembers, raw.members)
    const cleanSections: string[] = []
    if (raw.section !== undefined) appendUniqueCaseInsensitive(cleanSections, [raw.section])
    appendUniqueCaseInsensitive(cleanSections, raw.sections)
    const cleanSearch: string[] = []
    if (typeof raw.search === 'string') appendUniqueCaseInsensitive(cleanSearch, [raw.search])
    else appendUniqueCaseInsensitive(cleanSearch, raw.search)
    const autoSelectSymbols = includeContract && cleanSymbols.length === 0
    const fullView = raw.view === 'full'
    const itemMaxChars = combineExplicitMaxChars(
      raw.maxChars,
      raw.max_chars,
      DOC_MAX_CHARS_HARD_CAP,
    )

    if (!spec.valid) {
      out.push({
        rawName: raw.name,
        packageName: spec.packageName,
        subpath: spec.subpath,
        importPath: spec.importPath,
        valid: false,
        error: spec.error,
        includeContract,
        explicitContract,
        ...(cleanSymbols.length > 0 ? { symbols: cleanSymbols } : {}),
        autoSelectSymbols,
        ...(cleanMembers.length > 0 ? { members: cleanMembers } : {}),
        sections: cleanSections,
        search: cleanSearch,
        ...(fullView ? { fullView: true } : {}),
        ...(itemMaxChars !== undefined ? { maxChars: itemMaxChars } : {}),
      })
      continue
    }

    const key = `${spec.packageName}\0${spec.subpath}`
    const existing = byKey.get(key)
    if (!existing) {
      const normalized: NormalizedPackageDocRequest = {
        rawName: raw.name,
        packageName: spec.packageName,
        subpath: spec.subpath,
        importPath: spec.importPath,
        valid: true,
        includeContract,
        explicitContract,
        ...(cleanSymbols.length > 0 ? { symbols: cleanSymbols } : {}),
        autoSelectSymbols,
        ...(cleanMembers.length > 0 ? { members: cleanMembers } : {}),
        sections: cleanSections,
        search: cleanSearch,
        ...(fullView ? { fullView: true } : {}),
        ...(itemMaxChars !== undefined ? { maxChars: itemMaxChars } : {}),
      }
      byKey.set(key, normalized)
      out.push(normalized)
      continue
    }

    existing.includeContract = existing.includeContract || includeContract
    existing.explicitContract = existing.explicitContract || explicitContract
    if (fullView) existing.fullView = true
    if (cleanSymbols.length > 0) {
      existing.symbols ??= []
      appendUniqueStrings(existing.symbols, cleanSymbols)
    }
    if (cleanMembers.length > 0) {
      existing.members ??= []
      appendUniqueStrings(existing.members, cleanMembers)
    }
    // Preserve targeted symbols regardless of request order (a bare request followed by targeted
    // symbols must never downgrade or discard the targeted symbols during coalescing).
    existing.autoSelectSymbols =
      !(existing.symbols && existing.symbols.length > 0) &&
      (existing.autoSelectSymbols || autoSelectSymbols)
    appendUniqueCaseInsensitive(existing.sections, cleanSections)
    appendUniqueCaseInsensitive(existing.search, cleanSearch)
    const mergedMaxChars = combineExplicitMaxChars(existing.maxChars, itemMaxChars)
    if (mergedMaxChars !== undefined) existing.maxChars = mergedMaxChars
  }

  return out
}

const HEADING_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['interaction', 'interactions', 'behavior', 'behaviour', 'browser', 'runtime', 'event', 'events'],
  ['hook', 'hooks', 'selector', 'selectors', 'dom', 'attribute', 'attributes', 'data'],
  [
    'style',
    'styles',
    'styling',
    'stylesheet',
    'css',
    'custom',
    'property',
    'properties',
    'variable',
    'variables',
    'token',
    'tokens',
    'theme',
    'theming',
    'layout',
    'geometry',
  ],
  ['route', 'routes', 'endpoint', 'endpoints', 'http', 'api', 'handler', 'handlers'],
  ['schema', 'schemas', 'validation', 'validator', 'input', 'inputs', 'payload', 'limit', 'limits'],
  ['option', 'options', 'config', 'configuration', 'setting', 'settings', 'param', 'params'],
  ['search', 'query', 'queries', 'filter', 'filters', 'find', 'list'],
  [
    'auth',
    'authentication',
    'authorization',
    'access',
    'policy',
    'policies',
    'permission',
    'security',
  ],
  ['example', 'examples', 'usage', 'quick', 'start', 'quickstart'],
]

function headingTokenExpansion(tokens: readonly string[]): Set<string> {
  const expanded = new Set<string>()
  for (const raw of tokens) {
    const s = singularToken(raw)
    expanded.add(raw)
    expanded.add(s)
    for (const group of HEADING_SYNONYM_GROUPS) {
      if (group.includes(raw) || group.includes(s)) {
        for (const alias of group) expanded.add(singularToken(alias))
      }
    }
  }
  return expanded
}

/**
 * Find the closest Markdown section headings (`##`..`####`) in a README to a missed
 * section request, combining lexical heading similarity, synonym families (e.g.
 * `"Interactions"` <-> `"Browser Behavior"`, `"DOM Hooks"` <-> `"Selectors"`), and
 * section-body mentions outside fenced code blocks.
 */
export function findClosestReadmeHeadings(query: string, readme: string, limit = 4): string[] {
  const cleanQuery = query.replace(/`/g, '').trim()
  if (!cleanQuery || !readme) return []
  const cleanedReadme = readme.replace(/^\s*<!--[\s\S]*?-->\s*/, '')
  const lines = cleanedReadme.split('\n')

  interface ExtractedSection {
    level: number
    title: string
    cleanTitle: string
    lineIdx: number
    bodyText: string
  }

  const sections: ExtractedSection[] = []
  let fence: string | null = null
  const nonFenceLineFlags: boolean[] = new Array(lines.length).fill(false)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (marker) {
      if (fence === null) fence = marker[0]
      else if (marker[0] === fence) fence = null
      continue
    }
    if (fence !== null) continue
    nonFenceLineFlags[i] = true
    const m = line.match(/^(#{2,4})\s+(.+?)\s*#*\s*$/)
    if (m) {
      const title = m[2]!.trim()
      const cleanTitle = title.replace(/`/g, '').replace(/[*_]+/g, '').trim()
      sections.push({
        level: m[1]!.length,
        title,
        cleanTitle,
        lineIdx: i,
        bodyText: '',
      })
    }
  }
  if (sections.length === 0) return []

  for (let s = 0; s < sections.length; s++) {
    const cur = sections[s]!
    const nextStart =
      sections.slice(s + 1).find((later) => later.level <= cur.level)?.lineIdx ?? lines.length
    const bodyLines: string[] = []
    for (let i = cur.lineIdx + 1; i < nextStart; i++) {
      if (nonFenceLineFlags[i]) bodyLines.push(lines[i]!)
    }
    cur.bodyText = bodyLines.join(' ').toLowerCase()
  }

  const queryLower = cleanQuery.toLowerCase()
  const isConceptualQuery = !cleanQuery.includes('(') && !/[a-z][A-Z]/.test(cleanQuery)
  const queryTokens = splitIdentifierTokens(cleanQuery).filter((t) => t.length >= 2)
  const queryExpanded = headingTokenExpansion(queryTokens)
  const exactRegexes = queryTokens
    .filter((t) => t.length >= 3)
    .map((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'))
  const expandedBodyRegexes = [...queryExpanded]
    .filter((t) => t.length >= 3 && !queryTokens.includes(t))
    .slice(0, 12)
    .map((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'))

  const scored: Array<{ title: string; score: number; level: number; idx: number }> = []
  const seen = new Set<string>()
  for (let idx = 0; idx < sections.length; idx++) {
    const sec = sections[idx]!
    const display = stripEmDashes(sec.cleanTitle)
    const key = display.toLowerCase()
    if (!display || seen.has(key)) continue
    seen.add(key)

    const candLower = key
    const candTokens = splitIdentifierTokens(display).filter((t) => t.length >= 2)
    let score = 0

    if (candLower === queryLower) {
      score += 10
    } else if (candLower.includes(queryLower) || queryLower.includes(candLower)) {
      score += 5
    }

    // Direct lexical token similarity on heading title.
    if (queryTokens.length > 0 && candTokens.length > 0) {
      let qSum = 0
      for (const qt of queryTokens) {
        let best = 0
        for (const ct of candTokens) best = Math.max(best, tokenSimilarity(qt, ct))
        qSum += best
      }
      score += (qSum / queryTokens.length) * 4

      // Synonym-family overlap between query and heading title.
      let synHits = 0
      for (const ct of candTokens) {
        const sct = singularToken(ct)
        if (queryExpanded.has(ct) || queryExpanded.has(sct)) synHits++
      }
      if (synHits > 0) {
        score += Math.min(2.5, (synHits / Math.max(1, queryTokens.length)) * 1.8)
      }
    }

    // Section-body mention signal (prefer H2/H3 sections whose own prose discusses the query).
    if (sec.level <= 3 && sec.bodyText.length > 0) {
      if (queryLower.length >= 4 && sec.bodyText.includes(queryLower)) {
        score += 2.2
      } else {
        let bodyHits = 0
        for (const re of exactRegexes) {
          if (re.test(sec.bodyText)) bodyHits++
        }
        if (bodyHits > 0) {
          score += (bodyHits / exactRegexes.length) * 1.4
        } else if (expandedBodyRegexes.length > 0) {
          let expandedHits = 0
          for (const re of expandedBodyRegexes) {
            if (re.test(sec.bodyText)) expandedHits++
          }
          if (expandedHits >= 2) {
            score += Math.min(1.4, (expandedHits / 3) * 1.0)
          }
        }
      }
    }

    // Prefer top-level H2/H3 guide headings over deep H4 member headings, especially for
    // plain-word conceptual queries (e.g. "Styling" -> "Layout Geometry & Custom Properties"
    // rather than an H4 symbol name like "marginNotesStyleTag()").
    if (score > 0.75) {
      if (isConceptualQuery) {
        score += sec.level === 2 ? 1.2 : sec.level === 3 ? 1.0 : 0
      } else {
        score += sec.level === 2 ? 0.25 : sec.level === 3 ? 0.15 : 0
      }
      scored.push({ title: display, score, level: sec.level, idx })
    }
  }

  scored.sort((a, b) => b.score - a.score || a.level - b.level || a.idx - b.idx)
  return scored.slice(0, limit).map((item) => item.title)
}
