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
 *   Layer 1: Indivisible usable contract unit per symbol: requested signature + requested
 *            members + expanded component/schema/mapped shape + required direct depth-1
 *            input/output types
 *   Layer 2: Remaining depth-1 types and installed-package runtime behavior notes (~500-900 chars)
 *   Layer 3: Deduplicated missing-symbol/member suggestions, nested depth-2+ types, JSDoc notes
 *   Layer 4: Complete minimal runnable examples (omitted whole if they do not fit; never sliced)
 *   Layer 5: Explicit omission, unresolved-type, missing-target, and continuation markers
 *
 * Never renders individual documents at full length only to chop them afterwards,
 * never slices a declaration or runnable example mid-statement, never lets verbose
 * missing-symbol suggestions starve usable contracts, never drops explicit omission
 * markers, and emits zero em-dashes (`\u2014`).
 *
 * @module
 */

import { CLI_COMMAND } from '#cli-command'

import {
  CONTRACT_BATCH_MAX_CHARS,
  CONTRACT_SINGLE_MAX_CHARS,
  type ContractDiagnostic,
  type ContractReferencedType,
  type ContractSymbol,
  FRAMEWORK_PLUMBING_TYPE_NAMES,
  type PackageContract,
  stripEmDashes,
} from './package-contract.js'

/** Rendering options for single or batched package contracts. */
export interface RenderContractOptions {
  /** Unified total character budget for the entire rendered output. */
  maxChars?: number
  /** Tool style for continuation hints (`'mcp'` default, `'ide'`, or `'cli'`). */
  toolStyle?: 'mcp' | 'ide' | 'cli'
  /** Whether to include runnable examples when remaining budget allows (default true). */
  includeExamples?: boolean
  /**
   * Suppress the trailing global continuation footer when this contract is rendered as
   * one entry inside a mixed batch (prevents repeated continuation footers across entries).
   */
  omitBatchFooter?: boolean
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

function examplePointer(pkgName: string, toolStyle: 'mcp' | 'ide' | 'cli'): string {
  if (toolStyle === 'ide') {
    return `Example omitted for budget: call read_molecule_doc({ name: "${pkgName}", section: "Quick Start" })`
  }
  if (toolStyle === 'cli') {
    return `Example omitted for budget: run ${CLI_COMMAND} docs ${pkgName} --section "Quick Start"`
  }
  return `Example omitted for budget: call read_package_doc({ name: "${pkgName}", section: "Quick Start" })`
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
 * Format `missing_symbol` and `missing_member` diagnostics into compact, deduplicated lines.
 * When `includeSuggestions` is false, emits only the bare missing target list so missing names
 * are always disclosed without crowding out usable declarations and direct input/output types.
 */
function formatMissingDiagnostics(
  contract: PackageContract,
  includeSuggestions: boolean,
): string[] {
  const lines: string[] = []
  const missingSymbols = contract.diagnostics.filter((d) => d.code === 'missing_symbol')
  if (missingSymbols.length > 0) {
    const targets = [
      ...new Set(missingSymbols.map((d) => d.target).filter((t): t is string => Boolean(t))),
    ]
    const label = targets.length === 1 ? 'Missing export' : 'Missing exports'
    const targetList = targets.map((t) => JSON.stringify(t)).join(', ')
    if (includeSuggestions) {
      const sugg = deduplicateSuggestions(missingSymbols, 5)
      lines.push(
        sugg.length > 0
          ? `${label}: ${targetList} (closest: ${sugg.join(', ')}).`
          : `${label}: ${targetList}.`,
      )
    } else {
      lines.push(`${label}: ${targetList}.`)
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
      if (includeSuggestions) {
        const sugg = deduplicateSuggestions(group, 4)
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

interface PackageRenderState {
  contract: PackageContract
  headerLines: string[]
  symbolSlots: Array<{
    symbol: ContractSymbol
    includeDecl: boolean
    includeMembers: boolean
    includeExpanded: boolean
    includeNotes: boolean
  }>
  includedTypes: Set<number>
  includedBehaviorNotes: Set<number>
  includeMissingSuggestions: boolean
  includeExample: boolean
  showExamplePointer: boolean
  omittedSymbolsForBudget: string[]
  omittedTypesForBudget: string[]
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
    for (const decl of symbol.declarations) {
      out.push(stripEmDashes(decl))
    }
  }
  if (slot.includeMembers && symbol.selectedMembers && symbol.selectedMembers.length > 0) {
    out.push(`// Selected members on ${symbol.name}:`)
    for (const member of symbol.selectedMembers) {
      const ro = member.readonly ? 'readonly ' : ''
      const opt = member.optional ? '?' : ''
      const docSuffix = member.doc ? ` // ${stripEmDashes(member.doc)}` : ''
      out.push(`//   ${ro}${member.name}${opt}: ${stripEmDashes(member.type)}${docSuffix}`)
    }
  }
  if (slot.includeExpanded && symbol.expanded) {
    out.push(`// ${stripEmDashes(symbol.expanded.label)} for ${symbol.name}:`)
    out.push(stripEmDashes(symbol.expanded.declaration))
    if (symbol.expanded.omittedMemberCount && symbol.expanded.omittedMemberCount > 0) {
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
): string[] {
  const out: string[] = []
  if (refType.packageName && refType.packageName !== pkgName) {
    out.push(`// from ${refType.packageName}`)
  }
  out.push(stripEmDashes(refType.declaration))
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

function renderOnePackage(
  state: PackageRenderState,
  toolStyle: 'mcp' | 'ide' | 'cli',
  compactFooters: boolean,
  isBatch: boolean,
  seenTypeDecls?: Map<string, string>,
): { text: string; emittedContinuationHint: boolean } {
  const { contract } = state
  const sections: string[] = []

  // Header + wiring + fatal diagnostics (or missing-symbol header when no symbols resolved)
  sections.push(state.headerLines.join('\n'))

  // TypeScript declarations + expanded shapes + referenced types inside ONE clean fenced block
  const tsLines: string[] = []
  for (const slot of state.symbolSlots) {
    const lines = formatSymbolLines(slot, contract.importPath)
    if (lines.length > 0) {
      if (tsLines.length > 0) tsLines.push('')
      tsLines.push(...lines)
      if (
        seenTypeDecls &&
        slot.includeDecl &&
        (slot.symbol.kind === 'interface' || slot.symbol.kind === 'type')
      ) {
        for (const decl of slot.symbol.declarations) {
          const key = `${slot.symbol.name}\0${normalizeDeclSignature(decl)}`
          if (!seenTypeDecls.has(key)) seenTypeDecls.set(key, contract.importPath)
        }
      }
    }
  }

  const includeRefNotes = state.symbolSlots.some((slot) => slot.includeNotes)
  const orderedTypes = [...state.includedTypes].sort((a, b) => a - b)
  if (orderedTypes.length > 0) {
    const emittedRefLines: string[] = []
    const sharedBySource = new Map<string, string[]>()
    for (const idx of orderedTypes) {
      const refType = contract.referencedTypes[idx]!
      const key = `${refType.name}\0${normalizeDeclSignature(refType.declaration)}`
      const firstImportPath = seenTypeDecls?.get(key)
      if (firstImportPath !== undefined) {
        if (firstImportPath !== contract.importPath) {
          const list = sharedBySource.get(firstImportPath) ?? []
          if (!list.includes(refType.name)) list.push(refType.name)
          sharedBySource.set(firstImportPath, list)
        }
        continue
      }
      if (seenTypeDecls) seenTypeDecls.set(key, contract.importPath)
      emittedRefLines.push(
        ...formatReferencedTypeLines(refType, contract.packageName, includeRefNotes),
      )
    }
    if (emittedRefLines.length > 0 || sharedBySource.size > 0) {
      if (tsLines.length > 0) tsLines.push('', '// Referenced types:')
      for (const [sourceImportPath, names] of sharedBySource) {
        tsLines.push(
          `import type { ${names.join(', ')} } from ${JSON.stringify(sourceImportPath)}; // shared above`,
        )
      }
      tsLines.push(...emittedRefLines)
    }
  }

  if (tsLines.length > 0) {
    sections.push(['```ts', ...tsLines, '```'].join('\n'))
  }

  // Installed runtime behavior notes (~500-900 chars when present and within budget)
  if (state.includedBehaviorNotes.size > 0 && contract.behaviorNotes) {
    const orderedBehavior = [...state.includedBehaviorNotes]
      .sort((a, b) => a - b)
      .map((idx) => `- ${stripEmDashes(contract.behaviorNotes![idx]!)}`)
    sections.push(`Runtime behavior:\n${orderedBehavior.join('\n')}`)
  }

  // Example (only whole, never sliced). In multi-package batches, omitted-example pointers are
  // consolidated into ONE footer line so repeated boilerplate never crowds out contracts.
  if (state.includeExample && contract.example) {
    const label =
      contract.example.sourcePackage !== contract.packageName
        ? `Example (${contract.example.sourcePackage}):`
        : 'Example:'
    sections.push(`${label}\n\`\`\`ts\n${stripEmDashes(contract.example.code.trimEnd())}\n\`\`\``)
  } else if (!isBatch && state.showExamplePointer && contract.example) {
    sections.push(examplePointer(contract.example.sourcePackage, toolStyle))
  }

  // Explicit omission, missing-target, unresolved-type, and continuation footers (NEVER silently dropped)
  const footerLines: string[] = []
  let emittedContinuationHint = false

  // When symbols resolved, disclose missing symbol/member targets AFTER declarations/behavior.
  if (contract.symbols.length > 0) {
    footerLines.push(...formatMissingDiagnostics(contract, state.includeMissingSuggestions))
  }

  if (compactFooters) {
    const omittedParts: string[] = []
    if (state.omittedSymbolsForBudget.length > 0) {
      const shown = state.omittedSymbolsForBudget.slice(0, 4).join(', ')
      const more =
        state.omittedSymbolsForBudget.length > 4
          ? `, +${state.omittedSymbolsForBudget.length - 4}`
          : ''
      omittedParts.push(`symbols: ${shown}${more}`)
    }
    if (state.omittedTypesForBudget.length > 0) {
      const shown = state.omittedTypesForBudget.slice(0, 4).join(', ')
      const more =
        state.omittedTypesForBudget.length > 4 ? `, +${state.omittedTypesForBudget.length - 4}` : ''
      omittedParts.push(`types: ${shown}${more}`)
    }
    if (omittedParts.length > 0) {
      footerLines.push(`Omitted (budget): ${omittedParts.join('; ')}.`)
    }
    if (contract.unresolvedTypes.length > 0) {
      const shown = contract.unresolvedTypes.slice(0, 4).join(', ')
      const more =
        contract.unresolvedTypes.length > 4 ? `, +${contract.unresolvedTypes.length - 4}` : ''
      footerLines.push(`Unresolved types: ${shown}${more}.`)
    }
    if (contract.omittedExports.length > 0) {
      footerLines.push(`Other exports: +${contract.omittedExports.length}.`)
    }
  } else {
    if (state.omittedSymbolsForBudget.length > 0) {
      if (isBatch) {
        footerLines.push(`Omitted symbols (budget): ${state.omittedSymbolsForBudget.join(', ')}.`)
      } else {
        emittedContinuationHint = true
        footerLines.push(
          `Omitted symbols (budget): ${state.omittedSymbolsForBudget.join(', ')}. Inspect with ${continuationCall(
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
      const shown = state.omittedTypesForBudget.slice(0, 8)
      const tail =
        state.omittedTypesForBudget.length > shown.length
          ? `, +${state.omittedTypesForBudget.length - shown.length} more`
          : ''
      footerLines.push(`Omitted referenced types (budget): ${shown.join(', ')}${tail}.`)
    }
    if (contract.unresolvedTypes.length > 0) {
      const shown = contract.unresolvedTypes.slice(0, 8)
      const tail =
        contract.unresolvedTypes.length > shown.length
          ? `, +${contract.unresolvedTypes.length - shown.length} more`
          : ''
      footerLines.push(`Unresolved types: ${shown.join(', ')}${tail}.`)
    }
    if (contract.omittedExports.length > 0) {
      const shown = contract.omittedExports.slice(0, 6)
      const more =
        contract.omittedExports.length > shown.length
          ? `, +${contract.omittedExports.length - shown.length} more`
          : ''
      footerLines.push(
        `Other exports (${contract.omittedExports.length}): ${shown.join(', ')}${more}.`,
      )
    }
    const nonCriticalNotes = contract.diagnostics.filter(
      (d) =>
        d.code === 'scan_incomplete' ||
        d.code === 'depth_limit' ||
        d.code === 'cycle_detected' ||
        d.code === 'unresolved_type',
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

function buildHeaderLines(contract: PackageContract): string[] {
  const versionSuffix = contract.version ? `@${contract.version}` : ''
  const sourceTag =
    contract.source === 'installed'
      ? ''
      : contract.source === 'registry'
        ? ' (prospective: not installed)'
        : ' (not installed)'
  const lines: string[] = [`## ${contract.importPath}${versionSuffix}${sourceTag}`]

  if (contract.source === 'installed') {
    lines.push(`Import: \`from '${contract.importPath}'\``)
  }

  if (contract.wiring) {
    const w = contract.wiring
    if (w.implements && w.implements !== contract.packageName) {
      const status =
        w.wired === true
          ? `already wired into ${w.implements}`
          : w.snippet
            ? stripEmDashes(w.snippet)
            : `provider for ${w.implements}`
      lines.push(`Wiring: ${status}`)
    } else if (w.snippet) {
      lines.push(`Wiring: ${stripEmDashes(w.snippet)}`)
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

  // Only fatal package/subpath/no-declaration errors live in Layer 0 headers.
  // When at least one symbol resolved, missing-symbol/member diagnostics are deferred until
  // AFTER Layer 1 usable contracts so wrong guesses never crowd out direct input/output types.
  const fatal = contract.diagnostics.filter(
    (d) =>
      d.code === 'invalid_specifier' ||
      d.code === 'missing_package' ||
      d.code === 'missing_subpath' ||
      d.code === 'no_declarations',
  )
  for (const diag of fatal) {
    const sugg =
      diag.suggestions && diag.suggestions.length > 0
        ? ` Suggestions: ${diag.suggestions.join(', ')}.`
        : ''
    lines.push(`Warning: ${stripEmDashes(diag.message)}${sugg}`)
  }

  // If ZERO symbols resolved, show compact deduplicated missing-symbol/member suggestions right away.
  if (contract.symbols.length === 0) {
    lines.push(...formatMissingDiagnostics(contract, true))
  }

  return lines
}

/** True when a referenced type is huge framework plumbing that must not crowd out domain types. */
function isFrameworkPlumbingRef(refType: ContractReferencedType): boolean {
  return FRAMEWORK_PLUMBING_TYPE_NAMES.has(refType.name)
}

/** Find depth-1 `referencedTypes` indices belonging directly to `slot.symbol`. */
function directDepth1IndicesForSymbol(
  contract: PackageContract,
  slotIndex: number,
  symbol: ContractSymbol,
): number[] {
  const out: number[] = []
  if (symbol.directReferencedTypes !== undefined) {
    if (symbol.directReferencedTypes.length === 0) return out
    const wanted = new Set(symbol.directReferencedTypes)
    for (let i = 0; i < contract.referencedTypes.length; i++) {
      const ref = contract.referencedTypes[i]!
      if (ref.depth === 1 && wanted.has(ref.name) && !isFrameworkPlumbingRef(ref)) out.push(i)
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

/**
 * Render one or more resolved {@link PackageContract}s within a SINGLE unified budget.
 * Allocates headers -> indivisible usable contract units (signature + members + direct depth-1
 * input/output types + expanded shapes) -> runtime behavior notes -> deduplicated missing-symbol
 * suggestions & nested types -> complete runnable examples -> explicit omission footers.
 */
export function renderPackageContractsBatch(
  contracts: readonly PackageContract[],
  options: RenderContractOptions = {},
): string {
  if (contracts.length === 0) return ''
  const defaultBudget =
    contracts.length === 1 ? CONTRACT_SINGLE_MAX_CHARS : CONTRACT_BATCH_MAX_CHARS
  const maxChars = Math.max(200, options.maxChars ?? defaultBudget)
  const toolStyle = options.toolStyle ?? 'mcp'
  const allowExamples = options.includeExamples !== false

  const states: PackageRenderState[] = contracts.map((contract) => ({
    contract,
    headerLines: buildHeaderLines(contract),
    symbolSlots: contract.symbols.map((symbol) => ({
      symbol,
      includeDecl: false,
      includeMembers: false,
      includeExpanded: false,
      includeNotes: false,
    })),
    includedTypes: new Set<number>(),
    includedBehaviorNotes: new Set<number>(),
    includeMissingSuggestions: false,
    includeExample: false,
    showExamplePointer: false,
    omittedSymbolsForBudget: [],
    omittedTypesForBudget: [],
  }))

  const isBatch = states.length > 1
  const omitBatchFooter = options.omitBatchFooter === true

  const renderAll = (compactFooters: boolean): string => {
    const seenTypeDecls = isBatch ? new Map<string, string>() : undefined
    const rendered = states.map((st) =>
      renderOnePackage(st, toolStyle, compactFooters, isBatch, seenTypeDecls),
    )
    const joined = rendered.map((r) => r.text).join(SEP)
    if (compactFooters || omitBatchFooter) return joined
    const trailingLines: string[] = []
    if (isBatch) {
      const omittedExamples = [
        ...new Set(
          states
            .filter((st) => !st.includeExample && st.showExamplePointer && st.contract.example)
            .map((st) => st.contract.example!.sourcePackage),
        ),
      ]
      if (omittedExamples.length > 0) {
        trailingLines.push(
          `Examples omitted for budget (read section "Quick Start"): ${omittedExamples.join(', ')}.`,
        )
      }
    }
    const anyAlreadyEmittedHint = rendered.some((r) => r.emittedContinuationHint)
    const sample = states.find(
      (st) =>
        st.omittedSymbolsForBudget.length > 0 ||
        st.omittedTypesForBudget.length > 0 ||
        st.contract.omittedExports.length > 0,
    )
    if (sample && !anyAlreadyEmittedHint) {
      const symHint =
        sample.omittedSymbolsForBudget.length > 0
          ? sample.omittedSymbolsForBudget
              .slice(0, 3)
              .map((s) => JSON.stringify(s))
              .join(', ')
          : '"<symbol>"'
      trailingLines.push(
        `Inspect more symbols via ${continuationCall(
          sample.contract.packageName,
          sample.contract.subpath,
          symHint,
          toolStyle,
        )}`,
      )
    }
    return trailingLines.length > 0 ? `${joined}\n\n${trailingLines.join('\n')}` : joined
  }

  // Always measure WITH explicit omission & missing-target markers enabled.
  const fits = (budget: number, compact = false): boolean => renderAll(compact).length <= budget

  // Use compact footers automatically during allocation when the per-package slice is tight,
  // ensuring headers + Layer 1 usable contracts win budget over verbose continuation prose.
  const useCompactAllocation = maxChars / states.length < 1_000

  const maxSymCount = Math.max(0, ...states.map((st) => st.symbolSlots.length))

  // Layer 1A: Reserve EVERY explicitly requested symbol's signature (+ requested members) FIRST,
  // round-robin across all packages BEFORE expanding any depth-1 referenced types or nested shapes,
  // so explicitly requested exports (e.g. updateArticleSchema, allTags, createCommentRouter) are
  // never omitted while secondary details consume the budget.
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot || !slot.symbol.requested) continue
      const hasMembers = Boolean(slot.symbol.selectedMembers?.length)
      slot.includeDecl = true
      slot.includeMembers = hasMembers
      if (fits(maxChars, useCompactAllocation)) continue
      if (hasMembers) {
        slot.includeMembers = false
        if (fits(maxChars, useCompactAllocation)) continue
      }
      slot.includeDecl = false
      st.omittedSymbolsForBudget.push(slot.symbol.name)
    }
  }

  // Layer 1B: Expand direct depth-1 input/output types and resolved shapes for explicitly
  // requested symbols that fit in Pass 1A (round-robin across packages & symbols).
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot || !slot.symbol.requested || !slot.includeDecl) continue
      const hasExpanded = Boolean(slot.symbol.expanded)
      const directRefs = directDepth1IndicesForSymbol(st.contract, symIdx, slot.symbol).filter(
        (idx) => !st.includedTypes.has(idx),
      )
      const preferExpandedFirst =
        hasExpanded &&
        (slot.symbol.kind === 'component' ||
          slot.symbol.kind === 'type' ||
          slot.symbol.kind === 'const')

      if (preferExpandedFirst) {
        slot.includeExpanded = true
        if (!fits(maxChars, useCompactAllocation)) slot.includeExpanded = false
        for (const idx of directRefs) {
          st.includedTypes.add(idx)
          if (!fits(maxChars, useCompactAllocation)) st.includedTypes.delete(idx)
        }
      } else {
        for (const idx of directRefs) {
          st.includedTypes.add(idx)
          if (!fits(maxChars, useCompactAllocation)) st.includedTypes.delete(idx)
        }
        if (hasExpanded) {
          slot.includeExpanded = true
          if (!fits(maxChars, useCompactAllocation)) slot.includeExpanded = false
        }
      }
    }
  }

  // Layer 1C: Auto-selected symbols (when caller did not specify `symbols`): indivisible usable
  // contract unit per symbol `(signature + requested members + direct depth-1 types + expanded shape)`
  // so bare-contract views keep primary callables paired with their options interfaces.
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot || slot.symbol.requested) continue
      const hasMembers = Boolean(slot.symbol.selectedMembers?.length)
      const hasExpanded = Boolean(slot.symbol.expanded)
      const directRefs = directDepth1IndicesForSymbol(st.contract, symIdx, slot.symbol).filter(
        (idx) => !st.includedTypes.has(idx),
      )

      // Try the ENTIRE indivisible usable contract unit together.
      slot.includeDecl = true
      slot.includeMembers = hasMembers
      slot.includeExpanded = hasExpanded
      for (const idx of directRefs) st.includedTypes.add(idx)

      if (fits(maxChars, useCompactAllocation)) continue

      // Revert and gracefully step down ONLY within this symbol before ever dropping it:
      // For components/types/consts, `expanded` IS the primary prop/schema shape; for callables,
      // direct depth-1 input/output types come first.
      slot.includeExpanded = false
      for (const idx of directRefs) st.includedTypes.delete(idx)

      const preferExpandedFirst =
        hasExpanded &&
        (slot.symbol.kind === 'component' ||
          slot.symbol.kind === 'type' ||
          slot.symbol.kind === 'const')

      if (preferExpandedFirst) {
        slot.includeExpanded = true
        if (!fits(maxChars, useCompactAllocation)) {
          slot.includeExpanded = false
        }
        for (const idx of directRefs) {
          st.includedTypes.add(idx)
          if (!fits(maxChars, useCompactAllocation)) st.includedTypes.delete(idx)
        }
      } else {
        for (const idx of directRefs) {
          st.includedTypes.add(idx)
          if (!fits(maxChars, useCompactAllocation)) st.includedTypes.delete(idx)
        }
        if (hasExpanded) {
          slot.includeExpanded = true
          if (!fits(maxChars, useCompactAllocation)) slot.includeExpanded = false
        }
      }

      if (fits(maxChars, useCompactAllocation)) continue

      // If even `decl + members` overflowed, drop members and retry decl alone.
      for (const idx of directRefs) st.includedTypes.delete(idx)
      slot.includeExpanded = false
      if (hasMembers) {
        slot.includeMembers = false
        if (fits(maxChars, useCompactAllocation)) continue
      }

      // Decl alone still overflows: omit cleanly and record explicit omission.
      slot.includeDecl = false
      st.omittedSymbolsForBudget.push(slot.symbol.name)
    }
  }

  // Layer 2a: Remaining expanded shapes & depth-1 referenced types not yet included (round-robin)
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot || !slot.includeDecl || slot.includeExpanded || !slot.symbol.expanded) continue
      slot.includeExpanded = true
      if (!fits(maxChars, useCompactAllocation)) slot.includeExpanded = false
    }
  }

  const maxRefCount = Math.max(0, ...states.map((st) => st.contract.referencedTypes.length))
  for (let refIdx = 0; refIdx < maxRefCount; refIdx++) {
    for (const st of states) {
      const refType = st.contract.referencedTypes[refIdx]
      if (
        !refType ||
        refType.depth !== 1 ||
        isFrameworkPlumbingRef(refType) ||
        st.includedTypes.has(refIdx)
      ) {
        continue
      }
      st.includedTypes.add(refIdx)
      if (!fits(maxChars, useCompactAllocation)) {
        st.includedTypes.delete(refIdx)
        if (!st.omittedTypesForBudget.includes(refType.name)) {
          st.omittedTypesForBudget.push(refType.name)
        }
      }
    }
  }

  // Layer 2b: Installed-package runtime behavior notes (~500-900 chars when present, round-robin)
  const maxBehaviorLines = Math.max(
    0,
    ...states.map((st) => st.contract.behaviorNotes?.length ?? 0),
  )
  for (let bIdx = 0; bIdx < maxBehaviorLines; bIdx++) {
    for (const st of states) {
      if (!st.contract.behaviorNotes?.[bIdx]) continue
      st.includedBehaviorNotes.add(bIdx)
      if (!fits(maxChars, useCompactAllocation)) {
        st.includedBehaviorNotes.delete(bIdx)
      }
    }
  }

  // Layer 3a: Deduplicated missing-symbol/member suggestions (ONLY AFTER Layer 1+2!)
  for (const st of states) {
    if (st.contract.symbols.length === 0) continue
    const hasMissingWithSuggestions = st.contract.diagnostics.some(
      (d) =>
        (d.code === 'missing_symbol' || d.code === 'missing_member') &&
        (d.suggestions?.length ?? 0) > 0,
    )
    if (!hasMissingWithSuggestions) continue
    st.includeMissingSuggestions = true
    if (!fits(maxChars, useCompactAllocation)) {
      st.includeMissingSuggestions = false
    }
  }

  // Layer 3b: Nested domain referenced types (depth >= 2, round-robin across packages)
  for (let refIdx = 0; refIdx < maxRefCount; refIdx++) {
    for (const st of states) {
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
      if (!fits(maxChars, useCompactAllocation)) {
        st.includedTypes.delete(refIdx)
        if (!st.omittedTypesForBudget.includes(refType.name)) {
          st.omittedTypesForBudget.push(refType.name)
        }
      }
    }
  }

  // Layer 3c: Concise per-symbol JSDoc notes
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot || !slot.includeDecl || !slot.symbol.notes?.length) continue
      slot.includeNotes = true
      if (!fits(maxChars, useCompactAllocation)) {
        slot.includeNotes = false
      }
    }
  }

  // Layer 3d: Deprioritized framework plumbing types (only included after all domain types and notes fit)
  for (let refIdx = 0; refIdx < maxRefCount; refIdx++) {
    for (const st of states) {
      const refType = st.contract.referencedTypes[refIdx]
      if (!refType || !isFrameworkPlumbingRef(refType) || st.includedTypes.has(refIdx)) continue
      st.includedTypes.add(refIdx)
      if (!fits(maxChars, useCompactAllocation)) {
        st.includedTypes.delete(refIdx)
        if (!st.omittedTypesForBudget.includes(refType.name)) {
          st.omittedTypesForBudget.push(refType.name)
        }
      }
    }
  }

  // Layer 4: Complete minimal runnable examples (ONLY AFTER signatures, types & behavior; NEVER sliced)
  if (allowExamples) {
    for (const st of states) {
      if (!st.contract.example) continue
      st.includeExample = true
      if (!fits(maxChars, useCompactAllocation)) {
        st.includeExample = false
        st.showExamplePointer = true
        if (!fits(maxChars, useCompactAllocation)) {
          st.showExamplePointer = false
        }
      }
    }
  }

  // Layer 5: Finalize with explicit footers against the real `maxChars` ceiling.
  // Try full footers first; if tight, gracefully shed optional layers, then switch to compact
  // explicit omission footers so omission markers are NEVER dropped and declarations are NEVER sliced.
  let compactMode = false
  let out = renderAll(false)
  if (out.length <= maxChars) return out

  if (useCompactAllocation) {
    const compactCandidate = renderAll(true)
    if (compactCandidate.length <= maxChars) return compactCandidate
    compactMode = true
    out = compactCandidate
  }

  const reRender = (): string => {
    out = renderAll(compactMode)
    return out
  }

  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    if (states[i]!.showExamplePointer) {
      states[i]!.showExamplePointer = false
      reRender()
    }
  }
  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    if (states[i]!.includeExample) {
      states[i]!.includeExample = false
      states[i]!.showExamplePointer = true
      reRender()
      if (out.length > maxChars) {
        states[i]!.showExamplePointer = false
        reRender()
      }
    }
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
    if (states[i]!.includeMissingSuggestions) {
      states[i]!.includeMissingSuggestions = false
      reRender()
    }
  }
  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    const bIndices = [...states[i]!.includedBehaviorNotes].sort((a, b) => b - a)
    for (const idx of bIndices) {
      states[i]!.includedBehaviorNotes.delete(idx)
      reRender()
      if (out.length <= maxChars) break
    }
  }
  // Shed deprioritized framework plumbing types FIRST so they never evict domain types or symbols.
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
  for (const minDepth of [2, 1]) {
    while (out.length > maxChars) {
      // Drop fairly from the package holding the MOST included referenced types at >= minDepth
      // (tie-breaking by largest declaration) so a package with only 1 critical depth-1 type
      // like `RenderMarginNotesOptions` or `DateFormatOptions` is never starved.
      let bestState: PackageRenderState | null = null
      let bestCount = 0
      let bestVictim = -1
      for (const st of states) {
        const candidates = [...st.includedTypes]
          .filter((idx) => st.contract.referencedTypes[idx]!.depth >= minDepth)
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
      const victimName = bestState.contract.referencedTypes[bestVictim]!.name
      if (!bestState.omittedTypesForBudget.includes(victimName)) {
        bestState.omittedTypesForBudget.push(victimName)
      }
      reRender()
    }
  }
  if (out.length <= maxChars) return out

  // Switch to compact explicit footers (preserving omission markers!) before dropping any expanded/symbol.
  if (!compactMode) {
    compactMode = true
    reRender()
    if (out.length <= maxChars) return out
  }

  // Shed expanded shapes, then auto-selected symbols, then explicitly requested symbols whole
  // (recording each omission explicitly; NEVER slicing mid-declaration).
  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    for (let s = states[i]!.symbolSlots.length - 1; s >= 0 && out.length > maxChars; s--) {
      const slot = states[i]!.symbolSlots[s]!
      if (slot.includeExpanded) {
        slot.includeExpanded = false
        reRender()
      }
    }
  }
  for (const dropRequested of [false, true]) {
    for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
      for (let s = states[i]!.symbolSlots.length - 1; s >= 0 && out.length > maxChars; s--) {
        const slot = states[i]!.symbolSlots[s]!
        if (Boolean(slot.symbol.requested) !== dropRequested) continue
        if (slot.includeDecl) {
          slot.includeDecl = false
          slot.includeMembers = false
          if (!states[i]!.omittedSymbolsForBudget.includes(slot.symbol.name)) {
            states[i]!.omittedSymbolsForBudget.push(slot.symbol.name)
          }
          reRender()
        }
      }
    }
  }
  return out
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
