// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/package-contract-renderer.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

/**
 * Single-pass budgeted renderer for resolved {@link PackageContract} objects.
 *
 * Allocates layers across the whole response ONCE in strict priority order:
 *   Layer 0: Package identity header (importPath + version), wiring/env, fatal diagnostics
 *   Layer 1: Exact requested signatures, requested members, expanded shapes, resolved
 *            inherited interface members, compact direct aliases/discriminants, and required
 *            direct depth-1 input/output types
 *   Layer 2: Complete runnable Quick Start examples (whole, never sliced) and high-signal
 *            behavioral guarantees (HTTP routes, status codes, access rules, CSS/DOM tokens)
 *   Layer 3: Remaining optional depth-1 types, nested depth-2+ types, general runtime notes,
 *            JSDoc notes, plumbing types, and topic indexes
 *   Layer 4: Explicit omission (missing export vs depth limit vs budget cap), unresolved-type,
 *            and continuation markers
 *
 * Never renders individual documents at full length only to chop them afterwards,
 * never slices a declaration or runnable example mid-statement, never lets verbose
 * missing-symbol suggestions or nested type trees starve usable contracts or runnable
 * examples, never drops explicit omission markers, and emits zero em-dashes (`\u2014`).
 *
 * @module
 */

import { createRequire } from 'node:module'

import { CLI_COMMAND } from '#cli-command'
import type * as tsTypes from 'typescript'

import {
  BatchDeclarationLedger,
  contractBehaviorDigest,
  type ContractCompanionInfo,
  contractCompanionsDigest,
  type ContractDeliveryContext,
  type ContractDiagnostic,
  contractExampleDigest,
  type ContractReferencedType,
  type ContractSymbol,
  deduplicateOverlappingContracts,
  type DeliveryDeduplicationPlan,
  DOC_ALLOWANCE_BARE_INSTALLED,
  DOC_ALLOWANCE_BARE_PROSPECTIVE,
  DOC_ALLOWANCE_MAX_PER_PACKAGE,
  DOC_ALLOWANCE_TARGETED_BASE,
  DOC_ALLOWANCE_TARGETED_STEP,
  DOC_ALLOWANCE_TYPES_VIEW,
  DOC_BATCH_SOFT_MAX_CHARS,
  DOC_TRANSPORT_MAX_CHARS,
  type DocScopeKeyInput,
  encodeDocContinuationCursor,
  findClosestSymbols,
  fingerprintContractBlock,
  FRAMEWORK_PLUMBING_TYPE_NAMES,
  isLiteralUnionOrEnumDeclaration,
  isSchemaInternalTypeName,
  isVerboseSchemaInternalDecl,
  type MissingSymbolOwner,
  type PackageContract,
  type PackageContractDeliveryTracker,
  type PackageContractSource,
  type PendingContractDelivery,
  stripCommentEmDashes,
  stripEmDashes,
  summarizeGroupedMemberNames,
} from './package-contract.js'
import { boundedAtCleanBoundary } from './package-doc-view.js'

type TS = typeof tsTypes

let cachedTs: TS | undefined

function loadTypeScript(): TS {
  if (cachedTs) return cachedTs
  const req = createRequire(import.meta.url)
  try {
    const mod = req('typescript') as TS
    if (mod && typeof mod.createSourceFile === 'function') {
      cachedTs = mod
      return mod
    }
  } catch (_error) {
    // Fall through to ts-morph's bundled TypeScript (present in standalone mlcl installs).
  }
  const morph = req('ts-morph') as { ts?: TS }
  if (morph?.ts && typeof morph.ts.createSourceFile === 'function') {
    cachedTs = morph.ts
    return morph.ts
  }
  throw new Error('TypeScript compiler is unavailable in this environment.')
}

/** Verify that a TypeScript declaration or code snippet parses with zero syntax diagnostics. */
function isValidTypeScriptBlock(code: string, scriptKind?: tsTypes.ScriptKind): boolean {
  const ts = loadTypeScript()
  const kind = scriptKind ?? ts.ScriptKind.TS
  const fileName = kind === ts.ScriptKind.TSX ? 'contract.tsx' : 'contract.d.ts'
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, false, kind)
  const diags = (sf as tsTypes.SourceFile & { parseDiagnostics?: readonly tsTypes.Diagnostic[] })
    .parseDiagnostics
  return (diags?.length ?? 0) === 0
}

/**
 * Format an expanded component props / schema / mapped-type declaration so that the
 * emitted snippet itself is directly valid TypeScript (`ts.createSourceFile` produces
 * zero parse diagnostics without rewriting or wrapping during validation).
 */
function formatExpandedTsDeclaration(
  symbolName: string,
  label: string,
  rawDeclaration: string,
): string | null {
  const clean = stripEmDashes(rawDeclaration).trim()
  if (!clean) return null
  if (isValidTypeScriptBlock(clean)) return clean
  const safeIdent = symbolName.replace(/[^A-Za-z0-9_$]/g, '_') || 'Symbol'
  const suffix =
    label === 'Resolved props'
      ? 'Props'
      : label === 'Resolved return type'
        ? 'Return'
        : label === 'Schema shape'
          ? 'Shape'
          : 'Resolved'
  const body = clean.endsWith(';') ? clean : `${clean};`
  const wrapped = `type ${safeIdent}_${suffix} = ${body}`
  return isValidTypeScriptBlock(wrapped) ? wrapped : null
}

/** Strip TS comments and collapse whitespace onto one line using the real TypeScript lexer. */
function collapseTsSnippetSingleLine(ts: TS, text: string): string {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text)
  const parts: string[] = []
  let prevWasSpace = true
  for (;;) {
    const kind = scanner.scan()
    if (kind === ts.SyntaxKind.EndOfFileToken) break
    if (
      kind === ts.SyntaxKind.SingleLineCommentTrivia ||
      kind === ts.SyntaxKind.MultiLineCommentTrivia ||
      kind === ts.SyntaxKind.WhitespaceTrivia ||
      kind === ts.SyntaxKind.NewLineTrivia
    ) {
      if (!prevWasSpace) {
        parts.push(' ')
        prevWasSpace = true
      }
      continue
    }
    parts.push(scanner.getTokenText())
    prevWasSpace = false
  }
  return parts.join('').trim()
}

function astMemberDisplayName(ts: TS, sf: tsTypes.SourceFile, member: tsTypes.TypeElement): string {
  if (member.name) {
    if (ts.isIdentifier(member.name) || ts.isPrivateIdentifier(member.name)) {
      return member.name.text
    }
    if (ts.isStringLiteral(member.name) || ts.isNumericLiteral(member.name)) {
      return member.name.text
    }
    return collapseTsSnippetSingleLine(ts, member.name.getText(sf))
  }
  if (ts.isCallSignatureDeclaration(member)) return '()'
  if (ts.isConstructSignatureDeclaration(member)) return 'new()'
  if (ts.isIndexSignatureDeclaration(member)) return '[index]'
  return collapseTsSnippetSingleLine(ts, member.getText(sf)).slice(0, 24)
}

/** Rendering options for single or batched package contracts. */
export interface RenderContractOptions {
  /** Unified total character budget for the entire rendered output. */
  maxChars?: number
  /** Optional per-entry character ceilings (parallel to `contracts`) within `maxChars`. */
  entryMaxChars?: ReadonlyArray<number | undefined>
  /** Optional per-entry allowances (parallel to `contracts`) for order-independent fair floors. */
  itemAllowances?: ReadonlyArray<number | undefined>
  /** Tool style for continuation hints (`'mcp'` default, `'ide'`, or `'cli'`). */
  toolStyle?: 'mcp' | 'ide' | 'cli'
  /** Whether to include runnable examples when remaining budget allows (default true). */
  includeExamples?: boolean
  /**
   * Suppress the trailing global continuation footer when this contract is rendered as
   * one entry inside a mixed batch (prevents repeated continuation footers across entries).
   */
  omitBatchFooter?: boolean
  /**
   * Optional shared batch declaration ledger for deduplicating identical supporting declarations
   * across contract, types, and mixed-view batch entries without aliasing distinct packages,
   * versions, subpaths, or digests.
   */
  batchLedger?: BatchDeclarationLedger
  /**
   * Optional delivery-aware deduplication configuration. Suppresses previously delivered
   * optional blocks ONLY when `context.contextRetained === true` and package digest/version/
   * source/contextEpoch are unchanged; preserves explicit rereads and `view: "full"`.
   */
  delivery?: {
    tracker: PackageContractDeliveryTracker
    context: ContractDeliveryContext
    selectorsByIndex?: ReadonlyArray<DocScopeKeyInput['selectors']>
    /**
     * When `true`, do NOT mutate `tracker` during rendering; return staged mutations in
     * `DetailedContractBatchResult.pendingDeliveries` (and append to `stagedOut` when supplied)
     * so callers commit ONLY once the final serialized response is accepted.
     */
    stageOnly?: boolean
    /** Optional array receiving staged delivery records when `stageOnly` is `true`. */
    stagedOut?: PendingContractDelivery[]
  }
}

const SEP = '\n\n===\n\n'

function continuationCall(
  pkgName: string,
  subpath: string,
  symbolsHint: string,
  toolStyle: 'mcp' | 'ide' | 'cli',
): string {
  const spec = subpath === '.' ? pkgName : `${pkgName}/${subpath.slice(2)}`
  if (toolStyle === 'ide') {
    return `read_molecule_doc({ name: "${spec}", view: "contract", symbols: [${symbolsHint}] })`
  }
  if (toolStyle === 'cli') {
    const cleanSym = symbolsHint.replace(/^"|"$/g, '')
    return `${CLI_COMMAND} docs ${spec} --view contract --symbols ${JSON.stringify(cleanSym)}`
  }
  return `read_package_doc({ name: "${spec}", view: "contract", symbols: [${symbolsHint}] })`
}

function budgetContinuationCall(
  contract: PackageContract,
  toolStyle: 'mcp' | 'ide' | 'cli',
  requestedSymbols?: readonly string[],
): string {
  const syms = (requestedSymbols ?? []).slice(0, 3)
  const symsArg =
    syms.length > 0 ? `, symbols: [${syms.map((s) => JSON.stringify(s)).join(', ')}]` : ''
  if (toolStyle === 'ide') {
    return `read_molecule_doc({ name: ${JSON.stringify(contract.importPath)}, view: "contract"${symsArg} })`
  }
  if (toolStyle === 'cli') {
    const cliSyms = syms.length > 0 ? ` --symbols ${JSON.stringify(syms.join(','))}` : ''
    return `${CLI_COMMAND} docs ${contract.importPath} --view contract${cliSyms}`
  }
  const subpathArg =
    contract.subpath !== '.' ? `, subpath: ${JSON.stringify(contract.subpath)}` : ''
  return `read_package_doc({ name: ${JSON.stringify(contract.packageName)}${subpathArg}${symsArg} })`
}

function examplePointer(
  importPath: string,
  subpath: string,
  toolStyle: 'mcp' | 'ide' | 'cli',
): string {
  if (subpath !== '.') {
    if (toolStyle === 'ide') {
      return `Example omitted for budget: call read_molecule_doc({ name: "${importPath}", view: "contract" })`
    }
    if (toolStyle === 'cli') {
      return `Example omitted for budget: run ${CLI_COMMAND} docs ${importPath} --view contract`
    }
    return `Example omitted for budget: call read_package_doc({ name: "${importPath}", view: "contract" })`
  }
  if (toolStyle === 'ide') {
    return `Example omitted for budget: call read_molecule_doc({ name: "${importPath}", section: "Quick Start" })`
  }
  if (toolStyle === 'cli') {
    return `Example omitted for budget: run ${CLI_COMMAND} docs ${importPath} --section "Quick Start"`
  }
  return `Example omitted for budget: call read_package_doc({ name: "${importPath}", section: "Quick Start" })`
}

/** Collect deduplicated suggestions across multiple diagnostics in round-robin relevance order. */
function deduplicateSuggestions(diags: readonly ContractDiagnostic[], limit = 5): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const maxLen = Math.max(0, ...diags.map((d) => d.suggestions?.length ?? 0))
  for (let i = 0; i < maxLen && out.length < limit; i++) {
    for (const diag of diags) {
      const candidate = diag.suggestions?.[i]
      if (!candidate || seen.has(candidate)) continue
      seen.add(candidate)
      out.push(candidate)
      if (out.length >= limit) break
    }
  }
  return out
}

/**
 * Format a single missing-export suggestion concisely, preserving its actual subpath when
 * the candidate lives on another public entry point of the same package
 * (e.g. `"CreateArticleRouterOptions (@molecule/api-resource-article/express)"` ->
 * `"./express: CreateArticleRouterOptions"`).
 */
function formatMissingSuggestion(raw: string, packageName: string): string {
  const clean = stripEmDashes(raw).trim()
  const prefix = `${packageName}/`
  const parenStart = clean.lastIndexOf(' (')
  if (parenStart > 0 && clean.endsWith(')')) {
    const sym = clean.slice(0, parenStart).trim()
    const importPath = clean.slice(parenStart + 2, -1).trim()
    if (importPath.startsWith(prefix)) {
      const sub = importPath.slice(prefix.length)
      if (sub) return `./${sub}: ${sym}`
    }
    if (importPath === packageName) {
      return `.: ${sym}`
    }
  }
  return clean
}

function formatExternalOwnerPointer(
  target: string,
  owners: readonly MissingSymbolOwner[],
  toolStyle: 'mcp' | 'ide' | 'cli',
): string {
  const primary = owners[0]!
  const provTag = primary.source === 'prospective' ? ', prospective' : ''
  const alt =
    owners.length > 1
      ? `; also in ${owners
          .slice(1, 3)
          .map((o) => `'${o.importPath}'`)
          .join(', ')}`
      : ''
  if (toolStyle === 'cli') {
    const verArg = primary.version ? ` --version ${JSON.stringify(primary.version)}` : ''
    return `Missing export: ${JSON.stringify(target)} (exported by '${primary.importPath}'${provTag}; run ${CLI_COMMAND} docs ${primary.importPath} --view types --symbols ${JSON.stringify(target)}${verArg}${alt}).`
  }
  const toolName = toolStyle === 'ide' ? 'read_molecule_doc' : 'read_package_doc'
  const call = JSON.stringify({
    name: primary.importPath,
    view: 'types',
    symbols: [target],
    ...(primary.version ? { version: primary.version } : {}),
  })
  return `Missing export: ${JSON.stringify(target)} (exported by '${primary.importPath}'${provTag}; call ${toolName}(${call})${alt}).`
}

/**
 * Format `missing_symbol` and `missing_member` diagnostics into compact, deduplicated lines.
 * When a missing symbol is exported by another installed or registry `@molecule/*` package,
 * surfaces that exact owning package pointer immediately.
 * When `maxSuggestions` is `0`, emits only the bare missing target list so missing names
 * are always disclosed without crowding out usable declarations and direct input/output types.
 * When `maxSuggestions >= 1`, includes up to `maxSuggestions` deduplicated candidates formatted
 * with their actual subpath when cross-subpath (never silently substituting a near match).
 */
function formatMissingDiagnostics(
  contract: PackageContract,
  maxSuggestions: number,
  toolStyle: 'mcp' | 'ide' | 'cli' = 'mcp',
): string[] {
  const lines: string[] = []
  const missingSymbols = contract.diagnostics.filter((d) => d.code === 'missing_symbol')
  if (missingSymbols.length > 0) {
    const withOwners = missingSymbols.filter(
      (d) => d.target && d.externalOwners && d.externalOwners.length > 0,
    )
    const withoutOwners = missingSymbols.filter(
      (d) => !(d.target && d.externalOwners && d.externalOwners.length > 0),
    )
    const seenOwnerTargets = new Set<string>()
    for (const diag of withOwners) {
      if (!diag.target || seenOwnerTargets.has(diag.target)) continue
      seenOwnerTargets.add(diag.target)
      lines.push(formatExternalOwnerPointer(diag.target, diag.externalOwners!, toolStyle))
    }
    if (withoutOwners.length > 0) {
      const targets = [
        ...new Set(withoutOwners.map((d) => d.target).filter((t): t is string => Boolean(t))),
      ]
      const label = targets.length === 1 ? 'Missing export' : 'Missing exports'
      const targetList = targets.map((t) => JSON.stringify(t)).join(', ')
      if (maxSuggestions > 0) {
        const exportSet = contract.allExports.length > 0 ? new Set(contract.allExports) : null
        const rawSugg = deduplicateSuggestions(withoutOwners, maxSuggestions).filter((cand) => {
          if (!exportSet) return true
          // Cross-subpath suggestions carry ` (importPath)` provenance; root candidates must exist in allExports.
          return cand.includes(' (') || exportSet.has(cand)
        })
        let sugg = rawSugg.map((s) => formatMissingSuggestion(s, contract.packageName))
        if (sugg.length === 0 && contract.allExports.length > 0) {
          const derived: string[] = []
          for (const target of targets) {
            for (const cand of findClosestSymbols(target, contract.allExports, maxSuggestions)) {
              if (!derived.includes(cand)) derived.push(cand)
              if (derived.length >= maxSuggestions) break
            }
            if (derived.length >= maxSuggestions) break
          }
          sugg = derived
        }
        lines.push(
          sugg.length > 0
            ? `${label}: ${targetList} (closest: ${sugg.join(', ')}).`
            : `${label}: ${targetList}.`,
        )
      } else {
        lines.push(`${label}: ${targetList}.`)
      }
    }
  }

  const missingMembers = contract.diagnostics.filter((d) => d.code === 'missing_member')
  if (missingMembers.length > 0) {
    const byOwner = new Map<string, ContractDiagnostic[]>()
    for (const diag of missingMembers) {
      const raw = diag.target ?? ''
      const dot = raw.indexOf('.')
      const owner = dot > 0 ? raw.slice(0, dot) : contract.importPath
      const group = byOwner.get(owner) ?? []
      group.push(diag)
      byOwner.set(owner, group)
    }
    for (const [owner, group] of byOwner) {
      const members = [
        ...new Set(
          group
            .map((d) => {
              const raw = d.target ?? ''
              const dot = raw.indexOf('.')
              return dot > 0 ? raw.slice(dot + 1) : raw
            })
            .filter(Boolean),
        ),
      ]
      const label =
        members.length === 1 ? `Missing member on ${owner}` : `Missing members on ${owner}`
      const memberList = members.map((m) => JSON.stringify(m)).join(', ')
      if (maxSuggestions > 0) {
        const sugg = deduplicateSuggestions(group, maxSuggestions).map((s) =>
          formatMissingSuggestion(s, contract.packageName),
        )
        lines.push(
          sugg.length > 0
            ? `${label}: ${memberList} (closest: ${sugg.join(', ')}).`
            : `${label}: ${memberList}.`,
        )
      } else {
        lines.push(`${label}: ${memberList}.`)
      }
    }
  }

  return lines.map(stripEmDashes)
}

/**
 * Format compact grouped own-member index (for huge truncated interfaces) and resolved inherited
 * public members (exact signatures for small parents; compact grouped index plus representative
 * signatures for large parents) cleanly within `maxChars` with zero em-dashes.
 */
export function formatContractInheritedSummary(
  symbol: Pick<ContractSymbol, 'name' | 'ownMemberIndex' | 'inheritedGroups'>,
  options: { includeOwnIndex?: boolean; includeInherited?: boolean; maxChars?: number } = {},
): string {
  const includeOwn = Boolean(options.includeOwnIndex && symbol.ownMemberIndex)
  const groups = options.includeInherited !== false ? (symbol.inheritedGroups ?? []) : []
  if (!includeOwn && groups.length === 0) return ''
  const maxChars = Math.max(180, options.maxChars ?? DOC_TRANSPORT_MAX_CHARS)
  const blocks: string[] = []
  let used = 0

  if (includeOwn && symbol.ownMemberIndex) {
    const { methods, properties } = symbol.ownMemberIndex
    const total = methods.length + properties.length
    if (total > 0) {
      const inheritedTotal = groups.reduce((sum, g) => sum + g.totalMembers, 0)
      const ownRatio =
        groups.length > 0
          ? Math.max(0.35, Math.min(0.55, total / Math.max(1, total + inheritedTotal)))
          : 1
      const ownBudget = Math.floor(maxChars * ownRatio)
      const header = `Own member index (${symbol.name}, ${total}: ${methods.length} methods, ${properties.length} props):`
      const lines = [header]
      let ownRemaining = Math.max(80, ownBudget - header.length - 4)
      if (methods.length > 0 && ownRemaining > 32) {
        const methodShareRatio = properties.length > methods.length * 3 ? 0.3 : 0.52
        const mBudget =
          properties.length > 0
            ? Math.min(methods.join(', ').length + 14, Math.floor(ownRemaining * methodShareRatio))
            : ownRemaining
        const mSummary = summarizeGroupedMemberNames(methods, Math.max(24, mBudget - 11))
        if (mSummary) {
          const line = `- methods: ${mSummary}`
          lines.push(line)
          ownRemaining = Math.max(0, ownRemaining - line.length - 1)
        }
      }
      if (properties.length > 0 && ownRemaining > 32) {
        const pSummary = summarizeGroupedMemberNames(properties, Math.max(24, ownRemaining - 9))
        if (pSummary) {
          lines.push(`- props: ${pSummary}`)
        }
      }
      if (lines.length > 1) {
        const block = lines.join('\n')
        blocks.push(block)
        used += block.length
      }
    }
  }

  if (groups.length > 0) {
    const header = `Inherited members (${symbol.name}):`
    const inhBudget = Math.max(120, maxChars - used - (blocks.length > 0 ? 2 : 0))
    const lines = [header]
    let rem = Math.max(60, inhBudget - header.length - 2)
    // Allocate proportionally when large and small parent interfaces coexist so one verbose small
    // parent's full signatures never starve a 100+ member sibling parent (while small-only
    // inheritance hierarchies like `ChildConfig extends BaseConfig` keep every exact signature).
    const orderedGroups = [...groups].sort((a, b) => b.totalMembers - a.totalMembers)
    const hasLargeParent = orderedGroups.some((g) => g.totalMembers > 12)
    for (let gi = 0; gi < orderedGroups.length && rem > 36; gi++) {
      const group = orderedGroups[gi]!
      const remainingGroups = orderedGroups.length - gi
      const parentLabel = group.packageName
        ? `${group.parentName} (from ${group.packageName})`
        : group.parentName
      if (group.totalMembers <= 12 && group.signatures.length > 0) {
        const smallCap =
          hasLargeParent && remainingGroups > 1
            ? Math.min(rem, Math.max(110, Math.floor(rem * 0.3)))
            : rem
        const formattedSigs = group.signatures.map((s) => `\`${stripEmDashes(s)}\``)
        const fullLine = `- From \`${parentLabel}\` (${group.totalMembers}): ${formattedSigs.join('; ')}`
        if (fullLine.length <= smallCap) {
          lines.push(fullLine)
          rem = Math.max(0, rem - fullLine.length - 1)
          continue
        }
        // Fit as many complete exact signatures as budget allows; if none fit compactly beside a
        // large sibling parent, emit the parent's compact member names cleanly.
        const keptSigs: string[] = []
        const prefix = `- From \`${parentLabel}\` (${group.totalMembers}): `
        let curLen = prefix.length
        for (const sig of formattedSigs) {
          const add = (keptSigs.length > 0 ? 2 : 0) + sig.length
          if (curLen + add + 16 > smallCap) break
          keptSigs.push(sig)
          curLen += add
        }
        if (keptSigs.length > 0) {
          const extra = formattedSigs.length - keptSigs.length
          const line = `${prefix}${keptSigs.join('; ')}${extra > 0 ? `; +${extra} more` : ''}`
          lines.push(line)
          rem = Math.max(0, rem - line.length - 1)
          continue
        }
        const allNames = [...group.methodNames, ...group.propertyNames]
        const nameLine = `${prefix}${summarizeGroupedMemberNames(allNames, Math.max(24, smallCap - prefix.length))}`
        lines.push(nameLine)
        rem = Math.max(0, rem - nameLine.length - 1)
        continue
      }

      const reserveForTail = (remainingGroups - 1) * 110
      const groupShare = remainingGroups > 1 ? Math.max(140, rem - reserveForTail) : rem
      const groupHead = `- From \`${parentLabel}\` (${group.totalMembers}: ${group.methodNames.length} methods, ${group.propertyNames.length} props):`
      const groupLines = [groupHead]
      let gRem = Math.max(40, groupShare - groupHead.length - 2)
      if (group.methodNames.length > 0 && gRem > 28) {
        const mShare =
          group.propertyNames.length > 0 ? Math.floor(gRem * 0.68) : Math.floor(gRem * 0.85)
        const mText = summarizeGroupedMemberNames(group.methodNames, Math.max(24, mShare - 11))
        if (mText) {
          const mLine = `  methods: ${mText}`
          groupLines.push(mLine)
          gRem = Math.max(0, gRem - mLine.length - 1)
        }
      }
      if (group.propertyNames.length > 0 && gRem > 28) {
        const pShare = group.signatures.length > 0 ? Math.floor(gRem * 0.65) : gRem
        const pText = summarizeGroupedMemberNames(group.propertyNames, Math.max(20, pShare - 9))
        if (pText) {
          const pLine = `  props: ${pText}`
          groupLines.push(pLine)
          gRem = Math.max(0, gRem - pLine.length - 1)
        }
      }
      if (group.signatures.length > 0 && gRem > 56) {
        const sigPrefix = '  key signatures: '
        const kept: string[] = []
        let sigLen = sigPrefix.length
        const sigsToConsider = maxChars >= 4_000 ? group.signatures : group.signatures.slice(0, 4)
        for (const rawSig of sigsToConsider) {
          const item = `\`${stripEmDashes(rawSig)}\``
          const add = (kept.length > 0 ? 2 : 0) + item.length
          if (sigLen + add > gRem) break
          kept.push(item)
          sigLen += add
        }
        if (kept.length > 0) {
          const sLine = `${sigPrefix}${kept.join('; ')}`
          groupLines.push(sLine)
        }
      }
      if (groupLines.length > 1) {
        const joinedGroup = groupLines.join('\n')
        lines.push(joinedGroup)
        rem = Math.max(0, rem - joinedGroup.length - 1)
      }
    }
    if (lines.length > 1) {
      blocks.push(lines.join('\n'))
    }
  }

  return stripEmDashes(blocks.join('\n\n'))
}

function coveredInheritedParentNames(st: PackageRenderState): Set<string> {
  const covered = new Set<string>()
  for (const slot of st.symbolSlots) {
    if (!slot.includeInherited || !slot.symbol.inheritedGroups) continue
    for (const group of slot.symbol.inheritedGroups) {
      if (group.totalMembers > 12 || group.signatures.length >= group.totalMembers) {
        covered.add(group.parentName)
      }
    }
  }
  return covered
}

interface PackageRenderState {
  contract: PackageContract
  entryCap?: number
  itemAllowance: number
  requiredFloor: number
  /** Natural compact ceiling for optional filler (never inflated by a large `max_chars`). */
  optionalCap: number
  /** True when the caller explicitly targeted specific symbols or members on this package. */
  isTargeted: boolean
  /** Optional delivery-aware deduplication plan when caller context retention is known. */
  deliveryPlan?: DeliveryDeduplicationPlan
  headerLines: string[]
  compactHeaderLines: string[]
  useCompactHeader: boolean
  suppressNonCriticalFooters: boolean
  symbolSlots: Array<{
    symbol: ContractSymbol
    includeDecl: boolean
    compactDecls?: string[]
    includedMemberIndices: Set<number>
    compactMembers: boolean
    dropMemberDocs: boolean
    includeExpanded: boolean
    includeInherited: boolean
    includeOwnIndex: boolean
    inheritanceBudget: number
    includeNotes: boolean
  }>
  includedTypes: Set<number>
  compactRefDecls: Map<number, string>
  includeCompanions: boolean
  includedBehaviorNotes: Set<number>
  includeTopics: boolean
  missingSuggestionsLimit: number
  includeMissingReplacements: boolean
  includeRelevantExports: boolean
  includeExample: boolean
  showExamplePointer: boolean
  omittedSymbolsForBudget: string[]
  omittedTypesForBudget: string[]
}

interface ParsedObjectMember {
  name: string
  optional: boolean
  text: string
}

/**
 * Produce a compact structural summary of an oversized `interface` or object `type`
 * declaration that fits within `maxChars`: extracts ONLY complete TypeScript AST members,
 * prioritizes required fields first, preserves as many optional fields as fit, reserves
 * exact space for omission markers and closing delimiters, and parse-verifies every emitted
 * declaration with the TypeScript parser before returning.
 */
function summarizeObjectDeclarationCompact(declaration: string, maxChars: number): string | null {
  const clean = stripEmDashes(declaration).trim()
  if (clean.length <= maxChars || maxChars < 72) return null

  const ts = loadTypeScript()
  const sf = ts.createSourceFile(
    'compact.d.ts',
    clean,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  const parseDiags = (
    sf as tsTypes.SourceFile & { parseDiagnostics?: readonly tsTypes.Diagnostic[] }
  ).parseDiagnostics
  if ((parseDiags?.length ?? 0) > 0 || sf.statements.length !== 1) return null

  const stmt = sf.statements[0]!
  let astMembers: tsTypes.NodeArray<tsTypes.TypeElement> | null = null
  let openBracePos = -1
  let closeBracePos = -1
  if (ts.isInterfaceDeclaration(stmt)) {
    astMembers = stmt.members
    const openToken = stmt.getChildren(sf).find((c) => c.kind === ts.SyntaxKind.OpenBraceToken)
    const closeToken = stmt.getChildren(sf).find((c) => c.kind === ts.SyntaxKind.CloseBraceToken)
    if (openToken && closeToken) {
      openBracePos = openToken.getStart(sf)
      closeBracePos = closeToken.getStart(sf)
    }
  } else if (ts.isTypeAliasDeclaration(stmt) && ts.isTypeLiteralNode(stmt.type)) {
    astMembers = stmt.type.members
    openBracePos = stmt.type.getStart(sf)
    closeBracePos = stmt.type.getEnd() - 1
  }
  if (!astMembers || astMembers.length === 0 || openBracePos < 0 || closeBracePos <= openBracePos) {
    return null
  }

  const header = clean.slice(0, openBracePos + 1).trimEnd()
  const trailing = clean.slice(closeBracePos + 1).trim()
  const footer = `}${trailing}`
  const nestedMemberBudget = Math.min(
    160,
    Math.max(64, maxChars - header.length - footer.length - 48),
  )

  const members: ParsedObjectMember[] = []
  for (const member of astMembers) {
    const rawMember = clean.slice(member.getStart(sf, false), member.getEnd())
    const name = astMemberDisplayName(ts, sf, member)
    const optional = Boolean('questionToken' in member && member.questionToken)
    let memberText = collapseTsSnippetSingleLine(ts, rawMember).replace(/[,;]\s*$/, '')
    if (!memberText) continue

    // Compact only complete AST TypeLiteralNode property types when oversized.
    if (
      ts.isPropertySignature(member) &&
      member.type &&
      ts.isTypeLiteralNode(member.type) &&
      memberText.length > 96
    ) {
      const propHead = collapseTsSnippetSingleLine(
        ts,
        clean.slice(member.getStart(sf, false), member.type.getStart(sf, false)),
      )
      const propType = clean.slice(member.type.getStart(sf, false), member.type.getEnd())
      const compactType = compactMemberTypeText(propType, nestedMemberBudget)
      const candidate = `${propHead} ${compactType}`.replace(/[,;]\s*$/, '')
      if (isValidTypeScriptBlock(`interface __Check { ${candidate}; }`)) {
        memberText = candidate
      }
    }

    const withSemi = `${memberText};`
    if (!isValidTypeScriptBlock(`interface __Check { ${withSemi} }`)) {
      // Fall back to untouched AST slice if single-line normalization ever failed to parse.
      const fallback = rawMember.trim().replace(/,\s*$/, ';')
      const fallbackSemi = fallback.endsWith(';') ? fallback : `${fallback};`
      if (!isValidTypeScriptBlock(`interface __Check { ${fallbackSemi} }`)) return null
      members.push({ name, optional, text: fallbackSemi })
      continue
    }
    members.push({ name, optional, text: withSemi })
  }
  if (members.length === 0) return null

  const renderWith = (
    kept: readonly ParsedObjectMember[],
    omitted: readonly ParsedObjectMember[],
    maxOmittedNames = 8,
  ): string => {
    const inner = kept.map((m) => `  ${m.text}`)
    if (omitted.length > 0) {
      if (maxOmittedNames <= 0) {
        inner.push(`  /* omitted ${omitted.length} members (budget) */`)
      } else {
        const names = omitted.map((m) => m.name)
        const shown = names.slice(0, maxOmittedNames).join(', ')
        const more =
          names.length > maxOmittedNames ? `, +${names.length - maxOmittedNames} more` : ''
        inner.push(`  /* omitted members (budget): ${shown}${more} */`)
      }
    }
    return `${header}\n${inner.join('\n')}\n${footer}`
  }

  // Try comment-stripped complete declaration first.
  const strippedAll = renderWith(members, [])
  if (strippedAll.length <= maxChars && isValidTypeScriptBlock(strippedAll)) return strippedAll

  // Prioritize ALL required fields first, then optional fields in declaration order.
  const ordered = [...members.filter((m) => !m.optional), ...members.filter((m) => m.optional)]
  const kept: ParsedObjectMember[] = []
  const omitted: ParsedObjectMember[] = []
  for (let i = 0; i < ordered.length; i++) {
    const cand = ordered[i]!
    const trialKept = [...kept, cand]
    const trialOmitted = [...omitted, ...ordered.slice(i + 1)]
    const candidate = renderWith(trialKept, trialOmitted)
    if (candidate.length <= maxChars && isValidTypeScriptBlock(candidate)) {
      kept.push(cand)
    } else {
      omitted.push(cand)
    }
  }
  if (kept.length === 0) return null
  for (const nameCap of [8, 4, 2, 0]) {
    const finalText = renderWith(kept, omitted, nameCap)
    if (finalText.length <= maxChars && isValidTypeScriptBlock(finalText)) {
      return finalText
    }
  }
  return null
}

/**
 * Compact an oversized inline object member type cleanly at complete TypeScript AST
 * `TypeElement` boundaries under tight budgets. Never slices inside nested types or signatures,
 * and verifies every compacted type with the TypeScript parser before returning.
 */
function compactMemberTypeText(typeStr: string, maxLen = 88): string {
  const clean = stripEmDashes(typeStr).trim()
  if (clean.length <= maxLen || !clean.startsWith('{') || !clean.endsWith('}')) return clean

  const ts = loadTypeScript()
  const wrapped = `type __Member = ${clean};`
  const sf = ts.createSourceFile(
    'member.d.ts',
    wrapped,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  )
  const diags = (sf as tsTypes.SourceFile & { parseDiagnostics?: readonly tsTypes.Diagnostic[] })
    .parseDiagnostics
  if ((diags?.length ?? 0) > 0 || sf.statements.length !== 1) return clean
  const stmt = sf.statements[0]!
  if (!ts.isTypeAliasDeclaration(stmt) || !ts.isTypeLiteralNode(stmt.type)) return clean
  const astMembers = stmt.type.members
  if (astMembers.length <= 1) return clean

  const normalizedMembers: string[] = []
  for (const member of astMembers) {
    const raw = wrapped.slice(member.getStart(sf, false), member.getEnd())
    const single = collapseTsSnippetSingleLine(ts, raw).replace(/[,;]\s*$/, '')
    if (!single) continue
    normalizedMembers.push(`${single};`)
  }
  if (normalizedMembers.length <= 1) return clean

  const kept: string[] = []
  for (let i = 0; i < normalizedMembers.length; i++) {
    const nextKept = [...kept, normalizedMembers[i]!]
    const remaining = normalizedMembers.length - nextKept.length
    const suffix = remaining > 0 ? ` /* +${remaining} members */` : ''
    const candidate = `{ ${nextKept.join(' ')}${suffix} }`
    if (candidate.length > maxLen) break
    if (isValidTypeScriptBlock(`type __Member = ${candidate};`)) {
      kept.push(normalizedMembers[i]!)
    } else {
      break
    }
  }
  if (kept.length === 0) return clean
  const omitted = normalizedMembers.length - kept.length
  const result =
    omitted > 0 ? `{ ${kept.join(' ')} /* +${omitted} members */ }` : `{ ${kept.join(' ')} }`
  if (result.length >= clean.length || result.length > maxLen) return clean
  return isValidTypeScriptBlock(`type __Member = ${result};`) ? result : clean
}

/** Keep concise branch/discriminant provenance while trimming verbose JSDoc prose under tight budgets. */
function compactMemberDocText(doc: string | undefined): string | undefined {
  if (!doc) return undefined
  const clean = stripEmDashes(doc)
  if (clean.startsWith('discriminant:') || clean.startsWith('on ')) {
    const semi = clean.indexOf(';')
    if (clean.startsWith('on ') && semi > 0) return clean.slice(0, semi).trim()
    return clean.length <= 72 ? clean : `${clean.slice(0, 69)}...`
  }
  return undefined
}

function formatSymbolLines(
  slot: PackageRenderState['symbolSlots'][number],
  contractImportPath: string,
): string[] {
  const { symbol } = slot
  const out: string[] = []
  if (slot.includeDecl && symbol.declarations.length > 0) {
    if (symbol.importPath && symbol.importPath !== contractImportPath) {
      out.push(`// import from '${symbol.importPath}'`)
    }
    if (symbol.definedInPackage) {
      out.push(`// re-exported from ${symbol.definedInPackage}`)
    }
    const declsToRender = slot.compactDecls ?? symbol.declarations
    const hasSchemaShape = Boolean(
      slot.includeExpanded && symbol.expanded && symbol.expanded.label === 'Schema shape',
    )
    for (const decl of declsToRender) {
      if (hasSchemaShape && isVerboseSchemaInternalDecl(decl)) {
        out.push(
          `export declare const ${symbol.name}: unknown; // schema internals omitted; see inferred shape below`,
        )
      } else {
        out.push(stripEmDashes(decl))
      }
    }
  }
  const selectedMembers = symbol.selectedMembers
  if (selectedMembers && selectedMembers.length > 0 && slot.includedMemberIndices.size > 0) {
    const orderedIndices = [...slot.includedMemberIndices].sort((a, b) => a - b)
    const groups: Array<{ key: string; header: string; indices: number[] }> = []
    const byGroupKey = new Map<string, { key: string; header: string; indices: number[] }>()
    for (const idx of orderedIndices) {
      const member = selectedMembers[idx]!
      const shared = member.sharedBy && member.sharedBy.length > 1 ? member.sharedBy : undefined
      const key = shared ? `shared:${shared.join(',')}` : 'own'
      let group = byGroupKey.get(key)
      if (!group) {
        const header = shared
          ? `// Selected members shared by ${shared.join(', ')}:`
          : slot.includeDecl || slot.compactMembers
            ? `// Selected members on ${symbol.name}:`
            : `// Selected members on ${symbol.name} (parent declaration omitted for budget):`
        group = { key, header, indices: [] }
        byGroupKey.set(key, group)
        groups.push(group)
      }
      group.indices.push(idx)
    }
    for (const group of groups) {
      out.push(group.header)
      for (const idx of group.indices) {
        const member = selectedMembers[idx]!
        const ro = member.readonly ? 'readonly ' : ''
        const opt = member.optional ? '?' : ''
        const typeText = slot.compactMembers
          ? compactMemberTypeText(member.type)
          : stripEmDashes(member.type)
        const docText = slot.dropMemberDocs
          ? undefined
          : slot.compactMembers
            ? compactMemberDocText(member.doc)
            : member.doc
              ? stripEmDashes(member.doc)
              : undefined
        const docSuffix = docText ? ` // ${docText}` : ''
        out.push(`//   ${ro}${member.name}${opt}: ${typeText}${docSuffix}`)
      }
    }
    if (slot.includedMemberIndices.size < selectedMembers.length) {
      const omittedNames = selectedMembers
        .filter((_, idx) => !slot.includedMemberIndices.has(idx))
        .map((m) => m.name)
      const hintArgs = omittedNames
        .slice(0, 4)
        .map((m) => JSON.stringify(m))
        .join(', ')
      out.push(
        `// Omitted members (budget): ${omittedNames.join(', ')} (request members: [${hintArgs}])`,
      )
    }
  } else if (slot.includeDecl && selectedMembers && selectedMembers.length > 0) {
    const omittedNames = selectedMembers.map((m) => m.name)
    const hintArgs = omittedNames
      .slice(0, 4)
      .map((m) => JSON.stringify(m))
      .join(', ')
    out.push(
      `// Omitted members (budget): ${omittedNames.join(', ')} (request members: [${hintArgs}])`,
    )
  }
  if (slot.includeExpanded && symbol.expanded) {
    const expandedDecl = formatExpandedTsDeclaration(
      symbol.name,
      symbol.expanded.label,
      symbol.expanded.declaration,
    )
    if (expandedDecl) {
      out.push(`// ${stripEmDashes(symbol.expanded.label)} for ${symbol.name}:`)
      out.push(expandedDecl)
      if (
        !symbol.expanded.summarizedInheritedDom &&
        symbol.expanded.omittedMemberCount &&
        symbol.expanded.omittedMemberCount > 0
      ) {
        const preview = symbol.expanded.omittedMembers?.slice(0, 8).join(', ')
        const more =
          symbol.expanded.omittedMembers &&
          symbol.expanded.omittedMemberCount > symbol.expanded.omittedMembers.slice(0, 8).length
            ? ', ...'
            : ''
        out.push(
          preview
            ? `// (${symbol.expanded.omittedMemberCount} omitted members: ${preview}${more}; request via members: [...])`
            : `// (${symbol.expanded.omittedMemberCount} omitted members; request via members: [...])`,
        )
      }
    }
  }
  if (slot.includeNotes && symbol.notes && symbol.notes.length > 0) {
    for (const note of symbol.notes) {
      out.push(`// Note (${symbol.name}): ${stripEmDashes(note)}`)
    }
  }
  return out
}

function formatReferencedTypeLines(
  refType: ContractReferencedType,
  pkgName: string,
  includeNote: boolean,
  overrideDecl?: string,
): string[] {
  const out: string[] = []
  if (refType.packageName && refType.packageName !== pkgName) {
    out.push(`// from ${refType.packageName}`)
  }
  out.push(stripEmDashes(overrideDecl ?? refType.declaration))
  if (refType.omittedMemberCount && refType.omittedMemberCount > 0) {
    const preview = refType.omittedMembers?.slice(0, 6).join(', ')
    const more =
      refType.omittedMembers &&
      refType.omittedMemberCount > refType.omittedMembers.slice(0, 6).length
        ? ', ...'
        : ''
    out.push(
      preview
        ? `// (${refType.omittedMemberCount} omitted members on ${refType.name}: ${preview}${more})`
        : `// (${refType.omittedMemberCount} omitted members on ${refType.name})`,
    )
  }
  if (includeNote && refType.note) {
    out.push(`// Note (${refType.name}): ${stripEmDashes(refType.note)}`)
  }
  return out
}

function normalizeDeclSignature(declaration: string): string {
  return declaration.replace(/\s+/g, ' ').trim()
}

function formatCompanionsSection(
  companions: readonly ContractCompanionInfo[],
  toolStyle: 'mcp' | 'ide' | 'cli',
): string {
  if (companions.length === 0) return ''
  const hasOptional = companions.some(
    (c) => c.relation === 'optionalPeer' || c.relation === 'optionalDependency',
  )
  const heading = hasOptional
    ? 'Companions (optional, loaded lazily when installed; pass adapters to override):'
    : 'Companions:'
  const lines: string[] = [heading]
  for (const comp of companions) {
    const status = comp.installed
      ? comp.installedVersion
        ? `installed@${comp.installedVersion}`
        : 'installed'
      : 'not installed'
    lines.push(`- \`${comp.packageName}\` [${status}]: ${stripEmDashes(comp.role)}`)
  }
  const missing = companions.filter((c) => c.installSuggested && !c.installed)
  if (missing.length > 0) {
    const names = missing.map((c) => c.packageName)
    if (toolStyle === 'cli') {
      lines.push(
        `Install missing companions when needed: \`${CLI_COMMAND} add ${names.join(' ')}\``,
      )
    } else {
      const arg =
        names.length === 1
          ? `{ name: ${JSON.stringify(names[0])} }`
          : `{ names: ${JSON.stringify(names)} }`
      lines.push(`Install missing companions when needed: \`add_package(${arg})\``)
    }
  }
  return stripEmDashes(lines.join('\n'))
}

function extractBehaviorTopicLabel(note: string): string {
  const clean = stripEmDashes(note).trim()
  const labelMatch = /^([A-Za-z][A-Za-z0-9 &/'()._-]{1,56}):\s+\S/.exec(clean)
  if (labelMatch?.[1]) {
    const rawLabel = labelMatch[1].replace(/\s*\([^)]*\)\s*$/, '').trim()
    if (rawLabel.length >= 2) return rawLabel
  }
  const words = clean.split(/\s+/).slice(0, 5).join(' ')
  return words.length <= 44 ? words : `${words.slice(0, 41)}...`
}

function isAuthoredBehaviorIndex(contract: PackageContract, bIdx: number): boolean {
  const note = contract.behaviorNotes?.[bIdx]
  if (!note || /^Full tables:/i.test(note)) return false
  if (contract.authoredBehaviorCount !== undefined) {
    return bIdx < contract.authoredBehaviorCount
  }
  return isHighSignalBehaviorLine(note)
}

function commitStagedDeliveries(
  tracker: PackageContractDeliveryTracker,
  staged: readonly PendingContractDelivery[],
): void {
  if (staged.length === 0) return
  if (typeof tracker.commitStaged === 'function') {
    tracker.commitStaged(staged)
    return
  }
  for (const item of staged) {
    tracker.recordDelivery(item.contract, item.selectors, item.context, item.delivered)
  }
}

function renderOnePackage(
  state: PackageRenderState,
  toolStyle: 'mcp' | 'ide' | 'cli',
  compactFooters: boolean,
  isBatch: boolean,
  batchLedger?: BatchDeclarationLedger,
  seenExamples?: Map<string, string>,
  suppressInlineContinuation = false,
): { text: string; emittedContinuationHint: boolean } {
  const { contract } = state
  if (state.deliveryPlan?.identicalRepeat) {
    const versionSuffix = contract.version ? `@${contract.version}` : ''
    const sourceTag =
      contract.source === 'installed'
        ? ''
        : contract.source === 'local-overlay'
          ? ' (local-overlay)'
          : contract.source === 'catalog'
            ? ' (prospective catalog)'
            : ''
    const deliveredNames = contract.symbols.map((s) => s.name).slice(0, 8)
    const exportList = deliveredNames.length > 0 ? ` (exports: ${deliveredNames.join(', ')})` : ''
    const refreshHint =
      toolStyle === 'ide'
        ? `Pass \`refresh: true\` (\`read_molecule_doc({ name: "${contract.importPath}", refresh: true })\`) or target specific \`symbols\` to reread.`
        : toolStyle === 'cli'
          ? `Pass \`--view full\` or target specific \`--symbols\` to reread.`
          : `Pass \`refresh: true\` (\`read_package_doc({ name: "${contract.importPath}", refresh: true })\`) or target specific \`symbols\` to reread.`
    const lines = [
      `## ${contract.importPath}${versionSuffix}${sourceTag}`,
      `Import: \`from '${contract.importPath}'\``,
      `Already delivered unchanged in current context${exportList}. ${refreshHint}`,
    ]
    return { text: stripEmDashes(lines.join('\n\n')), emittedContinuationHint: false }
  }

  const sections: string[] = []

  // Header + wiring + fatal diagnostics (or missing-symbol header when no symbols resolved)
  sections.push((state.useCompactHeader ? state.compactHeaderLines : state.headerLines).join('\n'))

  // Entry-specific companion package wiring & workspace install status (prioritized before verbose types/examples)
  if (state.includeCompanions && contract.companions && contract.companions.length > 0) {
    const compBlock = formatCompanionsSection(contract.companions, toolStyle)
    if (compBlock) sections.push(compBlock)
  }

  // TypeScript declarations + expanded shapes + referenced types + missing-symbol replacements inside ONE clean fenced block
  const tsLines: string[] = []
  const emittedInBlockNames = new Set<string>()
  for (const slot of state.symbolSlots) {
    const lines = formatSymbolLines(slot, contract.importPath)
    if (lines.length > 0) {
      if (tsLines.length > 0) tsLines.push('')
      tsLines.push(...lines)
      emittedInBlockNames.add(slot.symbol.name)
      if (
        batchLedger &&
        slot.includeDecl &&
        !slot.compactDecls &&
        (slot.symbol.kind === 'interface' ||
          slot.symbol.kind === 'type' ||
          slot.symbol.kind === 'enum')
      ) {
        const ownerPkg = slot.symbol.definedInPackage ?? contract.packageName
        const ownerSub =
          slot.symbol.ownerSubpath ?? (slot.symbol.definedInPackage ? '.' : contract.subpath)
        const ownerVer = slot.symbol.definedInPackage ? undefined : contract.version
        const ownerDigest =
          slot.symbol.sourceDigest ??
          (slot.symbol.definedInPackage ? undefined : contract.contentDigest)
        for (const decl of slot.symbol.declarations) {
          batchLedger.record(
            {
              ownerPackage: ownerPkg,
              subpath: ownerSub,
              ...(ownerVer ? { version: ownerVer } : {}),
              ...(ownerDigest ? { sourceDigest: ownerDigest } : {}),
              name: slot.symbol.name,
              declaration: decl,
            },
            contract.importPath,
          )
        }
      }
    }
  }

  const includeRefNotes = state.symbolSlots.some((slot) => slot.includeNotes)
  const orderedTypes = [...state.includedTypes].sort((a, b) => a - b)
  const retainedTypeNames = state.deliveryPlan?.retainedTypeNames
  const emittedOwnerNames = new Set<string>(
    [...emittedInBlockNames].map((n) => `${contract.packageName}\0${n}`),
  )
  if (orderedTypes.length > 0) {
    const emittedRefLines: string[] = []
    const sharedBySource = new Map<string, string[]>()
    const importOnlyBySpec = new Map<string, string[]>()
    const retainedHere: string[] = []
    for (const idx of orderedTypes) {
      const refType = contract.referencedTypes[idx]!
      const refOwnerKey = `${refType.packageName}\0${refType.name}`
      if (refType.importOnly) {
        const sub =
          refType.subpath && refType.subpath !== '.'
            ? `/${refType.subpath.replace(/^\.\//, '')}`
            : ''
        const importSpec = `${refType.packageName}${sub}`
        const list = importOnlyBySpec.get(importSpec) ?? []
        if (!list.includes(refType.name)) list.push(refType.name)
        importOnlyBySpec.set(importSpec, list)
        emittedInBlockNames.add(refType.name)
        emittedOwnerNames.add(refOwnerKey)
        continue
      }
      const refSub =
        refType.subpath ?? (refType.packageName === contract.packageName ? contract.subpath : '.')
      const refVer =
        refType.version ??
        (refType.packageName === contract.packageName ? contract.version : undefined)
      const fullRetainedKey = JSON.stringify([
        refType.packageName.trim(),
        refSub,
        refVer?.trim() ?? '',
        refType.sourceDigest?.trim() ?? '',
        refType.name.trim(),
      ])
      if (
        retainedTypeNames?.has(fullRetainedKey) ||
        retainedTypeNames?.has(refOwnerKey) ||
        retainedTypeNames?.has(refType.name)
      ) {
        if (!retainedHere.includes(refType.name)) retainedHere.push(refType.name)
        emittedInBlockNames.add(refType.name)
        emittedOwnerNames.add(refOwnerKey)
        continue
      }
      const ledgerId = {
        ownerPackage: refType.packageName,
        subpath: refSub,
        ...(refVer ? { version: refVer } : {}),
        ...(refType.sourceDigest ? { sourceDigest: refType.sourceDigest } : {}),
        name: refType.name,
        declaration: refType.declaration,
      }
      const priorDelivered = batchLedger?.get(ledgerId)
      if (priorDelivered !== undefined) {
        if (priorDelivered.deliveredIn !== contract.importPath) {
          const ownerImportSpec =
            priorDelivered.subpath && priorDelivered.subpath !== '.'
              ? `${priorDelivered.ownerPackage}/${priorDelivered.subpath.replace(/^\.\//, '')}`
              : priorDelivered.ownerPackage
          const list = sharedBySource.get(ownerImportSpec) ?? []
          if (!list.includes(refType.name)) list.push(refType.name)
          sharedBySource.set(ownerImportSpec, list)
        }
        emittedInBlockNames.add(refType.name)
        emittedOwnerNames.add(refOwnerKey)
        continue
      }
      if (batchLedger && !state.compactRefDecls.has(idx)) {
        batchLedger.record(ledgerId, contract.importPath)
      }
      emittedInBlockNames.add(refType.name)
      emittedOwnerNames.add(refOwnerKey)
      emittedRefLines.push(
        ...formatReferencedTypeLines(
          refType,
          contract.packageName,
          includeRefNotes,
          state.compactRefDecls.get(idx),
        ),
      )
    }
    if (
      emittedRefLines.length > 0 ||
      sharedBySource.size > 0 ||
      importOnlyBySpec.size > 0 ||
      retainedHere.length > 0
    ) {
      if (tsLines.length > 0) tsLines.push('', '// Referenced types:')
      if (retainedHere.length > 0) {
        tsLines.push(`// Already in context: ${retainedHere.join(', ')}`)
      }
      for (const [ownerImportSpec, names] of sharedBySource) {
        tsLines.push(
          `import type { ${names.join(', ')} } from ${JSON.stringify(ownerImportSpec)}; // shared above`,
        )
      }
      for (const [importSpec, names] of importOnlyBySpec) {
        tsLines.push(`import type { ${names.join(', ')} } from ${JSON.stringify(importSpec)};`)
      }
      tsLines.push(...emittedRefLines)
    }
  }

  // Ranked replacement declarations for explicitly requested missing symbols (emitted immediately
  // so callers receive the real callable signature, requested inherited members, and referenced
  // types in one turn).
  const replacementInheritedSummaries: string[] = []
  if (state.includeMissingReplacements) {
    const missingWithRep = contract.diagnostics.filter(
      (d) => d.code === 'missing_symbol' && d.replacement && d.replacement.declarations.length > 0,
    )
    const emittedRepNames = new Set<string>()
    for (const diag of missingWithRep) {
      const rep = diag.replacement!
      if (emittedRepNames.has(rep.name)) continue
      emittedRepNames.add(rep.name)
      if (emittedInBlockNames.has(rep.name) && !rep.selectedMembers?.length) {
        if (tsLines.length > 0) tsLines.push('')
        tsLines.push(
          `// Closest replacement for missing ${JSON.stringify(diag.target ?? '')}: ${rep.name} (import from '${rep.importPath}'; declared above)`,
        )
        continue
      }
      const repBlock: string[] = [
        `// Closest replacement for missing ${JSON.stringify(diag.target ?? '')} (import from '${rep.importPath}'):`,
      ]
      if (rep.selectedMembers && rep.selectedMembers.length > 0) {
        const memLines = rep.selectedMembers.map((m) => {
          const ro = m.readonly ? 'readonly ' : ''
          const opt = m.optional ? '?' : ''
          const doc = m.doc ? ` // ${stripEmDashes(m.doc)}` : ''
          return `  ${ro}${m.name}${opt}: ${stripEmDashes(m.type)};${doc}`
        })
        repBlock.push(`// Selected members on ${rep.name}:`)
        repBlock.push(`type ${rep.name}_SelectedMembers = {\n${memLines.join('\n')}\n};`)
        if (rep.memberLiteralHints?.length) {
          for (const hint of rep.memberLiteralHints) {
            repBlock.push(`// Note: ${stripEmDashes(hint)}`)
          }
        }
        if (rep.missingMembers?.length) {
          const hintedSet = new Set(
            (rep.memberLiteralHints ?? []).map((h) => h.match(/^"([^"]+)"/)?.[1] ?? ''),
          )
          const remainingMiss = rep.missingMembers.filter((m) => !hintedSet.has(m))
          if (remainingMiss.length > 0) {
            repBlock.push(`// Members not found on ${rep.name}: ${remainingMiss.join(', ')}`)
          }
        }
      } else {
        repBlock.push(...rep.declarations.map((rawDecl) => stripEmDashes(rawDecl)))
        if (rep.inheritedGroups?.length) {
          const inhSum = formatContractInheritedSummary(
            { name: rep.name, inheritedGroups: rep.inheritedGroups },
            { includeInherited: true, maxChars: DOC_TRANSPORT_MAX_CHARS },
          )
          if (inhSum) replacementInheritedSummaries.push(inhSum)
        }
      }
      if (rep.referencedTypes?.length) {
        for (const rType of rep.referencedTypes) {
          const rKey = `${rType.packageName}\0${rType.name}`
          if (
            emittedOwnerNames.has(rKey) ||
            retainedTypeNames?.has(rKey) ||
            retainedTypeNames?.has(rType.name)
          ) {
            continue
          }
          emittedOwnerNames.add(rKey)
          emittedInBlockNames.add(rType.name)
          repBlock.push(...formatReferencedTypeLines(rType, contract.packageName, false))
        }
      }
      const candidateTs =
        tsLines.length > 0 ? `${tsLines.join('\n')}\n\n${repBlock.join('\n')}` : repBlock.join('\n')
      if (isValidTypeScriptBlock(candidateTs)) {
        if (tsLines.length > 0) tsLines.push('')
        tsLines.push(...repBlock)
        emittedInBlockNames.add(rep.name)
        emittedOwnerNames.add(`${contract.packageName}\0${rep.name}`)
      }
    }
  }

  if (tsLines.length > 0) {
    const tsCode = tsLines.join('\n')
    if (isValidTypeScriptBlock(tsCode)) {
      sections.push(['```ts', tsCode, '```'].join('\n'))
    }
  }

  for (const repInh of replacementInheritedSummaries) {
    sections.push(repInh)
  }

  // Resolved inherited members & compact own-member index for inherited/oversized interfaces (Priority 2)
  for (const slot of state.symbolSlots) {
    if (!slot.includeInherited && !slot.includeOwnIndex) continue
    const summary = formatContractInheritedSummary(slot.symbol, {
      includeOwnIndex: slot.includeOwnIndex,
      includeInherited: slot.includeInherited,
      maxChars: slot.inheritanceBudget,
    })
    if (summary) sections.push(summary)
  }

  // Installed runtime behavior notes (~500-900 chars when present and within budget)
  if (state.includedBehaviorNotes.size > 0 && contract.behaviorNotes) {
    const orderedBehavior = [...state.includedBehaviorNotes]
      .sort((a, b) => a - b)
      .map((idx) => `- ${stripEmDashes(contract.behaviorNotes![idx]!)}`)
    sections.push(`Runtime behavior:\n${orderedBehavior.join('\n')}`)
  }

  // Compact topic index for bare contract views (omitted when explicit symbols were requested
  // or when `Full tables: sections [...]` is already present in included behavior notes).
  const allRequestedSymbols =
    contract.symbols.length > 0 && contract.symbols.every((s) => Boolean(s.requested))
  const alreadyHasDetailSections = [...state.includedBehaviorNotes].some((idx) =>
    Boolean(contract.behaviorNotes?.[idx]?.includes('Full tables: sections [')),
  )
  if (
    state.includeTopics &&
    !allRequestedSymbols &&
    !alreadyHasDetailSections &&
    contract.topics &&
    contract.topics.length > 0
  ) {
    sections.push(`Topics: ${contract.topics.map(stripEmDashes).join(', ')}`)
  }

  // Example (only whole, never sliced). Deduplicate identical shared examples across sibling
  // packages in a batch, and consolidate omitted-example pointers into ONE footer line so repeated
  // boilerplate never crowds out contracts.
  if (state.includeExample && contract.example) {
    const exampleCode = stripCommentEmDashes(contract.example.code.trimEnd())
    const exampleKey = normalizeDeclSignature(exampleCode)
    const priorExampleOwner = seenExamples?.get(exampleKey)
    if (priorExampleOwner !== undefined && priorExampleOwner !== contract.importPath) {
      // Already rendered identically in an earlier sibling within this batch.
    } else {
      const validTs = isValidTypeScriptBlock(exampleCode)
      const validTsx =
        !validTs && isValidTypeScriptBlock(exampleCode, loadTypeScript().ScriptKind.TSX)
      if (validTs || validTsx) {
        if (seenExamples) seenExamples.set(exampleKey, contract.importPath)
        const fenceLang = validTs ? 'ts' : 'tsx'
        const exampleTarget = contract.example.importPath ?? contract.example.sourcePackage
        const label =
          exampleTarget !== contract.importPath &&
          contract.example.sourcePackage !== contract.packageName
            ? `Example (${exampleTarget}):`
            : 'Example:'
        sections.push(`${label}\n\`\`\`${fenceLang}\n${exampleCode}\n\`\`\``)
      } else if (!isBatch && state.showExamplePointer) {
        sections.push(
          examplePointer(
            contract.example.importPath ?? contract.importPath,
            contract.subpath,
            toolStyle,
          ),
        )
      }
    }
  } else if (!isBatch && state.showExamplePointer && contract.example) {
    sections.push(
      examplePointer(
        contract.example.importPath ?? contract.importPath,
        contract.subpath,
        toolStyle,
      ),
    )
  }

  // Explicit omission, missing-target, unresolved-type, and continuation footers (NEVER silently dropped)
  const footerLines: string[] = []
  let emittedContinuationHint = false

  // When symbols resolved, disclose missing symbol/member targets AFTER declarations/behavior.
  if (contract.symbols.length > 0) {
    footerLines.push(
      ...formatMissingDiagnostics(contract, state.missingSuggestionsLimit, toolStyle),
    )
  }
  if (state.includeRelevantExports) {
    const relevant: string[] = []
    for (const diag of contract.diagnostics) {
      if (diag.code !== 'missing_symbol' || !diag.relevantExports?.length) continue
      for (const name of diag.relevantExports) {
        if (!relevant.includes(name)) relevant.push(name)
        if (relevant.length >= 10) break
      }
      if (relevant.length >= 10) break
    }
    if (relevant.length > 0) {
      footerLines.push(`Relevant exports: ${relevant.map(stripEmDashes).join(', ')}.`)
    }
  }

  const depthDiags = contract.diagnostics.filter((d) => d.code === 'depth_limit')
  const isTypeOnlyTargetForFooters =
    contract.symbols.length > 0 &&
    contract.symbols.every(
      (s) => s.requested && (s.kind === 'interface' || s.kind === 'type' || s.kind === 'enum'),
    )
  const omittedGuaranteeTopics: string[] =
    !state.deliveryPlan?.suppressBehavior &&
    !isTypeOnlyTargetForFooters &&
    contract.behaviorNotes?.length
      ? contract.behaviorNotes.reduce<string[]>((acc, note, bIdx) => {
          if (state.includedBehaviorNotes.has(bIdx) || /^Full tables:/i.test(note)) return acc
          if (isAuthoredBehaviorIndex(contract, bIdx) || isHighSignalBehaviorLine(note)) {
            const label = extractBehaviorTopicLabel(note)
            if (!acc.includes(label)) acc.push(label)
          }
          return acc
        }, [])
      : []
  const omittedHighSignalGuarantees = omittedGuaranteeTopics.length
  const omittedCompanionsCount =
    !state.deliveryPlan?.suppressCompanions &&
    !state.includeCompanions &&
    contract.companions?.length
      ? contract.companions.length
      : 0

  if (compactFooters) {
    const omittedParts: string[] = []
    if (state.omittedSymbolsForBudget.length > 0) {
      const requestedNameSet = new Set(
        contract.symbols.filter((s) => s.requested).map((s) => s.name),
      )
      const omittedRequested = state.omittedSymbolsForBudget.filter((n) => requestedNameSet.has(n))
      const omittedAuto = state.omittedSymbolsForBudget.filter((n) => !requestedNameSet.has(n))
      const autoLimit = Math.max(0, 4 - omittedRequested.length)
      const shownList = [...omittedRequested, ...omittedAuto.slice(0, autoLimit)]
      const hiddenAuto = Math.max(0, omittedAuto.length - autoLimit)
      const more = hiddenAuto > 0 ? `, +${hiddenAuto}` : ''
      omittedParts.push(`symbols: ${shownList.join(', ')}${more}`)
    }
    if (!state.suppressNonCriticalFooters && state.omittedTypesForBudget.length > 0) {
      const shown = state.omittedTypesForBudget.slice(0, 2).join(', ')
      const more =
        state.omittedTypesForBudget.length > 2 ? `, +${state.omittedTypesForBudget.length - 2}` : ''
      omittedParts.push(`types: ${shown}${more}`)
    }
    if (!state.suppressNonCriticalFooters && omittedCompanionsCount > 0) {
      omittedParts.push(`companions: +${omittedCompanionsCount}`)
    }
    if (!state.suppressNonCriticalFooters && omittedHighSignalGuarantees > 0) {
      const shownTopics = omittedGuaranteeTopics.slice(0, 3).join(', ')
      const moreTopics =
        omittedGuaranteeTopics.length > 3 ? `, +${omittedGuaranteeTopics.length - 3}` : ''
      omittedParts.push(`guarantees: ${shownTopics}${moreTopics}`)
    }
    if (omittedParts.length > 0) {
      footerLines.push(`Omitted (budget): ${omittedParts.join('; ')}.`)
    }
    if (
      !isBatch &&
      !suppressInlineContinuation &&
      !state.suppressNonCriticalFooters &&
      (omittedCompanionsCount > 0 || omittedHighSignalGuarantees > 0)
    ) {
      const requestedNames = contract.symbols.filter((s) => s.requested).map((s) => s.name)
      emittedContinuationHint = true
      footerLines.push(
        `Continue: ${budgetContinuationCall(contract, toolStyle, requestedNames)} (omit/raise max_chars).`,
      )
    }
    if (!state.suppressNonCriticalFooters && depthDiags.length > 0) {
      const depthNames = [
        ...new Set(
          depthDiags.flatMap((d) =>
            d.suggestions?.length ? d.suggestions : d.target ? [d.target] : [],
          ),
        ),
      ]
      if (depthNames.length > 0) {
        const shown = depthNames.slice(0, 2).join(', ')
        const more = depthNames.length > 2 ? `, +${depthNames.length - 2}` : ''
        footerLines.push(`Depth truncation: ${shown}${more}.`)
      } else {
        footerLines.push(stripEmDashes(depthDiags[0]!.message))
      }
    }
    if (!state.suppressNonCriticalFooters && contract.unresolvedTypes.length > 0) {
      const shown = contract.unresolvedTypes.slice(0, 4).join(', ')
      const more =
        contract.unresolvedTypes.length > 4 ? `, +${contract.unresolvedTypes.length - 4}` : ''
      footerLines.push(`Unresolved types: ${shown}${more}.`)
    }
    const requestedOmittedCompact = state.omittedSymbolsForBudget.filter((name) =>
      contract.symbols.some((s) => s.requested && s.name === name),
    )
    if (requestedOmittedCompact.length > 0) {
      footerLines.push(`Required min: ~${state.requiredFloor} chars.`)
    }
  } else {
    const requestedOmitted = state.omittedSymbolsForBudget.filter((name) =>
      contract.symbols.some((s) => s.requested && s.name === name),
    )
    if (state.omittedSymbolsForBudget.length > 0) {
      const minNote =
        requestedOmitted.length > 0 ? ` (required min ~${state.requiredFloor} chars)` : ''
      if (isBatch || suppressInlineContinuation) {
        footerLines.push(
          `Omitted symbols (budget): ${state.omittedSymbolsForBudget.join(', ')}${minNote}.`,
        )
      } else {
        emittedContinuationHint = true
        footerLines.push(
          `Omitted symbols (budget): ${state.omittedSymbolsForBudget.join(', ')}${minNote}. Inspect with ${continuationCall(
            contract.packageName,
            contract.subpath,
            state.omittedSymbolsForBudget
              .slice(0, 3)
              .map((s) => JSON.stringify(s))
              .join(', '),
            toolStyle,
          )}`,
        )
      }
    }
    if (state.omittedTypesForBudget.length > 0) {
      const shown = state.omittedTypesForBudget.slice(0, 4)
      const tail =
        state.omittedTypesForBudget.length > shown.length
          ? `, +${state.omittedTypesForBudget.length - shown.length} more`
          : ''
      if (!isBatch && !suppressInlineContinuation && !emittedContinuationHint) {
        const actionableTypes = state.omittedTypesForBudget.filter(
          (name) => !FRAMEWORK_PLUMBING_TYPE_NAMES.has(name),
        )
        const targets = (
          actionableTypes.length > 0 ? actionableTypes : state.omittedTypesForBudget
        ).slice(0, 3)
        emittedContinuationHint = true
        footerLines.push(
          `Omitted referenced types (budget): ${shown.join(', ')}${tail}. Inspect with ${continuationCall(
            contract.packageName,
            contract.subpath,
            targets.map((s) => JSON.stringify(s)).join(', '),
            toolStyle,
          )}`,
        )
      } else {
        footerLines.push(`Omitted referenced types (budget): ${shown.join(', ')}${tail}.`)
      }
    }
    if (omittedCompanionsCount > 0 && contract.companions) {
      const compNames = contract.companions.map((c) => c.packageName).slice(0, 5)
      const compTail =
        contract.companions.length > compNames.length
          ? `, +${contract.companions.length - compNames.length} more`
          : ''
      if (
        omittedHighSignalGuarantees === 0 &&
        !isBatch &&
        !suppressInlineContinuation &&
        !emittedContinuationHint
      ) {
        const requestedNames = contract.symbols.filter((s) => s.requested).map((s) => s.name)
        emittedContinuationHint = true
        footerLines.push(
          `Omitted companions (budget): ${compNames.join(', ')}${compTail}. Continue with ${budgetContinuationCall(contract, toolStyle, requestedNames)} (omit/raise max_chars).`,
        )
      } else {
        footerLines.push(
          `Omitted companions (budget): ${compNames.join(', ')}${compTail} (omit or raise max_chars for companion wiring).`,
        )
      }
    }
    if (omittedHighSignalGuarantees > 0) {
      const shownTopics = omittedGuaranteeTopics.slice(0, 5)
      const topicTail =
        omittedGuaranteeTopics.length > shownTopics.length
          ? `, +${omittedGuaranteeTopics.length - shownTopics.length} more`
          : ''
      const requestedNames = contract.symbols.filter((s) => s.requested).map((s) => s.name)
      const contSpec = budgetContinuationCall(contract, toolStyle, requestedNames)
      if (!isBatch && !suppressInlineContinuation) emittedContinuationHint = true
      footerLines.push(
        `Omitted behavioral guarantees (budget): ${shownTopics.join(', ')}${topicTail}. Continue with ${contSpec} (omit/raise max_chars).`,
      )
    }
    if (contract.unresolvedTypes.length > 0) {
      const shown = contract.unresolvedTypes.slice(0, 4)
      const tail =
        contract.unresolvedTypes.length > shown.length
          ? `, +${contract.unresolvedTypes.length - shown.length} more`
          : ''
      footerLines.push(`Unresolved types: ${shown.join(', ')}${tail}.`)
    }
    if (depthDiags.length === 1) {
      const msg = stripEmDashes(depthDiags[0]!.message)
      const alreadyLabeled = /^Depth truncation\b/i.test(msg)
      footerLines.push(alreadyLabeled ? msg : `Depth truncation: ${msg}`)
    } else if (depthDiags.length > 1) {
      const depthNames = [
        ...new Set(
          depthDiags.flatMap((d) =>
            d.suggestions?.length ? d.suggestions : d.target ? [d.target] : [],
          ),
        ),
      ]
      const shown = depthNames.slice(0, 4).join(', ')
      const more = depthNames.length > 4 ? `, +${depthNames.length - 4}` : ''
      footerLines.push(`Depth truncation: ${shown}${more}.`)
    }
    if (
      !isBatch &&
      !suppressInlineContinuation &&
      !emittedContinuationHint &&
      depthDiags.length > 0 &&
      (contract.referencedTypes.length === 0 || state.includedTypes.size > 0)
    ) {
      const depthTargets = [
        ...new Set(
          depthDiags
            .flatMap((d) => d.suggestions ?? [])
            .filter((name) => Boolean(name) && !FRAMEWORK_PLUMBING_TYPE_NAMES.has(name)),
        ),
      ].slice(0, 3)
      if (depthTargets.length > 0) {
        emittedContinuationHint = true
        footerLines.push(
          `Inspect nested types with ${continuationCall(
            contract.packageName,
            contract.subpath,
            depthTargets.map((s) => JSON.stringify(s)).join(', '),
            toolStyle,
          )}`,
        )
      }
    }
    const nonCriticalNotes = contract.diagnostics.filter(
      (d) =>
        d.code === 'scan_incomplete' || d.code === 'cycle_detected' || d.code === 'unresolved_type',
    )
    for (const diag of nonCriticalNotes) {
      footerLines.push(`Note: ${stripEmDashes(diag.message)}`)
    }
  }

  if (footerLines.length > 0) {
    sections.push(footerLines.join('\n'))
  }

  return { text: sections.join('\n\n'), emittedContinuationHint }
}

function buildHeaderLines(
  contract: PackageContract,
  options: { suppressWiring?: boolean; toolStyle?: 'mcp' | 'ide' | 'cli' } = {},
): string[] {
  const versionSuffix = contract.version ? `@${contract.version}` : ''
  const sourceTag =
    contract.source === 'installed'
      ? ''
      : contract.source === 'local-overlay'
        ? ' (local-overlay)'
        : contract.source === 'catalog'
          ? ' (prospective catalog: project installation unverified)'
          : contract.source === 'registry'
            ? ' (prospective: registry)'
            : ' (not installed)'
  const lines: string[] = [`## ${contract.importPath}${versionSuffix}${sourceTag}`]

  if (
    contract.source === 'installed' ||
    contract.source === 'local-overlay' ||
    contract.source === 'catalog'
  ) {
    lines.push(`Import: \`from '${contract.importPath}'\``)
  }

  if (contract.wiring && !options.suppressWiring) {
    const w = contract.wiring
    if (w.implements && w.implements !== contract.packageName) {
      const status =
        w.wired === true
          ? `already wired into ${w.implements}`
          : w.snippet
            ? stripEmDashes(w.snippet)
            : w.note
              ? stripEmDashes(w.note)
              : `provider for ${w.implements}`
      lines.push(`Wiring: ${status}`)
    } else if (w.snippet) {
      lines.push(`Wiring: ${stripEmDashes(w.snippet)}`)
    } else if (w.note) {
      lines.push(`Wiring: ${stripEmDashes(w.note)}`)
    }
    if (w.snippet && w.note) {
      lines.push(`Wiring note: ${stripEmDashes(w.note)}`)
    }
    if (w.needsProvider && w.needsProvider.length > 0) {
      lines.push(`Needs provider: ${w.needsProvider.join(', ')}`)
    }
    if (w.envVars && w.envVars.length > 0) {
      const formatted = w.envVars
        .map((v) => (v.required ? v.name : `${v.name} (optional)`))
        .join(', ')
      lines.push(`Env: ${formatted}`)
    }
  }

  if (contract.availableSubpaths.length > 1) {
    const others = contract.availableSubpaths.filter((s) => s !== contract.subpath)
    if (others.length > 0) {
      lines.push(`Subpaths: ${others.slice(0, 8).join(', ')}`)
    }
  }

  // Only fatal package/subpath/no-declaration/declaration-mismatch errors live in Layer 0 headers.
  // When at least one symbol resolved, missing-symbol/member diagnostics are deferred until
  // AFTER Layer 1 usable contracts so wrong guesses never crowd out direct input/output types.
  const fatal = contract.diagnostics.filter(
    (d) =>
      d.code === 'invalid_specifier' ||
      d.code === 'missing_package' ||
      d.code === 'missing_subpath' ||
      d.code === 'no_declarations' ||
      d.code === 'declaration_mismatch',
  )
  for (const diag of fatal) {
    const sugg =
      diag.suggestions && diag.suggestions.length > 0
        ? ` Suggestions: ${diag.suggestions.join(', ')}.`
        : ''
    const prefix = diag.code === 'declaration_mismatch' ? 'Declaration mismatch' : 'Warning'
    lines.push(`${prefix}: ${stripEmDashes(diag.message)}${sugg}`)
  }

  // If ZERO symbols resolved, show compact deduplicated missing-symbol/member suggestions right away.
  if (contract.symbols.length === 0) {
    lines.push(...formatMissingDiagnostics(contract, 3, options.toolStyle ?? 'mcp'))
  }

  return lines
}

/** Minimal 1-line identity header used ONLY when an ultra-tight budget (e.g. 500 chars) needs space for members/decls. */
function buildCompactHeaderLines(
  contract: PackageContract,
  toolStyle: 'mcp' | 'ide' | 'cli' = 'mcp',
): string[] {
  const versionSuffix = contract.version ? `@${contract.version}` : ''
  const sourceTag =
    contract.source === 'installed'
      ? ''
      : contract.source === 'local-overlay'
        ? ' (local-overlay)'
        : contract.source === 'catalog'
          ? ' (prospective catalog)'
          : ' (not installed)'
  const lines: string[] = [`## ${contract.importPath}${versionSuffix}${sourceTag}`]
  const fatal = contract.diagnostics.filter(
    (d) =>
      d.code === 'invalid_specifier' ||
      d.code === 'missing_package' ||
      d.code === 'missing_subpath' ||
      d.code === 'no_declarations' ||
      d.code === 'declaration_mismatch',
  )
  for (const diag of fatal) {
    const prefix = diag.code === 'declaration_mismatch' ? 'Declaration mismatch' : 'Warning'
    lines.push(`${prefix}: ${stripEmDashes(diag.message)}`)
  }
  if (contract.symbols.length === 0) {
    lines.push(...formatMissingDiagnostics(contract, 1, toolStyle))
  }
  return lines
}

/**
 * Trim an oversized string cleanly at whole-block / line boundaries without ever cutting inside
 * a fenced TypeScript block (which could leave unbalanced declarations or unclosed fences).
 */
function clampTextToBudget(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const note = `...(budget ${maxChars} chars)`
  const avail = Math.max(0, maxChars - note.length - 1)
  const lines = text.split('\n')

  // Group fenced code blocks into indivisible units so a TS block is either kept complete and
  // parse-valid or omitted whole rather than truncated mid-declaration.
  const units: Array<{ text: string; isTsFence: boolean }> = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (/^\s*```/.test(line)) {
      const lang = line.trim().slice(3).trim().toLowerCase()
      const blockLines = [line]
      let closed = false
      while (i + 1 < lines.length) {
        i++
        blockLines.push(lines[i]!)
        if (/^\s*```\s*$/.test(lines[i]!)) {
          closed = true
          break
        }
      }
      if (!closed) blockLines.push('```')
      const isTsFence = lang === 'ts' || lang === 'tsx' || lang === 'typescript'
      const isAtomicCodeFence =
        isTsFence ||
        lang === 'js' ||
        lang === 'jsx' ||
        lang === 'javascript' ||
        lang === 'sh' ||
        lang === 'bash' ||
        lang === ''
      const body = blockLines.slice(1, -1).join('\n')
      const fenceValid =
        !isTsFence ||
        isValidTypeScriptBlock(
          body,
          lang === 'tsx' ? loadTypeScript().ScriptKind.TSX : loadTypeScript().ScriptKind.TS,
        )
      if (fenceValid) {
        units.push({ text: blockLines.join('\n'), isTsFence: isAtomicCodeFence })
      }
      continue
    }
    units.push({ text: line, isTsFence: false })
  }

  const kept: string[] = []
  let used = 0
  for (const unit of units) {
    const add = (kept.length > 0 ? 1 : 0) + unit.text.length
    if (used + add > avail) {
      if (unit.isTsFence) continue
      break
    }
    kept.push(unit.text)
    used += add
  }
  const joined = kept.length > 0 ? `${kept.join('\n')}\n${note}` : note.slice(0, maxChars)
  return joined.length <= maxChars ? joined : joined.slice(0, maxChars)
}

/** True when a referenced type is huge framework or validation-schema plumbing that must not crowd out domain types. */
function isFrameworkPlumbingRef(refType: ContractReferencedType): boolean {
  return FRAMEWORK_PLUMBING_TYPE_NAMES.has(refType.name) || isSchemaInternalTypeName(refType.name)
}

/**
 * True when a referenced type is a concise type alias (including generic aliases such as
 * `type ListQuerySource<T> = T;`), a discriminated union, or a string/number literal union
 * or enum (e.g. `type IconName = 'pencil' | 'file' | ...;`) that must survive compact first-read
 * contracts ahead of overview prose and unrelated nested object types.
 */
function isCompactTypeAlias(refType: ContractReferencedType): boolean {
  if (isFrameworkPlumbingRef(refType)) return false
  if (isLiteralUnionOrEnumDeclaration(refType.declaration)) return true
  if (!/^type\s+[A-Za-z_$][A-Za-z0-9_$]*(?:\s*<[^=\n]+>)?\s*=/.test(refType.declaration)) {
    return false
  }
  return refType.declaration.includes('\n')
    ? refType.declaration.length <= 200
    : refType.declaration.length <= 260
}

/**
 * True when a runtime behavior line captures a high-signal operational guarantee (requested-symbol
 * runtime/default/error contract, structured Key Contracts / Behavioral Guarantees, HTTP routes,
 * query params, HTTP statuses, auth/privacy/access policy, CSS tokens/custom properties, DOM
 * selectors, or detail table pointers) rather than unrelated generic prose.
 */
function isHighSignalBehaviorLine(
  line: string,
  requestedSymbolNames?: ReadonlySet<string>,
): boolean {
  if (requestedSymbolNames && requestedSymbolNames.size > 0) {
    const colon = line.indexOf(':')
    if (colon > 0 && colon <= 96) {
      const head = line.slice(0, colon)
      if (requestedSymbolNames.has(head.trim())) return true
      for (const reqName of requestedSymbolNames) {
        if (reqName.length >= 4 && head.includes(reqName)) return true
      }
    }
  }
  return (
    /^(?:HTTP routes|Query params|HTTP statuses|HTTP error statuses|CSS custom properties|CSS tokens|DOM selectors):/i.test(
      line,
    ) ||
    /^(?:GET|POST|PUT|PATCH|DELETE|HEAD)\s+\//.test(line) ||
    (/\b40[0134]\b/.test(line) &&
      /\b(?:400|401|403|404|non-author|draft|private|forbidden|unauthenticated|unauthorized|access\s+policy|permission|visibility|oracle|allowedResourceTypes|unlisted|precedence)\b/i.test(
        line,
      )) ||
    /\b(?:defaults?\s+to|defaultOn|preserveSlug|failurePolicy|onProviderError|onFailure|summarizers:\s*\[\]|published\.href|withBase\(|minWords|maxWords|maxCharacters|throws?\s*\{?Error|offline-cache-miss|provider-missing|margin-notes\.(?:css|js)|provenance\.json)\b/i.test(
      line,
    ) ||
    /\b(?:fail(?:s|ed|ure)?|throws?|rejects?|returns?\s+(?:null|undefined|false|\d{3}|an?\s+error)|retry|retries|fallback|unavailable|idempotent|clamps?|forbids?|author-only|owner-only|read-only)\b/i.test(
      line,
    )
  )
}

/** Find depth-1 `referencedTypes` indices belonging directly to `slot.symbol`. */
function directDepth1IndicesForSymbol(
  contract: PackageContract,
  slotIndex: number,
  symbol: ContractSymbol,
): number[] {
  const out: number[] = []
  const prioritySet = new Set(contract.priorityRelatedTypes ?? [])
  if (symbol.directReferencedTypes !== undefined) {
    const wanted = new Set(symbol.directReferencedTypes)
    for (let i = 0; i < contract.referencedTypes.length; i++) {
      const ref = contract.referencedTypes[i]!
      if (
        ref.depth === 1 &&
        (wanted.has(ref.name) || (slotIndex === 0 && prioritySet.has(ref.name))) &&
        !isFrameworkPlumbingRef(ref)
      ) {
        out.push(i)
      }
    }
    return out
  }
  // Fallback strictly for hand-built contracts without `directReferencedTypes`: associate depth-1 types with sym 0.
  if (slotIndex === 0) {
    for (let i = 0; i < contract.referencedTypes.length; i++) {
      const ref = contract.referencedTypes[i]!
      if (ref.depth === 1 && !isFrameworkPlumbingRef(ref)) out.push(i)
    }
  }
  return out
}

function batchContinuationCall(
  affected: ReadonlyArray<{ packageName: string; subpath: string; symbols: readonly string[] }>,
  omittedPackages: readonly string[],
  toolStyle: 'mcp' | 'ide' | 'cli',
): string | null {
  if (affected.length === 0 && omittedPackages.length === 0) return null
  if (affected.length === 1 && omittedPackages.length === 0) {
    const only = affected[0]!
    const symHint =
      only.symbols.length > 0
        ? only.symbols
            .slice(0, 4)
            .map((s) => JSON.stringify(s))
            .join(', ')
        : '"<symbol>"'
    return continuationCall(only.packageName, only.subpath, symHint, toolStyle)
  }
  if (toolStyle === 'cli') {
    const first = affected[0]
    if (first && first.symbols.length > 0) {
      return continuationCall(
        first.packageName,
        first.subpath,
        first.symbols
          .slice(0, 3)
          .map((s) => JSON.stringify(s))
          .join(', '),
        toolStyle,
      )
    }
    if (omittedPackages.length > 0) {
      return `${CLI_COMMAND} docs ${omittedPackages.slice(0, 4).join(' ')} --view contract`
    }
    return null
  }
  const toolName = toolStyle === 'ide' ? 'read_molecule_doc' : 'read_package_doc'
  const entries: string[] = []
  const maxEntries = Math.max(4, Math.min(8, affected.length + omittedPackages.length))
  for (const item of affected.slice(0, maxEntries)) {
    const spec =
      item.subpath === '.' ? item.packageName : `${item.packageName}/${item.subpath.slice(2)}`
    const syms = item.symbols
      .slice(0, 3)
      .map((s) => JSON.stringify(s))
      .join(', ')
    entries.push(
      syms
        ? `{ name: ${JSON.stringify(spec)}, symbols: [${syms}] }`
        : `{ name: ${JSON.stringify(spec)}, view: "contract" }`,
    )
  }
  for (const pkg of omittedPackages.slice(0, Math.max(0, maxEntries - entries.length))) {
    entries.push(JSON.stringify(pkg))
  }
  return `${toolName}({ packages: [${entries.join(', ')}] })`
}

/** Compact structured per-entry envelope metadata returned alongside rendered contract output. */
export interface ContractBatchEntryDetail {
  importPath: string
  packageName: string
  subpath: string
  version?: string
  source: PackageContractSource
  status: 'ok' | 'partial' | 'missing' | 'invalid'
  text: string
  /** True ONLY when requested content (requested symbols/members/declarations) is incomplete. */
  truncated: boolean
  /** True when optional reference material (unrequested exports, extra nested types, prose) exists. */
  hasMoreReference: boolean
  omittedSymbols: string[]
  omittedTypes: string[]
  omittedGuaranteesCount?: number
  omittedGuaranteeTopics?: string[]
  omittedCompanionsCount?: number
  unresolvedSelectors: string[]
  requiredMinChars?: number
  continuation?: string
  continuationCursor?: string
}

/** Structured result of {@link renderPackageContractsBatchDetailed}. */
export interface DetailedContractBatchResult {
  entries: ContractBatchEntryDetail[]
  omittedPackages: string[]
  trailingLines: string[]
  fullText: string
  /** Staged delivery mutations returned when `delivery.stageOnly === true`. */
  pendingDeliveries?: PendingContractDelivery[]
}

/** Compute the default Wave 29d item allowance for a resolved contract when not supplied by caller. */
function defaultContractAllowance(contract: PackageContract): number {
  const requestedCount = contract.symbols.filter((s) => s.requested).length
  const memberCount = contract.symbols.reduce((sum, s) => sum + (s.selectedMembers?.length ?? 0), 0)
  const missingReqCount = contract.diagnostics.filter(
    (d) => d.code === 'missing_symbol' || d.code === 'missing_member',
  ).length
  const selectorCount = requestedCount + memberCount + missingReqCount
  if (selectorCount > 0) {
    return Math.min(
      DOC_ALLOWANCE_MAX_PER_PACKAGE,
      DOC_ALLOWANCE_TARGETED_BASE + DOC_ALLOWANCE_TARGETED_STEP * Math.max(0, selectorCount - 1),
    )
  }
  const isProspective = contract.source !== 'installed' && contract.source !== 'local-overlay'
  return isProspective ? DOC_ALLOWANCE_BARE_PROSPECTIVE : DOC_ALLOWANCE_BARE_INSTALLED
}

/**
 * Estimate the minimum documentation content characters required to hold this contract's
 * atomic required payload (header + requested declarations + directly referenced input/props
 * shapes + actionable missing-symbol diagnostic, OR header + atomic runnable Quick Start +
 * primary auto-selected signatures for bare requests). Clamped to 7,800 chars per package.
 */
export function estimateContractRequiredFloor(contract: PackageContract): number {
  const headerLen = buildHeaderLines(contract).join('\n').length + 4
  const missingLines = formatMissingDiagnostics(contract, 1)
  const missingLen = missingLines.length > 0 ? missingLines.join('\n').length + 4 : 0
  const hasRequested = contract.symbols.some((s) => s.requested)

  if (hasRequested) {
    let bodyLen = 20
    const countedRefs = new Set<number>()
    for (let symIdx = 0; symIdx < contract.symbols.length; symIdx++) {
      const sym = contract.symbols[symIdx]!
      if (!sym.requested) continue
      if (sym.selectedMembers && sym.selectedMembers.length > 0) {
        bodyLen += sym.selectedMembers.reduce(
          (sum, m) => sum + m.name.length + m.type.length + 14,
          48,
        )
      } else {
        const isSchemaShape = sym.expanded?.label === 'Schema shape'
        bodyLen += sym.declarations.reduce(
          (sum, d) => sum + (isSchemaShape && isVerboseSchemaInternalDecl(d) ? 76 : d.length) + 2,
          4,
        )
      }
      if (sym.expanded) {
        bodyLen += sym.expanded.declaration.length + 48
      }
      if (sym.inheritedGroups?.length) {
        bodyLen += 420
      }
      for (const refIdx of directDepth1IndicesForSymbol(contract, symIdx, sym)) {
        if (countedRefs.has(refIdx)) continue
        countedRefs.add(refIdx)
        bodyLen += (contract.referencedTypes[refIdx]?.declaration.length ?? 0) + 16
      }
    }
    // Include compact floor for direct literal/discriminated unions and consequential behavioral guarantees
    // on callable/operation targeted reads so batches allocate essential facts before optional detail.
    const requestedCallableNames = new Set(
      contract.symbols
        .filter(
          (s) => s.requested && s.kind !== 'interface' && s.kind !== 'type' && s.kind !== 'enum',
        )
        .map((s) => s.name),
    )
    if (requestedCallableNames.size > 0) {
      let compactUnionLen = 0
      for (let refIdx = 0; refIdx < contract.referencedTypes.length; refIdx++) {
        if (countedRefs.has(refIdx)) continue
        const ref = contract.referencedTypes[refIdx]!
        if (ref.depth <= 2 && isCompactTypeAlias(ref) && compactUnionLen < 420) {
          compactUnionLen += Math.min(220, ref.declaration.length + 12)
        }
      }
      bodyLen += compactUnionLen
      const highSignalNotes = (contract.behaviorNotes ?? []).filter((n) =>
        isHighSignalBehaviorLine(n, requestedCallableNames),
      )
      if (highSignalNotes.length > 0) {
        const behavLen = highSignalNotes.slice(0, 3).reduce((sum, n) => sum + n.length + 3, 20)
        bodyLen += Math.min(540, behavLen)
      }
    }
    return Math.min(DOC_ALLOWANCE_MAX_PER_PACKAGE, Math.max(240, headerLen + bodyLen + missingLen))
  }

  // Bare request: principal callable signatures + required direct inputs/returns +
  // consequential behavioral guarantees + atomic runnable Quick Start.
  const exampleLen = contract.example ? contract.example.code.length + 48 : 0
  let primaryLen = 20
  const countedRefs = new Set<number>()
  for (let symIdx = 0; symIdx < Math.min(2, contract.symbols.length); symIdx++) {
    const sym = contract.symbols[symIdx]!
    const isSchemaShape = sym.expanded?.label === 'Schema shape'
    primaryLen += sym.declarations.reduce(
      (sum, d) => sum + (isSchemaShape && isVerboseSchemaInternalDecl(d) ? 76 : d.length) + 2,
      4,
    )
    if (sym.expanded) primaryLen += Math.min(400, sym.expanded.declaration.length + 32)
    for (const refIdx of directDepth1IndicesForSymbol(contract, symIdx, sym).slice(0, 2)) {
      if (countedRefs.has(refIdx)) continue
      countedRefs.add(refIdx)
      primaryLen += Math.min(500, (contract.referencedTypes[refIdx]?.declaration.length ?? 0) + 12)
    }
  }
  const highSignalBareNotes = (contract.behaviorNotes ?? []).filter((n) =>
    isHighSignalBehaviorLine(n),
  )
  const bareBehaviorLen =
    highSignalBareNotes.length > 0
      ? Math.min(
          420,
          highSignalBareNotes.slice(0, 3).reduce((sum, n) => sum + n.length + 3, 20),
        )
      : 0
  const bareCap =
    contract.source === 'installed' || contract.source === 'local-overlay'
      ? DOC_ALLOWANCE_BARE_INSTALLED
      : DOC_ALLOWANCE_BARE_PROSPECTIVE
  return Math.min(
    DOC_ALLOWANCE_MAX_PER_PACKAGE,
    Math.max(
      Math.min(bareCap, headerLen + primaryLen + bareBehaviorLen + exampleLen + missingLen),
      headerLen + Math.min(primaryLen + bareBehaviorLen, bareCap) + 40,
      headerLen + exampleLen + 40,
    ),
  )
}

/**
 * Render one or more resolved {@link PackageContract}s within a SINGLE unified budget,
 * returning both the rendered text and compact per-entry envelope metadata (`truncated`
 * reflects ONLY incomplete requested content; `hasMoreReference` tracks optional reference).
 */
export function renderPackageContractsBatchDetailed(
  rawContracts: readonly PackageContract[],
  options: RenderContractOptions = {},
): DetailedContractBatchResult {
  if (rawContracts.length === 0) {
    return { entries: [], omittedPackages: [], trailingLines: [], fullText: '' }
  }
  const deduped = deduplicateOverlappingContracts(rawContracts)
  const contracts = deduped.contracts
  const mergedEntryMaxChars = options.entryMaxChars
    ? deduped.sourceIndices.map((indices) => {
        const caps = indices
          .map((i) => options.entryMaxChars?.[i])
          .filter((c): c is number => c !== undefined && Number.isFinite(c))
        return caps.length > 0 ? Math.min(...caps) : undefined
      })
    : undefined
  const mergedItemAllowances = options.itemAllowances
    ? deduped.sourceIndices.map((indices) => {
        const vals = indices
          .map((i) => options.itemAllowances?.[i])
          .filter((v): v is number => v !== undefined && Number.isFinite(v))
        return vals.length > 0 ? Math.max(...vals) : undefined
      })
    : undefined
  const mergedSelectorsByIndex = options.delivery?.selectorsByIndex
    ? deduped.sourceIndices.map((indices) => {
        const first = options.delivery!.selectorsByIndex![indices[0]!]
        if (indices.length === 1 || !first) return first
        const symbols = [
          ...new Set(indices.flatMap((i) => options.delivery!.selectorsByIndex![i]?.symbols ?? [])),
        ]
        const members = [
          ...new Set(indices.flatMap((i) => options.delivery!.selectorsByIndex![i]?.members ?? [])),
        ]
        const sections = [
          ...new Set(
            indices.flatMap((i) => options.delivery!.selectorsByIndex![i]?.sections ?? []),
          ),
        ]
        const search = [
          ...new Set(indices.flatMap((i) => options.delivery!.selectorsByIndex![i]?.search ?? [])),
        ]
        return {
          ...first,
          ...(symbols.length > 0 ? { symbols } : {}),
          ...(members.length > 0 ? { members } : {}),
          ...(sections.length > 0 ? { sections } : {}),
          ...(search.length > 0 ? { search } : {}),
        }
      })
    : undefined
  const computedAllowances = contracts.map(
    (contract, idx) => mergedItemAllowances?.[idx] ?? defaultContractAllowance(contract),
  )
  const computedFloors = contracts.map((contract) => estimateContractRequiredFloor(contract))
  const defaultBudget = DOC_TRANSPORT_MAX_CHARS
  const hardCeiling = DOC_TRANSPORT_MAX_CHARS
  const maxChars = Math.min(hardCeiling, Math.max(200, options.maxChars ?? defaultBudget))
  const toolStyle = options.toolStyle ?? 'mcp'
  const allowExamples = options.includeExamples !== false
  const deliveryCfg = options.delivery

  const selectorsByContract = contracts.map((contract, idx): DocScopeKeyInput['selectors'] => {
    const provided = mergedSelectorsByIndex?.[idx]
    if (provided) return provided
    const reqSyms = contract.symbols.filter((s) => s.requested).map((s) => s.name)
    const missingReqSyms = contract.diagnostics
      .filter((d) => d.code === 'missing_symbol' && d.target)
      .map((d) => d.target!)
    const reqMembers = contract.symbols.flatMap((s) => s.selectedMembers?.map((m) => m.name) ?? [])
    return {
      view: 'contract',
      ...(reqSyms.length > 0 || missingReqSyms.length > 0
        ? { symbols: [...new Set([...reqSyms, ...missingReqSyms])] }
        : {}),
      ...(reqMembers.length > 0 ? { members: [...new Set(reqMembers)] } : {}),
    }
  })

  const states: PackageRenderState[] = contracts.map((contract, idx) => {
    const rawEntryCap = mergedEntryMaxChars?.[idx]
    const entryCap =
      rawEntryCap !== undefined && Number.isFinite(rawEntryCap)
        ? Math.min(maxChars, Math.max(200, Math.floor(rawEntryCap)))
        : undefined
    const isTargeted =
      contract.symbols.some((s) => Boolean(s.requested)) ||
      contract.diagnostics.some((d) => d.code === 'missing_symbol' || d.code === 'missing_member')
    const deliveryPlan = deliveryCfg
      ? deliveryCfg.tracker.planDelivery(contract, selectorsByContract[idx], deliveryCfg.context)
      : undefined
    const optionalCap = entryCap ?? maxChars
    return {
      contract,
      ...(entryCap !== undefined ? { entryCap } : {}),
      itemAllowance: computedAllowances[idx]!,
      requiredFloor: computedFloors[idx]!,
      optionalCap,
      isTargeted,
      ...(deliveryPlan ? { deliveryPlan } : {}),
      headerLines: buildHeaderLines(contract, {
        suppressWiring: Boolean(deliveryPlan?.suppressWiring),
        toolStyle,
      }),
      compactHeaderLines: buildCompactHeaderLines(contract, toolStyle),
      useCompactHeader: false,
      suppressNonCriticalFooters: false,
      symbolSlots: contract.symbols.map((symbol) => ({
        symbol,
        includeDecl: false,
        includedMemberIndices: new Set<number>(),
        compactMembers: false,
        dropMemberDocs: false,
        includeExpanded: false,
        includeInherited: false,
        includeOwnIndex: false,
        inheritanceBudget: entryCap ?? maxChars,
        includeNotes: false,
      })),
      includedTypes: new Set<number>(),
      compactRefDecls: new Map<number, string>(),
      includeCompanions: false,
      includedBehaviorNotes: new Set<number>(),
      includeTopics: false,
      missingSuggestionsLimit: 0,
      includeMissingReplacements: false,
      includeRelevantExports: false,
      includeExample: false,
      showExamplePointer: false,
      omittedSymbolsForBudget: [],
      omittedTypesForBudget: [],
    }
  })

  const isBatch = states.length > 1
  const omitBatchFooter = options.omitBatchFooter === true
  const omittedPackagesForBudget: string[] = []
  const omittedPackageRequiredMin = new Map<string, number>()
  const omittedPackageSelectors = new Map<string, string[]>()

  const recordOmittedPackage = (removed: PackageRenderState): void => {
    const key = removed.contract.importPath
    omittedPackageRequiredMin.set(key, removed.requiredFloor)
    const reqSyms = removed.symbolSlots
      .filter((s) => Boolean(s.symbol.requested))
      .map((s) => s.symbol.name)
    if (reqSyms.length > 0) {
      omittedPackageSelectors.set(key, reqSyms)
    }
    if (!omittedPackagesForBudget.includes(key)) {
      omittedPackagesForBudget.unshift(key)
    }
  }

  const omittedPackagesLine = (): string | null => {
    if (omittedPackagesForBudget.length === 0) return null
    const extraMin = omittedPackagesForBudget.reduce(
      (sum, pkg) => sum + (omittedPackageRequiredMin.get(pkg) ?? 0),
      0,
    )
    const minTag = extraMin > 0 ? `, required min ~${maxChars + extraMin} chars` : ''
    const formatted = omittedPackagesForBudget.map((pkg) => {
      const syms = omittedPackageSelectors.get(pkg)
      return syms && syms.length > 0 ? `${pkg} (${syms.slice(0, 3).join(', ')})` : pkg
    })
    return `Omitted packages (budget ${maxChars} chars${minTag}): ${formatted.join(', ')}.`
  }

  const buildEntryDetail = (
    st: PackageRenderState,
    renderedText: string,
  ): ContractBatchEntryDetail => {
    const hasInvalid = st.contract.diagnostics.some((d) => d.code === 'invalid_specifier')
    const hasMissing = st.contract.diagnostics.some(
      (d) =>
        d.code === 'missing_package' ||
        d.code === 'missing_subpath' ||
        d.code === 'no_declarations',
    )
    const requestedSlots = st.symbolSlots.filter((slot) => Boolean(slot.symbol.requested))
    const omittedRequestedSyms = requestedSlots
      .filter((slot) => st.omittedSymbolsForBudget.includes(slot.symbol.name))
      .map((slot) => slot.symbol.name)
    const compactedRequestedSyms = requestedSlots
      .filter((slot) => slot.compactDecls !== undefined)
      .map((slot) => slot.symbol.name)
    const omittedRequestedMembers = requestedSlots.flatMap((slot) => {
      const sel = slot.symbol.selectedMembers
      if (!sel || sel.length === 0) return []
      return sel
        .filter((_, idx) => !slot.includedMemberIndices.has(idx))
        .map((m) => `${slot.symbol.name}.${m.name}`)
    })
    const omittedRequestedDirectTypes = (() => {
      if (requestedSlots.length === 0) return []
      const directNames = new Set(
        requestedSlots.flatMap((slot) => slot.symbol.directReferencedTypes ?? []),
      )
      return st.omittedTypesForBudget.filter(
        (t) => directNames.has(t) && !FRAMEWORK_PLUMBING_TYPE_NAMES.has(t),
      )
    })()
    const unresolvedSelectors = [
      ...new Set([
        ...omittedRequestedSyms,
        ...compactedRequestedSyms,
        ...omittedRequestedMembers,
        ...omittedRequestedDirectTypes,
      ]),
    ]
    const omittedNonPlumbingTypes = st.omittedTypesForBudget.filter(
      (t) => !FRAMEWORK_PLUMBING_TYPE_NAMES.has(t),
    )
    const depthLimitTargets = [
      ...new Set(
        st.contract.diagnostics
          .filter((d) => d.code === 'depth_limit')
          .flatMap((d) => d.suggestions ?? [])
          .filter((name) => Boolean(name) && !FRAMEWORK_PLUMBING_TYPE_NAMES.has(name)),
      ),
    ]
    const bareQuickStartOmitted =
      requestedSlots.length === 0 && Boolean(st.contract.example) && !st.includeExample
    const bareZeroSymbolsRendered =
      !st.deliveryPlan?.identicalRepeat &&
      requestedSlots.length === 0 &&
      st.symbolSlots.length > 0 &&
      !st.symbolSlots.some((slot) => slot.includeDecl || slot.includedMemberIndices.size > 0)
    // `truncated` strictly describes incomplete REQUESTED content (never optional reference material).
    const truncated =
      !st.deliveryPlan?.identicalRepeat &&
      (unresolvedSelectors.length > 0 || bareQuickStartOmitted || bareZeroSymbolsRendered)
    const hasMoreReference =
      st.contract.omittedExports.length > 0 ||
      omittedNonPlumbingTypes.length > omittedRequestedDirectTypes.length ||
      (!st.includeExample && Boolean(st.contract.example)) ||
      st.contract.diagnostics.some((d) => d.code === 'depth_limit')
    const status: ContractBatchEntryDetail['status'] = hasInvalid
      ? 'invalid'
      : hasMissing
        ? 'missing'
        : truncated
          ? 'partial'
          : 'ok'
    const compactedBareSyms = st.symbolSlots
      .filter((slot) => slot.compactDecls !== undefined)
      .map((slot) => slot.symbol.name)
    const compactedRefTypes = [...st.compactRefDecls.keys()]
      .map((idx) => st.contract.referencedTypes[idx]?.name)
      .filter((name): name is string => Boolean(name) && !FRAMEWORK_PLUMBING_TYPE_NAMES.has(name))
    const continuationTargets =
      unresolvedSelectors.length > 0
        ? unresolvedSelectors.slice(0, 4)
        : omittedNonPlumbingTypes.length > 0
          ? omittedNonPlumbingTypes.slice(0, 3)
          : st.omittedSymbolsForBudget.length > 0
            ? st.omittedSymbolsForBudget.slice(0, 3)
            : compactedRefTypes.length > 0
              ? compactedRefTypes.slice(0, 3)
              : compactedBareSyms.length > 0
                ? compactedBareSyms.slice(0, 3)
                : depthLimitTargets.slice(0, 3)
    const isTypeOnlyTarget =
      requestedSlots.length > 0 &&
      requestedSlots.every(
        (slot) =>
          slot.symbol.kind === 'interface' ||
          slot.symbol.kind === 'type' ||
          slot.symbol.kind === 'enum',
      )
    const omittedGuaranteeTopics: string[] =
      !st.deliveryPlan?.identicalRepeat &&
      !st.deliveryPlan?.suppressBehavior &&
      !isTypeOnlyTarget &&
      st.contract.behaviorNotes?.length
        ? st.contract.behaviorNotes.reduce<string[]>((acc, note, bIdx) => {
            if (st.includedBehaviorNotes.has(bIdx) || /^Full tables:/i.test(note)) return acc
            if (isAuthoredBehaviorIndex(st.contract, bIdx) || isHighSignalBehaviorLine(note)) {
              const label = extractBehaviorTopicLabel(note)
              if (!acc.includes(label)) acc.push(label)
            }
            return acc
          }, [])
        : []
    const omittedGuaranteesCount = omittedGuaranteeTopics.length
    const omittedCompanionsCount =
      !st.deliveryPlan?.identicalRepeat &&
      !st.deliveryPlan?.suppressCompanions &&
      !st.includeCompanions &&
      st.contract.companions?.length
        ? st.contract.companions.length
        : 0
    const hasBudgetOmittedContent =
      omittedNonPlumbingTypes.length > 0 ||
      st.omittedSymbolsForBudget.length > 0 ||
      compactedRefTypes.length > 0 ||
      compactedBareSyms.length > 0
    const continuation =
      continuationTargets.length > 0 &&
      (truncated || depthLimitTargets.length > 0 || hasBudgetOmittedContent)
        ? continuationCall(
            st.contract.packageName,
            st.contract.subpath,
            continuationTargets.map((s) => JSON.stringify(s)).join(', '),
            toolStyle,
          )
        : omittedCompanionsCount > 0 || omittedGuaranteesCount > 0
          ? budgetContinuationCall(
              st.contract,
              toolStyle,
              requestedSlots.map((slot) => slot.symbol.name),
            )
          : bareQuickStartOmitted
            ? examplePointer(st.contract.importPath, st.contract.subpath, toolStyle)
            : undefined
    const continuationCursor =
      truncated ||
      omittedNonPlumbingTypes.length > 0 ||
      st.omittedSymbolsForBudget.length > 0 ||
      omittedGuaranteesCount > 0 ||
      omittedCompanionsCount > 0
        ? encodeDocContinuationCursor({
            v: 1,
            pkg: st.contract.importPath,
            ver: st.contract.version ?? '',
            digest: st.contract.contentDigest ?? fingerprintContractBlock(renderedText),
            view: 'contract',
            selHash: fingerprintContractBlock(
              JSON.stringify(selectorsByContract[contracts.indexOf(st.contract)] ?? {}),
            ),
            offset: renderedText.length,
            pageSize: maxChars,
          })
        : undefined
    return {
      importPath: st.contract.importPath,
      packageName: st.contract.packageName,
      subpath: st.contract.subpath,
      ...(st.contract.version ? { version: st.contract.version } : {}),
      source: st.contract.source,
      status,
      text: renderedText,
      truncated,
      hasMoreReference,
      omittedSymbols: [...st.omittedSymbolsForBudget],
      omittedTypes: omittedNonPlumbingTypes,
      ...(omittedGuaranteesCount > 0 ? { omittedGuaranteesCount } : {}),
      ...(omittedGuaranteeTopics.length > 0 ? { omittedGuaranteeTopics } : {}),
      ...(omittedCompanionsCount > 0 ? { omittedCompanionsCount } : {}),
      unresolvedSelectors,
      ...(truncated ? { requiredMinChars: st.requiredFloor } : {}),
      ...(continuation ? { continuation } : {}),
      ...(continuationCursor ? { continuationCursor } : {}),
    }
  }

  const buildRenderSnapshot = (compactFooters: boolean): DetailedContractBatchResult => {
    const batchLedger = options.batchLedger
      ? options.batchLedger.clone()
      : isBatch
        ? new BatchDeclarationLedger()
        : undefined
    const seenExamples = isBatch ? new Map<string, string>() : undefined
    const rendered = states.map((st) =>
      renderOnePackage(
        st,
        toolStyle,
        compactFooters,
        isBatch,
        batchLedger,
        seenExamples,
        omitBatchFooter,
      ),
    )
    const entries = states.map((st, idx) => buildEntryDetail(st, rendered[idx]!.text))
    const joined = rendered.map((r) => r.text).join(SEP)
    const pkgOmitLine = omittedPackagesLine()
    if (omitBatchFooter) {
      const trailing: string[] = []
      if (pkgOmitLine) trailing.push(pkgOmitLine)
      return {
        entries,
        omittedPackages: [...omittedPackagesForBudget],
        trailingLines: trailing,
        fullText: trailing.length > 0 ? `${joined}\n\n${trailing.join('\n')}` : joined,
      }
    }
    const trailingLines: string[] = []
    if (pkgOmitLine) trailingLines.push(pkgOmitLine)
    if (isBatch) {
      const omittedExamples = [
        ...new Set(
          states
            .filter((st) => !st.includeExample && st.showExamplePointer && st.contract.example)
            .map((st) => st.contract.example!.importPath ?? st.contract.importPath),
        ),
      ]
      if (omittedExamples.length > 0) {
        const hasSubpathOmitted = omittedExamples.some((p) =>
          p.startsWith('@') ? p.split('/').length > 2 : p.includes('/'),
        )
        trailingLines.push(
          hasSubpathOmitted
            ? `Examples omitted for budget (read individually): ${omittedExamples.join(', ')}.`
            : `Examples omitted for budget (read section "Quick Start"): ${omittedExamples.join(', ')}.`,
        )
      }
    }
    const anyAlreadyEmittedHint = rendered.some((r) => r.emittedContinuationHint)
    if (!compactFooters || (isBatch && states.length > 1 && maxChars >= 1_000)) {
      const affectedForBudgetContinuation = states
        .map((st) => {
          const compactedSyms = st.symbolSlots
            .filter((slot) => slot.compactDecls !== undefined)
            .map((slot) => slot.symbol.name)
          const compactedRefTypes = [...st.compactRefDecls.keys()]
            .map((idx) => st.contract.referencedTypes[idx]?.name)
            .filter(
              (name): name is string => Boolean(name) && !FRAMEWORK_PLUMBING_TYPE_NAMES.has(name),
            )
          const nonPlumbingTypes = st.omittedTypesForBudget.filter(
            (t) => !FRAMEWORK_PLUMBING_TYPE_NAMES.has(t),
          )
          const depthLimitTypes = isBatch
            ? st.contract.diagnostics
                .filter((d) => d.code === 'depth_limit')
                .flatMap((d) => d.suggestions ?? [])
                .filter((name) => Boolean(name) && !FRAMEWORK_PLUMBING_TYPE_NAMES.has(name))
            : []
          const targets = [
            ...new Set([
              ...st.omittedSymbolsForBudget,
              ...compactedSyms,
              ...nonPlumbingTypes,
              ...compactedRefTypes,
              ...depthLimitTypes,
            ]),
          ]
          const exampleOmitted =
            !st.includeExample &&
            (st.showExamplePointer || !st.isTargeted) &&
            Boolean(st.contract.example)
          const entryDetail = entries[states.indexOf(st)]
          const omittedCompOrGuarantees = Boolean(
            (entryDetail?.omittedCompanionsCount ?? 0) > 0 ||
            (entryDetail?.omittedGuaranteesCount ?? 0) > 0,
          )
          return {
            packageName: st.contract.packageName,
            subpath: st.contract.subpath,
            symbols: targets,
            includeForExample: (exampleOmitted || omittedCompOrGuarantees) && targets.length === 0,
          }
        })
        .filter((item) => item.symbols.length > 0 || item.includeForExample)
      if (!anyAlreadyEmittedHint) {
        if (affectedForBudgetContinuation.length > 0 || omittedPackagesForBudget.length > 0) {
          const callHint = batchContinuationCall(
            affectedForBudgetContinuation,
            omittedPackagesForBudget,
            toolStyle,
          )
          if (callHint) trailingLines.push(`Continue with ${callHint}`)
        }
      }
    }
    return {
      entries,
      omittedPackages: [...omittedPackagesForBudget],
      trailingLines,
      fullText: trailingLines.length > 0 ? `${joined}\n\n${trailingLines.join('\n')}` : joined,
    }
  }

  const renderAll = (compactFooters: boolean): string =>
    buildRenderSnapshot(compactFooters).fullText

  // Always measure WITH explicit omission & missing-target markers enabled.
  const fits = (budget: number, compact = false): boolean => renderAll(compact).length <= budget

  // Use compact footers automatically during allocation when the per-package slice is tight,
  // ensuring headers + Layer 1 usable contracts win budget over verbose continuation prose.
  const useCompactAllocation = maxChars / states.length < 1_000
  if (maxChars / states.length < 700) {
    for (const st of states) {
      if (st.contract.symbols.length > 0) st.useCompactHeader = true
    }
  }

  const hasUnsuppressedDeclSlot = (st: PackageRenderState): boolean =>
    !st.deliveryPlan?.identicalRepeat &&
    st.symbolSlots.some(
      (slot) =>
        slot.symbol.declarations.length > 0 || (slot.symbol.selectedMembers?.length ?? 0) > 0,
    )
  const hasAnyRenderedDecl = (st: PackageRenderState): boolean =>
    !st.deliveryPlan?.identicalRepeat &&
    st.symbolSlots.some((slot) => slot.includeDecl || slot.includedMemberIndices.size > 0)

  // Reserve aggregate omission space upfront ONLY when unsuppressed renderable declaration slots
  // exist on earlier packages and tight headers alone leave no room for a single declaration.
  // Never drop trailing missing-export suggestions, package redirects, or repeat backreferences.
  if (states.length > 1 && states.some(hasUnsuppressedDeclSlot)) {
    while (
      states.length > 1 &&
      states.slice(0, -1).some(hasUnsuppressedDeclSlot) &&
      renderAll(true).length + 140 > maxChars
    ) {
      const removed = states.pop()!
      omittedPackageRequiredMin.set(removed.contract.importPath, removed.requiredFloor)
      omittedPackagesForBudget.unshift(removed.contract.importPath)
    }
  }

  const fitsStateBudget = (
    st: PackageRenderState,
    pkgCap?: number,
    globalBudget: number = maxChars,
    forceCompactFooters = false,
  ): boolean => {
    const compactFlag = forceCompactFooters || useCompactAllocation
    const effectiveCap =
      st.entryCap !== undefined && pkgCap !== undefined
        ? Math.min(st.entryCap, pkgCap)
        : (st.entryCap ?? pkgCap)
    if (effectiveCap !== undefined) {
      const oneLen = renderOnePackage(st, toolStyle, compactFlag, isBatch).text.length
      if (oneLen > effectiveCap) return false
    }
    return fits(globalBudget, compactFlag)
  }

  // Reserve the expanded 16,000..24,000 band strictly for required declarations, direct input/props
  // shapes, and atomic Quick Starts (never backfilling optional prose, JSDoc notes, topics, or
  // plumbing types past the soft batch ceiling).
  const lowPriorityBatchBudget = isBatch ? Math.min(maxChars, DOC_BATCH_SOFT_MAX_CHARS) : maxChars
  const optionalNestedBatchBudget =
    isBatch && maxChars > DOC_BATCH_SOFT_MAX_CHARS ? DOC_BATCH_SOFT_MAX_CHARS : maxChars

  const computeFairPkgFloorFor = (st: PackageRenderState): number | undefined => {
    if (states.length <= 1) return undefined
    const sepReserve = (states.length - 1) * SEP.length
    const footerReserve = useCompactAllocation ? 40 : 120
    const avail = Math.max(240, maxChars - sepReserve - footerReserve)
    const minFairPerSelector = Math.min(
      maxChars > DOC_BATCH_SOFT_MAX_CHARS ? 2_000 : 1_600,
      Math.floor((avail / states.length) * 0.55),
    )
    const baseSum = states.reduce(
      (sum, item) => sum + Math.min(item.entryCap ?? avail, minFairPerSelector),
      0,
    )
    const surplusAvail = Math.max(0, avail - baseSum)
    const totalWeight = states.reduce((sum, item) => sum + Math.max(1, item.itemAllowance), 0)
    const myBase = Math.min(st.entryCap ?? avail, minFairPerSelector)
    const weighted =
      myBase + Math.floor((surplusAvail * Math.max(1, st.itemAllowance)) / totalWeight)
    return Math.max(200, Math.min(st.entryCap ?? DOC_ALLOWANCE_MAX_PER_PACKAGE, weighted))
  }

  /**
   * Allocate explicitly requested `members` FIRST before package prose, headers, footers, or
   * parent declarations. Evaluates EVERY requested member individually so one verbose member
   * never blocks smaller siblings (e.g. `user` + `reason` at 500 chars), compacting oversized
   * member types/docs automatically when needed before ever omitting a requested member.
   */
  const allocateRequestedMembersFirst = (
    st: PackageRenderState,
    slot: PackageRenderState['symbolSlots'][number],
    pkgCap?: number,
  ): boolean => {
    const totalMembers = slot.symbol.selectedMembers?.length ?? 0
    if (totalMembers === 0) return false

    const tryPass = (
      compactHeader: boolean,
      suppressFooters: boolean,
      compactMem: boolean,
      dropDocs: boolean,
    ): void => {
      if (compactHeader) st.useCompactHeader = true
      if (suppressFooters) st.suppressNonCriticalFooters = true
      slot.compactMembers = compactMem
      slot.dropMemberDocs = dropDocs
      slot.includeDecl = false
      slot.includedMemberIndices.clear()
      for (let idx = 0; idx < totalMembers; idx++) {
        slot.includedMemberIndices.add(idx)
        if (!fitsStateBudget(st, pkgCap)) {
          slot.includedMemberIndices.delete(idx)
        }
      }
    }

    const tightBudget = maxChars / states.length <= 650
    tryPass(tightBudget, tightBudget, false, false)

    if (slot.includedMemberIndices.size < totalMembers) {
      // Compact headers + member types/docs so ALL requested members fit before ever omitting any.
      tryPass(true, true, true, false)
    }
    if (slot.includedMemberIndices.size < totalMembers) {
      // Last step before omitting: drop member comments to maximize raw `name: type` coverage.
      const prevCount = slot.includedMemberIndices.size
      const prevSet = new Set(slot.includedMemberIndices)
      tryPass(true, true, true, true)
      if (slot.includedMemberIndices.size <= prevCount) {
        slot.dropMemberDocs = false
        slot.includedMemberIndices = prevSet
      }
    }

    if (slot.includedMemberIndices.size === totalMembers) {
      slot.includeDecl = true
      if (!fitsStateBudget(st, pkgCap)) {
        slot.includeDecl = false
      }
      if (st.suppressNonCriticalFooters) {
        st.suppressNonCriticalFooters = false
        if (!fitsStateBudget(st, pkgCap)) {
          st.suppressNonCriticalFooters = true
        }
      }
    }
    return slot.includedMemberIndices.size > 0
  }

  const tryIncludeCompactSymbol = (
    st: PackageRenderState,
    slot: PackageRenderState['symbolSlots'][number],
    compactModeFlag: boolean,
    pkgCap?: number,
  ): boolean => {
    if (slot.symbol.declarations.length === 0) return false
    const prevInclude = slot.includeDecl
    const prevCompact = slot.compactDecls
    slot.includeDecl = false
    slot.compactDecls = undefined
    const baseline = renderAll(compactModeFlag).length
    let avail = maxChars - baseline - 16
    const effectiveCap =
      st.entryCap !== undefined && pkgCap !== undefined
        ? Math.min(st.entryCap, pkgCap)
        : (st.entryCap ?? pkgCap)
    if (effectiveCap !== undefined) {
      const pkgBaseline = renderOnePackage(st, toolStyle, compactModeFlag, isBatch).text.length
      avail = Math.min(avail, effectiveCap - pkgBaseline - 16)
    }
    const hasInheritanceSummary = Boolean(
      slot.symbol.kind === 'interface' &&
      slot.symbol.inheritedGroups?.length &&
      (effectiveCap ?? maxChars) >= 1_000,
    )
    const declHeadCap = hasInheritanceSummary
      ? Math.max(220, Math.min(340, Math.floor((effectiveCap ?? maxChars) * 0.18)))
      : undefined
    for (let attempt = 0; attempt < 2 && avail >= 72; attempt++) {
      const rawPerDecl = Math.floor(avail / slot.symbol.declarations.length)
      const perDeclBudget =
        declHeadCap !== undefined ? Math.min(rawPerDecl, declHeadCap) : rawPerDecl
      let anyCompacted = false
      const compacted: string[] = []
      for (const decl of slot.symbol.declarations) {
        const summary = summarizeObjectDeclarationCompact(decl, perDeclBudget)
        if (summary) {
          compacted.push(summary)
          anyCompacted = true
        } else {
          compacted.push(decl)
        }
      }
      if (!anyCompacted) break
      slot.compactDecls = compacted
      slot.includeDecl = true
      const actualLen = renderAll(compactModeFlag).length
      const actualPkgLen =
        effectiveCap !== undefined
          ? renderOnePackage(st, toolStyle, compactModeFlag, isBatch).text.length
          : 0
      const globalOverflow = actualLen - maxChars
      const pkgOverflow = effectiveCap !== undefined ? actualPkgLen - effectiveCap : 0
      if (globalOverflow <= 0 && pkgOverflow <= 0) return true
      slot.compactDecls = undefined
      slot.includeDecl = false
      avail -= Math.max(globalOverflow, pkgOverflow) + 2
    }
    slot.compactDecls = prevCompact
    slot.includeDecl = prevInclude
    return false
  }

  const tryIncludeCompactRefType = (
    st: PackageRenderState,
    refIdx: number,
    compactModeFlag: boolean,
    pkgCap?: number,
  ): boolean => {
    const refType = st.contract.referencedTypes[refIdx]
    if (!refType) return false
    const hadType = st.includedTypes.has(refIdx)
    const prevCompact = st.compactRefDecls.get(refIdx)
    st.includedTypes.delete(refIdx)
    st.compactRefDecls.delete(refIdx)
    const baseline = renderAll(compactModeFlag).length
    let avail = maxChars - baseline - 20
    const effectiveCap =
      st.entryCap !== undefined && pkgCap !== undefined
        ? Math.min(st.entryCap, pkgCap)
        : (st.entryCap ?? pkgCap)
    if (effectiveCap !== undefined) {
      const pkgBaseline = renderOnePackage(st, toolStyle, compactModeFlag, isBatch).text.length
      avail = Math.min(avail, effectiveCap - pkgBaseline - 20)
    }
    for (let attempt = 0; attempt < 2 && avail >= 72; attempt++) {
      const summary = summarizeObjectDeclarationCompact(refType.declaration, avail)
      if (!summary) break
      st.compactRefDecls.set(refIdx, summary)
      st.includedTypes.add(refIdx)
      const actualLen = renderAll(compactModeFlag).length
      const actualPkgLen =
        effectiveCap !== undefined
          ? renderOnePackage(st, toolStyle, compactModeFlag, isBatch).text.length
          : 0
      const globalOverflow = actualLen - maxChars
      const pkgOverflow = effectiveCap !== undefined ? actualPkgLen - effectiveCap : 0
      if (globalOverflow <= 0 && pkgOverflow <= 0) return true
      st.includedTypes.delete(refIdx)
      st.compactRefDecls.delete(refIdx)
      avail -= Math.max(globalOverflow, pkgOverflow) + 2
    }
    if (hadType) st.includedTypes.add(refIdx)
    if (prevCompact !== undefined) st.compactRefDecls.set(refIdx, prevCompact)
    return false
  }

  // Layer 1A..1C wrapped so multi-package batches run a weighted Fair Guaranteed Floor pass FIRST
  // (order-independent share per package BEFORE any sibling expands into surplus) and then a
  // Surplus Water-Fill pass across the remaining global budget.
  const allocateLayer1 = (useFairFloor: boolean, recordOmissions = true): void => {
    const capFor = (st: PackageRenderState): number | undefined =>
      useFairFloor ? computeFairPkgFloorFor(st) : undefined
    const curMaxSymCount = Math.max(0, ...states.map((st) => st.symbolSlots.length))

    // Declaration-free / prospective bare requests: reserve consequential behavioral guarantees
    // (Priority 3) BEFORE the complete runnable usage example (Priority 4). For installed bare
    // packages with `.d.ts` declarations, Priorities 1-3 (import + callable signatures, required
    // inputs/options/returns, consequential behavioral guarantees) run BEFORE the example in Layer 1C.
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat || st.isTargeted) continue
      if (
        (st.contract.source === 'installed' || st.contract.source === 'local-overlay') &&
        st.symbolSlots.length > 0
      ) {
        continue
      }
      const pkgCap = capFor(st)
      if (
        !st.deliveryPlan?.suppressCompanions &&
        !st.includeCompanions &&
        st.contract.companions?.length
      ) {
        st.includeCompanions = true
        if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
          st.includeCompanions = false
        }
      }
      if (!st.deliveryPlan?.suppressBehavior && st.contract.behaviorNotes?.length) {
        const ordered = st.contract.behaviorNotes
          .map((note, idx) => ({
            idx,
            note,
            tier: isAuthoredBehaviorIndex(st.contract, idx)
              ? 0
              : isHighSignalBehaviorLine(note)
                ? 1
                : 2,
          }))
          .filter((item) => item.tier <= 1 && !/^Full tables:/i.test(item.note))
          .sort((a, b) => a.tier - b.tier || a.idx - b.idx)
        for (const item of ordered) {
          if (st.includedBehaviorNotes.has(item.idx)) continue
          st.includedBehaviorNotes.add(item.idx)
          if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
            st.includedBehaviorNotes.delete(item.idx)
          }
        }
      }
      if (
        allowExamples &&
        !st.deliveryPlan?.suppressExample &&
        st.contract.example &&
        !st.includeExample
      ) {
        st.includeExample = true
        if (!fitsStateBudget(st, pkgCap)) {
          st.includeExample = false
        }
      }
    }

    // Layer 1A (Priority 3): Reserve EVERY explicitly requested symbol's requested members / signature
    // FIRST, round-robin across all packages BEFORE expanding secondary details.
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat) continue
        const slot = st.symbolSlots[symIdx]
        if (!slot || !slot.symbol.requested) continue
        if (slot.includeDecl || slot.includedMemberIndices.size > 0) continue
        const pkgCap = capFor(st)
        const hasMembers = Boolean(slot.symbol.selectedMembers?.length)
        if (!hasMembers && slot.symbol.sharedSelectedMembers?.length) {
          // All requested members on this symbol were deduplicated onto an earlier shared entry.
          continue
        }
        if (hasMembers) {
          if (allocateRequestedMembersFirst(st, slot, pkgCap)) continue
          slot.includeDecl = true
          if (fitsStateBudget(st, pkgCap)) continue
          slot.includeDecl = false
          if (tryIncludeCompactSymbol(st, slot, useCompactAllocation, pkgCap)) continue
          if (recordOmissions && !st.omittedSymbolsForBudget.includes(slot.symbol.name)) {
            st.omittedSymbolsForBudget.push(slot.symbol.name)
          }
          continue
        }
        slot.includeDecl = true
        if (fitsStateBudget(st, pkgCap)) continue
        slot.includeDecl = false
        if (tryIncludeCompactSymbol(st, slot, useCompactAllocation, pkgCap)) continue
        if (recordOmissions && !st.omittedSymbolsForBudget.includes(slot.symbol.name)) {
          st.omittedSymbolsForBudget.push(slot.symbol.name)
        }
      }
    }

    // Layer 1A-zero: When ALL explicitly requested symbols were missing (`contract.symbols.length === 0`),
    // immediately surface the ranked callable replacement declaration (and relevant exports index when
    // ambiguity remains) so the caller gets a callable answer without a second guesswork turn.
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat || st.contract.symbols.length > 0) continue
      const pkgCap = capFor(st)
      const hasRep = st.contract.diagnostics.some(
        (d) =>
          d.code === 'missing_symbol' && d.replacement && d.replacement.declarations.length > 0,
      )
      if (hasRep && !st.includeMissingReplacements) {
        st.includeMissingReplacements = true
        if (!fitsStateBudget(st, pkgCap)) {
          st.includeMissingReplacements = false
        }
      }
      const hasRel = st.contract.diagnostics.some(
        (d) => d.code === 'missing_symbol' && (d.relevantExports?.length ?? 0) > 0,
      )
      if (hasRel && !st.includeRelevantExports) {
        st.includeRelevantExports = true
        if (!fitsStateBudget(st, pkgCap)) {
          st.includeRelevantExports = false
        }
      }
    }

    // Layer 1A-ii (Priority 4): Reserve at least ONE verified missing-symbol/member candidate
    // (with its public subpath when cross-subpath, e.g. `./express: CreateArticleRouterOptions`).
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat) continue
      if (st.contract.symbols.length === 0 || st.missingSuggestionsLimit >= 1) continue
      const hasMissingWithSuggestions = st.contract.diagnostics.some(
        (d) =>
          (d.code === 'missing_symbol' || d.code === 'missing_member') &&
          (d.suggestions?.length ?? 0) > 0,
      )
      if (!hasMissingWithSuggestions) continue
      const pkgCap = capFor(st)
      st.missingSuggestionsLimit = 1
      if (!fitsStateBudget(st, pkgCap)) {
        st.missingSuggestionsLimit = 0
      }
    }

    // Layer 1B-i: Expand resolved props/shapes for ALL explicitly requested components, types,
    // and consts FIRST (round-robin across packages & symbols).
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        const slot = st.symbolSlots[symIdx]
        if (
          !slot ||
          !slot.symbol.requested ||
          slot.includeExpanded ||
          (!slot.includeDecl && slot.includedMemberIndices.size === 0)
        ) {
          continue
        }
        const preferExpandedFirst =
          Boolean(slot.symbol.expanded) &&
          (slot.symbol.kind === 'component' ||
            slot.symbol.kind === 'hook' ||
            slot.symbol.kind === 'type' ||
            slot.symbol.kind === 'const')
        if (!preferExpandedFirst) continue
        const pkgCap = capFor(st)
        slot.includeExpanded = true
        if (!fitsStateBudget(st, pkgCap)) slot.includeExpanded = false
      }
    }

    // Layer 1B-i-b: Surface resolved inherited public members (and compact own-member index when
    // an oversized interface declaration was compacted) right after requested signatures.
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        const slot = st.symbolSlots[symIdx]
        if (!slot || (!slot.includeDecl && slot.includedMemberIndices.size === 0)) continue
        if (slot.symbol.selectedMembers?.length) continue
        const pkgCap = capFor(st)
        const wantsInherited =
          Boolean(slot.symbol.inheritedGroups?.length) && !slot.includeInherited
        const wantsOwnIndex =
          Boolean(
            slot.symbol.ownMemberIndex &&
            slot.compactDecls &&
            (slot.symbol.inheritedGroups?.length ||
              (slot.symbol.ownMemberIndex.methods.length +
                slot.symbol.ownMemberIndex.properties.length >
                60 &&
                (pkgCap ?? st.entryCap ?? maxChars) >= 1_200)),
          ) && !slot.includeOwnIndex
        const maxInhTarget = pkgCap ?? st.entryCap ?? maxChars
        const canUpgradeInheritance =
          pkgCap === undefined &&
          (slot.includeInherited || slot.includeOwnIndex) &&
          slot.inheritanceBudget < maxInhTarget
        if (!wantsInherited && !wantsOwnIndex && !canUpgradeInheritance) continue
        if (canUpgradeInheritance) {
          const prevBudget = slot.inheritanceBudget
          for (const bud of [maxInhTarget, 4_000, 1_350, 1_220, 1_140]) {
            if (bud <= prevBudget) continue
            slot.inheritanceBudget = bud
            if (fitsStateBudget(st, pkgCap, maxChars, true)) break
            slot.inheritanceBudget = prevBudget
          }
          if (!wantsInherited && !wantsOwnIndex) continue
        }
        const exactAvail = Math.max(
          300,
          Math.min(maxInhTarget, maxInhTarget - renderAll(useCompactAllocation).length - 36),
        )
        const candidateBudgets = [
          ...new Set([exactAvail, 4_000, 2_400, 1_350, 1_220, 1_080, 920, 740, 560, 400, 280]),
        ].sort((a, b) => b - a)
        for (const bud of candidateBudgets) {
          slot.inheritanceBudget = bud
          if (wantsInherited) slot.includeInherited = true
          if (wantsOwnIndex) slot.includeOwnIndex = true
          if (fitsStateBudget(st, pkgCap)) break
          if (wantsInherited) slot.includeInherited = false
          if (wantsOwnIndex) slot.includeOwnIndex = false
        }
        if (wantsInherited && !slot.includeInherited) {
          for (const bud of candidateBudgets) {
            slot.inheritanceBudget = bud
            slot.includeInherited = true
            if (fitsStateBudget(st, pkgCap)) break
            slot.includeInherited = false
          }
        }
      }
    }

    // Layer 1B-ii-a: Reserve compact direct type aliases for included requested symbols FIRST.
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        const slot = st.symbolSlots[symIdx]
        if (
          !slot ||
          !slot.symbol.requested ||
          (!slot.includeDecl && slot.includedMemberIndices.size === 0)
        ) {
          continue
        }
        if (slot.includeInherited && isBatch && useFairFloor) continue
        const pkgCap = capFor(st)
        const directAliases = directDepth1IndicesForSymbol(st.contract, symIdx, slot.symbol).filter(
          (idx) =>
            !st.includedTypes.has(idx) && isCompactTypeAlias(st.contract.referencedTypes[idx]!),
        )
        for (const idx of directAliases) {
          st.includedTypes.add(idx)
          if (!fitsStateBudget(st, pkgCap)) {
            st.includedTypes.delete(idx)
          }
        }
      }
    }

    // Layer 1B-ii-b (Priority 3): Reserve EVERY directly referenced input/props shape (depth-1
    // non-plumbing types like `ProvisionUserProps`, `AuthorBioCardProps`, `CreateArticleRouterOptions`)
    // for explicitly requested symbols BEFORE optional examples or prose.
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        const slot = st.symbolSlots[symIdx]
        if (
          !slot ||
          !slot.symbol.requested ||
          (!slot.includeDecl && slot.includedMemberIndices.size === 0)
        ) {
          continue
        }
        if (slot.includeInherited && isBatch && useFairFloor && maxChars < 16_000) continue
        const pkgCap = capFor(st)
        const coveredParents = coveredInheritedParentNames(st)
        const hasExpanded = Boolean(slot.symbol.expanded) && !slot.includeExpanded
        const directRefs = directDepth1IndicesForSymbol(st.contract, symIdx, slot.symbol).filter(
          (idx) =>
            !st.includedTypes.has(idx) &&
            !coveredParents.has(st.contract.referencedTypes[idx]!.name),
        )
        for (const idx of directRefs) {
          st.includedTypes.add(idx)
          if (!fitsStateBudget(st, pkgCap)) {
            st.includedTypes.delete(idx)
            tryIncludeCompactRefType(st, idx, useCompactAllocation, pkgCap)
          }
        }
        if (hasExpanded) {
          slot.includeExpanded = true
          if (!fitsStateBudget(st, pkgCap)) slot.includeExpanded = false
        }
      }
    }

    // Layer 1B-ii-c: Reserve compact depth-2/3 direct type aliases, discriminants, and literal unions/enums
    // (e.g. `AccountFailureReason`, `IconName` -> `ComponentIconName`, `PublishedSummaryFailurePolicy`)
    // for requested symbols BEFORE long behavior notes, examples, or omission boilerplate.
    const curMaxRefCountL1 = Math.max(0, ...states.map((st) => st.contract.referencedTypes.length))
    for (let refIdx = 0; refIdx < curMaxRefCountL1; refIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat) continue
        if (!st.symbolSlots.some((slot) => slot.symbol.requested)) continue
        const refType = st.contract.referencedTypes[refIdx]
        if (
          !refType ||
          refType.depth < 2 ||
          st.includedTypes.has(refIdx) ||
          !isCompactTypeAlias(refType)
        ) {
          continue
        }
        const pkgCap = capFor(st)
        st.includedTypes.add(refIdx)
        if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
          st.includedTypes.delete(refIdx)
        }
      }
    }

    // Layer 1B-ii-d: Reserve companion wiring and ALL authored/consequential behavioral guarantees
    // for explicitly requested callable/factory/router/hook/adapter symbols using smooth
    // priority-based whole-fact selection (zero 12,000-char cliff). Under tight explicit budgets
    // where large depth-1 option interfaces consume the slice, compact oversized interfaces so
    // indispensable option shapes, companion wiring, and authored guarantees survive together.
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressCompanions) continue
      if (st.includeCompanions || !st.contract.companions?.length) continue
      const requestedSlots = st.symbolSlots.filter((slot) => slot.symbol.requested)
      if (requestedSlots.length === 0) continue
      const pkgCap = capFor(st)
      st.includeCompanions = true
      if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
        st.includeCompanions = false
      }
    }
    const maxBehavL1 = Math.max(0, ...states.map((st) => st.contract.behaviorNotes?.length ?? 0))
    for (let bIdx = 0; bIdx < maxBehavL1; bIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressBehavior) continue
        const requestedSlots = st.symbolSlots.filter((slot) => slot.symbol.requested)
        if (requestedSlots.length === 0) continue
        const isTypeOnlyReq = requestedSlots.every(
          (slot) =>
            slot.symbol.kind === 'interface' ||
            slot.symbol.kind === 'type' ||
            slot.symbol.kind === 'enum',
        )
        if (isTypeOnlyReq) continue
        const requestedNames = new Set(requestedSlots.map((slot) => slot.symbol.name))
        const note = st.contract.behaviorNotes?.[bIdx]
        if (!note || st.includedBehaviorNotes.has(bIdx) || /^Full tables:/i.test(note)) {
          continue
        }
        const isAuthored = isAuthoredBehaviorIndex(st.contract, bIdx)
        if (!isAuthored && !isHighSignalBehaviorLine(note, requestedNames)) {
          continue
        }
        const pkgCap = capFor(st)
        st.includedBehaviorNotes.add(bIdx)
        if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
          st.includedBehaviorNotes.delete(bIdx)
        }
      }
    }
    // If a targeted callable read has missing companions or authored guarantees because large
    // depth-1 interfaces filled a tight explicit budget (>= 1,000), compact oversized depth-1
    // interfaces so BOTH essential option fields AND companion/behavioral guarantees survive.
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat) continue
      const requestedSlots = st.symbolSlots.filter((slot) => slot.symbol.requested)
      if (requestedSlots.length === 0) continue
      const isTypeOnlyReq = requestedSlots.every(
        (slot) =>
          slot.symbol.kind === 'interface' ||
          slot.symbol.kind === 'type' ||
          slot.symbol.kind === 'enum',
      )
      if (isTypeOnlyReq) continue
      const pkgCap = capFor(st)
      const effectiveBudget = pkgCap ?? st.entryCap ?? maxChars
      if (effectiveBudget < 1_000) continue
      const requestedNames = new Set(requestedSlots.map((slot) => slot.symbol.name))
      const wantsCompanions =
        Boolean(st.contract.companions?.length) &&
        !st.includeCompanions &&
        !st.deliveryPlan?.suppressCompanions
      const missingAuthoredIndices =
        !st.deliveryPlan?.suppressBehavior && st.contract.behaviorNotes?.length
          ? st.contract.behaviorNotes
              .map((n, idx) => ({
                idx,
                len: n.length,
                authored: isAuthoredBehaviorIndex(st.contract, idx),
                high: isHighSignalBehaviorLine(n, requestedNames),
              }))
              .filter(
                (x) =>
                  !st.includedBehaviorNotes.has(x.idx) &&
                  !/^Full tables:/i.test(st.contract.behaviorNotes![x.idx]!) &&
                  (x.authored || x.high),
              )
              .sort((a, b) => (a.authored === b.authored ? a.idx - b.idx : a.authored ? -1 : 1))
              .map((x) => x.idx)
          : []
      if (!wantsCompanions && missingAuthoredIndices.length === 0) continue

      const compactOversizedRefsForReserve = (
        extraNeeded: number,
        allowDeferNonOptionRefs: boolean,
      ): {
        compacted: Array<{ refIdx: number; prev: string | undefined }>
        deferred: number[]
      } => {
        const compacted: Array<{ refIdx: number; prev: string | undefined }> = []
        const deferred: number[] = []
        const compactableRefs = [...st.includedTypes]
          .filter((idx) => {
            const ref = st.contract.referencedTypes[idx]!
            const curDecl = st.compactRefDecls.get(idx) ?? ref.declaration
            return ref.depth === 1 && !isCompactTypeAlias(ref) && curDecl.length >= 240
          })
          .sort((a, b) => {
            const lenA = (st.compactRefDecls.get(a) ?? st.contract.referencedTypes[a]!.declaration)
              .length
            const lenB = (st.compactRefDecls.get(b) ?? st.contract.referencedTypes[b]!.declaration)
              .length
            return lenB - lenA
          })
        for (const refIdx of compactableRefs.slice(0, 4)) {
          if (fitsStateBudget(st, pkgCap, maxChars, true)) break
          const ref = st.contract.referencedTypes[refIdx]!
          const prev = st.compactRefDecls.get(refIdx)
          const curDecl = prev ?? ref.declaration
          const targetRefBudget = Math.max(170, curDecl.length - (extraNeeded + 80))
          const compactDecl = summarizeObjectDeclarationCompact(curDecl, targetRefBudget)
          if (!compactDecl || compactDecl.length >= curDecl.length) continue
          st.compactRefDecls.set(refIdx, compactDecl)
          compacted.push({ refIdx, prev })
        }
        if (allowDeferNonOptionRefs && !fitsStateBudget(st, pkgCap, maxChars, true)) {
          const deferrableRefs = [...st.includedTypes]
            .filter((idx) => {
              const ref = st.contract.referencedTypes[idx]!
              if (ref.depth !== 1 || isCompactTypeAlias(ref)) return false
              if (/(?:Options|Input|Params|Config|Props|Auth)$/.test(ref.name)) return false
              return true
            })
            .sort((a, b) => {
              const lenA = (
                st.compactRefDecls.get(a) ?? st.contract.referencedTypes[a]!.declaration
              ).length
              const lenB = (
                st.compactRefDecls.get(b) ?? st.contract.referencedTypes[b]!.declaration
              ).length
              return lenB - lenA
            })
          for (const refIdx of deferrableRefs) {
            if (fitsStateBudget(st, pkgCap, maxChars, true)) break
            st.includedTypes.delete(refIdx)
            deferred.push(refIdx)
          }
        }
        return { compacted, deferred }
      }

      const revertReserveEdits = (edits: {
        compacted: Array<{ refIdx: number; prev: string | undefined }>
        deferred: number[]
      }): void => {
        for (const { refIdx, prev } of edits.compacted) {
          if (prev !== undefined) st.compactRefDecls.set(refIdx, prev)
          else st.compactRefDecls.delete(refIdx)
        }
        for (const refIdx of edits.deferred) {
          st.includedTypes.add(refIdx)
        }
      }

      if (wantsCompanions) {
        st.includeCompanions = true
        const compLen = formatCompanionsSection(st.contract.companions!, toolStyle).length
        const edits = compactOversizedRefsForReserve(compLen, true)
        if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
          st.includeCompanions = false
          revertReserveEdits(edits)
        }
      }
      for (const bIdx of missingAuthoredIndices) {
        if (st.includedBehaviorNotes.has(bIdx)) continue
        const chosenNote = st.contract.behaviorNotes![bIdx]!
        const isAuth = isAuthoredBehaviorIndex(st.contract, bIdx)
        st.includedBehaviorNotes.add(bIdx)
        const edits = compactOversizedRefsForReserve(
          chosenNote.length,
          isAuth && st.includedBehaviorNotes.size <= 2,
        )
        if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
          st.includedBehaviorNotes.delete(bIdx)
          revertReserveEdits(edits)
        }
      }
    }

    // Layer 1B-iii: For partial hits (some symbols resolved + some missed), attach ranked callable
    // replacement declarations right after resolved direct types (relevant-export listings run in
    // Layer 2b after depth-1 types so an export index never evicts direct input/return shapes).
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat || st.contract.symbols.length === 0) continue
      const pkgCap = capFor(st)
      const hasRep = st.contract.diagnostics.some(
        (d) =>
          d.code === 'missing_symbol' && d.replacement && d.replacement.declarations.length > 0,
      )
      if (hasRep && !st.includeMissingReplacements) {
        st.includeMissingReplacements = true
        if (!fitsStateBudget(st, pkgCap)) {
          st.includeMissingReplacements = false
        }
      }
    }
    // Guarantee primary behavioral guarantees survive on missing-symbol replacement views
    // (for example targeted subpath requests whose guessed symbol names were replaced).
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressBehavior) continue
      if (!st.isTargeted || st.contract.symbols.length > 0 || !st.contract.behaviorNotes?.length) {
        continue
      }
      const pkgCap = capFor(st)
      const effectiveBudget = pkgCap ?? st.entryCap ?? maxChars
      if (effectiveBudget < 1_000) continue
      const ordered = st.contract.behaviorNotes
        .map((note, idx) => ({
          idx,
          note,
          tier: isAuthoredBehaviorIndex(st.contract, idx)
            ? 0
            : isHighSignalBehaviorLine(note)
              ? 1
              : 2,
        }))
        .filter((item) => !/^Full tables:/i.test(item.note))
        .sort((a, b) => a.tier - b.tier || a.idx - b.idx)
      for (const item of ordered) {
        if (st.includedBehaviorNotes.has(item.idx)) continue
        st.includedBehaviorNotes.add(item.idx)
        if (!fitsStateBudget(st, pkgCap)) {
          st.includedBehaviorNotes.delete(item.idx)
        }
      }
    }

    // Layer 1C: Auto-selected symbols for bare requests (principal operations + direct required
    // input/output shapes + literal unions/enums + companion wiring + ALL authored behavioral
    // guarantees FIRST, then complete minimal example, then secondary exports/fixtures!).
    const isConsequentialBehaviorLine = (line: string): boolean =>
      /^(?:HTTP routes|Query params|HTTP statuses|HTTP error statuses|CSS tokens|DOM selectors):/i.test(
        line,
      ) ||
      (/^[A-Za-z][A-Za-z0-9 &/'()._-]{2,56}:\s+\S/.test(line) && !/^Full tables:/i.test(line)) ||
      (/\b40[0134]\b/.test(line) &&
        /\b(?:400|401|403|404|non-author|draft|private|forbidden|unauthenticated|unauthorized|access\s+policy|permission|visibility|oracle|allowedResourceTypes|unlisted|precedence)\b/i.test(
          line,
        ))

    const allocateAutoSymbolRange = (startIdx: number, endIdx: number): void => {
      for (let symIdx = startIdx; symIdx < Math.min(endIdx, curMaxSymCount); symIdx++) {
        for (const st of states) {
          if (st.deliveryPlan?.identicalRepeat) continue
          const slot = st.symbolSlots[symIdx]
          if (!slot || slot.symbol.requested) continue
          if (slot.includeDecl || slot.includedMemberIndices.size > 0) continue
          const pkgCap = capFor(st)
          const memberCount = slot.symbol.selectedMembers?.length ?? 0
          const hasMembers = memberCount > 0
          const hasExpanded = Boolean(slot.symbol.expanded)
          const directRefs = directDepth1IndicesForSymbol(st.contract, symIdx, slot.symbol).filter(
            (idx) => !st.includedTypes.has(idx),
          )
          // Required input/options/return shapes may also be exported as top-level type/interface/enum
          // entries later in `symbolSlots` (removed from `referencedTypes` to avoid duplication).
          // Pull those direct sibling type symbols alongside their callable in Priority 2 so secondary
          // helper functions never crowd out required input types of principal operations.
          const directTypeSlotIndices: number[] = []
          const declText = slot.symbol.declarations.join('\n')
          const directNameSet = new Set(slot.symbol.directReferencedTypes ?? [])
          for (let otherIdx = 0; otherIdx < st.symbolSlots.length; otherIdx++) {
            if (otherIdx === symIdx) continue
            const other = st.symbolSlots[otherIdx]!
            if (other.includeDecl || other.includedMemberIndices.size > 0) continue
            if (
              other.symbol.kind !== 'interface' &&
              other.symbol.kind !== 'type' &&
              other.symbol.kind !== 'enum'
            ) {
              continue
            }
            if (
              FRAMEWORK_PLUMBING_TYPE_NAMES.has(other.symbol.name) ||
              isSchemaInternalTypeName(other.symbol.name)
            ) {
              continue
            }
            if (
              directNameSet.has(other.symbol.name) ||
              new RegExp(`\\b${other.symbol.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(
                declText,
              )
            ) {
              directTypeSlotIndices.push(otherIdx)
            }
          }

          if (hasMembers) {
            if (allocateRequestedMembersFirst(st, slot, pkgCap)) {
              for (const idx of directTypeSlotIndices) {
                st.symbolSlots[idx]!.includeDecl = true
                if (!fitsStateBudget(st, pkgCap)) st.symbolSlots[idx]!.includeDecl = false
              }
              for (const idx of directRefs) {
                st.includedTypes.add(idx)
                if (!fitsStateBudget(st, pkgCap)) st.includedTypes.delete(idx)
              }
              continue
            }
          }

          // Try the ENTIRE indivisible usable contract unit together.
          slot.includeDecl = true
          slot.includedMemberIndices = new Set(Array.from({ length: memberCount }, (_, idx) => idx))
          slot.includeExpanded = hasExpanded
          for (const idx of directTypeSlotIndices) st.symbolSlots[idx]!.includeDecl = true
          for (const idx of directRefs) st.includedTypes.add(idx)

          if (fitsStateBudget(st, pkgCap)) continue

          // Revert and gracefully step down ONLY within this symbol before ever dropping it.
          slot.includeExpanded = false
          for (const idx of directTypeSlotIndices) st.symbolSlots[idx]!.includeDecl = false
          for (const idx of directRefs) st.includedTypes.delete(idx)

          const preferExpandedFirst =
            hasExpanded &&
            (slot.symbol.kind === 'component' ||
              slot.symbol.kind === 'type' ||
              slot.symbol.kind === 'const')

          if (preferExpandedFirst) {
            slot.includeExpanded = true
            if (!fitsStateBudget(st, pkgCap)) {
              slot.includeExpanded = false
            }
            for (const idx of directTypeSlotIndices) {
              st.symbolSlots[idx]!.includeDecl = true
              if (!fitsStateBudget(st, pkgCap)) st.symbolSlots[idx]!.includeDecl = false
            }
            for (const idx of directRefs) {
              st.includedTypes.add(idx)
              if (!fitsStateBudget(st, pkgCap)) st.includedTypes.delete(idx)
            }
          } else {
            for (const idx of directTypeSlotIndices) {
              st.symbolSlots[idx]!.includeDecl = true
              if (!fitsStateBudget(st, pkgCap)) st.symbolSlots[idx]!.includeDecl = false
            }
            for (const idx of directRefs) {
              st.includedTypes.add(idx)
              if (!fitsStateBudget(st, pkgCap)) st.includedTypes.delete(idx)
            }
            if (hasExpanded) {
              slot.includeExpanded = true
              if (!fitsStateBudget(st, pkgCap)) slot.includeExpanded = false
            }
          }

          if (fitsStateBudget(st, pkgCap)) continue

          for (const idx of directTypeSlotIndices) st.symbolSlots[idx]!.includeDecl = false
          for (const idx of directRefs) st.includedTypes.delete(idx)
          slot.includeExpanded = false
          if (hasMembers && allocateRequestedMembersFirst(st, slot, pkgCap)) continue
          slot.includedMemberIndices.clear()
          slot.includeDecl = true
          if (fitsStateBudget(st, pkgCap)) continue

          slot.includeDecl = false
          slot.includedMemberIndices.clear()
          if (tryIncludeCompactSymbol(st, slot, useCompactAllocation, pkgCap)) continue
          if (recordOmissions && !st.omittedSymbolsForBudget.includes(slot.symbol.name)) {
            st.omittedSymbolsForBudget.push(slot.symbol.name)
          }
        }
      }
    }

    // Wave 35 A2 strict packing priority for bare installed contracts:
    //   1. Exact import path + principal callable signatures (up to 2 primary callables)
    //   2. Required inputs, discriminated options, directly referenced literal unions/enums, and return shapes
    //   3. Consequential behavioral guarantees & failure behavior
    //   4. One complete runnable usage example
    //   5. Optional members & additional auto-selected exports
    const isCallableBareKind = (kind: ContractSymbol['kind']): boolean =>
      kind === 'function' || kind === 'hook' || kind === 'component' || kind === 'class'
    let primaryAutoEnd = Math.min(2, curMaxSymCount)
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat || st.isTargeted) continue
      let callablesSeen = 0
      for (let i = 0; i < Math.min(4, st.symbolSlots.length); i++) {
        if (isCallableBareKind(st.symbolSlots[i]!.symbol.kind)) {
          callablesSeen++
          if (callablesSeen <= 2) {
            primaryAutoEnd = Math.max(primaryAutoEnd, i + 1)
          }
        }
      }
    }
    allocateAutoSymbolRange(0, primaryAutoEnd)

    // Priority 2b: Reserve leaf literal unions / enums that are actually referenced by an
    // already-included symbol or referenced type (never unreferenced depth-2/3 unions) BEFORE
    // behavioral guarantees/examples so callers never guess invalid enum/icon literals.
    const isReferencedByIncluded = (st: PackageRenderState, typeName: string): boolean => {
      const re = new RegExp(`\\b${typeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
      for (const slot of st.symbolSlots) {
        if (!slot.includeDecl && slot.includedMemberIndices.size === 0) continue
        if (slot.symbol.directReferencedTypes?.includes(typeName)) return true
        if (slot.symbol.declarations.some((d) => re.test(d))) return true
        if (
          slot.includeExpanded &&
          slot.symbol.expanded &&
          re.test(slot.symbol.expanded.declaration)
        ) {
          return true
        }
      }
      for (const incIdx of st.includedTypes) {
        const incRef = st.contract.referencedTypes[incIdx]
        if (incRef && re.test(st.compactRefDecls.get(incIdx) ?? incRef.declaration)) return true
      }
      return false
    }
    for (let pass = 0; pass < 2; pass++) {
      let addedAny = false
      for (let refIdx = 0; refIdx < curMaxRefCountL1; refIdx++) {
        for (const st of states) {
          if (st.deliveryPlan?.identicalRepeat || st.isTargeted) continue
          const refType = st.contract.referencedTypes[refIdx]
          if (
            !refType ||
            st.includedTypes.has(refIdx) ||
            !isLiteralUnionOrEnumDeclaration(refType.declaration)
          ) {
            continue
          }
          if (refType.depth > 1 && !isReferencedByIncluded(st, refType.name)) continue
          const pkgCap = capFor(st)
          st.includedTypes.add(refIdx)
          if (fitsStateBudget(st, pkgCap)) {
            addedAny = true
          } else {
            st.includedTypes.delete(refIdx)
          }
        }
      }
      if (!addedAny) break
    }

    // Priority 3: Reserve entry-specific companion wiring AND ALL authored behavioral guarantees
    // using smooth priority-based whole-fact selection (zero 12,000-char cliff) BEFORE verbose
    // referenced types, examples, and secondary exports/fixtures consume budget.
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat || st.isTargeted) continue
      const pkgCap = capFor(st)
      const effectiveBudget = pkgCap ?? st.entryCap ?? maxChars
      if (effectiveBudget < 900) continue

      const primarySlot = st.symbolSlots[0]
      const primaryDirectSet = new Set(
        primarySlot ? directDepth1IndicesForSymbol(st.contract, 0, primarySlot.symbol) : [],
      )
      const shedNonPrimaryOrCompactRef = (
        neededChars: number,
      ): {
        removedRefs: number[]
        compacted: Array<{ refIdx: number; prev: string | undefined }>
      } => {
        const removedRefs: number[] = []
        const compacted: Array<{ refIdx: number; prev: string | undefined }> = []
        const removableRefs = [...st.includedTypes]
          .filter((idx) => {
            const ref = st.contract.referencedTypes[idx]!
            return !isLiteralUnionOrEnumDeclaration(ref.declaration) && !isCompactTypeAlias(ref)
          })
          .sort((a, b) => {
            const aPrimary = primaryDirectSet.has(a) ? 1 : 0
            const bPrimary = primaryDirectSet.has(b) ? 1 : 0
            if (aPrimary !== bPrimary) return aPrimary - bPrimary
            return (
              st.contract.referencedTypes[b]!.declaration.length -
              st.contract.referencedTypes[a]!.declaration.length
            )
          })
        // First try compacting oversized non-alias referenced types lightly before shedding any.
        for (const refIdx of removableRefs.slice(0, 3)) {
          if (fitsStateBudget(st, pkgCap, maxChars, true)) break
          const ref = st.contract.referencedTypes[refIdx]!
          const prev = st.compactRefDecls.get(refIdx)
          const curDecl = prev ?? ref.declaration
          if (curDecl.length < 480) continue
          const compactDecl = summarizeObjectDeclarationCompact(
            curDecl,
            Math.max(260, curDecl.length - (neededChars + 120)),
          )
          if (!compactDecl || compactDecl.length >= curDecl.length) continue
          st.compactRefDecls.set(refIdx, compactDecl)
          compacted.push({ refIdx, prev })
        }
        // If still over budget, shed non-primary referenced types (keeping at least 2 primary types).
        for (const refIdx of removableRefs) {
          if (fitsStateBudget(st, pkgCap, maxChars, true)) break
          if (st.includedTypes.size <= 2) break
          st.includedTypes.delete(refIdx)
          removedRefs.push(refIdx)
        }
        return { removedRefs, compacted }
      }
      const restoreRefs = (undo: {
        removedRefs: number[]
        compacted: Array<{ refIdx: number; prev: string | undefined }>
      }): void => {
        for (const refIdx of undo.removedRefs) st.includedTypes.add(refIdx)
        for (const { refIdx, prev } of undo.compacted) {
          if (prev !== undefined) st.compactRefDecls.set(refIdx, prev)
          else st.compactRefDecls.delete(refIdx)
        }
      }

      // 3a: Entry-specific companion wiring & install status.
      if (
        !st.deliveryPlan?.suppressCompanions &&
        !st.includeCompanions &&
        st.contract.companions?.length
      ) {
        st.includeCompanions = true
        if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
          const compLen = formatCompanionsSection(st.contract.companions, toolStyle).length
          const undo = shedNonPrimaryOrCompactRef(compLen)
          if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
            st.includeCompanions = false
            restoreRefs(undo)
          }
        }
      }

      // 3b: ALL authored behavioral guarantees & consequential failure/cache/wiring contracts.
      if (st.deliveryPlan?.suppressBehavior || !st.contract.behaviorNotes?.length) continue
      const orderedBehavior = st.contract.behaviorNotes
        .map((note, idx) => ({
          idx,
          note,
          authored: isAuthoredBehaviorIndex(st.contract, idx),
          priority: isAuthoredBehaviorIndex(st.contract, idx)
            ? 0
            : isConsequentialBehaviorLine(note)
              ? 1
              : isHighSignalBehaviorLine(note)
                ? 2
                : 3,
        }))
        .filter((item) => !/^Full tables:/i.test(item.note))
        .sort((a, b) => a.priority - b.priority || a.idx - b.idx)
      if (orderedBehavior.length === 0) continue

      for (const item of orderedBehavior) {
        if (st.includedBehaviorNotes.has(item.idx)) continue
        // Only pull Tier 0/1/2 (authored + consequential + high-signal) ahead of the runnable example;
        // Tier 3 general prose waits until after Priority 4 (example).
        if (item.priority > 2 && st.includedBehaviorNotes.size >= 2) continue
        st.includedBehaviorNotes.add(item.idx)
        if (fitsStateBudget(st, pkgCap, maxChars, true)) continue
        if (item.authored || st.includedBehaviorNotes.size === 1) {
          const undo = shedNonPrimaryOrCompactRef(item.note.length + 3)
          if (fitsStateBudget(st, pkgCap, maxChars, true)) continue
          st.includedBehaviorNotes.delete(item.idx)
          restoreRefs(undo)
        } else {
          st.includedBehaviorNotes.delete(item.idx)
        }
      }
    }

    // Priority 4: Reserve ONE complete minimal runnable usage example for bare installed contracts
    // right after Priorities 1-3 (import + principal signatures, required inputs/options/returns,
    // consequential behavioral guarantees & failure behavior), BEFORE secondary exports.
    // Measure with compact explicit omission footers (same as Priority 3) so verbose continuation
    // prose never evicts the runnable example in favor of secondary helper exports.
    if (allowExamples) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressExample) continue
        if (!st.contract.example || st.includeExample || st.isTargeted) continue
        const pkgCap = capFor(st)
        st.includeExample = true
        if (fitsStateBudget(st, pkgCap, maxChars, true)) continue

        // When a bare package's runnable Quick Start is compact (<= 1,100 chars) and secondary
        // auto-pulled types/callables filled the slice, shed non-primary referenced types (keeping
        // primary signatures, literal unions/enums, and behavioral guarantees) so first-read bare
        // batches still deliver a runnable usage example.
        const effectiveBudget = pkgCap ?? st.entryCap ?? maxChars
        const exampleLen = st.contract.example.code.trimEnd().length
        if (effectiveBudget >= 1_400 && exampleLen <= 1_100) {
          const primarySlot = st.symbolSlots[0]
          const primaryDirectSet = new Set(
            primarySlot ? directDepth1IndicesForSymbol(st.contract, 0, primarySlot.symbol) : [],
          )
          const removedRefs: number[] = []
          const removableRefs = [...st.includedTypes]
            .filter((idx) => {
              const ref = st.contract.referencedTypes[idx]!
              return !isLiteralUnionOrEnumDeclaration(ref.declaration) && !isCompactTypeAlias(ref)
            })
            .sort((a, b) => {
              const aPrimary = primaryDirectSet.has(a) ? 1 : 0
              const bPrimary = primaryDirectSet.has(b) ? 1 : 0
              if (aPrimary !== bPrimary) return aPrimary - bPrimary
              return (
                st.contract.referencedTypes[b]!.declaration.length -
                st.contract.referencedTypes[a]!.declaration.length
              )
            })
          for (const refIdx of removableRefs) {
            if (fitsStateBudget(st, pkgCap, maxChars, true)) break
            if (st.includedTypes.size <= 1) break
            st.includedTypes.delete(refIdx)
            removedRefs.push(refIdx)
          }
          if (fitsStateBudget(st, pkgCap, maxChars, true)) continue
          for (const refIdx of removedRefs) st.includedTypes.add(refIdx)
        }
        st.includeExample = false
      }
    }

    // Priority 5: Remaining auto-selected operations & optional members.
    allocateAutoSymbolRange(primaryAutoEnd, curMaxSymCount)
  }

  const allocateLayer2 = (useFairFloor: boolean, recordOmissions = true): void => {
    const capFor = (st: PackageRenderState): number | undefined =>
      useFairFloor ? computeFairPkgFloorFor(st) : undefined
    const curMaxSymCount = Math.max(0, ...states.map((st) => st.symbolSlots.length))
    // Layer 2a: Remaining expanded shapes & depth-1 referenced types not yet included (round-robin)
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat) continue
        const slot = st.symbolSlots[symIdx]
        if (!slot || !slot.includeDecl || slot.includeExpanded || !slot.symbol.expanded) continue
        const pkgCap = capFor(st)
        slot.includeExpanded = true
        if (!fitsStateBudget(st, pkgCap)) slot.includeExpanded = false
      }
    }

    const curMaxRefCount = Math.max(0, ...states.map((st) => st.contract.referencedTypes.length))
    for (let refIdx = 0; refIdx < curMaxRefCount; refIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat) continue
        const prevCompact = st.compactRefDecls.get(refIdx)
        if (prevCompact === undefined || !st.includedTypes.has(refIdx)) continue
        const pkgCap = capFor(st)
        st.compactRefDecls.delete(refIdx)
        if (!fitsStateBudget(st, pkgCap)) {
          st.compactRefDecls.set(refIdx, prevCompact)
        }
      }
    }
    for (let refIdx = 0; refIdx < curMaxRefCount; refIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat) continue
        const refType = st.contract.referencedTypes[refIdx]
        if (
          !refType ||
          refType.depth !== 1 ||
          isFrameworkPlumbingRef(refType) ||
          st.includedTypes.has(refIdx) ||
          coveredInheritedParentNames(st).has(refType.name)
        ) {
          continue
        }
        const pkgCap = capFor(st)
        st.includedTypes.add(refIdx)
        if (!fitsStateBudget(st, pkgCap)) {
          st.includedTypes.delete(refIdx)
          const alreadyExpandedAsComponentProps = st.symbolSlots.some(
            (slot) => slot.includeExpanded && refType.name === `${slot.symbol.name}Props`,
          )
          if (
            !tryIncludeCompactRefType(st, refIdx, useCompactAllocation, pkgCap) &&
            recordOmissions &&
            !alreadyExpandedAsComponentProps &&
            !st.omittedTypesForBudget.includes(refType.name)
          ) {
            st.omittedTypesForBudget.push(refType.name)
          }
        }
      }
    }

    // Layer 2b: Optional expansion of missing-symbol/member suggestions (1 -> up to 3) and
    // relevant export listings on partial hits (after depth-1 referenced types are allocated).
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat) continue
      if (st.contract.symbols.length === 0) continue
      const pkgCap = capFor(st)
      if (st.missingSuggestionsLimit < 3) {
        const hasMissingWithSuggestions = st.contract.diagnostics.some(
          (d) =>
            (d.code === 'missing_symbol' || d.code === 'missing_member') &&
            (d.suggestions?.length ?? 0) > 0,
        )
        if (hasMissingWithSuggestions) {
          const prevLimit = st.missingSuggestionsLimit
          st.missingSuggestionsLimit = 3
          if (!fitsStateBudget(st, pkgCap)) {
            st.missingSuggestionsLimit = prevLimit
          }
        }
      }
      const hasRel = st.contract.diagnostics.some(
        (d) => d.code === 'missing_symbol' && (d.relevantExports?.length ?? 0) > 0,
      )
      if (hasRel && !st.includeRelevantExports) {
        st.includeRelevantExports = true
        if (!fitsStateBudget(st, pkgCap)) {
          st.includeRelevantExports = false
        }
      }
    }

    // Layer 2c: Compact depth-2/3 type aliases and leaf literal unions/enums.
    for (let refIdx = 0; refIdx < curMaxRefCount; refIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat) continue
        const refType = st.contract.referencedTypes[refIdx]
        if (
          !refType ||
          refType.depth < 2 ||
          st.includedTypes.has(refIdx) ||
          !isCompactTypeAlias(refType)
        ) {
          continue
        }
        const pkgCap = capFor(st)
        st.includedTypes.add(refIdx)
        if (!fitsStateBudget(st, pkgCap)) {
          st.includedTypes.delete(refIdx)
          const alreadyExpandedAsComponentProps = st.symbolSlots.some(
            (slot) => slot.includeExpanded && refType.name === `${slot.symbol.name}Props`,
          )
          if (
            !tryIncludeCompactRefType(st, refIdx, useCompactAllocation, pkgCap) &&
            recordOmissions &&
            !alreadyExpandedAsComponentProps &&
            !st.omittedTypesForBudget.includes(refType.name)
          ) {
            st.omittedTypesForBudget.push(refType.name)
          }
        }
      }
    }

    // Layer 2d-i: High-signal installed behavioral guarantees (suppressed when already retained in context).
    const curMaxBehaviorLines = Math.max(
      0,
      ...states.map((st) => st.contract.behaviorNotes?.length ?? 0),
    )
    for (let bIdx = 0; bIdx < curMaxBehaviorLines; bIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressBehavior) continue
        const requestedNames = new Set(
          st.symbolSlots.filter((slot) => slot.symbol.requested).map((slot) => slot.symbol.name),
        )
        const note = st.contract.behaviorNotes?.[bIdx]
        if (
          !note ||
          st.includedBehaviorNotes.has(bIdx) ||
          !isHighSignalBehaviorLine(note, requestedNames)
        ) {
          continue
        }
        const pkgCap = capFor(st)
        st.includedBehaviorNotes.add(bIdx)
        if (!fitsStateBudget(st, pkgCap, maxChars, true)) {
          st.includedBehaviorNotes.delete(bIdx)
        }
      }
    }

    // Layer 2e (Priority 6): Complete minimal Quick Start example for bare requests that didn't
    // fit earlier (omitted on targeted reads unless explicitly requested via section, and suppressed
    // when already retained in caller context).
    if (allowExamples) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressExample) continue
        if (!st.contract.example || st.includeExample) continue
        // Omit unrelated examples on targeted symbol/member reads.
        if (st.isTargeted) continue
        const pkgCap = capFor(st)
        st.includeExample = true
        if (!fitsStateBudget(st, pkgCap)) {
          st.includeExample = false
          if (recordOmissions) {
            st.showExamplePointer = true
            if (!fitsStateBudget(st, pkgCap)) {
              st.showExamplePointer = false
            }
          }
        }
      }
    }
  }

  const allocateGeneralBehaviorProse = (): void => {
    // Layer 2d-ii: Remaining general runtime behavior prose runs ONLY AFTER every package
    // has had fair-floor + water-fill opportunity for its runnable Quick Start example,
    // stays bounded to each package's natural compact `optionalCap` (so a large `max_chars`
    // never forces filler expansion), and is omitted on targeted type-only/retained reads.
    const curMaxBehaviorLines = Math.max(
      0,
      ...states.map((st) => st.contract.behaviorNotes?.length ?? 0),
    )
    for (let bIdx = 0; bIdx < curMaxBehaviorLines; bIdx++) {
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressBehavior) continue
        if (
          st.isTargeted &&
          st.contract.symbols.length > 0 &&
          st.contract.symbols.every(
            (s) => s.kind === 'interface' || s.kind === 'type' || s.kind === 'enum',
          )
        ) {
          continue
        }
        const note = st.contract.behaviorNotes?.[bIdx]
        if (!note || st.includedBehaviorNotes.has(bIdx)) continue
        // On targeted callable reads that already surfaced symbol-specific or high-signal
        // behavioral guarantees, skip notes scoped to a different non-requested package export
        // (e.g. `useProfileForm` notes when `useListRoute` was requested), while keeping
        // package-wide structured Behavioral Guarantees.
        if (st.isTargeted && st.includedBehaviorNotes.size > 0) {
          const requestedNames = new Set(
            st.symbolSlots.filter((slot) => slot.symbol.requested).map((slot) => slot.symbol.name),
          )
          const lowNote = note.toLowerCase()
          const mentionsRequested = [...requestedNames].some(
            (rn) => rn.length >= 4 && lowNote.includes(rn.toLowerCase()),
          )
          if (!mentionsRequested && !isHighSignalBehaviorLine(note, requestedNames)) {
            const otherExports = new Set<string>([
              ...st.contract.omittedExports,
              ...st.contract.symbols.filter((s) => !s.requested).map((s) => s.name),
            ])
            for (const req of requestedNames) otherExports.delete(req)
            const prefixMatch = note.match(/^([A-Za-z_$][A-Za-z0-9_$]*)\s*:/)
            if (prefixMatch && otherExports.has(prefixMatch[1]!)) continue
            let mentionsOther = false
            for (const other of otherExports) {
              if (
                other.length >= 5 &&
                new RegExp(`\\b${other.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(note)
              ) {
                mentionsOther = true
                break
              }
            }
            if (mentionsOther) continue
          }
        }
        st.includedBehaviorNotes.add(bIdx)
        if (!fitsStateBudget(st, st.optionalCap, lowPriorityBatchBudget)) {
          st.includedBehaviorNotes.delete(bIdx)
        }
      }
    }
  }

  const runFairAndWaterFillAllocation = (): void => {
    if (states.length > 1) {
      // Phase 1: Weighted order-independent fair floor across EVERY package.
      allocateLayer1(true, false)
      // Phase 2: Redistribute unused space across packages for remaining required declarations/types.
      allocateLayer1(false, true)
      // Phase 3: Weighted fair floor for Layer 2 (depth-1 types + high-signal notes + runnable examples).
      allocateLayer2(true, false)
      // Phase 4: Water-fill remaining global budget across Layer 2 (including runnable examples).
      allocateLayer2(false, true)
      // Phase 5: General runtime behavior prose strictly after runnable examples across all packages.
      allocateGeneralBehaviorProse()
    } else {
      allocateLayer1(false, true)
      allocateLayer2(false, true)
      allocateGeneralBehaviorProse()
    }
  }

  runFairAndWaterFillAllocation()
  // Only pop trailing packages to recover declaration space when an earlier kept package actually
  // has unsuppressed renderable declaration slots AND zero unsuppressed declarations managed to fit.
  // Never drop trailing missing-export suggestions, package redirects, or repeat backreferences.
  while (
    states.length > 1 &&
    states.some(hasUnsuppressedDeclSlot) &&
    !states.some(hasAnyRenderedDecl) &&
    states.slice(0, -1).some(hasUnsuppressedDeclSlot)
  ) {
    const removed = states.pop()!
    omittedPackageRequiredMin.set(removed.contract.importPath, removed.requiredFloor)
    omittedPackagesForBudget.unshift(removed.contract.importPath)
    for (const st of states) {
      st.omittedSymbolsForBudget.length = 0
      st.omittedTypesForBudget.length = 0
      st.includedTypes.clear()
      st.compactRefDecls.clear()
      st.includeCompanions = false
      st.includedBehaviorNotes.clear()
      st.missingSuggestionsLimit = 0
      for (const slot of st.symbolSlots) {
        slot.includeDecl = false
        slot.compactDecls = undefined
        slot.includedMemberIndices.clear()
        slot.compactMembers = false
        slot.dropMemberDocs = false
        slot.includeExpanded = false
        slot.includeInherited = false
        slot.includeOwnIndex = false
        slot.includeNotes = false
      }
    }
    runFairAndWaterFillAllocation()
  }

  const maxSymCount = Math.max(0, ...states.map((st) => st.symbolSlots.length))
  const maxRefCount = Math.max(0, ...states.map((st) => st.contract.referencedTypes.length))

  // Layer 3b: Remaining nested domain referenced types (depth >= 2, round-robin across packages).
  // Bounded to each package's natural compact ceiling (`st.optionalCap`) so large `max_chars`
  // permits required detail without forcing expansion of unrelated transitive type graphs.
  for (let refIdx = 0; refIdx < maxRefCount; refIdx++) {
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat) continue
      const refType = st.contract.referencedTypes[refIdx]
      if (
        !refType ||
        refType.depth < 2 ||
        isFrameworkPlumbingRef(refType) ||
        st.includedTypes.has(refIdx)
      ) {
        continue
      }
      st.includedTypes.add(refIdx)
      if (!fitsStateBudget(st, st.optionalCap, optionalNestedBatchBudget)) {
        st.includedTypes.delete(refIdx)
        if (
          !tryIncludeCompactRefType(st, refIdx, useCompactAllocation, st.optionalCap) &&
          !st.omittedTypesForBudget.includes(refType.name)
        ) {
          st.omittedTypesForBudget.push(refType.name)
        }
      }
    }
  }

  // Layer 3c: Concise per-symbol JSDoc notes (bounded to `st.optionalCap` / `lowPriorityBatchBudget`;
  // never padded just because `max_chars` is large).
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      if (st.deliveryPlan?.identicalRepeat) continue
      const slot = st.symbolSlots[symIdx]
      if (!slot || !slot.includeDecl || !slot.symbol.notes?.length) continue
      slot.includeNotes = true
      if (!fitsStateBudget(st, st.optionalCap, lowPriorityBatchBudget)) {
        slot.includeNotes = false
      }
    }
  }

  // Layer 3d: Never auto-expand universal HTTP/router framework plumbing types
  // (`MoleculeRequest`, `MoleculeResponse`, `Router`, etc.) into `Referenced types:` just
  // because `max_chars` has spare room. Callers who want those shapes can target them via `symbols`.

  // Layer 3e: Compact README topic index for bare contract views only (omitted on targeted reads,
  // tight compact-header budgets, and suppressed when already delivered in retained context).
  for (const st of states) {
    if (
      st.deliveryPlan?.identicalRepeat ||
      st.deliveryPlan?.suppressTopics ||
      st.isTargeted ||
      st.useCompactHeader
    ) {
      continue
    }
    if (!st.contract.topics?.length) continue
    st.includeTopics = true
    if (!fitsStateBudget(st, st.optionalCap, lowPriorityBatchBudget)) {
      st.includeTopics = false
    }
  }

  // Layer 5a: Enforce explicit per-entry `entryCap` ceilings strictly AFTER omission footers
  // are known so an inner-capped entry never overflows its requested `max_chars` ceiling.
  // Shed in reverse priority order: Topics -> plumbing -> depth-2+ non-alias -> JSDoc notes ->
  // general behavior prose -> example -> high-signal behavior -> depth-1 types (compact aliases last).
  for (const st of states) {
    if (st.entryCap === undefined) continue
    const cap = st.entryCap
    const lenOf = (): number =>
      renderOnePackage(st, toolStyle, useCompactAllocation, isBatch).text.length
    if (lenOf() <= cap) continue
    if (st.includeTopics) st.includeTopics = false
    if (lenOf() <= cap) continue
    if (st.includeRelevantExports && st.contract.symbols.length > 0) {
      st.includeRelevantExports = false
    }
    if (lenOf() <= cap) continue
    for (const idx of [...st.includedTypes]
      .filter((i) => isFrameworkPlumbingRef(st.contract.referencedTypes[i]!))
      .sort((a, b) => b - a)) {
      st.includedTypes.delete(idx)
      st.compactRefDecls.delete(idx)
      const victimName = st.contract.referencedTypes[idx]!.name
      if (!st.omittedTypesForBudget.includes(victimName)) st.omittedTypesForBudget.push(victimName)
      if (lenOf() <= cap) break
    }
    if (lenOf() <= cap) continue
    for (const idx of [...st.includedTypes]
      .filter((i) => {
        const ref = st.contract.referencedTypes[i]!
        return ref.depth >= 2 && !isCompactTypeAlias(ref)
      })
      .sort((a, b) => b - a)) {
      st.includedTypes.delete(idx)
      st.compactRefDecls.delete(idx)
      const victimName = st.contract.referencedTypes[idx]!.name
      if (!st.omittedTypesForBudget.includes(victimName)) st.omittedTypesForBudget.push(victimName)
      if (lenOf() <= cap) break
    }
    if (lenOf() <= cap) continue
    for (const slot of st.symbolSlots) {
      if (slot.includeNotes) {
        slot.includeNotes = false
        if (lenOf() <= cap) break
      }
    }
    if (lenOf() <= cap) continue
    for (const idx of [...st.includedBehaviorNotes]
      .filter(
        (i) =>
          !isAuthoredBehaviorIndex(st.contract, i) &&
          !isHighSignalBehaviorLine(st.contract.behaviorNotes?.[i] ?? ''),
      )
      .sort((a, b) => b - a)) {
      if (!st.isTargeted && cap >= 900 && st.includedBehaviorNotes.size <= 1) break
      st.includedBehaviorNotes.delete(idx)
      if (lenOf() <= cap) break
    }
    if (lenOf() <= cap) continue
    if (st.showExamplePointer) st.showExamplePointer = false
    if (lenOf() <= cap) continue
    if (st.includeExample) {
      st.includeExample = false
      st.showExamplePointer = true
      if (lenOf() > cap) st.showExamplePointer = false
    }
    if (lenOf() <= cap) continue
    for (const idx of [...st.includedBehaviorNotes]
      .filter((i) => !isAuthoredBehaviorIndex(st.contract, i))
      .sort((a, b) => b - a)) {
      if (!st.isTargeted && cap >= 900 && st.includedBehaviorNotes.size <= 1) break
      st.includedBehaviorNotes.delete(idx)
      if (lenOf() <= cap) break
    }
    if (lenOf() <= cap) continue
    if (st.missingSuggestionsLimit > 1) st.missingSuggestionsLimit = 1
    if (lenOf() <= cap) continue
    // Shed remaining non-alias referenced types before compact direct type aliases.
    for (const dropAliases of [false, true]) {
      for (const idx of [...st.includedTypes]
        .filter((i) => isCompactTypeAlias(st.contract.referencedTypes[i]!) === dropAliases)
        .sort((a, b) => b - a)) {
        st.includedTypes.delete(idx)
        st.compactRefDecls.delete(idx)
        const victimName = st.contract.referencedTypes[idx]!.name
        if (!st.omittedTypesForBudget.includes(victimName)) {
          st.omittedTypesForBudget.push(victimName)
        }
        if (lenOf() <= cap) break
      }
      if (lenOf() <= cap) break
    }
    if (lenOf() <= cap) continue
    for (const idx of [...st.includedBehaviorNotes].sort((a, b) => b - a)) {
      if (!st.isTargeted && cap >= 900 && st.includedBehaviorNotes.size <= 1) break
      st.includedBehaviorNotes.delete(idx)
      if (lenOf() <= cap) break
    }
    if (lenOf() <= cap) continue
    if (st.includeCompanions) st.includeCompanions = false
    if (lenOf() <= cap) continue
    st.useCompactHeader = true
    if (lenOf() <= cap) continue
    st.suppressNonCriticalFooters = true
    if (lenOf() <= cap) continue
    for (let s = st.symbolSlots.length - 1; s >= 0 && lenOf() > cap; s--) {
      const slot = st.symbolSlots[s]!
      if (slot.includeExpanded) {
        slot.includeExpanded = false
        if (lenOf() <= cap) break
      }
      if (slot.includeOwnIndex) {
        slot.includeOwnIndex = false
        if (lenOf() <= cap) break
      }
      if (slot.includeInherited) {
        slot.includeInherited = false
        if (lenOf() <= cap) break
      }
      if (!slot.symbol.requested && (slot.includeDecl || slot.includedMemberIndices.size > 0)) {
        slot.includeDecl = false
        slot.compactDecls = undefined
        slot.includedMemberIndices.clear()
        if (!st.omittedSymbolsForBudget.includes(slot.symbol.name)) {
          st.omittedSymbolsForBudget.push(slot.symbol.name)
        }
      }
    }
  }

  const recordDeliveryForResult = (
    res: DetailedContractBatchResult,
    clamped = false,
  ): DetailedContractBatchResult => {
    // Commit ONLY actually delivered declarations to an external batch ledger once the final
    // snapshot is locked in (speculative budget probes never pollute the caller's ledger).
    if (options.batchLedger && !clamped) {
      for (let i = 0; i < states.length; i++) {
        const st = states[i]!
        if (!res.entries[i] || st.deliveryPlan?.identicalRepeat) continue
        const c = st.contract
        for (const slot of st.symbolSlots) {
          if (
            slot.includeDecl &&
            !slot.compactDecls &&
            (slot.symbol.kind === 'interface' ||
              slot.symbol.kind === 'type' ||
              slot.symbol.kind === 'enum')
          ) {
            const ownerPkg = slot.symbol.definedInPackage ?? c.packageName
            const ownerSub =
              slot.symbol.ownerSubpath ?? (slot.symbol.definedInPackage ? '.' : c.subpath)
            const ownerVer = slot.symbol.definedInPackage ? undefined : c.version
            const ownerDigest =
              slot.symbol.sourceDigest ??
              (slot.symbol.definedInPackage ? undefined : c.contentDigest)
            for (const decl of slot.symbol.declarations) {
              options.batchLedger.record(
                {
                  ownerPackage: ownerPkg,
                  subpath: ownerSub,
                  ...(ownerVer ? { version: ownerVer } : {}),
                  ...(ownerDigest ? { sourceDigest: ownerDigest } : {}),
                  name: slot.symbol.name,
                  declaration: decl,
                },
                c.importPath,
              )
            }
          }
        }
        for (const idx of st.includedTypes) {
          if (st.compactRefDecls.has(idx)) continue
          const ref = c.referencedTypes[idx]
          if (!ref || ref.importOnly) continue
          const refSub = ref.subpath ?? (ref.packageName === c.packageName ? c.subpath : '.')
          const refVer = ref.version ?? (ref.packageName === c.packageName ? c.version : undefined)
          options.batchLedger.record(
            {
              ownerPackage: ref.packageName,
              subpath: refSub,
              ...(refVer ? { version: refVer } : {}),
              ...(ref.sourceDigest ? { sourceDigest: ref.sourceDigest } : {}),
              name: ref.name,
              declaration: ref.declaration,
            },
            c.importPath,
          )
        }
      }
    }
    if (!deliveryCfg) return res
    const staged: PendingContractDelivery[] = []
    for (let i = 0; i < states.length; i++) {
      const st = states[i]!
      const entry = res.entries[i]
      if (!entry || st.deliveryPlan?.identicalRepeat) continue
      const origIdx = contracts.indexOf(st.contract)
      const sel = origIdx >= 0 ? selectorsByContract[origIdx] : undefined
      const emittedSymbols = st.symbolSlots
        .filter(
          (slot) => slot.includeDecl && !slot.compactDecls && slot.symbol.declarations.length > 0,
        )
        .map((slot) => ({
          name: slot.symbol.name,
          declaration: slot.symbol.declarations.join('\n'),
        }))
      const emittedTypes = [...st.includedTypes]
        .filter(
          (idx) => !st.compactRefDecls.has(idx) && !st.contract.referencedTypes[idx]?.importOnly,
        )
        .map((idx) => {
          const ref = st.contract.referencedTypes[idx]!
          const refSub =
            ref.subpath ?? (ref.packageName === st.contract.packageName ? st.contract.subpath : '.')
          const refVer =
            ref.version ??
            (ref.packageName === st.contract.packageName ? st.contract.version : undefined)
          return {
            name: ref.name,
            packageName: ref.packageName,
            subpath: refSub,
            ...(refVer ? { version: refVer } : {}),
            ...(ref.sourceDigest ? { sourceDigest: ref.sourceDigest } : {}),
            declaration: ref.declaration,
          }
        })
      const emittedWiring =
        !st.useCompactHeader && !st.deliveryPlan?.suppressWiring && Boolean(st.contract.wiring)
      const emittedCompanionsDigest =
        st.includeCompanions && st.contract.companions?.length
          ? contractCompanionsDigest(st.contract.companions)
          : undefined
      const emittedBehaviorDigest =
        st.includedBehaviorNotes.size > 0 &&
        st.contract.behaviorNotes &&
        st.includedBehaviorNotes.size === st.contract.behaviorNotes.length
          ? contractBehaviorDigest(st.contract.behaviorNotes)
          : undefined
      const emittedExampleDigest =
        st.includeExample && st.contract.example
          ? contractExampleDigest(st.contract.example)
          : undefined
      const omittedGuaranteesCount = entry.omittedGuaranteesCount ?? 0
      const omittedCompanionsCount = entry.omittedCompanionsCount ?? 0
      const omittedTypesCount = entry.omittedTypes.length + st.compactRefDecls.size
      const compactedSymCount = st.symbolSlots.filter(
        (slot) => slot.compactDecls !== undefined,
      ).length
      const omittedSymbolsCount = entry.omittedSymbols.length + compactedSymCount
      const omittedReplacement =
        st.contract.diagnostics.some(
          (d) =>
            d.code === 'missing_symbol' && d.replacement && d.replacement.declarations.length > 0,
        ) && !st.includeMissingReplacements
      const omittedBareExample =
        !st.isTargeted &&
        allowExamples &&
        !st.deliveryPlan?.suppressExample &&
        Boolean(st.contract.example) &&
        !st.includeExample
      const isComplete =
        !clamped &&
        !entry.truncated &&
        entry.status === 'ok' &&
        omittedGuaranteesCount === 0 &&
        omittedCompanionsCount === 0 &&
        omittedTypesCount === 0 &&
        omittedSymbolsCount === 0 &&
        !omittedReplacement &&
        !omittedBareExample
      staged.push({
        contract: st.contract,
        selectors: sel,
        context: deliveryCfg.context,
        delivered: {
          complete: isComplete,
          ...(clamped || entry.truncated ? { truncated: true } : {}),
          ...(omittedGuaranteesCount > 0 ? { omittedGuaranteesCount } : {}),
          ...(omittedTypesCount > 0 ? { omittedTypesCount } : {}),
          ...(omittedSymbolsCount > 0 ? { omittedSymbolsCount } : {}),
          ...(omittedCompanionsCount > 0 ? { omittedCompanionsCount } : {}),
          emittedWiring,
          ...(emittedCompanionsDigest ? { emittedCompanionsDigest } : {}),
          ...(emittedBehaviorDigest ? { emittedBehaviorDigest } : {}),
          ...(emittedExampleDigest ? { emittedExampleDigest } : {}),
          emittedTopics: st.includeTopics,
          emittedSymbols,
          emittedTypes,
        },
      })
    }
    if (deliveryCfg.stageOnly) {
      if (deliveryCfg.stagedOut) deliveryCfg.stagedOut.push(...staged)
      return { ...res, pendingDeliveries: staged }
    }
    commitStagedDeliveries(deliveryCfg.tracker, staged)
    return res
  }

  // Layer 5: Finalize with explicit footers against the real `maxChars` ceiling.
  // Try full footers first; if tight, gracefully shed optional layers, then switch to compact
  // explicit omission footers so omission markers are NEVER dropped and declarations are NEVER sliced.
  const finalResult = ((): DetailedContractBatchResult => {
    let compactMode = false
    let snapshot = buildRenderSnapshot(false)
    let out = snapshot.fullText
    if (out.length <= maxChars) return snapshot

    if (useCompactAllocation) {
      const compactSnap = buildRenderSnapshot(true)
      if (compactSnap.fullText.length <= maxChars) return compactSnap
      compactMode = true
      snapshot = compactSnap
      out = compactSnap.fullText
    }

    const reRender = (): string => {
      snapshot = buildRenderSnapshot(compactMode)
      out = snapshot.fullText
      return out
    }

    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (states[i]!.includeTopics) {
        states[i]!.includeTopics = false
        reRender()
      }
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (states[i]!.includeRelevantExports && states[i]!.contract.symbols.length > 0) {
        states[i]!.includeRelevantExports = false
        reRender()
      }
    }
    // Shed deprioritized framework plumbing types FIRST so they never evict examples, domain types, or symbols.
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      const plumbingIndices = [...states[i]!.includedTypes]
        .filter((idx) => isFrameworkPlumbingRef(states[i]!.contract.referencedTypes[idx]!))
        .sort((a, b) => b - a)
      for (const idx of plumbingIndices) {
        states[i]!.includedTypes.delete(idx)
        const victimName = states[i]!.contract.referencedTypes[idx]!.name
        if (!states[i]!.omittedTypesForBudget.includes(victimName)) {
          states[i]!.omittedTypesForBudget.push(victimName)
        }
        reRender()
        if (out.length <= maxChars) break
      }
    }
    // Shed unrelated depth >= 2 non-alias nested object types BEFORE runnable Quick Start examples.
    while (out.length > maxChars) {
      let bestState: PackageRenderState | null = null
      let bestCount = 0
      let bestVictim = -1
      for (const st of states) {
        const candidates = [...st.includedTypes]
          .filter((idx) => {
            const ref = st.contract.referencedTypes[idx]!
            return ref.depth >= 2 && !isCompactTypeAlias(ref)
          })
          .sort((a, b) => b - a)
        if (candidates.length === 0) continue
        if (
          candidates.length > bestCount ||
          (candidates.length === bestCount &&
            bestState !== null &&
            st.contract.referencedTypes[candidates[0]!]!.declaration.length >
              bestState.contract.referencedTypes[bestVictim]!.declaration.length)
        ) {
          bestState = st
          bestCount = candidates.length
          bestVictim = candidates[0]!
        }
      }
      if (!bestState || bestVictim < 0) break
      bestState.includedTypes.delete(bestVictim)
      bestState.compactRefDecls.delete(bestVictim)
      const victimName = bestState.contract.referencedTypes[bestVictim]!.name
      if (!bestState.omittedTypesForBudget.includes(victimName)) {
        bestState.omittedTypesForBudget.push(victimName)
      }
      reRender()
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      for (const slot of states[i]!.symbolSlots) {
        if (slot.includeNotes) {
          slot.includeNotes = false
          reRender()
          if (out.length <= maxChars) break
        }
      }
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (states[i]!.showExamplePointer) {
        states[i]!.showExamplePointer = false
        reRender()
      }
    }
    // Switch to compact explicit omission/depth footers BEFORE shedding ANY behavioral
    // guarantees, runnable Quick Starts, or direct input/output types so verbose omission/depth
    // boilerplate NEVER crowds out essential contract facts.
    if (out.length > maxChars && !compactMode) {
      compactMode = true
      reRender()
      if (out.length <= maxChars) return snapshot
    }
    // Shed excess general runtime behavior prose BEFORE runnable Quick Start examples,
    // while keeping at least 1 primary behavioral guarantee protected on bare packages when budget >= 900/pkg.
    const perPkgAvg = maxChars / Math.max(1, states.length)
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      const st = states[i]!
      const requestedNames = new Set(
        st.symbolSlots.filter((slot) => slot.symbol.requested).map((slot) => slot.symbol.name),
      )
      const protectOne = !st.isTargeted && perPkgAvg >= 900
      const bIndices = [...st.includedBehaviorNotes]
        .filter(
          (idx) =>
            !isAuthoredBehaviorIndex(st.contract, idx) &&
            !isHighSignalBehaviorLine(st.contract.behaviorNotes?.[idx] ?? '', requestedNames),
        )
        .sort((a, b) => b - a)
      for (const idx of bIndices) {
        if (protectOne && st.includedBehaviorNotes.size <= 1) break
        st.includedBehaviorNotes.delete(idx)
        reRender()
        if (out.length <= maxChars) break
      }
    }
    // When a multi-package batch carries runnable Quick Start examples, shed ONLY secondary
    // optional depth-1 types (not directly required by primary callables 0..1, or on an inherited
    // interface that already carries its inherited summary) BEFORE dropping a runnable example.
    // Direct input/options/return shapes of primary callables (Priority 2) remain protected ahead of examples (Priority 4).
    const hasBatchExamplesToProtect = isBatch && states.some((st) => st.includeExample)
    while (hasBatchExamplesToProtect && out.length > maxChars) {
      let bestState: PackageRenderState | null = null
      let bestExcess = 0
      let bestVictim = -1
      for (const st of states) {
        const hasInhSummary = st.symbolSlots.some((s) => s.includeInherited)
        const primaryDirect = new Set<number>()
        for (let sIdx = 0; sIdx < Math.min(2, st.symbolSlots.length); sIdx++) {
          const sl = st.symbolSlots[sIdx]!
          if (sl.includeDecl || sl.includedMemberIndices.size > 0) {
            for (const rIdx of directDepth1IndicesForSymbol(st.contract, sIdx, sl.symbol)) {
              primaryDirect.add(rIdx)
            }
          }
        }
        const candidates = [...st.includedTypes]
          .filter((idx) => {
            const ref = st.contract.referencedTypes[idx]!
            if (ref.depth !== 1) return false
            if (hasInhSummary) return true
            return !primaryDirect.has(idx) && !isCompactTypeAlias(ref)
          })
          .sort((a, b) => b - a)
        const excess = candidates.length
        if (excess <= 0) continue
        if (excess > bestExcess) {
          bestState = st
          bestExcess = excess
          bestVictim = candidates[0]!
        }
      }
      if (!bestState || bestVictim < 0) break
      bestState.includedTypes.delete(bestVictim)
      bestState.compactRefDecls.delete(bestVictim)
      const victimName = bestState.contract.referencedTypes[bestVictim]!.name
      if (!bestState.omittedTypesForBudget.includes(victimName)) {
        bestState.omittedTypesForBudget.push(victimName)
      }
      reRender()
    }
    // Before shedding complete runnable Quick Start examples in a multi-package batch, switch to
    // compact explicit footers so verbose footer prose never evicts a runnable example while still
    // preserving every omitted requested symbol, missing export, and depth-truncation marker.
    if (hasBatchExamplesToProtect && out.length > maxChars && !compactMode) {
      compactMode = true
      reRender()
    }
    // Wave 35 A2: Shed Priority 5 secondary auto-selected exports (unrequested symbols beyond
    // principal callables that are not referenced as input/return types by an earlier included
    // symbol) BEFORE ever dropping a Priority 4 bare runnable usage example.
    if (out.length > maxChars && states.some((st) => st.includeExample && !st.isTargeted)) {
      const isTypeReferencedByEarlierSymbol = (
        st: PackageRenderState,
        candidateIdx: number,
        candidateName: string,
      ): boolean => {
        const re = new RegExp(`\\b${candidateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)
        for (let s = 0; s < candidateIdx; s++) {
          const earlier = st.symbolSlots[s]!
          if (!earlier.includeDecl && earlier.includedMemberIndices.size === 0) continue
          if (earlier.symbol.directReferencedTypes?.includes(candidateName)) return true
          if (earlier.symbol.declarations.some((d) => re.test(d))) return true
        }
        return false
      }
      for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
        const st = states[i]!
        if (!st.includeExample || st.isTargeted) continue
        // Preserve up to 2 primary callables (indices 0..primaryKeepEnd-1).
        let callablesKept = 0
        let primaryKeepEnd = Math.min(2, st.symbolSlots.length)
        for (let s = 0; s < Math.min(4, st.symbolSlots.length); s++) {
          const k = st.symbolSlots[s]!.symbol.kind
          if (k === 'function' || k === 'hook' || k === 'component' || k === 'class') {
            callablesKept++
            if (callablesKept <= 2) primaryKeepEnd = Math.max(primaryKeepEnd, s + 1)
          }
        }
        for (let s = st.symbolSlots.length - 1; s >= primaryKeepEnd && out.length > maxChars; s--) {
          const slot = st.symbolSlots[s]!
          if (slot.symbol.requested) continue
          if (!slot.includeDecl && slot.includedMemberIndices.size === 0) continue
          if (
            (slot.symbol.kind === 'interface' ||
              slot.symbol.kind === 'type' ||
              slot.symbol.kind === 'enum') &&
            isTypeReferencedByEarlierSymbol(st, s, slot.symbol.name)
          ) {
            continue
          }
          slot.includeDecl = false
          slot.compactDecls = undefined
          slot.includedMemberIndices.clear()
          slot.includeExpanded = false
          if (!st.omittedSymbolsForBudget.includes(slot.symbol.name)) {
            st.omittedSymbolsForBudget.push(slot.symbol.name)
          }
          reRender()
        }
      }
    }
    // Shed optional examples fairly (targeted optional examples first, bare Quick Starts last,
    // choosing the largest over-share package first so shedding is order-independent).
    for (const dropBareExamples of [false, true]) {
      while (out.length > maxChars) {
        const candidates = states
          .filter((st) => {
            if (!st.includeExample) return false
            const isBare = !st.symbolSlots.some((slot) => slot.symbol.requested)
            return isBare === dropBareExamples
          })
          .sort(
            (a, b) =>
              renderOnePackage(b, toolStyle, compactMode, isBatch).text.length -
              renderOnePackage(a, toolStyle, compactMode, isBatch).text.length,
          )
        if (candidates.length === 0) break
        const victim = candidates[0]!
        victim.includeExample = false
        victim.showExamplePointer = true
        reRender()
        if (out.length > maxChars) {
          victim.showExamplePointer = false
          reRender()
        }
      }
    }
    // If shedding freed surplus budget, restore omitted-example continuation pointers, refill
    // any behavioral guarantees that fit cleanly, and upgrade compacted inheritance summaries.
    if (out.length <= maxChars) {
      for (const st of states) {
        if (!st.isTargeted && !st.includeExample && !st.showExamplePointer && st.contract.example) {
          st.showExamplePointer = true
          reRender()
          if (out.length > maxChars) {
            st.showExamplePointer = false
            reRender()
          }
        }
      }
      for (const st of states) {
        if (st.deliveryPlan?.identicalRepeat || st.deliveryPlan?.suppressBehavior) continue
        if (!st.contract.behaviorNotes?.length) continue
        const isTypeOnlyTargeted =
          st.isTargeted &&
          st.contract.symbols.length > 0 &&
          st.contract.symbols.every(
            (s) => s.kind === 'interface' || s.kind === 'type' || s.kind === 'enum',
          )
        if (isTypeOnlyTargeted) continue
        const stripInlineLineComments = (decl: string): string =>
          decl.replace(/;\s*\/\/[^\n]*$/gm, ';')
        // On explicit tight budgets, ensure structured HTTP summary lines (`HTTP routes:`,
        // `Query params:`) are not crowded out solely by verbose inline option comments on a
        // referenced interface.
        const missingStructuredIndices = st.contract.behaviorNotes
          .map((n, idx) => ({ n, idx }))
          .filter(
            ({ n, idx }) =>
              !st.includedBehaviorNotes.has(idx) && /^(?:HTTP routes|Query params):/i.test(n),
          )
          .map(({ idx }) => idx)
        if (missingStructuredIndices.length > 0) {
          for (const bIdx of missingStructuredIndices) {
            st.includedBehaviorNotes.add(bIdx)
            reRender()
            if (out.length <= maxChars) continue
            const strippedRefs: number[] = []
            for (const refIdx of [...st.includedTypes]) {
              if (st.compactRefDecls.has(refIdx)) continue
              const ref = st.contract.referencedTypes[refIdx]!
              const stripped = stripInlineLineComments(ref.declaration)
              if (stripped.length < ref.declaration.length) {
                st.compactRefDecls.set(refIdx, stripped)
                strippedRefs.push(refIdx)
                reRender()
                if (out.length <= maxChars) break
              }
            }
            if (out.length > maxChars) {
              st.includedBehaviorNotes.delete(bIdx)
              for (const refIdx of strippedRefs) st.compactRefDecls.delete(refIdx)
              reRender()
            }
          }
        }
        for (let bIdx = 0; bIdx < st.contract.behaviorNotes.length; bIdx++) {
          if (st.includedBehaviorNotes.has(bIdx)) continue
          st.includedBehaviorNotes.add(bIdx)
          reRender()
          const overEntry =
            st.entryCap !== undefined &&
            renderOnePackage(st, toolStyle, compactMode, isBatch).text.length > st.entryCap
          if (out.length > maxChars || overEntry) {
            st.includedBehaviorNotes.delete(bIdx)
            reRender()
          }
        }
      }
      for (const st of states) {
        for (const slot of st.symbolSlots) {
          if ((slot.includeInherited || slot.includeOwnIndex) && slot.inheritanceBudget < 1_220) {
            const prev = slot.inheritanceBudget
            slot.inheritanceBudget = 1_220
            reRender()
            if (out.length > maxChars) {
              slot.inheritanceBudget = prev
              reRender()
            }
          }
        }
      }
    }
    // Shed non-authored behavior notes before authored guarantees, protecting authored behavioral
    // guarantees and companion wiring until secondary exports, examples, and verbose types are shed.
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      const st = states[i]!
      const isTypeOnlyTargeted =
        st.isTargeted &&
        st.contract.symbols.length > 0 &&
        st.contract.symbols.every(
          (s) => s.kind === 'interface' || s.kind === 'type' || s.kind === 'enum',
        )
      const protectOne =
        (!st.isTargeted && perPkgAvg >= 900) ||
        (st.isTargeted && !isTypeOnlyTargeted && perPkgAvg >= 1_200)
      const nonAuthoredIndices = [...st.includedBehaviorNotes]
        .filter((idx) => !isAuthoredBehaviorIndex(st.contract, idx))
        .sort((a, b) => b - a)
      for (const idx of nonAuthoredIndices) {
        if (protectOne && st.includedBehaviorNotes.size <= 1) break
        st.includedBehaviorNotes.delete(idx)
        reRender()
        if (out.length <= maxChars) break
      }
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (states[i]!.missingSuggestionsLimit > 1) {
        states[i]!.missingSuggestionsLimit = 1
        reRender()
      }
    }
    for (const dropAliases of [false, true]) {
      for (const minDepth of [2, 1]) {
        while (out.length > maxChars) {
          // Drop fairly from the package holding the MOST included referenced types at >= minDepth
          // (tie-breaking by largest declaration) so a package with only 1 critical depth-1 type
          // like `RenderMarginNotesOptions` or `DateFormatOptions` is never starved, keeping compact
          // direct type aliases until last.
          let bestState: PackageRenderState | null = null
          let bestCount = 0
          let bestVictim = -1
          for (const st of states) {
            const candidates = [...st.includedTypes]
              .filter((idx) => {
                const ref = st.contract.referencedTypes[idx]!
                return ref.depth >= minDepth && isCompactTypeAlias(ref) === dropAliases
              })
              .sort((a, b) => b - a)
            if (candidates.length === 0) continue
            if (
              candidates.length > bestCount ||
              (candidates.length === bestCount &&
                bestState !== null &&
                st.contract.referencedTypes[candidates[0]!]!.declaration.length >
                  bestState.contract.referencedTypes[bestVictim]!.declaration.length)
            ) {
              bestState = st
              bestCount = candidates.length
              bestVictim = candidates[0]!
            }
          }
          if (!bestState || bestVictim < 0) break
          if (
            minDepth === 1 &&
            !dropAliases &&
            tryIncludeCompactRefType(bestState, bestVictim, compactMode)
          ) {
            reRender()
            if (out.length <= maxChars) break
            continue
          }
          bestState.includedTypes.delete(bestVictim)
          bestState.compactRefDecls.delete(bestVictim)
          const victimName = bestState.contract.referencedTypes[bestVictim]!.name
          if (!bestState.omittedTypesForBudget.includes(victimName)) {
            bestState.omittedTypesForBudget.push(victimName)
          }
          reRender()
        }
      }
    }
    if (out.length <= maxChars) return snapshot

    // Switch to compact explicit footers and compact headers BEFORE dropping any expanded/symbol.
    if (!compactMode) {
      compactMode = true
      reRender()
      if (out.length <= maxChars) return snapshot
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (!states[i]!.useCompactHeader) {
        states[i]!.useCompactHeader = true
        reRender()
      }
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (!states[i]!.suppressNonCriticalFooters) {
        states[i]!.suppressNonCriticalFooters = true
        reRender()
      }
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (states[i]!.missingSuggestionsLimit > 0) {
        states[i]!.missingSuggestionsLimit = 0
        reRender()
      }
      if (out.length > maxChars && states[i]!.includeRelevantExports) {
        states[i]!.includeRelevantExports = false
        reRender()
      }
      if (
        out.length > maxChars &&
        states[i]!.includeMissingReplacements &&
        states[i]!.contract.symbols.length > 0
      ) {
        states[i]!.includeMissingReplacements = false
        reRender()
      }
    }
    if (out.length <= maxChars) return snapshot

    // Shed expanded shapes, then own-index / inherited summaries, then auto-selected symbols, then explicitly requested symbols whole
    // (dropping parent declarations before shedding individual requested members; NEVER slicing mid-declaration).
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      for (let s = states[i]!.symbolSlots.length - 1; s >= 0 && out.length > maxChars; s--) {
        const slot = states[i]!.symbolSlots[s]!
        if (slot.includeExpanded) {
          slot.includeExpanded = false
          reRender()
        }
        if (out.length > maxChars && slot.includeOwnIndex) {
          slot.includeOwnIndex = false
          reRender()
        }
        if (out.length > maxChars && slot.includeInherited) {
          slot.includeInherited = false
          reRender()
        }
      }
    }
    for (const dropRequested of [false, true]) {
      if (dropRequested && states.length > 1 && out.length > maxChars) {
        // Before shedding explicitly requested declarations/members from kept packages in a tight
        // multi-package batch (e.g. 500 chars), drop trailing packages cleanly so earlier packages
        // retain real declarations/members instead of emitting empty headers.
        while (states.length > 1 && out.length > maxChars) {
          const removed = states.pop()!
          omittedPackageRequiredMin.set(removed.contract.importPath, removed.requiredFloor)
          omittedPackagesForBudget.unshift(removed.contract.importPath)
          reRender()
        }
        if (out.length <= maxChars) return snapshot
      }
      for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
        for (let s = states[i]!.symbolSlots.length - 1; s >= 0 && out.length > maxChars; s--) {
          const slot = states[i]!.symbolSlots[s]!
          if (Boolean(slot.symbol.requested) !== dropRequested) continue
          if (slot.includeDecl && slot.includedMemberIndices.size > 0) {
            // Drop parent declaration before shedding explicitly selected members.
            slot.includeDecl = false
            reRender()
            if (out.length <= maxChars) break
          }
          if (
            slot.includedMemberIndices.size > 0 &&
            !slot.compactMembers &&
            out.length > maxChars
          ) {
            slot.compactMembers = true
            reRender()
            if (out.length <= maxChars) break
          }
          if (
            slot.includedMemberIndices.size > 0 &&
            !slot.dropMemberDocs &&
            out.length > maxChars
          ) {
            slot.dropMemberDocs = true
            reRender()
            if (out.length <= maxChars) break
          }
          const sortedDesc = [...slot.includedMemberIndices].sort((a, b) => b - a)
          for (const memIdx of sortedDesc) {
            if (out.length <= maxChars) break
            slot.includedMemberIndices.delete(memIdx)
            reRender()
          }
          if (out.length <= maxChars) break
          if (slot.includeDecl || slot.includedMemberIndices.size > 0) {
            if (
              dropRequested &&
              slot.includeDecl &&
              tryIncludeCompactSymbol(states[i]!, slot, compactMode)
            ) {
              reRender()
              if (out.length <= maxChars) break
            }
            if (
              !dropRequested &&
              states.length > 1 &&
              i === 0 &&
              states[0]!.symbolSlots.filter(
                (sl) => sl.includeDecl || sl.includedMemberIndices.size > 0,
              ).length <= 1
            ) {
              while (states.length > 1 && out.length > maxChars) {
                const removed = states.pop()!
                recordOmittedPackage(removed)
                reRender()
              }
              if (out.length <= maxChars) return snapshot
            }
            slot.includeDecl = false
            slot.compactDecls = undefined
            slot.includedMemberIndices.clear()
            if (!states[i]!.omittedSymbolsForBudget.includes(slot.symbol.name)) {
              states[i]!.omittedSymbolsForBudget.push(slot.symbol.name)
            }
            reRender()
          } else if (
            slot.symbol.selectedMembers?.length &&
            !states[i]!.omittedSymbolsForBudget.includes(slot.symbol.name)
          ) {
            states[i]!.omittedSymbolsForBudget.push(slot.symbol.name)
            reRender()
          }
        }
      }
    }
    if (out.length <= maxChars) return snapshot

    // Final safety fallback under extreme micro-budgets: shed authored behavioral guarantees
    // and companion wiring only after secondary symbols, optional types, and examples are shed.
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      const bIndices = [...states[i]!.includedBehaviorNotes].sort((a, b) => b - a)
      for (const idx of bIndices) {
        states[i]!.includedBehaviorNotes.delete(idx)
        reRender()
        if (out.length <= maxChars) break
      }
    }
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      if (states[i]!.includeCompanions) {
        states[i]!.includeCompanions = false
        reRender()
      }
    }
    if (out.length <= maxChars) return snapshot

    // Hard aggregate budget guarantee: if multiple package headers + omission notes STILL exceed
    // `maxChars` (e.g. a 500-char multi-package batch), drop trailing packages cleanly and emit ONE
    // aggregate omission line reserving its exact space upfront so output NEVER exceeds `maxChars`.
    if (states.length > 1) {
      while (states.length > 1) {
        const removed = states.pop()!
        recordOmittedPackage(removed)
        const candidateWithCont = buildRenderSnapshot(false)
        if (candidateWithCont.fullText.length <= maxChars) return candidateWithCont
        const candidate = buildRenderSnapshot(true)
        if (candidate.fullText.length <= maxChars) return candidate
      }
      const pkgOmit = omittedPackagesLine()
      const firstOnly = renderOnePackage(states[0]!, toolStyle, true, true).text
      let clampedText: string
      let clampedEntry: string
      if (pkgOmit) {
        const availForFirst = maxChars - pkgOmit.length - 2
        if (availForFirst >= 60) {
          clampedEntry = clampTextToBudget(firstOnly, availForFirst)
          clampedText = `${clampedEntry}\n\n${pkgOmit}`
        } else {
          clampedEntry = clampTextToBudget(firstOnly, maxChars)
          clampedText = clampTextToBudget(`${firstOnly}\n\n${pkgOmit}`, maxChars)
        }
      } else {
        clampedEntry = clampTextToBudget(firstOnly, maxChars)
        clampedText = clampedEntry
      }
      return {
        entries: [buildEntryDetail(states[0]!, clampedEntry)],
        omittedPackages: [...omittedPackagesForBudget],
        trailingLines: pkgOmit ? [pkgOmit] : [],
        fullText: clampedText,
      }
    }

    const finalClamped = clampTextToBudget(out, maxChars)
    return {
      entries: states.length === 1 ? [buildEntryDetail(states[0]!, finalClamped)] : [],
      omittedPackages: [...omittedPackagesForBudget],
      trailingLines: [],
      fullText: finalClamped,
    }
  })()
  const finalWasClamped = finalResult.fullText.includes(`...(budget ${maxChars} chars)`)
  return recordDeliveryForResult(finalResult, finalWasClamped)
}

/**
 * Render one or more resolved {@link PackageContract}s within a SINGLE unified budget.
 */
export function renderPackageContractsBatch(
  contracts: readonly PackageContract[],
  options: RenderContractOptions = {},
): string {
  return renderPackageContractsBatchDetailed(contracts, options).fullText
}

/** One entry in a canonical joint batch (pure contract, contract + doc supplement, types view, or doc-only). */
export type JointBatchDocItem =
  | {
      kind: 'contract'
      contract: PackageContract
      /** Optional Wave 29d target allowance for order-independent fair floor allocation. */
      allowance?: number
      /** Optional explicit per-entry character ceiling within the aggregate batch budget. */
      maxChars?: number
      /** Optional accompanying README section/search text rendered beneath this contract. */
      docSupplement?: {
        estimatedChars?: number
        renderToBudget: (budget: number) => string
      }
    }
  | {
      kind: 'types'
      short: string
      /** Optional Wave 32 target allowance for order-independent fair floor allocation. */
      allowance?: number
      /** Optional explicit per-entry character ceiling within the aggregate batch budget. */
      maxChars?: number
      estimatedChars?: number
      /** True when the most recent render still had deferred declarations or referenced types. */
      hasRemaining?: () => boolean
      /** Re-render complete comment-stripped TypeScript declarations cleanly to `budget` without mid-block slicing. */
      renderToBudget: (budget: number, batchLedger?: BatchDeclarationLedger) => string
    }
  | {
      kind: 'doc'
      short: string
      heading?: string
      /** Optional Wave 29d target allowance for order-independent fair floor allocation. */
      allowance?: number
      /** Optional explicit per-entry character ceiling within the aggregate batch budget. */
      maxChars?: number
      estimatedChars?: number
      renderToBudget: (budget: number) => string
    }

/**
 * Canonical joint batch renderer shared by CLI (`mlcl docs`), stdio MCP (`read_package_doc`),
 * and hosted/IDE consumers. Handles single, pure-contract batch, contract+section/search,
 * `view: "types"`, and mixed batches with ONE priority-ordered allocation policy:
 * - Pure contract batches delegate directly to {@link renderPackageContractsBatch}.
 * - Mixed batches reserve a fair minimum floor for EVERY independent selector (order-independent)
 *   so no single heavy contract can starve a sibling search, section, symbol, or types request;
 *   allocate all contract items jointly through the same priority allocator (sharing cross-package
 *   type deduplication), redistribute unused surplus to truncated items, emit ONE consolidated
 *   continuation footer, and strictly obey `maxChars` without slicing declarations or fenced examples.
 */
export function renderJointDocBatch(
  items: readonly JointBatchDocItem[],
  options: RenderContractOptions = {},
): string {
  if (items.length === 0) return ''
  const isPureContracts = items.every(
    (item): item is Extract<JointBatchDocItem, { kind: 'contract' }> =>
      item.kind === 'contract' && !item.docSupplement,
  )
  if (isPureContracts) {
    const entryMaxChars = items.some((item) => item.maxChars !== undefined)
      ? items.map((item) => item.maxChars)
      : options.entryMaxChars
    const itemAllowances = items.some((item) => item.allowance !== undefined)
      ? items.map((item) => item.allowance)
      : options.itemAllowances
    return renderPackageContractsBatch(
      items.map((item) => item.contract),
      {
        ...options,
        ...(entryMaxChars ? { entryMaxChars } : {}),
        ...(itemAllowances ? { itemAllowances } : {}),
      },
    )
  }

  const itemWeights = items.map(
    (item, idx) =>
      item.allowance ??
      options.itemAllowances?.[idx] ??
      (item.kind === 'contract'
        ? defaultContractAllowance(item.contract)
        : item.kind === 'types'
          ? DOC_ALLOWANCE_TYPES_VIEW
          : DOC_ALLOWANCE_BARE_PROSPECTIVE),
  )
  const defaultBudget = DOC_TRANSPORT_MAX_CHARS
  const hardCeiling = DOC_TRANSPORT_MAX_CHARS
  const maxChars = Math.min(hardCeiling, Math.max(200, options.maxChars ?? defaultBudget))
  const toolStyle = options.toolStyle ?? 'mcp'
  const sepReserve = Math.max(0, items.length - 1) * SEP.length

  const docHeaderOf = (item: Extract<JointBatchDocItem, { kind: 'doc' }>): string =>
    item.heading
      ? `${item.heading}\n\n`
      : item.short.startsWith('@')
        ? `## ${item.short}\n\n`
        : `## @molecule/${item.short}\n\n`

  const itemLabelOf = (item: JointBatchDocItem): string =>
    item.kind === 'contract'
      ? item.contract.importPath
      : item.short.startsWith('@')
        ? item.short
        : `@molecule/${item.short}`

  const totalWeight = itemWeights.reduce((sum, w) => sum + Math.max(1, w), 0)
  const availForSlots = Math.max(200, maxChars - sepReserve - 96)
  // Reserve a fair minimum floor for EVERY independent selector in multi-entry batches so no
  // single heavy contract or types entry can starve a sibling search, section, or symbol lookup.
  const minFairPerSelector =
    items.length >= 2
      ? Math.min(
          maxChars > DOC_BATCH_SOFT_MAX_CHARS ? 2_000 : 1_600,
          Math.floor((availForSlots / items.length) * 0.55),
        )
      : 0
  const baseFloorSum = items.reduce(
    (sum, item) => sum + Math.min(item.maxChars ?? availForSlots, minFairPerSelector),
    0,
  )
  const surplusForWeights = Math.max(0, availForSlots - baseFloorSum)
  const fairSlotFor = (idx: number): number => {
    const item = items[idx]!
    const myBase = Math.min(item.maxChars ?? availForSlots, minFairPerSelector)
    const weightedExtra = Math.floor(
      (surplusForWeights * Math.max(1, itemWeights[idx]!)) / totalWeight,
    )
    return Math.max(160, myBase + weightedExtra)
  }

  // Pass 1: Render compact guaranteed fair floors for doc-only items, `view: "types"` items,
  // and contract docSupplements so exact unused characters flow immediately into the joint
  // contract budget (and back into expandable siblings in Pass 3).
  const docBodies = new Map<
    number,
    { header: string; body: string; capped: boolean; maxBody?: number }
  >()
  const typesBodies = new Map<number, { body: string; capped: boolean; maxBody?: number }>()
  const suppBodies = new Map<number, { body: string; capped: boolean; maxSupp?: number }>()
  const contractIndices: number[] = []
  let reservedNonContractChars = 0

  for (let i = 0; i < items.length; i++) {
    const item = items[i]!
    const slot = fairSlotFor(i)
    const itemSlot = item.maxChars !== undefined ? Math.min(slot, item.maxChars) : slot
    if (item.kind === 'types') {
      const maxBody = item.maxChars
      const bodyCap = maxBody !== undefined ? Math.min(itemSlot, maxBody) : itemSlot
      const rendered = item.renderToBudget(Math.max(400, bodyCap)).trimEnd()
      const atMax = maxBody !== undefined && bodyCap >= maxBody
      const capped =
        !atMax &&
        (item.hasRemaining?.() === true ||
          (item.estimatedChars !== undefined && item.estimatedChars > rendered.length) ||
          rendered.includes('Remaining declarations ('))
      typesBodies.set(i, {
        body: rendered,
        capped,
        ...(maxBody !== undefined ? { maxBody } : {}),
      })
      reservedNonContractChars += rendered.length
      continue
    }
    if (item.kind === 'doc') {
      const header = docHeaderOf(item)
      const maxBody =
        item.maxChars !== undefined ? Math.max(60, item.maxChars - header.length) : undefined
      const rawBodyCap = Math.max(80, itemSlot - header.length)
      const bodyCap = maxBody !== undefined ? Math.min(rawBodyCap, maxBody) : rawBodyCap
      const raw = item.renderToBudget(bodyCap).trimEnd()
      const bounded =
        raw.length <= bodyCap
          ? raw
          : boundedAtCleanBoundary(raw, bodyCap, `narrow selector for ${itemLabelOf(item)}`)
      const atMax = maxBody !== undefined && bodyCap >= maxBody
      const capped =
        !atMax &&
        (raw.length > bodyCap ||
          (item.estimatedChars !== undefined && item.estimatedChars > bounded.length) ||
          bounded.includes('...(') ||
          bounded.includes('omitted'))
      docBodies.set(i, {
        header,
        body: bounded,
        capped,
        ...(maxBody !== undefined ? { maxBody } : {}),
      })
      reservedNonContractChars += header.length + bounded.length
      continue
    }
    contractIndices.push(i)
    if (item.docSupplement) {
      const maxSupp =
        item.maxChars !== undefined ? Math.max(100, Math.floor(item.maxChars * 0.5)) : undefined
      const minSuppFloor = itemSlot >= 1_000 ? Math.min(600, Math.floor(itemSlot * 0.45)) : 140
      const rawSuppCap = Math.max(
        minSuppFloor,
        Math.floor(itemSlot * (items.length === 1 ? 0.45 : 0.42)),
      )
      const suppCap = maxSupp !== undefined ? Math.min(rawSuppCap, maxSupp) : rawSuppCap
      const rawSupp = item.docSupplement.renderToBudget(suppCap).trimEnd()
      const boundedSupp =
        rawSupp.length <= suppCap
          ? rawSupp
          : boundedAtCleanBoundary(
              rawSupp,
              suppCap,
              `narrow section/search for ${item.contract.importPath}`,
            )
      const atMax = maxSupp !== undefined && suppCap >= maxSupp
      const capped =
        !atMax &&
        (rawSupp.length > suppCap ||
          (item.docSupplement.estimatedChars !== undefined &&
            item.docSupplement.estimatedChars > boundedSupp.length) ||
          boundedSupp.includes('...(') ||
          boundedSupp.includes('omitted'))
      suppBodies.set(i, {
        body: boundedSupp,
        capped,
        ...(maxSupp !== undefined ? { maxSupp } : {}),
      })
      reservedNonContractChars += 7 + boundedSupp.length
    }
  }

  // Pass 2: Allocate ALL contract items jointly via the canonical priority allocator using the
  // exact remaining global budget. Stage all delivery mutations (`stageOnly: true`) so speculative
  // passes, overflow drops, and clamps NEVER mutate the tracker before the final string is accepted.
  const contractBlocks = new Map<number, string>()
  const stagedByItemIdx = new Map<number, PendingContractDelivery[]>()
  let omittedContractPackages: string[] = []
  const omittedContractEntries: Array<{
    packageName: string
    subpath: string
    symbols: readonly string[]
  }> = []

  if (contractIndices.length > 0) {
    const supplementHasOverlappingQuickStart = (
      contract: PackageContract,
      suppText: string | undefined,
    ): boolean => {
      if (!contract.example || !suppText) return false
      const normExample = normalizeDeclSignature(stripEmDashes(contract.example.code))
      const normSupp = normalizeDeclSignature(stripEmDashes(suppText))
      if (normExample.length >= 24 && normSupp.includes(normExample)) return true
      return /^##+\s+Quick\s+Start\b/im.test(suppText) && /```/.test(suppText)
    }
    const contractContracts = contractIndices.map((idx) => {
      const cItem = items[idx] as Extract<JointBatchDocItem, { kind: 'contract' }>
      const suppText = suppBodies.get(idx)?.body
      return supplementHasOverlappingQuickStart(cItem.contract, suppText)
        ? { ...cItem.contract, example: undefined }
        : cItem.contract
    })
    const contractEntryCaps = contractIndices.map((idx) => {
      const cItem = items[idx] as Extract<JointBatchDocItem, { kind: 'contract' }>
      if (cItem.maxChars === undefined) return undefined
      const suppLen = suppBodies.get(idx)?.body.length ?? 0
      return suppLen > 0 ? Math.max(200, cItem.maxChars - suppLen - 7) : cItem.maxChars
    })
    const contractSepSavings = Math.max(0, contractIndices.length - 1) * SEP.length
    const contractBudget = Math.max(
      200,
      maxChars - sepReserve - reservedNonContractChars + contractSepSavings - 80,
    )
    const contractAllowances = contractIndices.map((idx) => itemWeights[idx])
    const pass2Delivery = options.delivery
      ? {
          tracker: options.delivery.tracker,
          context: options.delivery.context,
          stageOnly: true,
          ...(options.delivery.selectorsByIndex
            ? {
                selectorsByIndex: contractIndices.map(
                  (idx) => options.delivery!.selectorsByIndex![idx],
                ),
              }
            : {}),
        }
      : undefined
    const detailed = renderPackageContractsBatchDetailed(contractContracts, {
      ...options,
      delivery: pass2Delivery,
      maxChars: contractBudget,
      ...(contractEntryCaps.some((c) => c !== undefined)
        ? { entryMaxChars: contractEntryCaps }
        : {}),
      itemAllowances: contractAllowances,
      omitBatchFooter: true,
    })
    omittedContractPackages = detailed.omittedPackages
    for (let k = 0; k < detailed.entries.length; k++) {
      const origIdx = contractIndices[k]!
      const entry = detailed.entries[k]!
      contractBlocks.set(origIdx, entry.text)
      const omittedTargets = [...new Set([...entry.omittedSymbols, ...entry.omittedTypes])]
      if (omittedTargets.length > 0) {
        omittedContractEntries.push({
          packageName: entry.packageName,
          subpath: entry.subpath,
          symbols: omittedTargets,
        })
      }
    }
    if (detailed.pendingDeliveries) {
      for (const pending of detailed.pendingDeliveries) {
        const matchK = contractContracts.indexOf(pending.contract)
        const origIdx = matchK >= 0 ? contractIndices[matchK] : undefined
        if (origIdx !== undefined) {
          const list = stagedByItemIdx.get(origIdx) ?? []
          list.push(pending)
          stagedByItemIdx.set(origIdx, list)
        }
      }
    }
  }

  // Pass 3: Reallocate unused slot budget across ALL expandable siblings (multi-round water-fill)
  // so no budget sits idle while prospective docs, `view: "types"`, sections, or search supplements were clipped.
  const assembleBody = (): { blocks: Array<{ idx: number; text: string }>; joined: string } => {
    const blocks: Array<{ idx: number; text: string }> = []
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!
      if (item.kind === 'types') {
        const t = typesBodies.get(i)
        if (t) blocks.push({ idx: i, text: t.body })
      } else if (item.kind === 'doc') {
        const d = docBodies.get(i)
        if (d) blocks.push({ idx: i, text: `${d.header}${d.body}` })
      } else {
        const cText = contractBlocks.get(i)
        const s = suppBodies.get(i)
        if (cText !== undefined) {
          blocks.push({ idx: i, text: s ? `${cText}\n\n---\n\n${s.body}` : cText })
        } else if (s) {
          blocks.push({ idx: i, text: `## ${item.contract.importPath}\n\n${s.body}` })
        }
      }
    }
    return { blocks, joined: blocks.map((b) => b.text).join(SEP) }
  }

  const buildFooter = (extraOmittedPackages: readonly string[]): string => {
    const allOmittedPkgs = [...new Set([...omittedContractPackages, ...extraOmittedPackages])]
    const lines: string[] = []
    if (allOmittedPkgs.length > 0) {
      lines.push(`Omitted packages (budget ${maxChars} chars): ${allOmittedPkgs.join(', ')}.`)
    }
    if (!options.omitBatchFooter) {
      const cont = batchContinuationCall(omittedContractEntries, allOmittedPkgs, toolStyle)
      if (cont) lines.push(`Continue with ${cont}`)
    }
    return lines.join('\n')
  }

  const initialFooter = buildFooter([])
  const initialFooterReserve = initialFooter ? initialFooter.length + 2 : 0
  let current = assembleBody()
  let surplus = maxChars - current.joined.length - initialFooterReserve

  for (let round = 0; round < 3 && surplus >= 40; round++) {
    const expandable: Array<{ idx: number; kind: 'doc' | 'types' | 'supp' }> = []
    for (const [idx, t] of typesBodies) {
      if (t.capped && (t.maxBody === undefined || t.body.length < t.maxBody)) {
        expandable.push({ idx, kind: 'types' })
      }
    }
    for (const [idx, d] of docBodies) {
      if (d.capped && (d.maxBody === undefined || d.body.length < d.maxBody)) {
        expandable.push({ idx, kind: 'doc' })
      }
    }
    for (const [idx, s] of suppBodies) {
      if (s.capped && (s.maxSupp === undefined || s.body.length < s.maxSupp)) {
        expandable.push({ idx, kind: 'supp' })
      }
    }
    if (expandable.length === 0) break
    let grewAny = false
    for (let k = 0; k < expandable.length && surplus >= 40; k++) {
      const target = expandable[k]!
      const share = Math.floor(surplus / (expandable.length - k))
      if (target.kind === 'types') {
        const item = items[target.idx] as Extract<JointBatchDocItem, { kind: 'types' }>
        const prev = typesBodies.get(target.idx)!
        const rawTarget = prev.body.length + share
        const nextBudget =
          prev.maxBody !== undefined ? Math.min(rawTarget, prev.maxBody) : rawTarget
        if (nextBudget <= prev.body.length) {
          typesBodies.set(target.idx, { ...prev, capped: false })
          continue
        }
        const nextBody = item.renderToBudget(nextBudget).trimEnd()
        const delta = nextBody.length - prev.body.length
        if (delta > 0 && delta <= surplus) {
          const atMax = prev.maxBody !== undefined && nextBudget >= prev.maxBody
          typesBodies.set(target.idx, {
            ...prev,
            body: nextBody,
            capped:
              !atMax &&
              (item.hasRemaining?.() === true || nextBody.includes('Remaining declarations (')),
          })
          surplus -= delta
          grewAny = true
        } else {
          typesBodies.set(target.idx, { ...prev, capped: false })
        }
      } else if (target.kind === 'supp') {
        const item = items[target.idx] as Extract<JointBatchDocItem, { kind: 'contract' }>
        const prev = suppBodies.get(target.idx)!
        const rawTarget = prev.body.length + share
        const nextBudget =
          prev.maxSupp !== undefined ? Math.min(rawTarget, prev.maxSupp) : rawTarget
        if (nextBudget <= prev.body.length) {
          suppBodies.set(target.idx, { ...prev, capped: false })
          continue
        }
        const rawNext = item.docSupplement!.renderToBudget(nextBudget).trimEnd()
        const nextBody =
          rawNext.length <= nextBudget
            ? rawNext
            : boundedAtCleanBoundary(
                rawNext,
                nextBudget,
                `narrow section/search for ${item.contract.importPath}`,
              )
        const delta = nextBody.length - prev.body.length
        if (delta > 0 && delta <= surplus) {
          const atMax = prev.maxSupp !== undefined && nextBudget >= prev.maxSupp
          suppBodies.set(target.idx, {
            ...prev,
            body: nextBody,
            capped:
              !atMax &&
              (rawNext.length > nextBudget ||
                nextBody.includes('...(') ||
                nextBody.includes('omitted')),
          })
          surplus -= delta
          grewAny = true
        } else {
          suppBodies.set(target.idx, { ...prev, capped: false })
        }
      } else {
        const item = items[target.idx] as Extract<JointBatchDocItem, { kind: 'doc' }>
        const prev = docBodies.get(target.idx)!
        const rawTarget = prev.body.length + share
        const nextBudget =
          prev.maxBody !== undefined ? Math.min(rawTarget, prev.maxBody) : rawTarget
        if (nextBudget <= prev.body.length) {
          docBodies.set(target.idx, { ...prev, capped: false })
          continue
        }
        const rawNext = item.renderToBudget(nextBudget).trimEnd()
        const nextBody =
          rawNext.length <= nextBudget
            ? rawNext
            : boundedAtCleanBoundary(
                rawNext,
                nextBudget,
                `narrow selector for ${itemLabelOf(item)}`,
              )
        const delta = nextBody.length - prev.body.length
        if (delta > 0 && delta <= surplus) {
          const atMax = prev.maxBody !== undefined && nextBudget >= prev.maxBody
          docBodies.set(target.idx, {
            ...prev,
            body: nextBody,
            capped:
              !atMax &&
              (rawNext.length > nextBudget ||
                nextBody.includes('...(') ||
                nextBody.includes('omitted')),
          })
          surplus -= delta
          grewAny = true
        } else {
          docBodies.set(target.idx, { ...prev, capped: false })
        }
      }
    }
    if (!grewAny) break
    current = assembleBody()
    surplus = maxChars - current.joined.length - initialFooterReserve
  }

  const withFooter = (joinedText: string, footerText: string): string =>
    footerText ? `${joinedText}\n\n${footerText}` : joinedText

  // Final sequential batch-deduplication pass across mixed `types` and `contract` entries in exact
  // output order (`0..items.length-1`) using ONE shared `BatchDeclarationLedger`, so supporting
  // declarations already delivered in an earlier entry emit a short backreference instead of
  // repeating verbatim (while preserving distinct same-name declarations across packages/versions).
  const hasTypesItem = typesBodies.size > 0
  const hasMultiTypedOrContractItems = typesBodies.size + contractIndices.length >= 2
  if (hasTypesItem && hasMultiTypedOrContractItems) {
    const sharedLedger = options.batchLedger
      ? options.batchLedger.clone()
      : new BatchDeclarationLedger()
    for (let i = 0; i < items.length; i++) {
      const item = items[i]!
      if (item.kind === 'types') {
        const prev = typesBodies.get(i)
        if (!prev) continue
        const settledBudget =
          prev.maxBody !== undefined
            ? Math.min(prev.maxBody, Math.max(prev.body.length + 320, 1_200))
            : Math.min(maxChars, Math.max(prev.body.length + 320, 1_200))
        const dedupedBody = item.renderToBudget(settledBudget, sharedLedger).trimEnd()
        if (dedupedBody.length <= prev.body.length + 120) {
          typesBodies.set(i, { ...prev, body: dedupedBody })
        }
      } else if (item.kind === 'contract') {
        const prevBlock = contractBlocks.get(i)
        if (prevBlock === undefined) continue
        const suppText = suppBodies.get(i)?.body
        const contractForPass =
          item.contract.example &&
          suppText &&
          ((normalizeDeclSignature(stripEmDashes(item.contract.example.code)).length >= 24 &&
            normalizeDeclSignature(stripEmDashes(suppText)).includes(
              normalizeDeclSignature(stripEmDashes(item.contract.example.code)),
            )) ||
            (/^##+\s+Quick\s+Start\b/im.test(suppText) && /```/.test(suppText)))
            ? { ...item.contract, example: undefined }
            : item.contract
        const finalPassDelivery = options.delivery
          ? {
              tracker: options.delivery.tracker,
              context: options.delivery.context,
              stageOnly: true,
              ...(options.delivery.selectorsByIndex
                ? { selectorsByIndex: [options.delivery.selectorsByIndex[i]] }
                : {}),
            }
          : undefined
        const dedupedContract = renderPackageContractsBatchDetailed([contractForPass], {
          ...options,
          ...(finalPassDelivery ? { delivery: finalPassDelivery } : {}),
          maxChars: Math.max(200, prevBlock.length),
          omitBatchFooter: true,
          batchLedger: sharedLedger,
        })
        const nextText = dedupedContract.entries[0]?.text
        if (nextText !== undefined && nextText.length <= prevBlock.length + 120) {
          contractBlocks.set(i, nextText)
          if (dedupedContract.pendingDeliveries) {
            stagedByItemIdx.set(i, dedupedContract.pendingDeliveries)
          }
        }
      }
    }
    current = assembleBody()
  }

  const finalizeJointOutput = (
    outputText: string,
    keptIndices: ReadonlySet<number>,
    clamped = false,
  ): string => {
    if (options.delivery) {
      const surviving: PendingContractDelivery[] = []
      for (const idx of keptIndices) {
        for (const item of stagedByItemIdx.get(idx) ?? []) {
          surviving.push(
            clamped
              ? {
                  ...item,
                  delivered: { ...item.delivered, complete: false, truncated: true },
                }
              : item,
          )
        }
      }
      if (options.delivery.stageOnly) {
        if (options.delivery.stagedOut) options.delivery.stagedOut.push(...surviving)
      } else {
        commitStagedDeliveries(options.delivery.tracker, surviving)
      }
    }
    return outputText
  }

  const allCurrentIndices = new Set(current.blocks.map((b) => b.idx))
  const footer = buildFooter([])
  const full = withFooter(current.joined, footer)
  if (full.length <= maxChars) return finalizeJointOutput(full, allCurrentIndices)

  // If only the optional continuation footer pushed slightly over, keep the omission line or trim
  // cleanly without slicing mid-declaration.
  if (current.joined.length <= maxChars) {
    const omitOnly =
      omittedContractPackages.length > 0
        ? `Omitted packages (budget ${maxChars} chars): ${omittedContractPackages.join(', ')}.`
        : ''
    const cand = withFooter(current.joined, omitOnly)
    if (cand.length <= maxChars) return finalizeJointOutput(cand, allCurrentIndices)
    return finalizeJointOutput(current.joined, allCurrentIndices)
  }

  // Tight budget overflow: drop trailing entries cleanly first, then clamp at clean block boundary.
  const keptBlocks = [...current.blocks]
  const droppedNames: string[] = []
  while (keptBlocks.length > 1) {
    const removed = keptBlocks.pop()!
    droppedNames.unshift(itemLabelOf(items[removed.idx]!))
    const keptIdxSet = new Set(keptBlocks.map((b) => b.idx))
    const dropFooter = buildFooter(droppedNames)
    const candidate = withFooter(keptBlocks.map((b) => b.text).join(SEP), dropFooter)
    if (candidate.length <= maxChars) return finalizeJointOutput(candidate, keptIdxSet)
    const omitOnly = `Omitted packages (budget ${maxChars} chars): ${[...new Set([...omittedContractPackages, ...droppedNames])].join(', ')}.`
    const compactCand = withFooter(keptBlocks.map((b) => b.text).join(SEP), omitOnly)
    if (compactCand.length <= maxChars) return finalizeJointOutput(compactCand, keptIdxSet)
  }

  const finalOmit =
    droppedNames.length > 0 || omittedContractPackages.length > 0
      ? `Omitted packages (budget ${maxChars} chars): ${[...new Set([...omittedContractPackages, ...droppedNames])].join(', ')}.`
      : ''
  const firstText = keptBlocks[0]?.text ?? ''
  const firstIdxSet = new Set(keptBlocks.map((b) => b.idx))
  if (finalOmit) {
    const avail = maxChars - finalOmit.length - 2
    if (avail >= 60) {
      return finalizeJointOutput(
        `${clampTextToBudget(firstText, avail)}\n\n${finalOmit}`,
        firstIdxSet,
        true,
      )
    }
    return finalizeJointOutput(
      clampTextToBudget(`${firstText}\n\n${finalOmit}`, maxChars),
      firstIdxSet,
      true,
    )
  }
  return finalizeJointOutput(clampTextToBudget(firstText, maxChars), firstIdxSet, true)
}

/**
 * Convenience wrapper rendering a single {@link PackageContract} within a single budget.
 */
export function renderPackageContract(
  contract: PackageContract,
  options: RenderContractOptions = {},
): string {
  return renderPackageContractsBatch([contract], options)
}
