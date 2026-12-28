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
 *   Layer 0: Package header (importPath + version), wiring/env, critical diagnostics
 *   Layer 1: Required callable signatures (all overloads) and requested member contracts
 *   Layer 2: Expanded component/mapped shapes and direct (depth-1) input/output types
 *   Layer 3: Nested (depth-2+) referenced types and concise behavioral notes
 *   Layer 4: Complete minimal runnable examples (omitted whole if they do not fit; never sliced)
 *   Layer 5: Explicit omission, unresolved-type, and continuation markers
 *
 * Never renders individual documents at full length only to chop them afterwards,
 * never slices a declaration or runnable example mid-statement, never drops callable
 * signatures to keep examples, and emits zero em-dashes (`\u2014`).
 *
 * @module
 */

import { CLI_COMMAND } from '#cli-command'

import {
  CONTRACT_BATCH_MAX_CHARS,
  CONTRACT_SINGLE_MAX_CHARS,
  type ContractReferencedType,
  type ContractSymbol,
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
    return `${CLI_COMMAND} docs ${spec}`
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
  includeExample: boolean
  showExamplePointer: boolean
  omittedSymbolsForBudget: string[]
  omittedTypesForBudget: string[]
}

function formatSymbolLines(slot: PackageRenderState['symbolSlots'][number]): string[] {
  const { symbol } = slot
  const out: string[] = []
  if (slot.includeDecl && symbol.declarations.length > 0) {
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

function formatReferencedTypeLines(refType: ContractReferencedType, pkgName: string): string[] {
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
  if (refType.note) {
    out.push(`// Note (${refType.name}): ${stripEmDashes(refType.note)}`)
  }
  return out
}

function renderOnePackage(
  state: PackageRenderState,
  toolStyle: 'mcp' | 'ide' | 'cli',
  includeFooters: boolean,
): string {
  const { contract } = state
  const sections: string[] = []

  // Header + wiring + diagnostics
  sections.push(state.headerLines.join('\n'))

  // TypeScript declarations + expanded shapes + referenced types inside ONE clean fenced block
  const tsLines: string[] = []
  for (const slot of state.symbolSlots) {
    const lines = formatSymbolLines(slot)
    if (lines.length > 0) {
      if (tsLines.length > 0) tsLines.push('')
      tsLines.push(...lines)
    }
  }

  const orderedTypes = [...state.includedTypes].sort((a, b) => a - b)
  if (orderedTypes.length > 0) {
    if (tsLines.length > 0) tsLines.push('', '// Referenced types:')
    for (const idx of orderedTypes) {
      const refType = contract.referencedTypes[idx]!
      tsLines.push(...formatReferencedTypeLines(refType, contract.packageName))
    }
  }

  if (tsLines.length > 0) {
    sections.push(['```ts', ...tsLines, '```'].join('\n'))
  }

  // Example (only whole, never sliced)
  if (state.includeExample && contract.example) {
    const label =
      contract.example.sourcePackage !== contract.packageName
        ? `Example (${contract.example.sourcePackage}):`
        : 'Example:'
    sections.push(`${label}\n\`\`\`ts\n${stripEmDashes(contract.example.code.trimEnd())}\n\`\`\``)
  } else if (state.showExamplePointer && contract.example) {
    sections.push(examplePointer(contract.example.sourcePackage, toolStyle))
  }

  // Explicit omission, unresolved-type, and continuation footers
  if (includeFooters) {
    const footerLines: string[] = []
    if (state.omittedSymbolsForBudget.length > 0) {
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
    if (footerLines.length > 0) {
      sections.push(footerLines.join('\n'))
    }
  }

  return sections.join('\n\n')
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

  const critical = contract.diagnostics.filter(
    (d) =>
      d.code === 'invalid_specifier' ||
      d.code === 'missing_package' ||
      d.code === 'missing_subpath' ||
      d.code === 'missing_symbol' ||
      d.code === 'missing_member' ||
      d.code === 'no_declarations',
  )
  for (const diag of critical) {
    const sugg =
      diag.suggestions && diag.suggestions.length > 0
        ? ` Suggestions: ${diag.suggestions.join(', ')}.`
        : ''
    lines.push(`Warning: ${stripEmDashes(diag.message)}${sugg}`)
  }

  return lines
}

/**
 * Render one or more resolved {@link PackageContract}s within a SINGLE unified budget.
 * Allocates headers -> callable signatures & requested members -> expanded shapes & depth-1
 * input/output types -> nested types & notes -> complete runnable examples -> omission footers.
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
    includeExample: false,
    showExamplePointer: false,
    omittedSymbolsForBudget: [],
    omittedTypesForBudget: [],
  }))

  const renderAll = (includeFooters: boolean): string => {
    const joined = states.map((st) => renderOnePackage(st, toolStyle, includeFooters)).join(SEP)
    if (!includeFooters) return joined
    const hasContinuation = states.some(
      (st) =>
        st.contract.omittedExports.length > 0 ||
        st.omittedTypesForBudget.length > 0 ||
        st.omittedSymbolsForBudget.length > 0,
    )
    if (!hasContinuation) return joined
    const sample = states.find(
      (st) =>
        st.contract.omittedExports.length > 0 ||
        st.omittedTypesForBudget.length > 0 ||
        st.omittedSymbolsForBudget.length > 0,
    )!
    const hint = `Inspect more symbols via ${continuationCall(
      sample.contract.packageName,
      sample.contract.subpath,
      '"<symbol>"',
      toolStyle,
    )}`
    return `${joined}\n\n${hint}`
  }

  // Always measure against the full output INCLUDING explicit omission/unresolved footers
  // so footers are NEVER silently dropped to fit late additions.
  const fits = (budget: number): boolean => renderAll(true).length <= budget

  // Layer 1: Primary callable declarations & requested member contracts (round-robin across packages)
  const maxSymCount = Math.max(0, ...states.map((st) => st.symbolSlots.length))
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot) continue
      const hasMembers = Boolean(slot.symbol.selectedMembers?.length)
      slot.includeDecl = true
      slot.includeMembers = hasMembers
      if (!fits(maxChars)) {
        // If both decl + members overflowed, try decl alone first; if decl alone still overflows,
        // revert cleanly and record omission.
        if (hasMembers) {
          slot.includeMembers = false
          if (!fits(maxChars)) {
            slot.includeDecl = false
            st.omittedSymbolsForBudget.push(slot.symbol.name)
          }
        } else {
          slot.includeDecl = false
          st.omittedSymbolsForBudget.push(slot.symbol.name)
        }
      }
    }
  }

  // Layer 2a: Expanded component/mapped shapes (round-robin across packages)
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot || !slot.includeDecl || !slot.symbol.expanded) continue
      slot.includeExpanded = true
      if (!fits(maxChars)) {
        slot.includeExpanded = false
      }
    }
  }

  // Layer 2b: Direct depth-1 referenced input/output types (round-robin across packages)
  const maxRefCount = Math.max(0, ...states.map((st) => st.contract.referencedTypes.length))
  for (let refIdx = 0; refIdx < maxRefCount; refIdx++) {
    for (const st of states) {
      const refType = st.contract.referencedTypes[refIdx]
      if (!refType || refType.depth !== 1) continue
      st.includedTypes.add(refIdx)
      if (!fits(maxChars)) {
        st.includedTypes.delete(refIdx)
        st.omittedTypesForBudget.push(refType.name)
      }
    }
  }

  // Layer 3a: Nested referenced types (depth >= 2, round-robin across packages)
  for (let refIdx = 0; refIdx < maxRefCount; refIdx++) {
    for (const st of states) {
      const refType = st.contract.referencedTypes[refIdx]
      if (!refType || refType.depth < 2) continue
      st.includedTypes.add(refIdx)
      if (!fits(maxChars)) {
        st.includedTypes.delete(refIdx)
        st.omittedTypesForBudget.push(refType.name)
      }
    }
  }

  // Layer 3b: Concise behavioral notes from JSDoc
  for (let symIdx = 0; symIdx < maxSymCount; symIdx++) {
    for (const st of states) {
      const slot = st.symbolSlots[symIdx]
      if (!slot || !slot.includeDecl || !slot.symbol.notes?.length) continue
      slot.includeNotes = true
      if (!fits(maxChars)) {
        slot.includeNotes = false
      }
    }
  }

  // Layer 4: Complete minimal runnable examples (ONLY AFTER signatures & types; NEVER sliced)
  if (allowExamples) {
    for (const st of states) {
      if (!st.contract.example) continue
      st.includeExample = true
      if (!fits(maxChars)) {
        st.includeExample = false
        st.showExamplePointer = true
        if (!fits(maxChars)) {
          st.showExamplePointer = false
        }
      }
    }
  }

  // Layer 5: Finalize with explicit footers against the real `maxChars` ceiling.
  let out = renderAll(true)
  if (out.length <= maxChars) return out

  // If omission footers pushed slightly past `maxChars`, shed optional example pointers, examples,
  // notes, and trailing referenced types (depth >= 2 first, then deepest/last) while PRESERVING
  // Layer 1 callable signatures and explicit omission/unresolved footers.
  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    if (states[i]!.showExamplePointer) {
      states[i]!.showExamplePointer = false
      out = renderAll(true)
    }
  }
  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    if (states[i]!.includeExample) {
      states[i]!.includeExample = false
      states[i]!.showExamplePointer = true
      out = renderAll(true)
      if (out.length > maxChars) {
        states[i]!.showExamplePointer = false
        out = renderAll(true)
      }
    }
  }
  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    for (const slot of states[i]!.symbolSlots) {
      if (slot.includeNotes) {
        slot.includeNotes = false
        out = renderAll(true)
        if (out.length <= maxChars) break
      }
    }
  }
  for (const minDepth of [2, 1]) {
    while (out.length > maxChars) {
      // Drop fairly from the package holding the MOST included referenced types at >= minDepth
      // (tie-breaking by largest declaration) so a package with only 1 critical depth-1 type
      // like `DateFormatOptions` is never starved by an earlier package with many types.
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
      out = renderAll(true)
    }
  }
  if (out.length <= maxChars) return out

  // Still slightly over (e.g. long footer lines): try without optional footers.
  const withoutFooters = renderAll(false)
  if (withoutFooters.length <= maxChars) return withoutFooters

  // Tight ceiling fallback: trim whole lines cleanly (never mid-line or leaving an unclosed fence).
  const rawLines = withoutFooters.split('\n')
  const kept: string[] = []
  let used = 0
  let inFence = false
  for (const line of rawLines) {
    const isFenceLine = /^```/.test(line.trim())
    const closeReserve = inFence && !isFenceLine ? 4 : 0
    const add = (kept.length > 0 ? 1 : 0) + line.length
    if (used + add + closeReserve <= maxChars) {
      kept.push(line)
      used += add
      if (isFenceLine) inFence = !inFence
    } else {
      if (inFence) kept.push('```')
      break
    }
  }
  return kept.join('\n')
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
