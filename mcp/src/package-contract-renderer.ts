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
  CONTRACT_BATCH_HARD_MAX_CHARS,
  CONTRACT_BATCH_MAX_CHARS,
  CONTRACT_SINGLE_HARD_MAX_CHARS,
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
      const sugg = deduplicateSuggestions(missingSymbols, 3)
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
        const sugg = deduplicateSuggestions(group, 3)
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
    includeNotes: boolean
  }>
  includedTypes: Set<number>
  compactRefDecls: Map<number, string>
  includedBehaviorNotes: Set<number>
  includeMissingSuggestions: boolean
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
 * declaration that fits within `maxChars`: prioritizes required fields first, preserves
 * as many optional fields as fit, and explicitly lists all omitted member names so an
 * explicitly requested or direct input/output type is never silently dropped in favor of
 * unrelated smaller helpers.
 */
function summarizeObjectDeclarationCompact(declaration: string, maxChars: number): string | null {
  const clean = stripEmDashes(declaration).trim()
  if (clean.length <= maxChars || maxChars < 72) return null

  // Match `interface Foo ... { ... }` or `type Foo ... = { ... }`.
  const headMatch = /^(?:export\s+)?(?:declare\s+)?(interface|type)\s+[A-Za-z_$][\w$]*/.exec(clean)
  if (!headMatch) return null

  let openBrace = -1
  let angleDepth = 0
  let parenDepth = 0
  let sawEquals = headMatch[1] === 'interface'
  for (let i = headMatch[0].length; i < clean.length; i++) {
    const ch = clean[i]!
    if (ch === '<') angleDepth++
    else if (ch === '>' && angleDepth > 0) angleDepth--
    else if (ch === '(') parenDepth++
    else if (ch === ')' && parenDepth > 0) parenDepth--
    else if (angleDepth === 0 && parenDepth === 0) {
      if (ch === '=') sawEquals = true
      else if (ch === '{' && sawEquals) {
        openBrace = i
        break
      }
    }
  }
  if (openBrace < 0) return null

  const closeBrace = clean.lastIndexOf('}')
  if (closeBrace <= openBrace) return null
  const header = clean.slice(0, openBrace + 1).trimEnd()
  const trailing = clean.slice(closeBrace + 1).trim()
  const body = clean.slice(openBrace + 1, closeBrace)

  // Split top-level members inside `{ ... }`, tracking nested braces, brackets, strings, and comments.
  const members: ParsedObjectMember[] = []
  let depthBrace = 0
  let depthParen = 0
  let depthBracket = 0
  let depthAngle = 0
  let inLineComment = false
  let inBlockComment = false
  let quote: string | null = null
  let chunk = ''

  const pushMember = (raw: string): void => {
    // Strip block comments and trailing line comments from the member text.
    const noBlock = raw.replace(/\/\*[\s\S]*?\*\//g, '')
    const lines = noBlock
      .split('\n')
      .map((line) => {
        let q: string | null = null
        for (let idx = 0; idx < line.length; idx++) {
          const c = line[idx]!
          if (q) {
            if (c === '\\') {
              idx++
              continue
            }
            if (c === q) q = null
            continue
          }
          if (c === "'" || c === '"' || c === '`') {
            q = c
            continue
          }
          if (c === '/' && line[idx + 1] === '/') {
            return line.slice(0, idx).trimEnd()
          }
        }
        return line.trimEnd()
      })
      .map((l) => l.trim())
      .filter(Boolean)
    const collapsed = lines.join(' ').replace(/\s+/g, ' ').replace(/;\s*$/, '').trim()
    if (!collapsed) return
    const propMatch = /^(?:readonly\s+)?(['"][^'"]+['"]|[A-Za-z_$][\w$]*)(\??)\s*(?::|\()/.exec(
      collapsed,
    )
    const name = propMatch ? propMatch[1]!.replace(/^['"]|['"]$/g, '') : collapsed.slice(0, 24)
    const optional = propMatch ? propMatch[2] === '?' : false
    // Compact oversized inline object property types so required fields remain concise.
    let memberText = collapsed
    const colonIdx = collapsed.indexOf(':')
    if (colonIdx > 0 && collapsed.length > 96) {
      const lhs = collapsed.slice(0, colonIdx + 1)
      const rhs = collapsed.slice(colonIdx + 1).trim()
      memberText = `${lhs} ${compactMemberTypeText(rhs, 64)}`
    }
    members.push({ name, optional, text: `${memberText};` })
  }

  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!
    const next = body[i + 1]
    if (inLineComment) {
      if (ch === '\n') inLineComment = false
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false
        i++
      }
      continue
    }
    if (quote) {
      chunk += ch
      if (ch === '\\' && next !== undefined) {
        chunk += next
        i++
        continue
      }
      if (ch === quote) quote = null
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
      chunk += ch
      continue
    }
    if (ch === '{') depthBrace++
    else if (ch === '}' && depthBrace > 0) depthBrace--
    else if (ch === '(') depthParen++
    else if (ch === ')' && depthParen > 0) depthParen--
    else if (ch === '[') depthBracket++
    else if (ch === ']' && depthBracket > 0) depthBracket--
    else if (ch === '<') depthAngle++
    else if (ch === '>' && depthAngle > 0 && body[i - 1] !== '=') depthAngle--

    const atTop = depthBrace === 0 && depthParen === 0 && depthBracket === 0 && depthAngle === 0
    if (
      atTop &&
      (ch === ';' ||
        (ch === '\n' && chunk.trim().length > 0 && /[:,})>\]]$/.test(chunk.trim()) === false))
    ) {
      pushMember(chunk)
      chunk = ''
      continue
    }
    chunk += ch
  }
  pushMember(chunk)
  if (members.length === 0) return null

  const footer = `}${trailing}`
  const renderWith = (
    kept: readonly ParsedObjectMember[],
    omitted: readonly ParsedObjectMember[],
  ): string => {
    const inner = kept.map((m) => `  ${m.text}`)
    if (omitted.length > 0) {
      const names = omitted.map((m) => m.name)
      const maxNames = 8
      const shown = names.slice(0, maxNames).join(', ')
      const more = names.length > maxNames ? `, +${names.length - maxNames} more` : ''
      inner.push(`  /* omitted members (budget): ${shown}${more} */`)
    }
    return `${header}\n${inner.join('\n')}\n${footer}`
  }

  // Try comment-stripped complete declaration first.
  const strippedAll = renderWith(members, [])
  if (strippedAll.length <= maxChars) return strippedAll

  // Prioritize ALL required fields first, then optional fields in declaration order.
  const ordered = [...members.filter((m) => !m.optional), ...members.filter((m) => m.optional)]
  const kept: ParsedObjectMember[] = []
  const omitted: ParsedObjectMember[] = []
  for (let i = 0; i < ordered.length; i++) {
    const cand = ordered[i]!
    const trialKept = [...kept, cand]
    const trialOmitted = [...omitted, ...ordered.slice(i + 1)]
    if (renderWith(trialKept, trialOmitted).length <= maxChars) {
      kept.push(cand)
    } else {
      omitted.push(cand)
    }
  }
  if (kept.length === 0) {
    // At ultra-tight budgets, still try emitting a bare omission summary listing member names.
    const namesOnly = renderWith([], ordered)
    return namesOnly.length <= maxChars ? namesOnly : null
  }
  const finalText = renderWith(kept, omitted)
  return finalText.length <= maxChars ? finalText : null
}

/** Compact an oversized inline object member type cleanly at member boundaries under tight budgets. */
function compactMemberTypeText(typeStr: string, maxLen = 88): string {
  const clean = stripEmDashes(typeStr)
  if (clean.length <= maxLen || !clean.startsWith('{') || !clean.endsWith('}')) return clean
  const inner = clean.slice(1, -1).trim()
  const fields = inner
    .split(/;\s*/)
    .map((f) => f.trim())
    .filter(Boolean)
  if (fields.length <= 2) return clean
  const kept: string[] = []
  let used = 2
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i]!
    const remaining = fields.length - (i + 1)
    const suffix = remaining > 0 ? `; /* +${remaining} fields */` : ''
    const nextLen = used + (kept.length > 0 ? 2 : 0) + field.length + suffix.length + 2
    if (kept.length > 0 && nextLen > maxLen) break
    kept.push(field)
    used += (kept.length > 1 ? 2 : 0) + field.length
  }
  const omitted = fields.length - kept.length
  return omitted > 0 ? `{ ${kept.join('; ')}; /* +${omitted} fields */ }` : clean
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
    for (const decl of declsToRender) {
      out.push(stripEmDashes(decl))
    }
  }
  const selectedMembers = symbol.selectedMembers
  if (selectedMembers && selectedMembers.length > 0 && slot.includedMemberIndices.size > 0) {
    out.push(
      slot.includeDecl
        ? `// Selected members on ${symbol.name}:`
        : slot.compactMembers
          ? `// Selected members on ${symbol.name}:`
          : `// Selected members on ${symbol.name} (parent declaration omitted for budget):`,
    )
    const orderedIndices = [...slot.includedMemberIndices].sort((a, b) => a - b)
    for (const idx of orderedIndices) {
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
    out.push(`// ${stripEmDashes(symbol.expanded.label)} for ${symbol.name}:`)
    out.push(stripEmDashes(symbol.expanded.declaration))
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
  sections.push((state.useCompactHeader ? state.compactHeaderLines : state.headerLines).join('\n'))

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
        ...formatReferencedTypeLines(
          refType,
          contract.packageName,
          includeRefNotes,
          state.compactRefDecls.get(idx),
        ),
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
    if (!state.suppressNonCriticalFooters && state.omittedTypesForBudget.length > 0) {
      const shown = state.omittedTypesForBudget.slice(0, 4).join(', ')
      const more =
        state.omittedTypesForBudget.length > 4 ? `, +${state.omittedTypesForBudget.length - 4}` : ''
      omittedParts.push(`types: ${shown}${more}`)
    }
    if (omittedParts.length > 0) {
      footerLines.push(`Omitted (budget): ${omittedParts.join('; ')}.`)
    }
    if (!state.suppressNonCriticalFooters && contract.unresolvedTypes.length > 0) {
      const shown = contract.unresolvedTypes.slice(0, 4).join(', ')
      const more =
        contract.unresolvedTypes.length > 4 ? `, +${contract.unresolvedTypes.length - 4}` : ''
      footerLines.push(`Unresolved types: ${shown}${more}.`)
    }
    if (!state.suppressNonCriticalFooters && contract.omittedExports.length > 0) {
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
      const allRequested =
        contract.symbols.length > 0 && contract.symbols.every((s) => Boolean(s.requested))
      if (allRequested) {
        footerLines.push(`Other exports: +${contract.omittedExports.length}.`)
      } else {
        const shown = contract.omittedExports.slice(0, 4)
        const more =
          contract.omittedExports.length > shown.length
            ? `, +${contract.omittedExports.length - shown.length} more`
            : ''
        footerLines.push(
          `Other exports (${contract.omittedExports.length}): ${shown.join(', ')}${more}.`,
        )
      }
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
      : contract.source === 'catalog'
        ? ' (prospective catalog: project installation unverified)'
        : contract.source === 'registry'
          ? ' (prospective: not installed)'
          : ' (not installed)'
  const lines: string[] = [`## ${contract.importPath}${versionSuffix}${sourceTag}`]

  if (contract.source === 'installed' || contract.source === 'catalog') {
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

/** Minimal 1-line identity header used ONLY when an ultra-tight budget (e.g. 500 chars) needs space for members/decls. */
function buildCompactHeaderLines(contract: PackageContract): string[] {
  const versionSuffix = contract.version ? `@${contract.version}` : ''
  const sourceTag =
    contract.source === 'installed'
      ? ''
      : contract.source === 'catalog'
        ? ' (prospective catalog)'
        : ' (not installed)'
  const lines: string[] = [`## ${contract.importPath}${versionSuffix}${sourceTag}`]
  const fatal = contract.diagnostics.filter(
    (d) =>
      d.code === 'invalid_specifier' ||
      d.code === 'missing_package' ||
      d.code === 'missing_subpath' ||
      d.code === 'no_declarations',
  )
  for (const diag of fatal) {
    lines.push(`Warning: ${stripEmDashes(diag.message)}`)
  }
  if (contract.symbols.length === 0) {
    lines.push(...formatMissingDiagnostics(contract, false))
  }
  return lines
}

/** Trim an oversized string cleanly at line boundaries without ever leaving an unclosed code fence. */
function clampTextToBudget(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const note = `...(budget ${maxChars} chars)`
  const avail = Math.max(0, maxChars - note.length - 1)
  const lines = text.split('\n')
  const kept: string[] = []
  let used = 0
  let inFence = false
  for (const line of lines) {
    const isFence = /^\s*```/.test(line)
    const add = (kept.length > 0 ? 1 : 0) + line.length
    const closeReserve = isFence ? (inFence ? 0 : 4) : inFence ? 4 : 0
    if (used + add + closeReserve > avail) break
    kept.push(line)
    used += add
    if (isFence) inFence = !inFence
  }
  if (inFence) kept.push('```')
  const joined = kept.length > 0 ? `${kept.join('\n')}\n${note}` : note.slice(0, maxChars)
  return joined.length <= maxChars ? joined : joined.slice(0, maxChars)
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
  const hardCeiling =
    contracts.length === 1 ? CONTRACT_SINGLE_HARD_MAX_CHARS : CONTRACT_BATCH_HARD_MAX_CHARS
  const maxChars = Math.min(hardCeiling, Math.max(200, options.maxChars ?? defaultBudget))
  const toolStyle = options.toolStyle ?? 'mcp'
  const allowExamples = options.includeExamples !== false

  const states: PackageRenderState[] = contracts.map((contract) => ({
    contract,
    headerLines: buildHeaderLines(contract),
    compactHeaderLines: buildCompactHeaderLines(contract),
    useCompactHeader: false,
    suppressNonCriticalFooters: false,
    symbolSlots: contract.symbols.map((symbol) => ({
      symbol,
      includeDecl: false,
      includedMemberIndices: new Set<number>(),
      compactMembers: false,
      dropMemberDocs: false,
      includeExpanded: false,
      includeNotes: false,
    })),
    includedTypes: new Set<number>(),
    compactRefDecls: new Map<number, string>(),
    includedBehaviorNotes: new Set<number>(),
    includeMissingSuggestions: false,
    includeExample: false,
    showExamplePointer: false,
    omittedSymbolsForBudget: [],
    omittedTypesForBudget: [],
  }))

  const isBatch = states.length > 1
  const omitBatchFooter = options.omitBatchFooter === true
  const omittedPackagesForBudget: string[] = []

  const omittedPackagesLine = (): string | null =>
    omittedPackagesForBudget.length > 0
      ? `Omitted packages (budget ${maxChars} chars): ${omittedPackagesForBudget.join(', ')}.`
      : null

  const renderAll = (compactFooters: boolean): string => {
    const seenTypeDecls = isBatch ? new Map<string, string>() : undefined
    const rendered = states.map((st) =>
      renderOnePackage(st, toolStyle, compactFooters, isBatch, seenTypeDecls),
    )
    const joined = rendered.map((r) => r.text).join(SEP)
    const pkgOmitLine = omittedPackagesLine()
    if (compactFooters || omitBatchFooter) {
      return pkgOmitLine ? `${joined}\n\n${pkgOmitLine}` : joined
    }
    const trailingLines: string[] = []
    if (pkgOmitLine) trailingLines.push(pkgOmitLine)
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
  if (maxChars / states.length < 700) {
    for (const st of states) {
      if (st.contract.symbols.length > 0) st.useCompactHeader = true
    }
  }

  // Reserve aggregate omission space upfront when tight multi-package headers alone would leave
  // no room for even ONE real declaration or member (e.g. a 500-char multi-package batch).
  if (states.length > 1 && states.some((st) => st.symbolSlots.length > 0)) {
    while (states.length > 1 && renderAll(true).length + 140 > maxChars) {
      const removed = states.pop()!
      omittedPackagesForBudget.unshift(removed.contract.importPath)
    }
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
        if (!fits(maxChars, useCompactAllocation)) {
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
      if (!fits(maxChars, useCompactAllocation)) {
        slot.includeDecl = false
      }
      if (st.suppressNonCriticalFooters) {
        st.suppressNonCriticalFooters = false
        if (!fits(maxChars, useCompactAllocation)) {
          st.suppressNonCriticalFooters = true
        }
      }
    }
    return slot.includedMemberIndices.size > 0
  }

  const tryIncludeCompactSymbol = (
    slot: PackageRenderState['symbolSlots'][number],
    compactModeFlag: boolean,
  ): boolean => {
    if (slot.symbol.declarations.length === 0) return false
    const prevInclude = slot.includeDecl
    const prevCompact = slot.compactDecls
    slot.includeDecl = false
    slot.compactDecls = undefined
    const baseline = renderAll(compactModeFlag).length
    const avail = maxChars - baseline - 24
    if (avail < 72) {
      slot.includeDecl = prevInclude
      slot.compactDecls = prevCompact
      return false
    }
    const perDeclBudget = Math.floor(avail / slot.symbol.declarations.length)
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
    if (!anyCompacted) {
      slot.includeDecl = prevInclude
      slot.compactDecls = prevCompact
      return false
    }
    slot.compactDecls = compacted
    slot.includeDecl = true
    if (fits(maxChars, compactModeFlag)) return true
    slot.compactDecls = prevCompact
    slot.includeDecl = prevInclude
    return false
  }

  const tryIncludeCompactRefType = (
    st: PackageRenderState,
    refIdx: number,
    compactModeFlag: boolean,
  ): boolean => {
    const refType = st.contract.referencedTypes[refIdx]
    if (!refType) return false
    const hadType = st.includedTypes.has(refIdx)
    const prevCompact = st.compactRefDecls.get(refIdx)
    st.includedTypes.delete(refIdx)
    st.compactRefDecls.delete(refIdx)
    const baseline = renderAll(compactModeFlag).length
    const avail = maxChars - baseline - 32
    const summary =
      avail >= 72 ? summarizeObjectDeclarationCompact(refType.declaration, avail) : null
    if (!summary) {
      if (hadType) st.includedTypes.add(refIdx)
      if (prevCompact !== undefined) st.compactRefDecls.set(refIdx, prevCompact)
      return false
    }
    st.compactRefDecls.set(refIdx, summary)
    st.includedTypes.add(refIdx)
    if (fits(maxChars, compactModeFlag)) return true
    st.includedTypes.delete(refIdx)
    st.compactRefDecls.delete(refIdx)
    if (hadType) st.includedTypes.add(refIdx)
    if (prevCompact !== undefined) st.compactRefDecls.set(refIdx, prevCompact)
    return false
  }

  // Layer 1A..1C wrapped so if a tight multi-package batch fits ZERO declarations across all kept
  // packages, we drop a trailing package into `omittedPackagesForBudget` and retry so the kept
  // package(s) actually deliver usable declarations/members instead of empty headers.
  const allocateLayer1 = (): void => {
    const curMaxSymCount = Math.max(0, ...states.map((st) => st.symbolSlots.length))
    // Layer 1A: Reserve EVERY explicitly requested symbol's requested members / signature FIRST,
    // round-robin across all packages BEFORE expanding any depth-1 referenced types or nested shapes,
    // so explicitly requested exports and members are never starved by secondary details.
    // When an explicitly requested interface/object type does not fit in full, emit a compact
    // structural summary (required fields + explicit omitted member list) instead of silently
    // dropping it in favor of smaller helpers.
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        const slot = st.symbolSlots[symIdx]
        if (!slot || !slot.symbol.requested) continue
        const hasMembers = Boolean(slot.symbol.selectedMembers?.length)
        if (hasMembers) {
          if (allocateRequestedMembersFirst(st, slot)) continue
          slot.includeDecl = true
          if (fits(maxChars, useCompactAllocation)) continue
          slot.includeDecl = false
          if (tryIncludeCompactSymbol(slot, useCompactAllocation)) continue
          st.omittedSymbolsForBudget.push(slot.symbol.name)
          continue
        }
        slot.includeDecl = true
        if (fits(maxChars, useCompactAllocation)) continue
        slot.includeDecl = false
        if (tryIncludeCompactSymbol(slot, useCompactAllocation)) continue
        st.omittedSymbolsForBudget.push(slot.symbol.name)
      }
    }

    // Layer 1B-i: Expand resolved props/shapes for ALL explicitly requested components, types,
    // and consts FIRST (round-robin across packages & symbols) so secondary referenced event types
    // on symbol 0 never starve symbol 1/2's props projection (e.g. Button + Input + Textarea <= 2k).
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
        const preferExpandedFirst =
          Boolean(slot.symbol.expanded) &&
          (slot.symbol.kind === 'component' ||
            slot.symbol.kind === 'type' ||
            slot.symbol.kind === 'const')
        if (!preferExpandedFirst) continue
        slot.includeExpanded = true
        if (!fits(maxChars, useCompactAllocation)) slot.includeExpanded = false
      }
    }

    // Layer 1B-ii: Expand direct depth-1 input/output types (and remaining expanded shapes) for
    // explicitly requested symbols that fit in Pass 1A (round-robin across packages & symbols).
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
        const hasExpanded = Boolean(slot.symbol.expanded) && !slot.includeExpanded
        const directRefs = directDepth1IndicesForSymbol(st.contract, symIdx, slot.symbol).filter(
          (idx) => !st.includedTypes.has(idx),
        )
        for (const idx of directRefs) {
          st.includedTypes.add(idx)
          if (!fits(maxChars, useCompactAllocation)) {
            st.includedTypes.delete(idx)
            tryIncludeCompactRefType(st, idx, useCompactAllocation)
          }
        }
        if (hasExpanded) {
          slot.includeExpanded = true
          if (!fits(maxChars, useCompactAllocation)) slot.includeExpanded = false
        }
      }
    }

    // Layer 1C: Auto-selected symbols (when caller did not specify `symbols`): indivisible usable
    // contract unit per symbol `(signature + requested members + direct depth-1 types + expanded shape)`
    // so bare-contract views keep primary callables paired with their options interfaces.
    for (let symIdx = 0; symIdx < curMaxSymCount; symIdx++) {
      for (const st of states) {
        const slot = st.symbolSlots[symIdx]
        if (!slot || slot.symbol.requested) continue
        const memberCount = slot.symbol.selectedMembers?.length ?? 0
        const hasMembers = memberCount > 0
        const hasExpanded = Boolean(slot.symbol.expanded)
        const directRefs = directDepth1IndicesForSymbol(st.contract, symIdx, slot.symbol).filter(
          (idx) => !st.includedTypes.has(idx),
        )

        if (hasMembers) {
          if (allocateRequestedMembersFirst(st, slot)) {
            for (const idx of directRefs) {
              st.includedTypes.add(idx)
              if (!fits(maxChars, useCompactAllocation)) st.includedTypes.delete(idx)
            }
            continue
          }
        }

        // Try the ENTIRE indivisible usable contract unit together.
        slot.includeDecl = true
        slot.includedMemberIndices = new Set(Array.from({ length: memberCount }, (_, idx) => idx))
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

        // If even `decl + members` overflowed, fall back to member-first allocation or decl alone.
        for (const idx of directRefs) st.includedTypes.delete(idx)
        slot.includeExpanded = false
        if (hasMembers && allocateRequestedMembersFirst(st, slot)) continue
        slot.includedMemberIndices.clear()
        slot.includeDecl = true
        if (fits(maxChars, useCompactAllocation)) continue

        // Decl alone still overflows: omit cleanly and record explicit omission.
        slot.includeDecl = false
        slot.includedMemberIndices.clear()
        st.omittedSymbolsForBudget.push(slot.symbol.name)
      }
    }
  }

  allocateLayer1()
  while (
    states.length > 1 &&
    states.some((st) => st.symbolSlots.length > 0) &&
    !states.some((st) =>
      st.symbolSlots.some((slot) => slot.includeDecl || slot.includedMemberIndices.size > 0),
    )
  ) {
    const removed = states.pop()!
    omittedPackagesForBudget.unshift(removed.contract.importPath)
    for (const st of states) {
      st.omittedSymbolsForBudget.length = 0
      st.omittedTypesForBudget.length = 0
      st.includedTypes.clear()
      st.compactRefDecls.clear()
      for (const slot of st.symbolSlots) {
        slot.includeDecl = false
        slot.compactDecls = undefined
        slot.includedMemberIndices.clear()
        slot.compactMembers = false
        slot.dropMemberDocs = false
        slot.includeExpanded = false
        slot.includeNotes = false
      }
    }
    allocateLayer1()
  }

  const maxSymCount = Math.max(0, ...states.map((st) => st.symbolSlots.length))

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
        if (
          !tryIncludeCompactRefType(st, refIdx, useCompactAllocation) &&
          !st.omittedTypesForBudget.includes(refType.name)
        ) {
          st.omittedTypesForBudget.push(refType.name)
        }
      }
    }
  }

  // Layer 2b: Deduplicated missing-symbol/member closest suggestions (<=3 suggestions, compact;
  // placed after Layer 1 usable contracts + direct depth-1 types, before verbose package notes).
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

  // Layer 2c: Compact depth-2 union/discriminant types (e.g. `AccountFailureReason`) before
  // package-wide runtime notes so discriminated result branches are complete inside 2,000 chars.
  for (let refIdx = 0; refIdx < maxRefCount; refIdx++) {
    for (const st of states) {
      const refType = st.contract.referencedTypes[refIdx]
      if (
        !refType ||
        refType.depth !== 2 ||
        isFrameworkPlumbingRef(refType) ||
        st.includedTypes.has(refIdx) ||
        !/^type\s+\w+\s*=/.test(refType.declaration) ||
        refType.declaration.length > 360
      ) {
        continue
      }
      st.includedTypes.add(refIdx)
      if (!fits(maxChars, useCompactAllocation)) {
        st.includedTypes.delete(refIdx)
        if (
          !tryIncludeCompactRefType(st, refIdx, useCompactAllocation) &&
          !st.omittedTypesForBudget.includes(refType.name)
        ) {
          st.omittedTypesForBudget.push(refType.name)
        }
      }
    }
  }

  // Layer 2d: Installed-package runtime behavior notes (~500-900 chars when present, round-robin)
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

  // Layer 3b: Remaining nested domain referenced types (depth >= 2, round-robin across packages)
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
        if (
          !tryIncludeCompactRefType(st, refIdx, useCompactAllocation) &&
          !st.omittedTypesForBudget.includes(refType.name)
        ) {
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
    const bIndices = [...states[i]!.includedBehaviorNotes].sort((a, b) => b - a)
    for (const idx of bIndices) {
      states[i]!.includedBehaviorNotes.delete(idx)
      reRender()
      if (out.length <= maxChars) break
    }
  }
  for (let i = states.length - 1; i >= 0 && out.length > maxChars; i--) {
    if (states[i]!.includeMissingSuggestions) {
      states[i]!.includeMissingSuggestions = false
      reRender()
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
      if (minDepth === 1 && tryIncludeCompactRefType(bestState, bestVictim, compactMode)) {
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
  if (out.length <= maxChars) return out

  // Switch to compact explicit footers and compact headers BEFORE dropping any expanded/symbol.
  if (!compactMode) {
    compactMode = true
    reRender()
    if (out.length <= maxChars) return out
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
  if (out.length <= maxChars) return out

  // Shed expanded shapes, then auto-selected symbols, then explicitly requested symbols whole
  // (dropping parent declarations before shedding individual requested members; NEVER slicing mid-declaration).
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
    if (dropRequested && states.length > 1 && out.length > maxChars) {
      // Before shedding explicitly requested declarations/members from kept packages in a tight
      // multi-package batch (e.g. 500 chars), drop trailing packages cleanly so earlier packages
      // retain real declarations/members instead of emitting empty headers.
      while (states.length > 1 && out.length > maxChars) {
        const removed = states.pop()!
        omittedPackagesForBudget.unshift(removed.contract.importPath)
        reRender()
      }
      if (out.length <= maxChars) return out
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
        if (slot.includedMemberIndices.size > 0 && !slot.compactMembers && out.length > maxChars) {
          slot.compactMembers = true
          reRender()
          if (out.length <= maxChars) break
        }
        if (slot.includedMemberIndices.size > 0 && !slot.dropMemberDocs && out.length > maxChars) {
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
          if (dropRequested && slot.includeDecl && tryIncludeCompactSymbol(slot, compactMode)) {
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
              omittedPackagesForBudget.unshift(removed.contract.importPath)
              reRender()
            }
            if (out.length <= maxChars) return out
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
  if (out.length <= maxChars) return out

  // Hard aggregate budget guarantee: if multiple package headers + omission notes STILL exceed
  // `maxChars` (e.g. a 500-char multi-package batch), drop trailing packages cleanly and emit ONE
  // aggregate omission line reserving its exact space upfront so output NEVER exceeds `maxChars`.
  if (states.length > 1) {
    while (states.length > 1) {
      const removed = states.pop()!
      omittedPackagesForBudget.unshift(removed.contract.importPath)
      const candidate = renderAll(true)
      if (candidate.length <= maxChars) return candidate
    }
    const pkgOmit = omittedPackagesLine()
    const firstOnly = renderOnePackage(states[0]!, toolStyle, true, true).text
    if (pkgOmit) {
      const availForFirst = maxChars - pkgOmit.length - 2
      if (availForFirst >= 60) {
        return `${clampTextToBudget(firstOnly, availForFirst)}\n\n${pkgOmit}`
      }
      return clampTextToBudget(`${firstOnly}\n\n${pkgOmit}`, maxChars)
    }
    return clampTextToBudget(firstOnly, maxChars)
  }

  return clampTextToBudget(out, maxChars)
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
