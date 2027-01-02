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

/** Genuine transport safety ceiling for documentation content characters when `max_chars` is omitted. */
export const DOC_TRANSPORT_MAX_CHARS = 100_000

/** Genuine transport safety ceiling for final serialized UTF-8 documentation responses. */
export const DOC_TRANSPORT_SERIALIZED_BYTES = 100_000

/** Maximum unique symbol or member selectors accepted per documentation request after deduplication. */
export const DOC_MAX_SELECTORS = 256

/** Default content allowance for a bare prospective package (unbounded up to transport ceiling). */
export const DOC_ALLOWANCE_BARE_PROSPECTIVE = DOC_TRANSPORT_MAX_CHARS

/** Default content allowance for a bare installed package (unbounded up to transport ceiling). */
export const DOC_ALLOWANCE_BARE_INSTALLED = DOC_TRANSPORT_MAX_CHARS

/** Base content allowance for targeted symbol/member selectors (unbounded up to transport ceiling). */
export const DOC_ALLOWANCE_TARGETED_BASE = DOC_TRANSPORT_MAX_CHARS

/** Legacy incremental step constant preserved for backwards-compatible imports. */
export const DOC_ALLOWANCE_TARGETED_STEP = 600

/** Default content allowance for section or search requests (unbounded up to transport ceiling). */
export const DOC_ALLOWANCE_SECTION_OR_SEARCH = DOC_TRANSPORT_MAX_CHARS

/** Default maximum content allowance per package (transport safety ceiling). */
export const DOC_ALLOWANCE_MAX_PER_PACKAGE = DOC_TRANSPORT_MAX_CHARS

/** Default content allowance for `view: "types"` exact comment-stripped TypeScript declarations. */
export const DOC_ALLOWANCE_TYPES_VIEW = DOC_TRANSPORT_MAX_CHARS

/** Final serialized UTF-8 byte ceiling for `view: "types"` responses. */
export const DOC_SERIALIZED_TYPES_SINGLE_BYTES = DOC_TRANSPORT_SERIALIZED_BYTES

/** Default aggregate ceiling for multi-package batches (transport safety ceiling). */
export const DOC_TYPES_BATCH_SOFT_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default MCP content target for a bare single-package contract. */
export const MCP_BARE_CONTRACT_TARGET_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default MCP serialized UTF-8 byte ceiling for a bare single-package contract. */
export const MCP_BARE_CONTRACT_SERIALIZED_BYTES = DOC_TRANSPORT_SERIALIZED_BYTES

/** Default MCP content target for a targeted single-package contract/section/search read. */
export const MCP_TARGETED_CONTRACT_TARGET_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default MCP serialized UTF-8 byte ceiling for a targeted single-package contract/section/search read. */
export const MCP_TARGETED_CONTRACT_SERIALIZED_BYTES = DOC_TRANSPORT_SERIALIZED_BYTES

/** Default MCP content target for a targeted single-package `view: "types"` read. */
export const MCP_TARGETED_TYPES_TARGET_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default MCP serialized UTF-8 byte ceiling for a targeted single-package `view: "types"` read. */
export const MCP_TARGETED_TYPES_SERIALIZED_BYTES = DOC_TRANSPORT_SERIALIZED_BYTES

/** Default MCP content target for a multi-package batch. */
export const MCP_NORMAL_BATCH_TARGET_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default MCP serialized UTF-8 byte ceiling for a multi-package batch. */
export const MCP_NORMAL_BATCH_SERIALIZED_BYTES = DOC_TRANSPORT_SERIALIZED_BYTES

/** Default MCP content ceiling for detailed multi-package batches. */
export const MCP_DETAILED_BATCH_EXPANDED_TARGET_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default MCP serialized UTF-8 byte ceiling for detailed multi-package batches. */
export const MCP_DETAILED_BATCH_EXPANDED_SERIALIZED_BYTES = DOC_TRANSPORT_SERIALIZED_BYTES

/** Supported output view modes for `read_package_doc` and `mlcl docs`. */
export type PackageDocView = 'contract' | 'types' | 'doc' | 'full'

/** Reference expansion mode for contract and types views (`'default'` semantic depth-1 boundary vs `'transitive'` full closure). */
export type PackageDocReferencesMode = 'default' | 'transitive'

/** Default multi-package batch ceiling (documentation content chars). */
export const DOC_BATCH_SOFT_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Final serialized multi-package batch ceiling (transport safety ceiling). */
export const DOC_SERIALIZED_NORMAL_BATCH_MAX_CHARS = DOC_TRANSPORT_SERIALIZED_BYTES

/** Hard multi-package batch ceiling (transport safety ceiling). */
export const DOC_BATCH_HARD_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Final serialized single-package response ceiling (transport safety ceiling). */
export const DOC_SERIALIZED_SINGLE_MAX_CHARS = DOC_TRANSPORT_SERIALIZED_BYTES

/** Final serialized expanded multi-package batch response ceiling (transport safety ceiling). */
export const DOC_SERIALIZED_BATCH_MAX_CHARS = DOC_TRANSPORT_SERIALIZED_BYTES

/** Default character budget for a single-package installed contract view. */
export const CONTRACT_SINGLE_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Hard character ceiling for a single-package contract view. */
export const CONTRACT_SINGLE_HARD_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default aggregate ceiling for a bare prospective multi-package batch (not installed). */
export const CONTRACT_PROSPECTIVE_BATCH_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default aggregate ceiling for a multi-package batched contract view. */
export const CONTRACT_BATCH_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Minimum aggregate character budget constant preserved for backwards-compatible imports. */
export const CONTRACT_TARGETED_BATCH_MIN_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default aggregate ceiling for a targeted `symbols`/`members` batch. */
export const CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Hard aggregate ceiling for a targeted `symbols`/`members` batch. */
export const CONTRACT_TARGETED_BATCH_HARD_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default aggregate ceiling for a detailed mixed batch (`sections`/`search` + `symbols`). */
export const CONTRACT_MIXED_BATCH_DEFAULT_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default aggregate ceiling for a detailed mixed multi-package contract/doc batch. */
export const CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Hard aggregate content ceiling for multi-package reference batches. */
export const CONTRACT_BATCH_HARD_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default aggregate content allowance for scalar `read_package_doc` section/search responses. */
export const SCALAR_DOC_DEFAULT_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Default per-page content allowance for explicit `view: "full"` scalar doc responses. */
export const SCALAR_DOC_FULL_MAX_CHARS = DOC_TRANSPORT_MAX_CHARS

/** Hard single-entry content ceiling accepted for `max_chars` / `--max-chars` across CLI and MCP. */
export const DOC_MAX_CHARS_HARD_CAP = DOC_TRANSPORT_MAX_CHARS

/**
 * Clamp an optional caller-supplied `max_chars` value to `[500, hardCap]`, returning `undefined`
 * when omitted or non-finite. Defaults to {@link DOC_TRANSPORT_MAX_CHARS} (100,000).
 */
export function clampExplicitDocMaxChars(
  requested: number | undefined,
  hardCap: number = DOC_MAX_CHARS_HARD_CAP,
): number | undefined {
  if (requested === undefined || !Number.isFinite(requested)) return undefined
  const safeCap = Math.max(500, Math.min(Math.floor(hardCap), DOC_TRANSPORT_MAX_CHARS))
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
 * When omitted, returns `defaultMax`. When explicitly provided, enforces `[500, hardMax]`
 * bounded by {@link DOC_TRANSPORT_MAX_CHARS} (100,000).
 */
export function clampDocMaxChars(
  requested: number | undefined,
  defaultMax: number,
  hardMax: number = defaultMax,
): number {
  const safeHard = Math.max(500, Math.min(hardMax, DOC_TRANSPORT_MAX_CHARS))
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
  /** True when the caller explicitly requested `view: "types"` exact declaration delivery. */
  typesView?: boolean
  /** True when this package entry is prospective (not installed on disk). */
  prospective?: boolean
  /** Minimum content characters required for this item's atomic required declarations or Quick Start. */
  requiredFloor?: number
}

/**
 * True when a package entry in a multi-package batch explicitly requests detailed material
 * (`symbols`, `members`, `section`/`sections`, `search`, `view: "types"`, or `view: "full"`).
 * Supplying `max_chars` is strictly a hard output ceiling, never a request for more detail.
 */
export function isDetailedDocBatchRequest(req: DocBudgetRequestLike): boolean {
  return (
    req.typesView === true ||
    req.fullView === true ||
    (req.symbols?.length ?? 0) > 0 ||
    (req.members?.length ?? 0) > 0 ||
    (req.sections?.length ?? 0) > 0 ||
    (req.search?.length ?? 0) > 0
  )
}

/**
 * Compute the default documentation content allowance for one package request when `max_chars`
 * is omitted: unbounded by semantic caps up to the genuine transport safety ceiling
 * ({@link DOC_TRANSPORT_MAX_CHARS}, 100,000) or an explicit `options.hardSingle`.
 */
export function computeNaturalDocItemAllowance(
  _req: DocBudgetRequestLike,
  options: { prospective?: boolean; hardSingle?: number } = {},
): number {
  return Math.max(
    500,
    Math.min(options.hardSingle ?? DOC_TRANSPORT_MAX_CHARS, DOC_TRANSPORT_MAX_CHARS),
  )
}

/**
 * Compute the documentation content allowance for one package request:
 * - Explicit item `maxChars`: strictly enforced within `[500, hardSingle]`
 * - Omitted `maxChars`: defaults to the transport safety ceiling ({@link DOC_TRANSPORT_MAX_CHARS})
 */
export function computeDocItemAllowance(
  req: DocBudgetRequestLike,
  options: { prospective?: boolean; hardSingle?: number } = {},
): number {
  const hardSingle = Math.max(
    500,
    Math.min(options.hardSingle ?? DOC_TRANSPORT_MAX_CHARS, DOC_TRANSPORT_MAX_CHARS),
  )
  const explicit = clampExplicitDocMaxChars(req.maxChars, hardSingle)
  if (explicit !== undefined) return explicit
  return computeNaturalDocItemAllowance(req, options)
}

/** Resolved documentation content budget and independent serialized ceiling. */
export interface ResolvedDocBatchBudgets {
  /** Authoritative documentation content character allowance for the response. */
  totalBudget: number
  /** Per-entry hard content caps (present when explicitly constrained by caller `max_chars`). */
  entryCaps: Array<number | undefined>
  /** Per-entry allowances used for order-independent fair floor allocation under tight explicit caps. */
  itemAllowances: number[]
  /**
   * Independent final serialized response ceiling:
   * - Explicit caller `max_chars`: strictly enforced at `[500, DOC_TRANSPORT_SERIALIZED_BYTES]`
   * - Omitted `max_chars`: genuine transport safety ceiling (`DOC_TRANSPORT_SERIALIZED_BYTES`, 100,000)
   */
  serializedCap: number
  /** True when an expanded multi-package batch exceeds legacy soft thresholds. */
  expandedBatch?: boolean
  /** Present when the caller supplied an authoritative explicit aggregate ceiling. */
  explicitTotal?: number
}

/**
 * Compute documentation content budgets and serialized transport ceilings for
 * `read_package_doc` and `mlcl docs`:
 * - When caller omits `max_chars`, delivers complete requested contracts, transitive types,
 *   behavioral guarantees, and runnable examples up to the genuine transport safety ceiling
 *   (`100,000` chars / UTF-8 bytes) with zero artificial 2K/3K/4K/7.2K/8K/12K/20K truncation.
 * - When caller supplies an explicit `max_chars` (top-level or per-entry), strictly enforces
 *   that ceiling within `[500, DOC_TRANSPORT_MAX_CHARS]`.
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
    /** Legacy flag preserved for backwards-compatible callers. */
    explicitContinuation?: boolean
  } = {},
): ResolvedDocBatchBudgets {
  const hardSingle = Math.max(
    500,
    Math.min(defaults.hardSingle ?? DOC_TRANSPORT_MAX_CHARS, DOC_TRANSPORT_MAX_CHARS),
  )
  if (requests.length <= 1) {
    const req = requests[0]
    const clampedOuter = clampExplicitDocMaxChars(outerMaxChars, hardSingle)
    const inner = clampExplicitDocMaxChars(req?.maxChars, hardSingle)
    const explicit = combineExplicitMaxChars(clampedOuter, inner, hardSingle)
    const defaultSingle = Math.max(
      500,
      Math.min(defaults.defaultSingle ?? DOC_TRANSPORT_MAX_CHARS, hardSingle),
    )
    const totalBudget = explicit !== undefined ? explicit : defaultSingle
    const serializedCap =
      explicit !== undefined
        ? Math.min(explicit, DOC_TRANSPORT_SERIALIZED_BYTES)
        : Math.min(
            DOC_TRANSPORT_SERIALIZED_BYTES,
            Math.max(defaultSingle, DOC_TRANSPORT_SERIALIZED_BYTES),
          )
    return {
      totalBudget,
      entryCaps: requests.length === 1 ? [totalBudget] : [],
      itemAllowances: requests.length === 1 ? [defaultSingle] : [],
      serializedCap,
      ...(explicit !== undefined ? { explicitTotal: explicit } : {}),
    }
  }

  const hardBatch = Math.max(
    500,
    Math.min(defaults.hardBatch ?? DOC_TRANSPORT_MAX_CHARS, DOC_TRANSPORT_MAX_CHARS),
  )
  const softBatch = Math.max(
    500,
    Math.min(defaults.softBatch ?? defaults.defaultBatch ?? DOC_TRANSPORT_MAX_CHARS, hardBatch),
  )
  const itemAllowances = requests.map((req, idx) => {
    const itemCap = clampExplicitDocMaxChars(req.maxChars, hardSingle)
    const natural = computeNaturalDocItemAllowance(req, {
      prospective: defaults.prospective,
      hardSingle,
    })
    const ceiling = itemCap !== undefined ? Math.min(itemCap, natural) : natural
    const rawFloor = req.requiredFloor ?? defaults.requiredFloors?.[idx]
    if (rawFloor !== undefined && Number.isFinite(rawFloor) && rawFloor > 0) {
      return Math.max(240, Math.min(ceiling, Math.floor(rawFloor)))
    }
    return ceiling
  })
  const clampedOuter = clampExplicitDocMaxChars(outerMaxChars, hardBatch)
  let totalBudget = clampedOuter !== undefined ? clampedOuter : softBatch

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
    return undefined
  })
  const serializedCap =
    clampedOuter !== undefined
      ? Math.min(clampedOuter, DOC_TRANSPORT_SERIALIZED_BYTES)
      : Math.min(
          DOC_TRANSPORT_SERIALIZED_BYTES,
          Math.max(totalBudget, DOC_TRANSPORT_SERIALIZED_BYTES),
        )
  return {
    totalBudget,
    entryCaps,
    itemAllowances,
    serializedCap,
    ...(clampedOuter !== undefined ? { explicitTotal: clampedOuter } : {}),
  }
}

/** Default maximum number of symbols auto-selected when callers omit `symbols`. */
export const CONTRACT_DEFAULT_MAX_AUTO_SYMBOLS = 8

/** Default and hard-capped transitive type-following depth (runs full Molecule symbol closure). */
export const CONTRACT_DEFAULT_MAX_DEPTH = 16
export const CONTRACT_HARD_MAX_DEPTH = 32

/** Default and hard-capped count of automatically followed referenced types. */
export const CONTRACT_DEFAULT_MAX_REFERENCED_TYPES = 256
export const CONTRACT_HARD_MAX_REFERENCED_TYPES = 512

/**
 * True when a TypeScript declaration is a string/number/boolean literal union type alias
 * (e.g. `type IconName = 'pencil' | 'file' | ...;`) or an `enum` declaration whose exact
 * valid literal values must survive compact first-read contracts so callers never guess them.
 */
export function isLiteralUnionOrEnumDeclaration(declaration: string): boolean {
  const clean = declaration.trim()
  if (!clean || clean.length > 2_400) return false
  if (
    /^(?:export\s+)?(?:declare\s+)?(?:const\s+)?enum\s+[A-Za-z_$][A-Za-z0-9_$]*\s*\{/.test(clean)
  ) {
    return true
  }
  const aliasMatch =
    /^(?:export\s+)?(?:declare\s+)?type\s+[A-Za-z_$][A-Za-z0-9_$]*(?:\s*<[^=\n]+>)?\s*=\s*([\s\S]+?);?\s*$/.exec(
      clean,
    )
  if (!aliasMatch?.[1]) return false
  const rhs = aliasMatch[1]
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .trim()
  if (!rhs || rhs.includes('{') || rhs.includes('=>')) return false
  const arms = rhs
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
  if (arms.length < 2) return false
  let literalCount = 0
  for (const arm of arms) {
    if (
      /^'(?:\\.|[^'\\])*'$/.test(arm) ||
      /^"(?:\\.|[^"\\])*"$/.test(arm) ||
      /^-?\d+(?:\.\d+)?$/.test(arm) ||
      arm === 'true' ||
      arm === 'false'
    ) {
      literalCount++
      continue
    }
    if (
      arm === 'null' ||
      arm === 'undefined' ||
      arm === 'boolean' ||
      /^[A-Za-z_$][A-Za-z0-9_$.]*$/.test(arm) ||
      /^\(?\s*keyof\s+[A-Za-z_$][A-Za-z0-9_$.]*(?:\s*&\s*string)?\s*\)?$/.test(arm)
    ) {
      continue
    }
    return false
  }
  return literalCount >= 2
}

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

const SCHEMA_INTERNAL_TYPE_NAMES: ReadonlySet<string> = new Set([
  'ZodType',
  'ZodTypeAny',
  'ZodObject',
  'ZodEffects',
  'ZodOptional',
  'ZodDefault',
  'ZodNullable',
  'ZodArray',
  'ZodEnum',
  'ZodNativeEnum',
  'ZodRecord',
  'ZodUnion',
  'ZodDiscriminatedUnion',
  'ZodIntersection',
  'ZodPipe',
  'ZodString',
  'ZodNumber',
  'ZodBoolean',
  'ZodLiteral',
  'ZodRawShape',
  'ZodSchema',
  'ZodFirstPartySchemaTypes',
  'ZodTypeDef',
  'UnknownKeysParam',
  'SafeParseReturnType',
  'SafeParseSuccess',
  'SafeParseError',
  'StandardSchemaV1',
])

/**
 * True when a type name is a validation-schema library internal (e.g. `ZodObject`,
 * `$ZodTypeInternals`, `UnknownKeysParam`) that must not crowd out domain input shapes.
 */
export function isSchemaInternalTypeName(name: string): boolean {
  const clean = name.trim()
  if (!clean) return false
  if (SCHEMA_INTERNAL_TYPE_NAMES.has(clean)) return true
  return /^(?:\$?Zod[A-Z]|z\.Zod[A-Z]|core\.\$)/i.test(clean)
}

/**
 * True when a raw declaration dumps verbose validation-schema builder internals
 * (such as `z.ZodObject<{ ... }, z.core.$strip>`) rather than a concise domain input shape.
 */
export function isVerboseSchemaInternalDecl(declaration: string): boolean {
  const clean = declaration.trim()
  if (!clean) return false
  if (
    /\b(?:z\.)?(?:ZodObject|ZodEffects|ZodIntersection|ZodUnion|ZodDiscriminatedUnion|ZodPipe|ZodType|ZodSchema)\s*</.test(
      clean,
    )
  ) {
    return (
      clean.length > 140 ||
      /\$Zod|z\.core\.\$|ZodOptional<|ZodDefault<|ZodArray<|ZodEnum</.test(clean)
    )
  }
  return /\$ZodTypeInternals|\$strip\b/.test(clean)
}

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
    references?: PackageDocReferencesMode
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
      ...(input.selectors?.references && input.selectors.references !== 'default'
        ? { references: input.selectors.references }
        : {}),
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
  /** Normalized owning subpath of this symbol's defining declaration file (for batch dedup). */
  ownerSubpath?: string
  /** Digest of this symbol's defining declaration file (for batch dedup). */
  sourceDigest?: string
  /** True when the caller explicitly requested this symbol via `symbols`. */
  requested?: boolean
}

/** A referenced input, output, or nested type followed automatically from selected symbols. */
export interface ContractReferencedType {
  /** Type name. */
  name: string
  /** Package that defines this type. */
  packageName: string
  /** Normalized export subpath of the owning package when known. */
  subpath?: string
  /** Resolved version of the owning package when known. */
  version?: string
  /** Digest of the owning source declaration file when known. */
  sourceDigest?: string
  /** Complete, whole TypeScript declaration text (or empty when `importOnly` is true). */
  declaration: string
  /** BFS depth from the selected root symbol (1 = direct input/output, 2+ = nested). */
  depth: number
  /** True when this entry should render only an import reference (e.g. external provider protocol). */
  importOnly?: boolean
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

/** Ranked replacement declaration surfaced immediately when an explicit symbol guess misses. */
export interface ContractMissingReplacement {
  /** Exported replacement symbol name. */
  name: string
  /** Exact import specifier for the replacement (may point to a sibling subpath). */
  importPath: string
  /** Symbol kind of the replacement. */
  kind: ContractSymbolKind
  /** Complete, parse-valid TypeScript declaration(s) of the replacement. */
  declarations: string[]
  /** Resolved requested members on the replacement (including inherited ancestor members). */
  selectedMembers?: ContractMemberSummary[]
  /** Requested members absent from the replacement. */
  missingMembers?: string[]
  /** Helpful notes when a missing member matches a literal value in a referenced union type. */
  memberLiteralHints?: string[]
  /** Resolved inherited public members grouped by ancestor interface on the replacement. */
  inheritedGroups?: ContractInheritedGroup[]
  /** Referenced types needed to call or construct the replacement (or its selected members). */
  referencedTypes?: ContractReferencedType[]
  /** True when competing candidates remain plausible alongside this replacement. */
  ambiguous?: boolean
}

/** Another `@molecule/*` package (installed or prospective registry) exporting a missing symbol. */
export interface MissingSymbolOwner {
  packageName: string
  importPath: string
  version?: string
  subpath?: string
  source: 'installed' | 'prospective'
}

/** Explicit warning or limitation surfaced by the resolver. */
export interface ContractDiagnostic {
  code: ContractDiagnosticCode
  message: string
  target?: string
  suggestions?: string[]
  /** Verified `@molecule/*` package(s) exporting `target` when absent from the queried package. */
  externalOwners?: MissingSymbolOwner[]
  /** Ranked replacement with its real declaration for an explicitly requested missing symbol. */
  replacement?: ContractMissingReplacement
  /** Concise relevant exported-name index surfaced when ambiguity remains on a missing symbol. */
  relevantExports?: string[]
}

/** Declarative companion package entry inside `molecule.contracts[subpath].companions`. */
export interface SubpathCompanionMetadata {
  /** Companion package name (e.g. `@molecule/api-ai-summarization-llm`). */
  packageName: string
  /** Concise conditional role describing when this companion is needed. */
  role: string
  /** Whether this companion is optional/conditional (default true). */
  optional?: boolean
  /** Optional adapter, option, or export symbol names linked to this companion. */
  adapterSymbols?: readonly string[]
  /** Optional explicit export symbol names to which this companion applies on targeted symbol reads. */
  forSymbols?: readonly string[]
}

/** Optional subpath-bound author metadata prioritizing public symbols, related types, companions, and guarantees. */
export interface SubpathContractMetadata {
  /** Primary public export names to prioritize on bare reads of this subpath. */
  symbols?: readonly string[]
  /** Primary orchestration export names that receive subpath companion recommendations on targeted reads. */
  orchestrationSymbols?: readonly string[]
  /** Related public type names to prioritize alongside requested operations on this subpath. */
  relatedTypes?: readonly string[]
  /** Concise behavioral guarantees bound specifically to this export subpath. */
  guarantees?: readonly string[]
  /** Entry-specific companion package metadata bound strictly to this export subpath. */
  companions?: readonly SubpathCompanionMetadata[]
}

/** Resolved entry-specific companion package discovery record. */
export interface ContractCompanionInfo {
  /** Validated companion package name declared in package dependencies, peers, or adapter relationships. */
  packageName: string
  /** Concise conditional role describing when this companion is needed. */
  role: string
  /** Declared manifest relationship for this companion package. */
  relation: 'optionalPeer' | 'peer' | 'optionalDependency' | 'dependency'
  /** Whether this companion is currently installed in the target workspace. */
  installed: boolean
  /** Installed version when `installed === true`. */
  installedVersion?: string
  /** True when suggesting `add_package` / `mlcl add` is appropriate for this missing companion. */
  installSuggested?: boolean
  /** Adapter, option, or export symbol names associated with this companion. */
  adapterSymbols?: string[]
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
  /** Entry-specific companion packages validated against manifest relationships and workspace install state. */
  companions?: ContractCompanionInfo[]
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
  /**
   * Number of leading entries in `behaviorNotes` that are author-owned structured behavioral
   * guarantees (`molecule.contracts[subpath].guarantees`, `Behavioral Guarantees`, `Key Contracts`,
   * or structured HTTP/CSS/DOM summaries). Prioritized whole before verbose referenced types,
   * fixtures, and fallback prose.
   */
  authoredBehaviorCount?: number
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
  /** Related public type names declared high-priority for this subpath by package metadata. */
  priorityRelatedTypes?: string[]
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
  /** Reference traversal policy (`'default'` semantic depth-1 boundary vs `'transitive'` full closure). */
  references?: PackageDocReferencesMode
  /** Maximum transitive type-following depth (default 16, max 32). */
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

const SYMBOL_VERB_SYNONYM_FAMILIES: readonly (readonly string[])[] = [
  ['set', 'register', 'configure', 'define', 'bind', 'mount', 'attach', 'install', 'wire', 'use'],
  ['create', 'make', 'build', 'init', 'initialize', 'new', 'open', 'start', 'setup'],
  ['get', 'fetch', 'load', 'read', 'resolve', 'find', 'lookup', 'retrieve'],
  ['list', 'query', 'search', 'filter', 'scan', 'browse', 'all'],
  ['update', 'patch', 'edit', 'modify', 'put', 'save', 'upsert'],
  ['delete', 'remove', 'destroy', 'clear', 'revoke', 'drop', 'close', 'stop'],
  ['render', 'format', 'serialize', 'stringify', 'print', 'emit', 'generate', 'compile'],
  ['parse', 'decode', 'extract', 'analyze', 'inspect', 'validate', 'verify', 'check'],
  ['access', 'policy', 'permission', 'auth', 'guard', 'rule', 'scope', 'visibility'],
]

function areSymbolSynonymTokens(a: string, b: string): boolean {
  const sa = singularToken(a)
  const sb = singularToken(b)
  for (const family of SYMBOL_VERB_SYNONYM_FAMILIES) {
    const hasA = family.includes(a) || family.includes(sa)
    const hasB = family.includes(b) || family.includes(sb)
    if (hasA && hasB) return true
  }
  return false
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1
  if (singularToken(a) === singularToken(b)) return 0.95
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.75
  if (areSymbolSynonymTokens(a, b)) return 0.72
  const minLen = Math.min(a.length, b.length)
  if (minLen >= 5) {
    const maxDist = minLen >= 8 ? 2 : 1
    const dist = boundedEditDistance(a, b, maxDist)
    if (dist === 1) return 0.7
    if (dist === 2 && minLen >= 8) return 0.55
  }
  return 0
}

/** Candidate export entry scored by {@link rankMissingSymbolCandidates}. */
export interface MissingSymbolCandidateInput {
  name: string
  kind?: ContractSymbolKind
  importPath?: string
}

/** Ranked replacement candidate returned by {@link rankMissingSymbolCandidates}. */
export interface RankedMissingSymbolCandidate {
  name: string
  kind?: ContractSymbolKind
  importPath?: string
  score: number
}

const TYPE_SUFFIX_RE =
  /(?:Options|Props|Config|Input|Output|Result|Params|State|Type|Entry|Item|Record|Schema|Policy|Data|Info|Payload|Context|Handler|Error)$/

function isCallableKind(kind: ContractSymbolKind | undefined): boolean {
  return (
    kind === 'function' ||
    kind === 'hook' ||
    kind === 'component' ||
    kind === 'class' ||
    kind === 'const'
  )
}

/**
 * Rank candidate exports for a missing explicitly requested symbol, combining exact/substring
 * matches, token + verb-synonym similarity, and callable-vs-type kind affinity so a missed
 * callable guess (e.g. `setXPolicy`) ranks real callable replacements (`registerXAccess`) first
 * while a missed options/type guess (e.g. `UseListRouteOptions`) ranks the real options type first.
 */
export function rankMissingSymbolCandidates(
  query: string,
  candidates: readonly MissingSymbolCandidateInput[],
  limit = 5,
): RankedMissingSymbolCandidate[] {
  const trimmed = query.trim()
  if (!trimmed || candidates.length === 0) return []
  const lower = trimmed.toLowerCase()
  const flatQuery = lower.replace(/[_-]+/g, '')
  const queryTokens = splitIdentifierTokens(trimmed)
  const queryLooksCallable = /^[a-z]/.test(trimmed)
  const queryLooksType = /^[A-Z]/.test(trimmed) && TYPE_SUFFIX_RE.test(trimmed)
  const queryLooksHook = /^use[A-Z]/.test(trimmed) && !TYPE_SUFFIX_RE.test(trimmed)
  const scored: RankedMissingSymbolCandidate[] = []

  for (const cand of candidates) {
    const candidate = cand.name
    if (candidate === trimmed) continue
    const candLower = candidate.toLowerCase()
    const candFlat = candLower.replace(/[_-]+/g, '')
    let baseScore = 0
    if (candLower === lower) {
      baseScore = 2
    } else if (flatQuery.length >= 3 && candFlat === flatQuery) {
      baseScore = 1.95
    } else if (candLower.includes(lower) || lower.includes(candLower)) {
      const ratio =
        Math.min(candLower.length, lower.length) / Math.max(candLower.length, lower.length)
      baseScore = 1 + ratio * 0.5
    } else {
      const candTokens = splitIdentifierTokens(candidate)
      if (queryTokens.length === 0 || candTokens.length === 0) continue
      let qSum = 0
      let exactOrStrongHits = 0
      for (const qt of queryTokens) {
        let best = 0
        for (const ct of candTokens) best = Math.max(best, tokenSimilarity(qt, ct))
        qSum += best
        if (best >= 0.72) exactOrStrongHits++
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
      if (f1 >= 0.45 && exactOrStrongHits >= 1) {
        baseScore = f1
      }
    }
    if (baseScore <= 0) continue

    const isExactCaseInsensitive = candLower === lower
    const candIsPascal = /^[A-Z]/.test(candidate)
    const candIsCamel = /^[a-z]/.test(candidate)
    const candEndsWithQuery = candLower.endsWith(lower) && candLower.length > lower.length
    const candIsCallable = cand.kind !== undefined ? isCallableKind(cand.kind) : candIsCamel
    const candIsType =
      cand.kind !== undefined
        ? cand.kind === 'interface' || cand.kind === 'type' || cand.kind === 'enum'
        : candIsPascal && TYPE_SUFFIX_RE.test(candidate)
    const candIsPascalCallable =
      cand.kind !== undefined && (cand.kind === 'component' || cand.kind === 'class')

    let affinity = 0
    if (!isExactCaseInsensitive) {
      if (queryLooksHook) {
        if (cand.kind === 'hook' || (/^use[A-Z]/.test(candidate) && candIsCallable)) {
          affinity += 0.5
        } else if (candIsCallable) {
          affinity += 0.35
        } else if (candIsType) {
          baseScore *= 0.55
        }
      } else if (queryLooksCallable) {
        if (candIsCallable) {
          affinity += 0.45
        } else if (candIsType) {
          // Do not let substring containment (e.g. `setXPolicy` containing `XPolicy`)
          // rank a pure type above a matching callable replacement.
          baseScore *= 0.55
        }
      } else if (queryLooksType) {
        if (candIsType) {
          affinity += 0.35 + (candEndsWithQuery ? 0.15 : 0)
        } else if (candIsCallable) {
          baseScore *= 0.65
        }
      } else if (/^[A-Z]/.test(trimmed)) {
        // PascalCase queries (e.g. `ClassMap`, `Header`, `DatabasePool`) name types, interfaces,
        // components, or classes: rank PascalCase type/interface/component suffix matches ahead of
        // camelCase helper functions (`getClassMap`, `hasClassMap`, `setClassMap`).
        if (candIsType) {
          affinity +=
            (TYPE_SUFFIX_RE.test(candidate) ? 0.18 : 0.38) + (candEndsWithQuery ? 0.15 : 0)
        } else if (candIsPascalCallable) {
          affinity += 0.35 + (candEndsWithQuery ? 0.15 : 0)
        } else if (cand.kind === undefined && candIsPascal) {
          affinity +=
            (TYPE_SUFFIX_RE.test(candidate) ? 0.18 : 0.38) + (candEndsWithQuery ? 0.15 : 0)
        } else if (candIsCamel) {
          baseScore *= 0.7
        }
      }
    }

    scored.push({
      name: candidate,
      ...(cand.kind !== undefined ? { kind: cand.kind } : {}),
      ...(cand.importPath !== undefined ? { importPath: cand.importPath } : {}),
      score: baseScore + affinity,
    })
  }

  scored.sort(
    (a, b) => b.score - a.score || a.name.length - b.name.length || a.name.localeCompare(b.name),
  )
  return scored.slice(0, limit)
}

/**
 * Find the closest candidate symbol names to a missed lookup, preferring case-only
 * matches first, then strong token and verb-synonym overlap.
 */
export function findClosestSymbols(
  query: string,
  candidates: readonly string[],
  limit = 5,
): string[] {
  return rankMissingSymbolCandidates(
    query,
    candidates.map((name) => ({ name })),
    limit,
  ).map((item) => item.name)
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
  view?: PackageDocView
  /** Reference expansion policy (`'default'` semantic boundary vs `'transitive'` full graph). */
  references?: PackageDocReferencesMode
  /** Optional expected package version for version-bound continuations. */
  version?: string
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
  view?: PackageDocView
  references?: PackageDocReferencesMode
  version?: string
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
  view?: PackageDocView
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
  const effectiveCap =
    raw.view === 'types'
      ? Math.max(maxCharsHardCap, DOC_SERIALIZED_TYPES_SINGLE_BYTES)
      : maxCharsHardCap
  const cleanedMaxChars = combineExplicitMaxChars(raw.maxChars, raw.max_chars, effectiveCap)
  const cleanedVersion = cleanOptionalString(raw.version)
  const cleanedReferences: PackageDocReferencesMode | undefined =
    raw.references === 'transitive' || raw.references === 'default' ? raw.references : undefined
  const cleaned: Omit<RawPackageDocRequest, 'name'> = {
    subpath: cleanOptionalString(raw.subpath),
    view: raw.view,
    ...(cleanedReferences !== undefined ? { references: cleanedReferences } : {}),
    ...(cleanedVersion !== undefined ? { version: cleanedVersion } : {}),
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
      references: call.references,
      version: call.version,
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
    references,
    version,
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
          ...(references !== undefined ? { references } : {}),
          ...(version !== undefined ? { version } : {}),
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
        ...(references !== undefined ? { references } : {}),
        ...(version !== undefined ? { version } : {}),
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
    const itemView = raw.view ?? view
    const itemCapCeiling =
      itemView === 'types' ? DOC_SERIALIZED_TYPES_SINGLE_BYTES : DOC_MAX_CHARS_HARD_CAP
    const itemExplicitMax = combineExplicitMaxChars(raw.maxChars, raw.max_chars, itemCapCeiling)
    const effectiveItemMax = hasSiblings
      ? itemExplicitMax
      : combineExplicitMaxChars(outerMaxChars, itemExplicitMax, itemCapCeiling)
    const itemSelectors = normalizeOptionalSelectors(
      {
        subpath: raw.subpath ?? subpath,
        view: itemView,
        references: raw.references ?? references,
        version: raw.version ?? version,
        symbols: raw.symbols ?? symbols,
        members: raw.members ?? members,
        search: raw.search !== undefined ? raw.search : !itemName ? search : undefined,
        section: raw.section !== undefined ? raw.section : !itemName ? section : undefined,
        sections: raw.sections !== undefined ? raw.sections : !itemName ? sections : undefined,
        ...(effectiveItemMax !== undefined ? { maxChars: effectiveItemMax } : {}),
      },
      hasSiblings,
      itemCapCeiling,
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
        ...(references !== undefined ? { references } : {}),
        ...(version !== undefined ? { version } : {}),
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
  /** True when the caller explicitly requested `view: "types"` exact declaration delivery. */
  typesView?: boolean
  /** Reference expansion policy (`'default'` semantic boundary vs `'transitive'` full graph). */
  references?: PackageDocReferencesMode
  /** Optional expected package version for version-bound continuations. */
  version?: string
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
  /** Optional explicit per-entry character budget ceiling (clamped to `[500, 7800]`, or `12000` for `view: "types"`). */
  maxChars?: number
}

/** True when a raw request explicitly selects contract mode via `view: "contract"` or `symbols`/`members`. */
export function isExplicitContractDocRequest(req: RawPackageDocRequest): boolean {
  if (req.view === 'contract') return true
  if (req.view === 'types' || req.view === 'doc' || req.view === 'full') return false
  return (
    Boolean(req.symbols?.some((s) => s.trim().length > 0)) ||
    Boolean(req.members?.some((m) => m.trim().length > 0))
  )
}

/**
 * True when a raw `read_package_doc` / `mlcl docs` request should run contract resolution.
 * Bare `{ name }` requests default to contract-first view (principal exports, Quick Start,
 * behavioral defaults, and compact topic index) unless an explicit doc selector (`section`,
 * `sections`, `search`) or explicit `view: "types"` / `view: "doc"` / `view: "full"` was requested.
 * Explicit `symbols`/`members` selectors trigger contract resolution unless `view: "types"` is set.
 */
export function isContractModeDocRequest(req: RawPackageDocRequest): boolean {
  if (req.view === 'contract') return true
  if (req.view === 'types' || req.view === 'doc' || req.view === 'full') return false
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
  view?: PackageDocView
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
    const typesView = raw.view === 'types'
    const includeContract = isContractModeDocRequest(raw)
    const explicitContract = isExplicitContractDocRequest(raw)
    const cleanReferences: PackageDocReferencesMode | undefined =
      raw.references === 'transitive' || raw.references === 'default' ? raw.references : undefined
    const cleanVersion = cleanOptionalString(raw.version)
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
    const itemCapCeiling = typesView ? DOC_SERIALIZED_TYPES_SINGLE_BYTES : DOC_MAX_CHARS_HARD_CAP
    const itemMaxChars = combineExplicitMaxChars(raw.maxChars, raw.max_chars, itemCapCeiling)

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
        ...(typesView ? { typesView: true } : {}),
        ...(cleanReferences !== undefined ? { references: cleanReferences } : {}),
        ...(cleanVersion !== undefined ? { version: cleanVersion } : {}),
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

    const memberScope = (
      syms: readonly string[] | undefined,
      mems: readonly string[] | undefined,
    ): string => {
      if (!mems || mems.length === 0) return ''
      const sortedSyms = syms && syms.length > 0 ? [...new Set(syms)].sort().join(',') : '*'
      return `m:${sortedSyms}`
    }
    const reqMemberScope = memberScope(cleanSymbols, cleanMembers)
    const baseKey = `${spec.packageName}\0${cleanVersion ?? ''}\0${spec.subpath}`
    const exactKey = reqMemberScope ? `${baseKey}\0${reqMemberScope}` : baseKey
    let existing = byKey.get(exactKey)
    if (!existing && !reqMemberScope) {
      // A non-member request for the same (package, version, subpath) can still coalesce with an
      // existing member-less entry (already in `baseKey`).
      existing = byKey.get(baseKey)
    } else if (!existing && reqMemberScope) {
      // A member request can merge into an existing entry for the exact same (package, version,
      // subpath) ONLY when that entry has no conflicting symbols (either same symbol set or bare
      // with no members targeting a different symbol).
      const baseEntry = byKey.get(baseKey)
      if (baseEntry) {
        const baseSyms = [...new Set(baseEntry.symbols ?? [])].sort().join(',')
        const curSyms = [...new Set(cleanSymbols)].sort().join(',')
        const baseHasMembers = (baseEntry.members?.length ?? 0) > 0
        if (
          (!baseHasMembers && (baseSyms === '' || baseSyms === curSyms)) ||
          baseSyms === curSyms
        ) {
          existing = baseEntry
        }
      }
    }
    if (!existing) {
      const normalized: NormalizedPackageDocRequest = {
        rawName: raw.name,
        packageName: spec.packageName,
        subpath: spec.subpath,
        importPath: spec.importPath,
        valid: true,
        includeContract,
        explicitContract,
        ...(typesView ? { typesView: true } : {}),
        ...(cleanReferences !== undefined ? { references: cleanReferences } : {}),
        ...(cleanVersion !== undefined ? { version: cleanVersion } : {}),
        ...(cleanSymbols.length > 0 ? { symbols: cleanSymbols } : {}),
        autoSelectSymbols,
        ...(cleanMembers.length > 0 ? { members: cleanMembers } : {}),
        sections: cleanSections,
        search: cleanSearch,
        ...(fullView ? { fullView: true } : {}),
        ...(itemMaxChars !== undefined ? { maxChars: itemMaxChars } : {}),
      }
      byKey.set(exactKey, normalized)
      if (!byKey.has(baseKey) && !reqMemberScope) byKey.set(baseKey, normalized)
      out.push(normalized)
      continue
    }
    if (reqMemberScope && !byKey.has(exactKey)) {
      byKey.set(exactKey, existing)
    }

    if (typesView) {
      existing.typesView = true
      existing.includeContract = false
      existing.explicitContract = false
    } else if (!existing.typesView) {
      existing.includeContract = existing.includeContract || includeContract
      existing.explicitContract = existing.explicitContract || explicitContract
    }
    if (cleanReferences === 'transitive') {
      existing.references = 'transitive'
    } else if (cleanReferences === 'default' && existing.references === undefined) {
      existing.references = 'default'
    }
    if (cleanVersion !== undefined && existing.version === undefined) {
      existing.version = cleanVersion
    }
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
      !existing.typesView &&
      !(existing.symbols && existing.symbols.length > 0) &&
      (existing.autoSelectSymbols || autoSelectSymbols)
    appendUniqueCaseInsensitive(existing.sections, cleanSections)
    appendUniqueCaseInsensitive(existing.search, cleanSearch)
    const mergedHardCap = existing.typesView
      ? DOC_SERIALIZED_TYPES_SINGLE_BYTES
      : DOC_MAX_CHARS_HARD_CAP
    const mergedMaxChars = combineExplicitMaxChars(existing.maxChars, itemMaxChars, mergedHardCap)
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
  [
    'route',
    'routes',
    'endpoint',
    'endpoints',
    'http',
    'api',
    'handler',
    'handlers',
    'query',
    'param',
    'params',
    'parameter',
    'parameters',
  ],
  ['schema', 'schemas', 'validation', 'validator', 'input', 'inputs', 'payload', 'limit', 'limits'],
  [
    'option',
    'options',
    'config',
    'configuration',
    'default',
    'defaults',
    'setting',
    'settings',
    'param',
    'params',
  ],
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

/** Caller retention context governing optional delivery-aware contract deduplication. */
export interface ContractDeliveryContext {
  /**
   * Caller's current context or compaction epoch (e.g. compaction counter or session token).
   * Any change invalidates all previously recorded deliveries so post-compaction rereads
   * receive the full self-contained contract again.
   */
  contextEpoch: string | number
  /**
   * Must be explicitly `true` to suppress previously delivered optional blocks.
   * When `false` or omitted, zero suppression occurs and nothing is assumed retained.
   */
  contextRetained: boolean
  /**
   * True when the caller explicitly requested a fresh reread (or `view: "full"`).
   * Preserves full output and refreshes the retained record.
   */
  explicitReread?: boolean
  /** Alias for `explicitReread`: requests a fresh self-contained answer. */
  refresh?: boolean
  /** Canonical workspace root scoping deliveries so distinct workspaces never alias. */
  workspaceKey?: string
}

/** Optional blocks that can be suppressed when retained unchanged in the caller's context. */
export interface DeliveryDeduplicationPlan {
  /** True when the exact same scoped contract request was already delivered unchanged in this epoch. */
  identicalRepeat: boolean
  /** Suppress previously delivered wiring/env header lines when unchanged. */
  suppressWiring: boolean
  /** Suppress previously delivered entry-specific companion wiring when unchanged. */
  suppressCompanions?: boolean
  /** Suppress previously delivered runtime behavior notes when unchanged. */
  suppressBehavior: boolean
  /** Suppress previously delivered runnable example when unchanged. */
  suppressExample: boolean
  /** Suppress previously delivered topic index when unchanged. */
  suppressTopics: boolean
  /** Referenced type names whose exact current declaration is already retained in context. */
  retainedTypeNames: ReadonlySet<string>
  /** Symbol names already delivered verbatim in this context epoch for this package entry. */
  retainedSymbolNames: ReadonlySet<string>
}

/** Concrete blocks emitted by a render pass, recorded into {@link PackageContractDeliveryTracker}. */
export interface RecordedContractDelivery {
  /** True when the delivered entry was complete (not truncated/omitted for budget). */
  complete: boolean
  /** True when output was truncated or clamped for budget. */
  truncated?: boolean
  /** Count of omitted behavioral guarantees under budget constraints. */
  omittedGuaranteesCount?: number
  /** Count of omitted or compacted referenced types under budget constraints. */
  omittedTypesCount?: number
  /** Count of omitted or compacted symbols under budget constraints. */
  omittedSymbolsCount?: number
  /** Count of omitted entry-specific companions under budget constraints. */
  omittedCompanionsCount?: number
  emittedWiring?: boolean
  emittedCompanionsDigest?: string
  emittedBehaviorDigest?: string
  emittedExampleDigest?: string
  emittedTopics?: boolean
  emittedSymbols?: ReadonlyArray<{ name: string; declaration: string }>
  emittedTypes?: ReadonlyArray<{
    name: string
    packageName?: string
    subpath?: string
    version?: string
    sourceDigest?: string
    declaration: string
  }>
}

/** Staged delivery record held until the final serialized response is accepted. */
export interface PendingContractDelivery {
  contract: PackageContract
  selectors: DocScopeKeyInput['selectors'] | undefined
  context: ContractDeliveryContext | undefined
  delivered: RecordedContractDelivery
}

/** Canonical identity of a delivered declaration shared across contract, types, and mixed batches. */
export interface BatchDeclarationIdentity {
  ownerPackage: string
  subpath?: string
  version?: string
  sourceDigest?: string
  name: string
  declaration: string
}

/** Record of where an identical supporting declaration was delivered earlier in the same batch. */
export interface BatchDeclarationRecord {
  deliveredIn: string
  ownerPackage: string
  subpath: string
  name: string
}

/**
 * Shared declaration ledger across a single multi-package batch (contract, types, or mixed-view).
 * Keyed strictly by resolved owner package, normalized subpath, version, source digest, exported
 * name, and canonical declaration shape so distinct same-name declarations from different packages,
 * versions, subpaths, or digests never collide.
 */
export class BatchDeclarationLedger {
  private readonly delivered = new Map<string, BatchDeclarationRecord>()

  public constructor(initial?: ReadonlyMap<string, BatchDeclarationRecord>) {
    if (initial) {
      for (const [k, v] of initial) this.delivered.set(k, v)
    }
  }

  public get size(): number {
    return this.delivered.size
  }

  public keyFor(id: BatchDeclarationIdentity): string {
    const normSub = normalizeSubpath(id.subpath)
    const subpath = normSub.valid ? normSub.subpath : id.subpath?.trim() || '.'
    const canonicalDecl = id.declaration
      .replace(/^(?:\s*\/\/[^\n]*\n)+/, '')
      .replace(/^\s*(?:export\s+)?(?:declare\s+)?/, '')
      .trim()
    return JSON.stringify([
      id.ownerPackage.trim(),
      subpath,
      id.version?.trim() ?? '',
      id.sourceDigest?.trim() ?? '',
      id.name.trim(),
      fingerprintContractBlock(canonicalDecl),
    ])
  }

  public get(id: BatchDeclarationIdentity): BatchDeclarationRecord | undefined {
    return this.delivered.get(this.keyFor(id))
  }

  public record(id: BatchDeclarationIdentity, deliveredIn: string): void {
    const key = this.keyFor(id)
    if (this.delivered.has(key)) return
    const normSub = normalizeSubpath(id.subpath)
    const subpath = normSub.valid ? normSub.subpath : id.subpath?.trim() || '.'
    this.delivered.set(key, {
      deliveredIn,
      ownerPackage: id.ownerPackage.trim(),
      subpath,
      name: id.name.trim(),
    })
  }

  public clone(): BatchDeclarationLedger {
    return new BatchDeclarationLedger(this.delivered)
  }
}

interface DeliveredIdentityRecord {
  deliveredScopes: Set<string>
  wiringDigest?: string
  companionsDigest?: string
  behaviorDigest?: string
  exampleDigest?: string
  topicsDelivered: boolean
  deliveredSymbols: Map<string, string>
  deliveredTypes: Map<string, string>
}

/** Deterministic non-cryptographic content fingerprint (pure JS, zero runtime deps). */
export function fingerprintContractBlock(text: string): string {
  const norm = text.replace(/\s+/g, ' ').trim()
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < norm.length; i++) {
    const ch = norm.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= ch + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}:${norm.length}`
}

/**
 * Compute the canonical wiring fingerprint for a contract's wiring metadata.
 */
export function contractWiringDigest(wiring: PackageWiringInfo | undefined): string | undefined {
  if (!wiring) return undefined
  const raw = JSON.stringify({
    implements: wiring.implements ?? '',
    kind: wiring.kind ?? '',
    wired: wiring.wired ?? false,
    snippet: wiring.snippet ?? '',
    note: wiring.note ?? '',
    needsProvider: wiring.needsProvider ?? [],
    envVars: wiring.envVars ?? [],
  })
  return fingerprintContractBlock(raw)
}

/**
 * Compute the canonical companion-list fingerprint for a contract (including install state so
 * installing or removing a companion package invalidates stale delivery records).
 */
export function contractCompanionsDigest(
  companions: readonly ContractCompanionInfo[] | undefined,
): string | undefined {
  if (!companions || companions.length === 0) return undefined
  const raw = JSON.stringify(
    companions.map((c) => ({
      p: c.packageName,
      r: c.role,
      rel: c.relation,
      i: c.installed,
      v: c.installedVersion ?? '',
      s: Boolean(c.installSuggested),
    })),
  )
  return fingerprintContractBlock(raw)
}

/**
 * Compute the canonical behavior-notes fingerprint for a contract.
 */
export function contractBehaviorDigest(
  behaviorNotes: readonly string[] | undefined,
): string | undefined {
  if (!behaviorNotes || behaviorNotes.length === 0) return undefined
  return fingerprintContractBlock(behaviorNotes.join('\n'))
}

/**
 * Compute the canonical runnable example fingerprint for a contract.
 */
export function contractExampleDigest(
  example: PackageContract['example'] | undefined,
): string | undefined {
  if (!example?.code?.trim()) return undefined
  return fingerprintContractBlock(example.code)
}

const EMPTY_DELIVERY_PLAN: DeliveryDeduplicationPlan = {
  identicalRepeat: false,
  suppressWiring: false,
  suppressCompanions: false,
  suppressBehavior: false,
  suppressExample: false,
  suppressTopics: false,
  retainedTypeNames: new Set<string>(),
  retainedSymbolNames: new Set<string>(),
}

/**
 * Optional, context-aware delivery deduplication tracker layered over scoped contract resolution.
 *
 * - Suppresses previously delivered optional blocks ONLY when `context.contextRetained === true`.
 * - Preserves explicit rereads (`context.explicitReread === true`, `context.refresh === true`,
 *   `view: "full"`, and explicitly requested `symbols`/`members`).
 * - Automatically invalidates on ANY change to workspace, resolved package root, `contentDigest`,
 *   `overlayDigest`, companion installation status, `version`, `source`, `subpath`, `selectors`,
 *   or `contextEpoch` (e.g. post-compaction).
 */
export class PackageContractDeliveryTracker {
  private currentEpoch: string | number | undefined
  private readonly byIdentity = new Map<string, DeliveredIdentityRecord>()

  /** Invalidate all recorded deliveries (e.g. after context compaction or workspace reload). */
  public invalidateContext(nextEpoch?: string | number): void {
    this.byIdentity.clear()
    this.currentEpoch = nextEpoch
  }

  /** Number of tracked package entry identities in the current retained epoch. */
  public get size(): number {
    return this.byIdentity.size
  }

  /** Canonical package-entry identity key separating workspace, package root, version, subpath, source, companions, and digests. */
  public identityKeyFor(
    contract: Pick<
      PackageContract,
      | 'packageName'
      | 'version'
      | 'subpath'
      | 'source'
      | 'packageRoot'
      | 'companions'
      | 'contentDigest'
      | 'overlayDigest'
    >,
    workspaceKey?: string,
  ): string {
    return JSON.stringify([
      workspaceKey?.trim() ?? '',
      contract.packageRoot?.trim() ?? '',
      contract.packageName.trim(),
      contract.version?.trim() ?? '',
      contract.subpath,
      contract.source,
      contract.contentDigest ?? '',
      contract.overlayDigest ?? '',
      contractCompanionsDigest(contract.companions) ?? '',
    ])
  }

  /** Canonical scoped request key separating workspace and selectors alongside package identity and digests. */
  public scopeKeyFor(
    contract: Pick<
      PackageContract,
      | 'packageName'
      | 'version'
      | 'subpath'
      | 'source'
      | 'packageRoot'
      | 'companions'
      | 'contentDigest'
      | 'overlayDigest'
    >,
    selectors?: DocScopeKeyInput['selectors'],
    workspaceKey?: string,
  ): string {
    const compDigest = contractCompanionsDigest(contract.companions) ?? ''
    const wsPrefix = workspaceKey?.trim() ? `ws=${workspaceKey.trim()}` : ''
    const rootPrefix = contract.packageRoot?.trim() ? `root=${contract.packageRoot.trim()}` : ''
    return buildDocScopeKey({
      packageName: contract.packageName,
      version: contract.version,
      resolvedSubpath: contract.subpath,
      source: contract.source,
      selectors,
      contentDigest: [
        wsPrefix,
        rootPrefix,
        contract.contentDigest ?? '',
        contract.overlayDigest ?? '',
        compDigest,
      ]
        .filter(Boolean)
        .join(':'),
    })
  }

  /**
   * Plan which optional blocks may be safely suppressed for this render call.
   * Never suppresses when `contextRetained` is false, when `contextEpoch` changed, when
   * `explicitReread` / `refresh` or `view: "full"` was requested, or when workspace, package
   * digest, companion install state, version, or source changed.
   */
  public planDelivery(
    contract: PackageContract,
    selectors: DocScopeKeyInput['selectors'] | undefined,
    context: ContractDeliveryContext | undefined,
  ): DeliveryDeduplicationPlan {
    if (!context || !context.contextRetained) return EMPTY_DELIVERY_PLAN
    if (this.currentEpoch !== context.contextEpoch) {
      this.invalidateContext(context.contextEpoch)
      return EMPTY_DELIVERY_PLAN
    }
    if (context.explicitReread || context.refresh || selectors?.view === 'full') {
      return EMPTY_DELIVERY_PLAN
    }
    // Never suppress when a package has no verifiable content digest (e.g. missing/unverified).
    const hasIdentityAnchor = Boolean(
      contract.contentDigest || contract.overlayDigest || contract.version,
    )
    if (!hasIdentityAnchor) return EMPTY_DELIVERY_PLAN

    const identityKey = this.identityKeyFor(contract, context.workspaceKey)
    const record = this.byIdentity.get(identityKey)
    if (!record) return EMPTY_DELIVERY_PLAN

    const scopeKey = this.scopeKeyFor(contract, selectors, context.workspaceKey)
    const requestedSymSet = new Set(
      (selectors?.symbols ?? contract.symbols.filter((s) => s.requested).map((s) => s.name)).map(
        (s) => s.trim(),
      ),
    )
    const hasDocSelector = Boolean(
      (selectors?.sections?.length ?? 0) > 0 || (selectors?.search?.length ?? 0) > 0,
    )
    const identicalRepeat = !hasDocSelector && record.deliveredScopes.has(scopeKey)

    const wiringDig = contractWiringDigest(contract.wiring)
    const companionsDig = contractCompanionsDigest(contract.companions)
    const behaviorDig = contractBehaviorDigest(contract.behaviorNotes)
    const exampleDig = contractExampleDigest(contract.example)

    const retainedTypeNames = new Set<string>()
    for (const ref of contract.referencedTypes) {
      if (ref.importOnly) continue
      if (requestedSymSet.has(ref.name) && ref.packageName === contract.packageName) continue
      const expected = fingerprintContractBlock(ref.declaration)
      const normSub = normalizeSubpath(ref.subpath)
      const refSub = normSub.valid ? normSub.subpath : ref.subpath?.trim() || '.'
      const fullKey = JSON.stringify([
        ref.packageName.trim(),
        refSub,
        ref.version?.trim() ?? '',
        ref.sourceDigest?.trim() ?? '',
        ref.name.trim(),
      ])
      const ownerKey = `${ref.packageName}\0${ref.name}`
      if (
        record.deliveredTypes.get(fullKey) === expected ||
        (!ref.version && !ref.sourceDigest && record.deliveredTypes.get(ownerKey) === expected)
      ) {
        retainedTypeNames.add(fullKey)
        retainedTypeNames.add(ownerKey)
        retainedTypeNames.add(ref.name)
      }
    }

    const retainedSymbolNames = new Set<string>()
    for (const sym of contract.symbols) {
      const expected = fingerprintContractBlock(sym.declarations.join('\n'))
      if (record.deliveredSymbols.get(sym.name) === expected) {
        retainedSymbolNames.add(sym.name)
      }
    }

    return {
      identicalRepeat,
      suppressWiring: Boolean(wiringDig && record.wiringDigest === wiringDig),
      suppressCompanions: Boolean(companionsDig && record.companionsDigest === companionsDig),
      suppressBehavior: Boolean(behaviorDig && record.behaviorDigest === behaviorDig),
      suppressExample: Boolean(exampleDig && record.exampleDigest === exampleDig),
      suppressTopics: record.topicsDelivered,
      retainedTypeNames,
      retainedSymbolNames,
    }
  }

  /**
   * Record ONLY the blocks that were actually delivered in the final accepted response.
   * Incomplete deliveries (truncated, omitted guarantees, omitted referenced types, omitted
   * symbols, or omitted companions) never mark the selector scope as completely delivered,
   * so repeating the request under a larger budget supplies the missing material.
   */
  public recordDelivery(
    contract: PackageContract,
    selectors: DocScopeKeyInput['selectors'] | undefined,
    context: ContractDeliveryContext | undefined,
    delivered: RecordedContractDelivery,
  ): void {
    if (!context || !context.contextRetained) return
    if (this.currentEpoch !== context.contextEpoch) {
      this.invalidateContext(context.contextEpoch)
    }
    const hasIdentityAnchor = Boolean(
      contract.contentDigest || contract.overlayDigest || contract.version,
    )
    if (!hasIdentityAnchor) return

    const identityKey = this.identityKeyFor(contract, context.workspaceKey)
    let record = this.byIdentity.get(identityKey)
    if (!record) {
      record = {
        deliveredScopes: new Set<string>(),
        topicsDelivered: false,
        deliveredSymbols: new Map<string, string>(),
        deliveredTypes: new Map<string, string>(),
      }
      this.byIdentity.set(identityKey, record)
    }
    const isTrulyComplete =
      delivered.complete &&
      !delivered.truncated &&
      (delivered.omittedGuaranteesCount ?? 0) === 0 &&
      (delivered.omittedTypesCount ?? 0) === 0 &&
      (delivered.omittedSymbolsCount ?? 0) === 0 &&
      (delivered.omittedCompanionsCount ?? 0) === 0
    if (isTrulyComplete) {
      record.deliveredScopes.add(this.scopeKeyFor(contract, selectors, context.workspaceKey))
    }
    if (delivered.emittedWiring) {
      const wiringDig = contractWiringDigest(contract.wiring)
      if (wiringDig) record.wiringDigest = wiringDig
    }
    if (delivered.emittedCompanionsDigest) {
      record.companionsDigest = delivered.emittedCompanionsDigest
    }
    if (delivered.emittedBehaviorDigest) {
      record.behaviorDigest = delivered.emittedBehaviorDigest
    }
    if (delivered.emittedExampleDigest) {
      record.exampleDigest = delivered.emittedExampleDigest
    }
    if (delivered.emittedTopics) {
      record.topicsDelivered = true
    }
    if (delivered.emittedSymbols) {
      for (const sym of delivered.emittedSymbols) {
        record.deliveredSymbols.set(sym.name, fingerprintContractBlock(sym.declaration))
      }
    }
    if (delivered.emittedTypes) {
      for (const ref of delivered.emittedTypes) {
        const digest = fingerprintContractBlock(ref.declaration)
        if (ref.packageName) {
          const normSub = normalizeSubpath(ref.subpath)
          const refSub = normSub.valid ? normSub.subpath : ref.subpath?.trim() || '.'
          const fullKey = JSON.stringify([
            ref.packageName.trim(),
            refSub,
            ref.version?.trim() ?? '',
            ref.sourceDigest?.trim() ?? '',
            ref.name.trim(),
          ])
          record.deliveredTypes.set(fullKey, digest)
          if (!ref.version && !ref.sourceDigest) {
            record.deliveredTypes.set(`${ref.packageName}\0${ref.name}`, digest)
          }
        } else {
          record.deliveredTypes.set(ref.name, digest)
        }
      }
    }
  }

  /** Commit a batch of staged deliveries once a final serialized response is accepted. */
  public commitStaged(staged: readonly PendingContractDelivery[]): void {
    for (const item of staged) {
      this.recordDelivery(item.contract, item.selectors, item.context, item.delivered)
    }
  }
}

function mergeContractSymbols(target: ContractSymbol, incoming: ContractSymbol): ContractSymbol {
  const declarations = [...target.declarations]
  for (const decl of incoming.declarations) {
    if (!declarations.includes(decl)) declarations.push(decl)
  }

  let selectedMembers = target.selectedMembers ? [...target.selectedMembers] : undefined
  if (incoming.selectedMembers && incoming.selectedMembers.length > 0) {
    selectedMembers ??= []
    const byName = new Map(selectedMembers.map((m, idx) => [m.name, idx]))
    for (const mem of incoming.selectedMembers) {
      const existingIdx = byName.get(mem.name)
      if (existingIdx === undefined) {
        byName.set(mem.name, selectedMembers.length)
        selectedMembers.push({ ...mem })
      } else {
        const cur = selectedMembers[existingIdx]!
        if (mem.sharedBy && mem.sharedBy.length > 0) {
          const mergedShared = [...new Set([...(cur.sharedBy ?? []), ...mem.sharedBy])]
          selectedMembers[existingIdx] = { ...cur, sharedBy: mergedShared }
        }
      }
    }
  }

  const sharedSelectedMembers =
    target.sharedSelectedMembers || incoming.sharedSelectedMembers
      ? [
          ...new Set([
            ...(target.sharedSelectedMembers ?? []),
            ...(incoming.sharedSelectedMembers ?? []),
          ]),
        ]
      : undefined
  const missingMembers =
    target.missingMembers || incoming.missingMembers
      ? [...new Set([...(target.missingMembers ?? []), ...(incoming.missingMembers ?? [])])].filter(
          (m) => !selectedMembers?.some((sel) => sel.name === m),
        )
      : undefined
  const notes =
    target.notes || incoming.notes
      ? [...new Set([...(target.notes ?? []), ...(incoming.notes ?? [])])]
      : undefined
  const directReferencedTypes =
    target.directReferencedTypes || incoming.directReferencedTypes
      ? [
          ...new Set([
            ...(target.directReferencedTypes ?? []),
            ...(incoming.directReferencedTypes ?? []),
          ]),
        ]
      : undefined

  return {
    ...target,
    declarations,
    requested: Boolean(target.requested || incoming.requested),
    expanded: target.expanded ?? incoming.expanded,
    inheritedGroups: target.inheritedGroups ?? incoming.inheritedGroups,
    ownMemberIndex: target.ownMemberIndex ?? incoming.ownMemberIndex,
    ...(selectedMembers && selectedMembers.length > 0 ? { selectedMembers } : {}),
    ...(sharedSelectedMembers && sharedSelectedMembers.length > 0 ? { sharedSelectedMembers } : {}),
    ...(missingMembers && missingMembers.length > 0 ? { missingMembers } : {}),
    ...(notes && notes.length > 0 ? { notes } : {}),
    ...(directReferencedTypes && directReferencedTypes.length > 0 ? { directReferencedTypes } : {}),
  }
}

function mergeTwoContracts(base: PackageContract, incoming: PackageContract): PackageContract {
  const symbols: ContractSymbol[] = base.symbols.map((s) => ({
    ...s,
    declarations: [...s.declarations],
    ...(s.selectedMembers ? { selectedMembers: s.selectedMembers.map((m) => ({ ...m })) } : {}),
  }))
  const symIdxByKey = new Map(symbols.map((s, idx) => [`${s.importPath}\0${s.name}`, idx]))
  for (const sym of incoming.symbols) {
    const key = `${sym.importPath}\0${sym.name}`
    const existingIdx = symIdxByKey.get(key)
    if (existingIdx === undefined) {
      symIdxByKey.set(key, symbols.length)
      symbols.push({
        ...sym,
        declarations: [...sym.declarations],
        ...(sym.selectedMembers
          ? { selectedMembers: sym.selectedMembers.map((m) => ({ ...m })) }
          : {}),
      })
    } else {
      symbols[existingIdx] = mergeContractSymbols(symbols[existingIdx]!, sym)
    }
  }

  const referencedTypes: ContractReferencedType[] = base.referencedTypes.map((r) => ({ ...r }))
  const refIdxByKey = new Map(referencedTypes.map((r, idx) => [`${r.packageName}\0${r.name}`, idx]))
  for (const ref of incoming.referencedTypes) {
    const key = `${ref.packageName}\0${ref.name}`
    const existingIdx = refIdxByKey.get(key)
    if (existingIdx === undefined) {
      refIdxByKey.set(key, referencedTypes.length)
      referencedTypes.push({ ...ref })
    } else {
      const existing = referencedTypes[existingIdx]!
      if (existing.importOnly && !ref.importOnly) {
        referencedTypes[existingIdx] = {
          ...ref,
          depth: Math.min(existing.depth, ref.depth),
        }
      } else if (ref.depth < existing.depth) {
        referencedTypes[existingIdx] = { ...existing, depth: ref.depth }
      }
    }
  }

  const baseAuthCount = base.authoredBehaviorCount ?? 0
  const incomingAuthCount = incoming.authoredBehaviorCount ?? 0
  const baseBehav = base.behaviorNotes ?? []
  const incomingBehav = incoming.behaviorNotes ?? []
  const mergedAuthored = [
    ...new Set([
      ...baseBehav.slice(0, baseAuthCount),
      ...incomingBehav.slice(0, incomingAuthCount),
    ]),
  ]
  const mergedRest = [
    ...new Set([...baseBehav.slice(baseAuthCount), ...incomingBehav.slice(incomingAuthCount)]),
  ].filter((n) => !mergedAuthored.includes(n))
  const behaviorNotes =
    mergedAuthored.length > 0 || mergedRest.length > 0
      ? [...mergedAuthored, ...mergedRest]
      : undefined
  const authoredBehaviorCount = mergedAuthored.length > 0 ? mergedAuthored.length : undefined

  const companions: ContractCompanionInfo[] | undefined =
    base.companions || incoming.companions
      ? (() => {
          const byPkg = new Map<string, ContractCompanionInfo>()
          for (const item of [...(base.companions ?? []), ...(incoming.companions ?? [])]) {
            const existing = byPkg.get(item.packageName)
            if (!existing) {
              byPkg.set(item.packageName, {
                ...item,
                ...(item.adapterSymbols ? { adapterSymbols: [...item.adapterSymbols] } : {}),
              })
            } else {
              const mergedAdapters = [
                ...new Set([...(existing.adapterSymbols ?? []), ...(item.adapterSymbols ?? [])]),
              ]
              byPkg.set(item.packageName, {
                ...existing,
                installed: existing.installed || item.installed,
                installedVersion: existing.installedVersion ?? item.installedVersion,
                installSuggested:
                  !(existing.installed || item.installed) &&
                  Boolean(existing.installSuggested || item.installSuggested),
                ...(mergedAdapters.length > 0 ? { adapterSymbols: mergedAdapters } : {}),
              })
            }
          }
          return [...byPkg.values()]
        })()
      : undefined
  const topics =
    base.topics || incoming.topics
      ? [...new Set([...(base.topics ?? []), ...(incoming.topics ?? [])])]
      : undefined
  const allExports = [...new Set([...base.allExports, ...incoming.allExports])]
  const includedNames = new Set(symbols.map((s) => s.name))
  const omittedExports =
    allExports.length > 0
      ? allExports.filter((n) => !includedNames.has(n))
      : [...new Set([...base.omittedExports, ...incoming.omittedExports])].filter(
          (n) => !includedNames.has(n),
        )
  const unresolvedTypes = [...new Set([...base.unresolvedTypes, ...incoming.unresolvedTypes])]
  const availableSubpaths = [...new Set([...base.availableSubpaths, ...incoming.availableSubpaths])]
  const priorityRelatedTypes =
    base.priorityRelatedTypes || incoming.priorityRelatedTypes
      ? [
          ...new Set([
            ...(base.priorityRelatedTypes ?? []),
            ...(incoming.priorityRelatedTypes ?? []),
          ]),
        ]
      : undefined

  const diagnostics: ContractDiagnostic[] = []
  const seenDiag = new Set<string>()
  for (const d of [...base.diagnostics, ...incoming.diagnostics]) {
    // Drop stale `missing_member` diagnostics if the complementary entry resolved that member.
    if (d.code === 'missing_member' && d.target) {
      const dot = d.target.indexOf('.')
      if (dot > 0) {
        const owner = d.target.slice(0, dot)
        const memName = d.target.slice(dot + 1)
        const resolved = symbols.some(
          (s) => s.name === owner && s.selectedMembers?.some((m) => m.name === memName),
        )
        if (resolved) continue
      }
    }
    const key = `${d.code}\0${d.target ?? ''}\0${d.message}`
    if (seenDiag.has(key)) continue
    seenDiag.add(key)
    diagnostics.push(d)
  }

  return {
    ...base,
    availableSubpaths,
    allExports,
    wiring: base.wiring ?? incoming.wiring,
    ...(companions && companions.length > 0 ? { companions } : {}),
    symbols,
    referencedTypes,
    ...(behaviorNotes && behaviorNotes.length > 0 ? { behaviorNotes } : {}),
    ...(authoredBehaviorCount !== undefined ? { authoredBehaviorCount } : {}),
    ...(topics && topics.length > 0 ? { topics } : {}),
    example: base.example ?? incoming.example,
    diagnostics,
    omittedExports,
    unresolvedTypes,
    incomplete: base.incomplete || incoming.incomplete,
    ...(priorityRelatedTypes && priorityRelatedTypes.length > 0 ? { priorityRelatedTypes } : {}),
  }
}

/**
 * Deduplicate overlapping resolved contracts in a batch by
 * `(packageName, version, source, subpath, contentDigest, overlayDigest, selector identity)`
 * while preserving complementary symbols and complementary `selectedMembers`.
 * Contracts differing in `version`, `source`, `subpath`, or content/overlay digest remain distinct.
 */
export function deduplicateOverlappingContracts(contracts: readonly PackageContract[]): {
  contracts: PackageContract[]
  sourceIndices: number[][]
} {
  if (contracts.length <= 1) {
    return {
      contracts: [...contracts],
      sourceIndices: contracts.map((_, idx) => [idx]),
    }
  }
  const merged: PackageContract[] = []
  const sourceIndices: number[][] = []
  const indexByIdentity = new Map<string, number>()

  for (let i = 0; i < contracts.length; i++) {
    const contract = contracts[i]!
    const identityKey = JSON.stringify([
      contract.packageName.trim(),
      contract.version?.trim() ?? '',
      contract.source,
      contract.subpath,
      contract.contentDigest ?? '',
      contract.overlayDigest ?? '',
    ])
    const existingIdx = indexByIdentity.get(identityKey)
    if (existingIdx === undefined) {
      indexByIdentity.set(identityKey, merged.length)
      merged.push(contract)
      sourceIndices.push([i])
      continue
    }
    merged[existingIdx] = mergeTwoContracts(merged[existingIdx]!, contract)
    sourceIndices[existingIdx]!.push(i)
  }

  return { contracts: merged, sourceIndices }
}

/** Opaque continuation cursor prefix shared across CLI, MCP, and IDE documentation reads. */
export const DOC_CONTINUATION_CURSOR_PREFIX = 'mc1_'

/** Opaque continuation cursor payload bound to package version, digest, view, and selection. */
export interface DocContinuationCursorPayload {
  v: 1
  pkg: string
  ver: string
  digest: string
  view: string
  selHash: string
  offset: number
  pageSize: number
}

/** Encode a structured continuation cursor into an opaque URL-safe `mc1_...` token. */
export function encodeDocContinuationCursor(payload: DocContinuationCursorPayload): string {
  const json = JSON.stringify(payload)
  const b64 = Buffer.from(json, 'utf8').toString('base64url')
  return `${DOC_CONTINUATION_CURSOR_PREFIX}${b64}`
}

/** Decode and strictly validate an opaque `mc1_...` continuation cursor token. */
export function decodeDocContinuationCursor(raw: string): DocContinuationCursorPayload | null {
  if (!raw || typeof raw !== 'string' || !raw.startsWith(DOC_CONTINUATION_CURSOR_PREFIX)) {
    return null
  }
  try {
    const json = Buffer.from(
      raw.slice(DOC_CONTINUATION_CURSOR_PREFIX.length),
      'base64url',
    ).toString('utf8')
    const parsed = JSON.parse(json) as Record<string, unknown>
    if (
      parsed.v !== 1 ||
      typeof parsed.pkg !== 'string' ||
      typeof parsed.ver !== 'string' ||
      typeof parsed.digest !== 'string' ||
      typeof parsed.view !== 'string' ||
      typeof parsed.selHash !== 'string' ||
      typeof parsed.offset !== 'number' ||
      !Number.isInteger(parsed.offset) ||
      parsed.offset < 0 ||
      typeof parsed.pageSize !== 'number' ||
      !Number.isInteger(parsed.pageSize) ||
      parsed.pageSize < 1
    ) {
      return null
    }
    return {
      v: 1,
      pkg: parsed.pkg,
      ver: parsed.ver,
      digest: parsed.digest,
      view: parsed.view,
      selHash: parsed.selHash,
      offset: parsed.offset,
      pageSize: parsed.pageSize,
    }
  } catch (_error) {
    return null
  }
}

/**
 * Find the largest whole-block cut point in `text` starting at `startOffset` that stays within
 * `budget` characters without ever cutting inside a fenced code block (``` or ~~~).
 */
export function findWholeBlockEndOffset(text: string, startOffset: number, budget: number): number {
  const clampedStart = Math.max(0, Math.min(startOffset, text.length))
  let hardEnd = Math.min(text.length, clampedStart + Math.max(1, budget))
  if (hardEnd >= text.length) return text.length
  // Never split a UTF-16 surrogate pair across a pagination boundary.
  if (
    hardEnd > clampedStart + 1 &&
    text.charCodeAt(hardEnd - 1) >= 0xd800 &&
    text.charCodeAt(hardEnd - 1) <= 0xdbff
  ) {
    hardEnd--
  }

  // Walk lines from 0..hardEnd tracking fence state so cut points never land inside a code fence.
  let pos = 0
  let fenceChar: string | null = null
  let fenceLen = 0
  let lastBlockBreak = -1
  let lastLineBreak = -1
  let prevWasBlank = false

  while (pos < hardEnd) {
    const nl = text.indexOf('\n', pos)
    const lineEnd = nl === -1 ? text.length : nl
    const line = text.slice(pos, lineEnd)
    const nextPos = nl === -1 ? text.length : nl + 1

    const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line)
    if (fenceChar === null) {
      if (fenceMatch?.[1]) {
        fenceChar = fenceMatch[1][0]!
        fenceLen = fenceMatch[1].length
      }
    } else {
      const closeMatch = /^\s*(`{3,}|~{3,})\s*$/.exec(line)
      if (closeMatch?.[1] && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
        fenceChar = null
        fenceLen = 0
      }
    }

    if (nextPos > clampedStart && nextPos <= hardEnd && fenceChar === null) {
      lastLineBreak = nextPos
      const isBlank = line.trim().length === 0
      if (isBlank && !prevWasBlank) {
        lastBlockBreak = nextPos
      }
      prevWasBlank = isBlank
    } else if (fenceChar !== null) {
      prevWasBlank = false
    }
    pos = nextPos
  }

  if (lastBlockBreak > clampedStart) return lastBlockBreak
  if (lastLineBreak > clampedStart) return lastLineBreak
  return hardEnd
}

/** Result of paginating a document at whole-block boundaries with an opaque `mc1_...` cursor. */
export interface CursorPaginatedDocResult {
  text: string
  startOffset: number
  endOffset: number
  totalChars: number
  truncated: boolean
  nextCursor?: string
  cursorReset?: boolean
  invalidCursor?: boolean
  error?: string
}

/**
 * Paginate `fullText` strictly at whole-block boundaries within `maxChars`, binding continuation
 * state to `(pkg, ver, digest, view, selHash, offset, pageSize)` via an opaque `mc1_...` cursor.
 * Returns a deterministic start-from-0 notice when a supplied cursor no longer matches current
 * package version, digest, view, or selection.
 */
export function paginateTextWithContinuationCursor(params: {
  fullText: string
  pkg: string
  ver?: string
  digest?: string
  view: string
  selHash: string
  maxChars: number
  cursor?: string
  formatHint?: (nextCursor: string) => string
  /** Optional exact serialized-size measurer (e.g. UTF-8 byte length of the final MCP JSON envelope). */
  measureSerialized?: (text: string) => number
  /** Maximum allowed value of `measureSerialized(outputText)` when `measureSerialized` is supplied. */
  maxSerializedBytes?: number
}): CursorPaginatedDocResult {
  const { fullText, pkg, view, selHash, cursor } = params
  const ver = params.ver ?? ''
  const digest = params.digest ?? fingerprintContractBlock(fullText)
  const safeMax = Math.max(500, Math.min(Math.floor(params.maxChars), DOC_TRANSPORT_MAX_CHARS))
  const byteLimit =
    params.measureSerialized !== undefined
      ? Math.max(500, Math.floor(params.maxSerializedBytes ?? safeMax))
      : undefined
  const fits = (candidate: string): boolean => {
    if (candidate.length > safeMax) return false
    if (params.measureSerialized !== undefined && byteLimit !== undefined) {
      return params.measureSerialized(candidate) <= byteLimit
    }
    return true
  }

  let startOffset = 0
  let cursorReset = false
  if (cursor !== undefined) {
    const decoded = decodeDocContinuationCursor(cursor)
    if (!decoded) {
      return {
        text: '',
        startOffset: 0,
        endOffset: 0,
        totalChars: fullText.length,
        truncated: false,
        invalidCursor: true,
        error: 'Invalid continuation cursor token. Omit `cursor` to read from the beginning.',
      }
    }
    const matches =
      decoded.pkg === pkg &&
      decoded.ver === ver &&
      decoded.digest === digest &&
      decoded.view === view &&
      decoded.selHash === selHash &&
      decoded.offset < fullText.length
    if (matches) {
      startOffset = decoded.offset
    } else {
      startOffset = 0
      cursorReset = true
    }
  }

  const resetNotice = cursorReset
    ? 'Note: continuation cursor did not match current document version, digest, or selection; restarting from offset 0.\n\n'
    : ''

  const wholeText = `${resetNotice}${fullText.slice(startOffset)}`
  if (fits(wholeText)) {
    return {
      text: wholeText,
      startOffset,
      endOffset: fullText.length,
      totalChars: fullText.length,
      truncated: false,
      ...(cursorReset ? { cursorReset: true } : {}),
    }
  }

  const isHighSurrogate = (code: number): boolean => code >= 0xd800 && code <= 0xdbff
  const avoidSplitSurrogate = (offset: number): number => {
    if (
      offset > startOffset + 1 &&
      offset < fullText.length &&
      isHighSurrogate(fullText.charCodeAt(offset - 1))
    ) {
      return offset - 1
    }
    return offset
  }

  // Compute continuation cursor strictly from the exact delivered substring (never trim trailing
  // whitespace after calculating `endOffset`), guaranteeing lossless reconstruction across pages.
  const buildPage = (end: number): { text: string; nextCursor: string } => {
    const chunk = fullText.slice(startOffset, end)
    const nextCursor = encodeDocContinuationCursor({
      v: 1,
      pkg,
      ver,
      digest,
      view,
      selHash,
      offset: end,
      pageSize: safeMax,
    })
    const footer = params.formatHint
      ? `\n\n${params.formatHint(nextCursor)}`
      : `\n\nContinuation (offset ${end}/${fullText.length}): pass cursor "${nextCursor}".`
    return { text: `${resetNotice}${chunk}${footer}`, nextCursor }
  }

  // Binary search the maximum character slice from `startOffset` whose full page (resetNotice +
  // exact slice + continuation footer) obeys both `safeMax` and `measureSerialized <= byteLimit`.
  const remainingChars = fullText.length - startOffset
  let lo = 0
  let hi = Math.min(safeMax, Math.max(1, remainingChars - 1))
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    const candEnd = avoidSplitSurrogate(startOffset + mid)
    if (candEnd <= startOffset) {
      lo = mid
      continue
    }
    if (fits(buildPage(candEnd).text)) {
      lo = mid
    } else {
      hi = mid - 1
    }
  }

  const minStep =
    startOffset + 1 < fullText.length && isHighSurrogate(fullText.charCodeAt(startOffset)) ? 2 : 1
  const maxFitChars = Math.max(minStep, lo)
  let endOffset = avoidSplitSurrogate(findWholeBlockEndOffset(fullText, startOffset, maxFitChars))

  // Verify the snapped boundary still fits after encoding the exact cursor at `endOffset`.
  let page = buildPage(endOffset)
  if (!fits(page.text) && endOffset > startOffset + minStep) {
    const tightened = avoidSplitSurrogate(
      findWholeBlockEndOffset(
        fullText,
        startOffset,
        Math.max(minStep, endOffset - startOffset - 24),
      ),
    )
    if (tightened > startOffset && fits(buildPage(tightened).text)) {
      endOffset = tightened
      page = buildPage(endOffset)
    } else {
      let stepLo = minStep
      let stepHi = endOffset - startOffset
      while (stepLo < stepHi) {
        const mid = Math.ceil((stepLo + stepHi) / 2)
        const candEnd = avoidSplitSurrogate(startOffset + mid)
        if (candEnd > startOffset && fits(buildPage(candEnd).text)) {
          stepLo = mid
        } else {
          stepHi = mid - 1
        }
      }
      endOffset = avoidSplitSurrogate(startOffset + Math.max(minStep, stepLo))
      page = buildPage(endOffset)
    }
  }

  const hasMore = endOffset < fullText.length
  if (!hasMore) {
    return {
      text: `${resetNotice}${fullText.slice(startOffset, endOffset)}`,
      startOffset,
      endOffset,
      totalChars: fullText.length,
      truncated: false,
      ...(cursorReset ? { cursorReset: true } : {}),
    }
  }

  return {
    text: page.text,
    startOffset,
    endOffset,
    totalChars: fullText.length,
    truncated: true,
    nextCursor: page.nextCursor,
    ...(cursorReset ? { cursorReset: true } : {}),
  }
}
