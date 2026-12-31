// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/package-doc-search.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

/**
 * Literal, bounded README/type-reference search. Owned by mlcl (`src/lib/package-doc-search.ts`);
 * molecule-mcp carries a generated copy and molecule-dev a byte-identical one (both checked).
 */

/** One installed declaration file; paths are relative to the package root. */
export interface DocDeclaration {
  path: string
  text: string
}

/** Caller surface selecting the doc tool name emitted in truncation hints and optional budget. */
export interface SearchPackageDocOptions {
  /** `'mcp'` (default) emits `read_package_doc`; `'ide'` emits `read_molecule_doc`. */
  toolStyle?: 'mcp' | 'ide'
  /** Optional total character cap overriding {@link DOC_SEARCH_TOTAL_CHARS} for single-pass batch budgeting. */
  maxTotalChars?: number
}

/** Search output fits beneath a compact token budget so callers do not replay huge doc blocks. */
export const DOC_SEARCH_TOTAL_CHARS = 4_200
const TERM_CHARS = 2_200
const EXACT_TERM_CHARS = 3_600
const SOURCE_CHARS = 1_300
const EXACT_SOURCE_CHARS = 3_400
const DECLARATION_CHARS = 1_300
const EXACT_DECLARATION_CHARS = 3_200
const MATCH_LINE_CHARS = 600
const CLOSE_SYMBOL_DECL_CHARS = 1_200
const COMPACT_SECTION_MAX_CHARS = 1_500
/** Maximum distinct README sections emitted per term in multi-term searches to avoid noisy tails. */
const MAX_README_SECTIONS_MULTI_TERM = 3
const TRUNCATED_DECL_HINT_MCP =
  '…(declaration truncated; call read_package_doc({ name, view: "contract", symbols: ["<symbol>"] }), read_package_doc({ name, section: "<symbol>" }), or read_package_doc({ name, sections: [...] }) for the complete API)'
const TRUNCATED_DECL_HINT_IDE =
  '…(declaration truncated; call read_molecule_doc({ name, view: "contract", symbols: ["<symbol>"] }), read_molecule_doc({ name, section: "<symbol>" }), or read_molecule_doc({ requests: [...] }) for the complete API)'

/** Headings holding package install/dependency/license boilerplate skipped for plain-word queries. */
const BOILERPLATE_HEADINGS = new Set([
  'installation',
  'runtime dependencies',
  'peer dependencies',
  'dev dependencies',
  'dependencies',
  'license',
])

function isBoilerplateHeading(heading: string): boolean {
  return BOILERPLATE_HEADINGS.has(heading.replace(/`/g, '').trim().toLowerCase())
}

/**
 * True when a search term is a plain word or plain-word phrase that should skip
 * Installation / Dependencies / License boilerplate sections (never skipping
 * `@molecule/...` package names, `install`/`dependenc*`/`licens*`, or code symbols).
 */
function shouldSkipBoilerplate(term: string): boolean {
  const trimmed = term.trim()
  if (!trimmed) return false
  if (trimmed.includes('@') || trimmed.includes('/')) return false
  if (/\b(?:install\w*|dependenc\w*|licens\w*)\b/i.test(trimmed)) return false
  if (/[a-z][A-Z]|[_$().[\]]|^[A-Z][A-Z0-9_]+$|^--/.test(trimmed)) return false
  return /^[a-zA-Z0-9][a-zA-Z0-9\s-]*$/.test(trimmed)
}

/**
 * Water-fill `totalBudget` across multiple terms so every term gets its guaranteed
 * floor first and unused surplus from shorter/empty terms redistributes round-robin
 * to remaining hungry terms.
 */
function allocateTermBudgets(
  demands: readonly number[],
  floors: readonly number[],
  totalBudget: number,
): number[] {
  const count = demands.length
  if (count === 0) return []
  if (count === 1) return [Math.min(demands[0]!, totalBudget)]
  const budgets = new Array<number>(count).fill(0)
  const effectiveFloors = demands.map((demand, i) => Math.min(demand, floors[i] ?? 0))
  const floorSum = effectiveFloors.reduce((sum, n) => sum + n, 0)
  const nonFloorCount = effectiveFloors.filter((f, i) => f === 0 && demands[i]! > 0).length
  const nonFloorReserve = Math.min(nonFloorCount * 160, Math.floor(totalBudget * 0.25))
  const maxFloorPool = Math.max(0, totalBudget - nonFloorReserve)
  if (floorSum > 0) {
    const scale = floorSum > maxFloorPool ? maxFloorPool / floorSum : 1
    for (let i = 0; i < count; i++) {
      budgets[i] = Math.floor(effectiveFloors[i]! * scale)
    }
  }
  let remaining = Math.max(0, totalBudget - budgets.reduce((sum, n) => sum + n, 0))
  while (remaining > 0) {
    const hungry: number[] = []
    for (let i = 0; i < count; i++) {
      if (budgets[i]! < demands[i]!) hungry.push(i)
    }
    if (hungry.length === 0) break
    const share = Math.floor(remaining / hungry.length)
    if (share === 0) {
      for (let k = 0; k < remaining && k < hungry.length; k++) {
        budgets[hungry[k]!]! += 1
      }
      break
    }
    let granted = 0
    for (const idx of hungry) {
      const add = Math.min(share, demands[idx]! - budgets[idx]!)
      budgets[idx]! += add
      granted += add
    }
    remaining -= granted
    if (granted === 0) break
  }
  return budgets
}

const EXPORTED_SYMBOL_RE =
  /^\s*(?:(?:export|declare|default|abstract)\s+)+(interface|type|class|function|const|let|var|enum|namespace)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/

const SEARCH_STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'do',
  'does',
  'for',
  'from',
  'has',
  'have',
  'how',
  'if',
  'in',
  'into',
  'is',
  'it',
  'its',
  'of',
  'on',
  'or',
  'should',
  'that',
  'the',
  'their',
  'this',
  'to',
  'via',
  'what',
  'when',
  'where',
  'which',
  'with',
  'without',
])

const GENERIC_SYMBOL_TOKENS = new Set([
  'config',
  'configuration',
  'data',
  'error',
  'input',
  'item',
  'items',
  'list',
  'option',
  'options',
  'param',
  'params',
  'props',
  'record',
  'request',
  'response',
  'result',
  'results',
  'settings',
  'state',
  'type',
  'types',
  'value',
  'values',
])

function splitSymbolTokens(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

function singularSymbolToken(token: string): string {
  if (token.length <= 3 || token.endsWith('ss') || !token.endsWith('s')) return token
  if (token.endsWith('ies')) return `${token.slice(0, -3)}y`
  return token.slice(0, -1)
}

function symbolTokenSimilarity(a: string, b: string): number {
  if (a === b) return 1
  if (singularSymbolToken(a) === singularSymbolToken(b)) return 0.95
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.75
  return 0
}

/**
 * Extract deduplicated substantive query tokens for multi-word natural-language queries
 * (ignoring stop words). Single-word queries return `[]` so symbol-lookup behavior stays exact.
 */
function extractFallbackQueryTokens(term: string): string[] {
  const trimmed = term.trim()
  if (!/\s/.test(trimmed)) return []
  const rawWords = trimmed.split(/\s+/).filter(Boolean)
  if (rawWords.length < 2) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of rawWords) {
    for (const tok of splitSymbolTokens(raw)) {
      if (tok.length < 2 || SEARCH_STOP_WORDS.has(tok)) continue
      const canon = singularSymbolToken(tok)
      if (seen.has(canon)) continue
      seen.add(canon)
      out.push(tok)
    }
  }
  return out.length >= 2 ? out : []
}

/** Match substantive query tokens against a candidate token list (exact, singular, or strong prefix). */
function matchFallbackTokens(
  queryTokens: readonly string[],
  candidateTokens: readonly string[],
): string[] {
  if (candidateTokens.length === 0) return []
  const exactSet = new Set(candidateTokens)
  const singularSet = new Set(candidateTokens.map(singularSymbolToken))
  const matched: string[] = []
  for (const qt of queryTokens) {
    const qSing = singularSymbolToken(qt)
    if (exactSet.has(qt) || singularSet.has(qSing)) {
      matched.push(qt)
      continue
    }
    if (
      qt.length >= 4 &&
      candidateTokens.some((ct) => ct.startsWith(qt) || (ct.length >= 4 && qt.startsWith(ct)))
    ) {
      matched.push(qt)
    }
  }
  return matched
}

/** Extract a bare symbol name from queries like `MarkdownBlock`, `interface MarkdownBlock`, or `createProvider(`. */
function extractSymbolTerm(term: string): string | null {
  const stripped = term
    .trim()
    .replace(
      /^(?:export\s+)?(?:declare\s+)?(?:default\s+)?(?:abstract\s+)?(?:interface|type|class|function|const|let|var|enum|namespace)\s+/,
      '',
    )
    .replace(/\(\s*\)?$/, '')
    .trim()
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(stripped) ? stripped : null
}

/** True when a declaration block defines the exact public symbol named by `term`. */
function isExactSymbolDeclaration(
  lines: readonly string[],
  start: number,
  end: number,
  term: string,
): boolean {
  const symbol = extractSymbolTerm(term)
  if (!symbol) return false
  const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(
    `^\\s*(?:(?:export|declare|default|abstract)\\s+)*(?:interface|type|class|function|const|let|var|enum|namespace)\\s+${escaped}\\b`,
  )
  for (let i = start; i <= end; i++) {
    if (re.test(lines[i])) return true
  }
  return false
}

/** Validate the scalar/array input before opening any package files. */
export function parseDocSearch(value: unknown): string[] {
  const terms = typeof value === 'string' ? [value] : value
  if (
    !Array.isArray(terms) ||
    terms.length < 1 ||
    terms.length > 6 ||
    terms.some((term) => typeof term !== 'string' || !term.trim() || term.length > 200)
  )
    throw new Error(
      '`search` must be one non-empty string or 1–6 non-empty strings (max 200 characters each).',
    )
  return terms
}

/** Locate top-level declaration starts without treating quoted/commented braces as structure. */
function declarationRanges(lines: string[]): Array<[number, number]> {
  const masked = lines
    .join('\n')
    .replace(
      /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,
      (text) => text.replace(/[^\n]/g, ' '),
    )
    .split('\n')
  const starts: number[] = []
  let depth = 0
  for (let i = 0; i < masked.length; i++) {
    if (
      depth === 0 &&
      /^\s*(?:(?:export|declare|default|abstract)\s+)*(?:interface|type|class|function|const|let|var|enum|namespace|module|global|import|export)\b/.test(
        masked[i],
      )
    ) {
      // The preceding comment belongs to this declaration, not the previous export.
      let start = i
      while (start > 0 && !masked[start - 1].trim()) start--
      while (start < i && !lines[start].trim()) start++
      starts.push(start)
    }
    for (const char of masked[i]) {
      if ('{[('.includes(char)) depth++
      if ('}])'.includes(char)) depth = Math.max(0, depth - 1)
    }
  }
  if (starts[0] !== 0) starts.unshift(0)
  return starts.map((start, i) => [start, (starts[i + 1] ?? lines.length) - 1])
}

/** Retain the literal hit when a generated signature occupies one very long line. */
function searchLine(line: string, needle: string, cap: number): string {
  if (line.length <= cap) return line
  const match = line.toLowerCase().indexOf(needle)
  const start = Math.max(0, match - 100)
  return `${start ? '…' : ''}${line.slice(start, start + cap)}…(line truncated)`
}

/** Search README lines, complete bounded fenced examples and declaration blocks. */
export function searchPackageDoc(
  readme: string,
  terms: readonly string[],
  declarations: readonly DocDeclaration[] = [],
  sourceNote?: string,
  options?: SearchPackageDocOptions,
): { doc: string; search: readonly string[]; truncated?: boolean; note?: string } {
  const truncatedDeclHint =
    options?.toolStyle === 'ide' ? TRUNCATED_DECL_HINT_IDE : TRUNCATED_DECL_HINT_MCP
  const readmeLines = readme.split(/\r?\n/)
  const headings: string[] = []
  const examples: Array<[number, number]> = []
  const fenceAtLine: Array<[number, number] | null> = new Array(readmeLines.length).fill(null)
  const headingLines: number[] = []
  let heading = '(introduction)'
  let fence = ''
  let fenceLength = 0
  let fenceStart = 0
  for (const [index, line] of readmeLines.entries()) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (marker) {
      if (!fence && !(marker[1][0] === '`' && marker[2].includes('`'))) {
        fence = marker[1][0]
        fenceLength = marker[1].length
        fenceStart = index
      } else if (
        marker[1][0] === fence &&
        marker[1].length >= fenceLength &&
        marker[2].trim() === ''
      ) {
        examples.push([fenceStart, index])
        for (let f = fenceStart; f <= index; f++) fenceAtLine[f] = [fenceStart, index]
        fence = ''
      }
    }
    const title = !fence && line.match(/^\s{0,3}#{1,6}\s+(.+?)(?:\s+#+)?\s*$/)
    if (title) {
      heading = title[1]
      headingLines.push(index)
    }
    headings.push(heading)
  }

  // Partition the README into ordered Markdown heading sections so multiple hits inside the
  // same section emit one section header instead of repeating a header per matching line.
  type ReadmeSection = {
    start: number
    end: number
    heading: string
    isHeading: boolean
    isBoilerplate: boolean
  }
  const readmeSections: ReadmeSection[] = []
  if (readmeLines.length > 0 && (headingLines.length === 0 || headingLines[0]! > 0)) {
    readmeSections.push({
      start: 0,
      end: (headingLines[0] ?? readmeLines.length) - 1,
      heading: '(introduction)',
      isHeading: false,
      isBoilerplate: false,
    })
  }
  for (let k = 0; k < headingLines.length; k++) {
    const start = headingLines[k]!
    const end = (headingLines[k + 1] ?? readmeLines.length) - 1
    const sectionHeading = headings[start] ?? '(introduction)'
    readmeSections.push({
      start,
      end,
      heading: sectionHeading,
      isHeading: /^\s{0,3}#{1,6}\s+/.test(readmeLines[start] ?? ''),
      isBoilerplate: isBoilerplateHeading(sectionHeading),
    })
  }

  const files = declarations.map((file) => {
    const lines = file.text.split(/\r?\n/)
    return { ...file, lines, ranges: declarationRanges(lines) }
  })
  // Collect exported top-level symbols across declarations so missed symbol lookups
  // (e.g. "ArticleListOptions" -> "ListArticlesOptions", "HeaderNavConfig" -> "AppHeaderNavigation")
  // return close exported symbol suggestions in the same call.
  type ExportedSymbolDecl = {
    symbol: string
    kind: string
    tokens: string[]
    file: (typeof files)[number]
    start: number
    declLine: number
    end: number
  }
  const exportedSymbols: ExportedSymbolDecl[] = []
  const seenExportedSymbols = new Set<string>()
  for (const file of files) {
    for (const [start, end] of file.ranges) {
      for (let i = start; i <= end; i++) {
        const match = EXPORTED_SYMBOL_RE.exec(file.lines[i])
        const kind = match?.[1]
        const symbol = match?.[2]
        if (!symbol || !kind) continue
        if (!seenExportedSymbols.has(symbol)) {
          seenExportedSymbols.add(symbol)
          exportedSymbols.push({
            symbol,
            kind,
            tokens: splitSymbolTokens(symbol),
            file,
            start,
            declLine: i,
            end,
          })
        }
        break
      }
    }
  }
  const findCloseSymbols = (
    symbolName: string,
  ): Array<{ decl: ExportedSymbolDecl; score: number }> => {
    const queryTokens = splitSymbolTokens(symbolName)
    if (queryTokens.length === 0 || exportedSymbols.length === 0) return []
    const lowerQuery = symbolName.toLowerCase()
    const matches: Array<{ decl: ExportedSymbolDecl; score: number; nonGeneric: number }> = []
    for (const decl of exportedSymbols) {
      if (decl.symbol.toLowerCase() === lowerQuery || decl.tokens.length === 0) continue
      let qSum = 0
      let matchedCount = 0
      let matchedNonGeneric = 0
      for (const qt of queryTokens) {
        let best = 0
        let bestToken = ''
        for (const ct of decl.tokens) {
          const sim = symbolTokenSimilarity(qt, ct)
          if (sim > best) {
            best = sim
            bestToken = ct
          }
        }
        if (best > 0) {
          qSum += best
          matchedCount++
          if (!GENERIC_SYMBOL_TOKENS.has(qt) && !GENERIC_SYMBOL_TOKENS.has(bestToken)) {
            matchedNonGeneric++
          }
        }
      }
      if (matchedNonGeneric === 0) continue
      let cSum = 0
      for (const ct of decl.tokens) {
        let best = 0
        for (const qt of queryTokens) {
          const sim = symbolTokenSimilarity(ct, qt)
          if (sim > best) best = sim
        }
        cSum += best
      }
      const qScore = qSum / queryTokens.length
      const cScore = cSum / decl.tokens.length
      const f1 = qScore + cScore > 0 ? (2 * qScore * cScore) / (qScore + cScore) : 0
      const passes =
        queryTokens.length === 1 ? f1 >= 0.65 : f1 >= 0.48 && (matchedCount >= 2 || f1 >= 0.65)
      if (passes) matches.push({ decl, score: f1, nonGeneric: matchedNonGeneric })
    }
    matches.sort(
      (a, b) =>
        b.score - a.score ||
        b.nonGeneric - a.nonGeneric ||
        a.decl.symbol.length - b.decl.symbol.length ||
        a.decl.symbol.localeCompare(b.decl.symbol),
    )
    return matches.slice(0, 3).map(({ decl, score }) => ({ decl, score }))
  }
  // Precompute declaration candidates for every term so later terms' exact declarations
  // reserve their real budget before earlier terms spend space on README prose or incidental JSDoc.
  type DeclCandidate = {
    file: (typeof files)[number]
    start: number
    end: number
    match: number
    exact: boolean
  }
  const termCandidates: DeclCandidate[][] = terms.map((term) => {
    const needle = term.toLowerCase()
    const symbolName = extractSymbolTerm(term)
    const symbolNeedle = symbolName?.toLowerCase() ?? null
    const list: DeclCandidate[] = []
    for (const file of files) {
      for (const [start, end] of file.ranges) {
        const exact = isExactSymbolDeclaration(file.lines, start, end, term)
        let match = start
        while (match <= end && !file.lines[match].toLowerCase().includes(needle)) match++
        if (match > end && exact && symbolNeedle) {
          match = start
          while (match <= end && !file.lines[match].toLowerCase().includes(symbolNeedle)) match++
        }
        if (match > end) continue
        list.push({ file, start, end, match, exact })
      }
    }
    list.sort((a, b) => Number(b.exact) - Number(a.exact))
    return list
  })
  const reservedExactPerTerm = termCandidates.map((list, idx) => {
    const firstExact = list.find((c) => c.exact)
    if (!firstExact) return 0
    const len = Math.min(
      EXACT_DECLARATION_CHARS,
      firstExact.file.lines
        .slice(firstExact.start, firstExact.end + 1)
        .join('\n')
        .trimEnd().length +
        firstExact.file.path.length +
        16,
    )
    return len + JSON.stringify(terms[idx]).length + 32
  })
  const totalReservedExact = reservedExactPerTerm.reduce((sum, n) => sum + n, 0)
  const baseTotalCap =
    options?.maxTotalChars !== undefined
      ? Math.max(300, options.maxTotalChars)
      : terms.length > 1 && totalReservedExact > 0
        ? Math.min(8_200, Math.max(DOC_SEARCH_TOTAL_CHARS, totalReservedExact + 600))
        : DOC_SEARCH_TOTAL_CHARS
  const totalCap = baseTotalCap
  const note = [
    !declarations.length ? 'No installed dist/**/*.d.ts declarations available.' : '',
    sourceNote?.slice(0, 500),
  ]
    .filter(Boolean)
    .join(' ')
  const footerReserve = note ? note.length + 2 : 0
  const separators = Math.max(0, terms.length - 1) * 2
  const availableTotal = Math.max(0, totalCap - footerReserve - separators)

  /** Cut a multi-line declaration or excerpt strictly at complete line boundaries. */
  function sliceAtCleanLineBoundary(text: string, maxChars: number): string {
    if (text.length <= maxChars) return text
    const lines = text.split('\n')
    const kept: string[] = []
    let used = 0
    for (const line of lines) {
      const add = (kept.length > 0 ? 1 : 0) + line.length
      if (used + add > maxChars) break
      kept.push(line)
      used += add
    }
    if (kept.length > 0) return kept.join('\n')
    const first = lines[0] ?? ''
    if (maxChars <= 0) return ''
    const raw = first.slice(0, maxChars)
    const ws = raw.lastIndexOf(' ')
    return (ws > maxChars / 2 ? raw.slice(0, ws) : raw).trimEnd()
  }

  /** True when a search hit chunk contains a plain or line-numbered fenced code block. */
  function chunkHasFence(chunk: string): boolean {
    return /^\s*(?:\d+:\s*)?(```+|~~~+)/m.test(chunk)
  }

  /**
   * Repack search chunks strictly by whole semantic units (or complete non-fenced lines for a
   * sole oversized prose/declaration excerpt) so fenced code blocks and search continuations
   * are NEVER sliced mid-expression or mid-fence.
   */
  function repackSearchChunksWithinBudget(
    headerLine: string,
    bodyChunks: readonly string[],
    marker: string,
    maxChars: number,
  ): { block: string; trimmed: boolean } {
    const full = [headerLine, ...bodyChunks].join('\n\n')
    if (full.length <= maxChars) return { block: full, trimmed: false }

    const cleanMarker = marker.replace(/^\n+/, '')
    const minWithMarker = `${headerLine}\n\n${cleanMarker}`
    if (minWithMarker.length > maxChars) {
      const compactOmitted = `${headerLine}\nOmitted (total search cap reached).`
      return {
        block: compactOmitted.length <= maxChars ? compactOmitted : headerLine,
        trimmed: true,
      }
    }

    const kept: string[] = []
    let used = headerLine.length
    const markerReserve = 2 + cleanMarker.length

    for (const chunk of bodyChunks) {
      if (
        chunk === '…(total search cap reached)' ||
        chunk === '…(README matches truncated by the per-term cap)' ||
        chunk === '…(declaration matches truncated by the per-term cap)'
      ) {
        continue
      }
      const add = 2 + chunk.length
      if (used + add + markerReserve <= maxChars) {
        kept.push(chunk)
        used += add
        continue
      }
      // Never cut inside a fenced code block (plain or line-numbered): omit whole.
      if (chunkHasFence(chunk)) {
        break
      }
      if (kept.length === 0) {
        const avail = maxChars - used - 2 - markerReserve
        if (avail >= 48) {
          const sliced = sliceAtCleanLineBoundary(chunk, avail)
          if (sliced.length > 0) {
            const labeled = sliced.includes('(excerpt)') ? sliced : `${sliced}\n[excerpt]`
            if (used + 2 + labeled.length + markerReserve <= maxChars) {
              kept.push(labeled)
            } else if (used + 2 + sliced.length + markerReserve <= maxChars) {
              kept.push(sliced)
            }
          }
        }
      }
      break
    }

    return { block: [headerLine, ...kept, cleanMarker].join('\n\n'), trimmed: true }
  }

  const renderTerm = (
    termIndex: number,
    budget: number,
    deliveredDeclarations: Map<string, string>,
    deliveredReadmeLines: Map<number, string>,
    sharedCapActive: boolean,
  ): {
    headerLine: string
    bodyChunks: string[]
    block: string
    truncated: boolean
    trimmed: boolean
    hadPriorReference: boolean
    deliveredDecls: string[]
    deliveredReadme: number[]
  } => {
    const term = terms[termIndex]!
    const needle = term.toLowerCase()
    const symbolName = extractSymbolTerm(term)
    const symbolNeedle = symbolName?.toLowerCase() ?? null
    const candidates = termCandidates[termIndex]!
    const termHasExact = candidates.some((c) => c.exact)
    const termCap = termHasExact ? EXACT_TERM_CHARS : TERM_CHARS
    const effectiveBudget = Math.min(termCap, budget)
    const isSharedCapped = sharedCapActive && effectiveBudget < termCap
    const headerLine = `### Search: ${JSON.stringify(term)}`
    const overhead = headerLine.length + 4 + (isSharedCapped ? 36 : 0)
    const contentBudget = Math.max(0, effectiveBudget - overhead)

    const skipBoilerplate = shouldSkipBoilerplate(term)
    type MatchedSection = {
      section: ReadmeSection
      freshMatches: number[]
      firstCopyableExample?: [number, number]
    }
    const matchedSections: MatchedSection[] = []
    let alreadyShownReadme: { line: number; term: string } | undefined
    for (const section of readmeSections) {
      if (skipBoilerplate && section.isBoilerplate) continue
      const allMatches: number[] = []
      for (let i = section.start; i <= section.end; i++) {
        if (readmeLines[i]!.toLowerCase().includes(needle)) allMatches.push(i)
      }
      if (allMatches.length === 0) continue
      const freshMatches = allMatches.filter((i) => !deliveredReadmeLines.has(i))
      if (freshMatches.length === 0) {
        alreadyShownReadme ??= {
          line: allMatches[0]! + 1,
          term: deliveredReadmeLines.get(allMatches[0]!)!,
        }
        continue
      }
      let firstCopyableExample: [number, number] | undefined
      for (const [fStart, fEnd] of examples) {
        if (fStart < section.start || fEnd > section.end) continue
        if (!freshMatches.some((m) => m >= fStart && m <= fEnd)) continue
        const rawText = readmeLines.slice(fStart, fEnd + 1).join('\n')
        if (rawText.length > DECLARATION_CHARS) continue
        let overlapsDelivered = false
        for (let lineIdx = fStart; lineIdx <= fEnd; lineIdx++) {
          if (deliveredReadmeLines.has(lineIdx)) {
            overlapsDelivered = true
            break
          }
        }
        if (overlapsDelivered) continue
        const renderedLen = readmeLines
          .slice(fStart, fEnd + 1)
          .reduce((sum, line, j) => sum + `${fStart + j + 1}: ${line}`.length + (j > 0 ? 1 : 0), 0)
        if (renderedLen <= DECLARATION_CHARS) {
          firstCopyableExample = [fStart, fEnd]
          break
        }
      }
      matchedSections.push({ section, freshMatches, firstCopyableExample })
    }
    // Keep the first copyable matching fenced example ahead of earlier prose hits so an
    // exhaustive prose preamble never crowds out the runnable configuration block.
    const firstExIdx = matchedSections.findIndex((item) => item.firstCopyableExample !== undefined)
    if (firstExIdx > 0) {
      const [exampleSection] = matchedSections.splice(firstExIdx, 1)
      matchedSections.unshift(exampleSection!)
    }

    const readmeHits: string[] = []
    const declarationHits: string[] = []
    const deliveredThisTerm: string[] = []
    const deliveredReadmeThisTerm: number[] = []
    const emittedKeysThisTerm = new Set<string>()
    let readmeCut = false
    let declarationCut = false
    let hasExactSymbolHit = false
    let hadPriorReference = Boolean(alreadyShownReadme)
    let readmeSize = 0
    let declarationSize = 0

    const collectDeclarations = (declBudget: number): void => {
      for (const { file, start, end, match, exact } of candidates) {
        const declKey = `${file.path}:${start}`
        if (emittedKeysThisTerm.has(declKey)) continue
        const priorTerm = deliveredDeclarations.get(declKey)
        if (priorTerm) {
          const ref = `${file.path}:${start + 1} (complete declaration already shown above under ${JSON.stringify(priorTerm)})`
          hadPriorReference = true
          if (declarationSize + (declarationHits.length > 0 ? 2 : 0) + ref.length <= declBudget) {
            declarationHits.push(ref)
            declarationSize += (declarationHits.length > 1 ? 2 : 0) + ref.length
            emittedKeysThisTerm.add(declKey)
          }
          continue
        }
        let text = file.lines
          .slice(start, end + 1)
          .join('\n')
          .trimEnd()
        let at = start
        let wasTruncated = false
        const sepCost = declarationHits.length > 0 ? 2 : 0
        const remainingDecl = declBudget - declarationSize - sepCost
        const baseDeclCap = exact ? EXACT_DECLARATION_CHARS : DECLARATION_CHARS
        const maxTextFit = remainingDecl - file.path.length - 12 - truncatedDeclHint.length - 2
        const declCap =
          declarationHits.length === 0 &&
          text.length + file.path.length + 12 > remainingDecl &&
          maxTextFit >= 180
            ? Math.min(baseDeclCap, maxTextFit)
            : baseDeclCap
        if (text.length > declCap) {
          // Keep the matching line visible at clean line boundaries even inside a very large interface.
          at = Math.max(start, match - 1)
          const lineNeedle = file.lines[match]!.toLowerCase().includes(needle)
            ? needle
            : (symbolNeedle ?? needle)
          const before = at < match ? searchLine(file.lines[at]!, lineNeedle, 200) + '\n' : ''
          const rawCandidate =
            before +
            searchLine(file.lines[match]!, lineNeedle, MATCH_LINE_CHARS) +
            '\n' +
            file.lines.slice(match + 1, end + 1).join('\n')
          text = sliceAtCleanLineBoundary(rawCandidate, declCap)
          text += `\n${truncatedDeclHint}`
          declarationCut = true
          wasTruncated = true
        }
        const hit = wasTruncated
          ? `${file.path}:${at + 1} (excerpt)\n${text}`
          : `${file.path}:${at + 1}\n${text}`
        if (declarationSize + sepCost + hit.length > declBudget) {
          declarationCut = true
          break
        }
        if (!wasTruncated) deliveredThisTerm.push(declKey)
        emittedKeysThisTerm.add(declKey)
        if (exact) hasExactSymbolHit = true
        declarationHits.push(hit)
        declarationSize += sepCost + hit.length

        // Follow concise type aliases (e.g. `export type IconName = ComponentIconName | (string & {})`)
        // to include the referenced type's definition in the same response, preferring the same file
        // first to avoid cross-module name collisions and deduplicating against already-emitted hits.
        if (exact && !wasTruncated && text.length < 300) {
          const aliasMatch =
            /\btype\s+[A-Za-z_$][A-Za-z0-9_$]*\s*(?:<[^>]*>)?\s*=\s*([A-Z][A-Za-z0-9_$]*)\b/.exec(
              text,
            )
          const targetSym = aliasMatch?.[1]
          if (targetSym && targetSym !== symbolName) {
            const orderedFiles = [file, ...files.filter((f) => f !== file)]
            let foundAlias = false
            for (const targetFile of orderedFiles) {
              for (const [tStart, tEnd] of targetFile.ranges) {
                if (!isExactSymbolDeclaration(targetFile.lines, tStart, tEnd, targetSym)) continue
                foundAlias = true
                const tKey = `${targetFile.path}:${tStart}`
                if (deliveredDeclarations.has(tKey) || emittedKeysThisTerm.has(tKey)) break
                const tText = targetFile.lines
                  .slice(tStart, tEnd + 1)
                  .join('\n')
                  .trimEnd()
                const aliasTruncated = tText.length > EXACT_DECLARATION_CHARS
                const tHit = aliasTruncated
                  ? `${targetFile.path}:${tStart + 1} (excerpt)\n${sliceAtCleanLineBoundary(tText, EXACT_DECLARATION_CHARS)}\n${truncatedDeclHint}`
                  : `${targetFile.path}:${tStart + 1}\n${tText}`
                const aliasSep = declarationHits.length > 0 ? 2 : 0
                if (declarationSize + aliasSep + tHit.length <= declBudget) {
                  declarationHits.push(tHit)
                  declarationSize += aliasSep + tHit.length
                  emittedKeysThisTerm.add(tKey)
                  if (aliasTruncated) declarationCut = true
                  else deliveredThisTerm.push(tKey)
                } else {
                  declarationCut = true
                }
                break
              }
              if (foundAlias) break
            }
          }
        }
      }
    }

    const collectReadme = (readmeBudget: number): void => {
      const maxSections =
        terms.length > 1 ? MAX_README_SECTIONS_MULTI_TERM : Number.POSITIVE_INFINITY
      for (const { section, freshMatches } of matchedSections) {
        if (readmeHits.length >= maxSections) {
          readmeCut = true
          break
        }
        const sepCost = readmeHits.length > 0 ? 2 : 0
        const remaining = readmeBudget - readmeSize - sepCost
        if (remaining <= 0) {
          readmeCut = true
          break
        }
        const firstMatch = freshMatches[0]!
        const hitHeader = `README.md:${firstMatch + 1}: section ${JSON.stringify(section.heading)}`

        // 1. Emit compact heading sections whole (<= COMPACT_SECTION_MAX_CHARS) under ONE header,
        //    excluding unrelated fenced blocks when the heading itself did not match the term.
        if (section.isHeading) {
          let trimmedEnd = section.end
          while (trimmedEnd > section.start && !readmeLines[trimmedEnd]!.trim()) trimmedEnd--
          const headingMatches = readmeLines[section.start]!.toLowerCase().includes(needle)
          const excludedFences: Array<[number, number]> = []
          if (!headingMatches) {
            for (const [fStart, fEnd] of examples) {
              if (fStart < section.start || fEnd > trimmedEnd) continue
              const fenceText = readmeLines.slice(fStart, fEnd + 1).join('\n')
              if (!fenceText.toLowerCase().includes(needle)) excludedFences.push([fStart, fEnd])
            }
          }
          const keptLines: number[] = []
          for (let lineIdx = section.start; lineIdx <= trimmedEnd; lineIdx++) {
            if (excludedFences.some(([fStart, fEnd]) => lineIdx >= fStart && lineIdx <= fEnd)) {
              continue
            }
            keptLines.push(lineIdx)
          }
          while (keptLines.length > 1 && !readmeLines[keptLines[keptLines.length - 1]!]!.trim()) {
            keptLines.pop()
          }
          const overlapsPrior = keptLines.some((lineIdx) => deliveredReadmeLines.has(lineIdx))
          const hasOversizedLine = keptLines.some(
            (lineIdx) => readmeLines[lineIdx]!.length > MATCH_LINE_CHARS,
          )
          if (!overlapsPrior && !hasOversizedLine && keptLines.length >= 2) {
            const formattedLines: string[] = []
            for (let k = 0; k < keptLines.length; k++) {
              const lineIdx = keptLines[k]!
              if (k > 0 && lineIdx > keptLines[k - 1]! + 1) formattedLines.push('...')
              formattedLines.push(`${lineIdx + 1}: ${readmeLines[lineIdx]!}`)
            }
            const sectionHit = `${hitHeader}\n${formattedLines.join('\n')}`
            if (sectionHit.length <= COMPACT_SECTION_MAX_CHARS && sectionHit.length <= remaining) {
              readmeHits.push(sectionHit)
              readmeSize += sepCost + sectionHit.length
              for (const lineIdx of keptLines) deliveredReadmeThisTerm.push(lineIdx)
              continue
            }
          }
        }

        // 2. For larger sections (or non-heading preambles), merge overlapping/adjacent match
        //    spans and emit them under ONE excerpt header, bounded incrementally by `remaining`.
        //    Fenced code examples must fit WHOLE or yield an actionable section selector, never
        //    partial numbered fence fragments that look like broken runnable code.
        const excerptHeader = `${hitHeader} (excerpt)`
        const matchSet = new Set(freshMatches)
        const rawSpans: Array<[number, number, boolean]> = []
        const omittedFences = new Map<string, [number, number]>()
        for (const m of freshMatches) {
          const fenceBounds = fenceAtLine[m]
          if (fenceBounds && fenceBounds[0] >= section.start && fenceBounds[1] <= section.end) {
            const [fStart, fEnd] = fenceBounds
            const rawFence = readmeLines.slice(fStart, fEnd + 1).join('\n')
            let fenceDelivered = false
            for (let lineIdx = fStart; lineIdx <= fEnd; lineIdx++) {
              if (deliveredReadmeLines.has(lineIdx)) {
                fenceDelivered = true
                break
              }
            }
            const renderedFenceLen = readmeLines
              .slice(fStart, fEnd + 1)
              .reduce(
                (sum, line, j) => sum + `${fStart + j + 1}: ${line}`.length + (j > 0 ? 1 : 0),
                0,
              )
            if (
              !fenceDelivered &&
              rawFence.length <= DECLARATION_CHARS &&
              renderedFenceLen <= DECLARATION_CHARS &&
              excerptHeader.length + 1 + renderedFenceLen <= remaining
            ) {
              rawSpans.push([fStart, fEnd, true])
            } else if (!fenceDelivered) {
              omittedFences.set(`${fStart}:${fEnd}`, [fStart, fEnd])
              readmeCut = true
            }
            continue
          }
          // Clamp non-fence prose context so it never pulls an unmatched fence line into a prose excerpt.
          let ctxStart = Math.max(section.start, m - 1)
          let ctxEnd = Math.min(section.end, m + 1)
          if (ctxStart < m && fenceAtLine[ctxStart]) ctxStart = m
          if (ctxEnd > m && fenceAtLine[ctxEnd]) ctxEnd = m
          rawSpans.push([ctxStart, ctxEnd, false])
        }
        rawSpans.sort((a, b) => a[0] - b[0] || a[1] - b[1])
        const mergedSpans: Array<[number, number, boolean]> = []
        for (const span of rawSpans) {
          const prev = mergedSpans[mergedSpans.length - 1]
          // Never merge a fenced block with adjacent prose spans (preserves atomic fence handling).
          if (prev && !prev[2] && !span[2] && span[0] <= prev[1] + 2) {
            prev[1] = Math.max(prev[1], span[1])
          } else if (prev && prev[2] && span[2] && prev[0] === span[0] && prev[1] === span[1]) {
            continue
          } else {
            mergedSpans.push([...span])
          }
        }

        const bodyLines: string[] = []
        const includedLines: number[] = []
        let used = excerptHeader.length
        let sectionCut = false
        for (const [s, e, isFence] of mergedSpans) {
          const gapCost = bodyLines.length > 0 ? 4 : 0
          if (isFence) {
            const fenceRendered = readmeLines
              .slice(s, e + 1)
              .map((line, j) => `${s + j + 1}: ${line}`)
            const fenceCost = fenceRendered.reduce((sum, l) => sum + 1 + l.length, 0)
            if (used + gapCost + fenceCost <= remaining) {
              if (bodyLines.length > 0) {
                bodyLines.push('...')
                used += 4
              }
              bodyLines.push(...fenceRendered)
              used += fenceCost
              for (let lineIdx = s; lineIdx <= e; lineIdx++) includedLines.push(lineIdx)
            } else {
              omittedFences.set(`${s}:${e}`, [s, e])
              sectionCut = true
            }
            continue
          }
          let spanStarted = false
          for (let lineIdx = s; lineIdx <= e; lineIdx++) {
            if (deliveredReadmeLines.has(lineIdx) || fenceAtLine[lineIdx]) continue
            const rawLine = readmeLines[lineIdx]!
            const lineCap = matchSet.has(lineIdx) ? MATCH_LINE_CHARS : 220
            const rendered = `${lineIdx + 1}: ${searchLine(rawLine, needle, lineCap)}`
            if (rendered.includes('…(line truncated)')) readmeCut = true
            const extraGap = !spanStarted && bodyLines.length > 0 ? 4 : 0
            if (used + extraGap + 1 + rendered.length > remaining) {
              if (bodyLines.length === 0 && !matchSet.has(lineIdx) && lineIdx < e) {
                continue
              }
              sectionCut = true
              break
            }
            if (extraGap > 0) {
              bodyLines.push('...')
              used += 4
            }
            bodyLines.push(rendered)
            used += 1 + rendered.length
            includedLines.push(lineIdx)
            spanStarted = true
          }
          if (sectionCut) break
        }
        for (const [, [fStart, fEnd]] of omittedFences) {
          const fenceMatches = freshMatches.filter((m) => m > fStart && m <= fEnd)
          for (const m of fenceMatches.slice(0, 2)) {
            const rawLine = readmeLines[m]!
            // Never emit a fence delimiter line inside an excerpt of an oversized/unclosed block.
            if (/^\s*(?:```+|~~~+)/.test(rawLine)) continue
            const rendered = `${m + 1}: ${searchLine(rawLine, needle, MATCH_LINE_CHARS)}`
            if (used + 1 + rendered.length <= remaining) {
              bodyLines.push(rendered)
              used += 1 + rendered.length
              includedLines.push(m)
            }
          }
          const selectorLine = `[code example lines ${fStart + 1}-${fEnd + 1} omitted (exceeds excerpt budget): read section ${JSON.stringify(section.heading)} whole]`
          const gap = bodyLines.length > 0 ? 1 : 0
          if (used + gap + 1 + selectorLine.length <= remaining) {
            bodyLines.push(selectorLine)
            used += 1 + selectorLine.length
          } else {
            sectionCut = true
            break
          }
        }
        if (bodyLines.length > 0) {
          const hit = `${excerptHeader}\n${bodyLines.join('\n')}`
          readmeHits.push(hit)
          readmeSize += sepCost + hit.length
          for (const lineIdx of includedLines) deliveredReadmeThisTerm.push(lineIdx)
          if (sectionCut) {
            readmeCut = true
            break
          }
        } else {
          readmeCut = true
          break
        }
      }
      if (!readmeHits.length && alreadyShownReadme) {
        readmeHits.push(
          `README.md:${alreadyShownReadme.line} (already shown above under ${JSON.stringify(alreadyShownReadme.term)})`,
        )
      }
    }

    if (termHasExact) {
      const declBudget = Math.min(EXACT_SOURCE_CHARS, contentBudget)
      collectDeclarations(declBudget)
      const readmeBudget = Math.min(SOURCE_CHARS, Math.max(0, contentBudget - declarationSize - 2))
      collectReadme(readmeBudget)
    } else {
      const hasDeclMatches = candidates.length > 0
      const hasReadmeMatches = matchedSections.length > 0
      const readmeBudget = !hasReadmeMatches
        ? 0
        : hasDeclMatches
          ? Math.min(
              SOURCE_CHARS,
              contentBudget >= 1_800 ? SOURCE_CHARS : Math.floor(contentBudget * 0.55),
            )
          : Math.min(SOURCE_CHARS, contentBudget)
      collectReadme(readmeBudget)
      const declBudget = Math.min(
        SOURCE_CHARS,
        Math.max(0, contentBudget - (readmeHits.length > 0 ? readmeSize + 2 : 0)),
      )
      collectDeclarations(declBudget)
    }

    const closeSuggestions =
      symbolName && !hasExactSymbolHit && !declarationHits.length && !declarationCut
        ? findCloseSymbols(symbolName)
        : []
    const suggestionChunks: string[] = []
    if (closeSuggestions.length > 0) {
      suggestionChunks.push(
        `Closest exported symbols: ${closeSuggestions.map((item) => item.decl.symbol).join(', ')}`,
      )
      const top = closeSuggestions[0]!
      if (top.score >= 0.55) {
        const topKey = `${top.decl.file.path}:${top.decl.start}`
        const priorTerm = deliveredDeclarations.get(topKey)
        if (priorTerm) {
          hadPriorReference = true
          suggestionChunks.push(
            `${top.decl.file.path}:${top.decl.start + 1} (complete declaration already shown above under ${JSON.stringify(priorTerm)})`,
          )
        } else {
          const fullText = top.decl.file.lines
            .slice(top.decl.start, top.decl.end + 1)
            .join('\n')
            .trimEnd()
          const clipped = fullText.length > CLOSE_SYMBOL_DECL_CHARS
          const snippet = clipped
            ? `${sliceAtCleanLineBoundary(fullText, CLOSE_SYMBOL_DECL_CHARS)}\n${truncatedDeclHint}`
            : fullText
          const hit = clipped
            ? `${top.decl.file.path}:${top.decl.start + 1} (excerpt)\n${snippet}`
            : `${top.decl.file.path}:${top.decl.start + 1}\n${snippet}`
          const suggestionRoom = Math.min(
            SOURCE_CHARS,
            Math.max(0, contentBudget - readmeSize - declarationSize - 60),
          )
          if (hit.length <= suggestionRoom) {
            suggestionChunks.push(hit)
            if (!clipped) deliveredThisTerm.push(topKey)
          }
        }
      }
    }

    const bodyChunks = hasExactSymbolHit
      ? [...declarationHits, ...readmeHits]
      : [...readmeHits, ...declarationHits]

    // Ranked token-based fallback: runs ONLY when exact substring/phrase matching returned 0 hits
    // for a multi-word natural-language query, ranking .d.ts symbols and README headings/excerpts
    // by matched distinct tokens and symbol-name boosts while clearly labeling results.
    const noExactHits =
      !readmeHits.length &&
      !declarationHits.length &&
      !readmeCut &&
      !declarationCut &&
      !alreadyShownReadme
    const fallbackTokens = noExactHits ? extractFallbackQueryTokens(term) : []
    if (fallbackTokens.length >= 2) {
      type RankedDeclFallback = {
        decl: ExportedSymbolDecl
        score: number
        matchedTokens: string[]
        nameMatches: string[]
      }
      const rankedDecls: RankedDeclFallback[] = []
      for (const decl of exportedSymbols) {
        const nameMatches = matchFallbackTokens(fallbackTokens, decl.tokens)
        const bodyText = decl.file.lines.slice(decl.start, decl.end + 1).join('\n')
        const bodyMatches = matchFallbackTokens(fallbackTokens, splitSymbolTokens(bodyText))
        const matchedTokens = [...new Set([...nameMatches, ...bodyMatches])]
        const hasNonGeneric = matchedTokens.some((t) => !GENERIC_SYMBOL_TOKENS.has(t))
        const nonGenericNameMatches = nameMatches.filter((t) => !GENERIC_SYMBOL_TOKENS.has(t))
        const passes =
          hasNonGeneric &&
          (matchedTokens.length >= 2 ||
            (fallbackTokens.length === 2 && nonGenericNameMatches.length >= 1))
        if (!passes) continue
        let score =
          matchedTokens.length * 10 + nameMatches.length * 20 + nonGenericNameMatches.length * 10
        if (decl.kind === 'function' || decl.kind === 'const' || decl.kind === 'class') {
          score += 8
        }
        rankedDecls.push({ decl, score, matchedTokens, nameMatches })
      }
      rankedDecls.sort(
        (a, b) =>
          b.score - a.score ||
          b.matchedTokens.length - a.matchedTokens.length ||
          b.nameMatches.length - a.nameMatches.length ||
          a.decl.symbol.length - b.decl.symbol.length ||
          a.decl.symbol.localeCompare(b.decl.symbol),
      )

      type RankedSectionFallback = {
        section: ReadmeSection
        score: number
        matchedTokens: string[]
        headingMatches: string[]
      }
      const rankedSections: RankedSectionFallback[] = []
      for (const section of readmeSections) {
        if (section.isBoilerplate) continue
        const headingMatches = matchFallbackTokens(
          fallbackTokens,
          splitSymbolTokens(section.heading),
        )
        const secText = readmeLines.slice(section.start, section.end + 1).join('\n')
        const secMatches = matchFallbackTokens(fallbackTokens, splitSymbolTokens(secText))
        const matchedTokens = [...new Set([...headingMatches, ...secMatches])]
        const hasNonGeneric = matchedTokens.some((t) => !GENERIC_SYMBOL_TOKENS.has(t))
        const nonGenericHeadingMatches = headingMatches.filter((t) => !GENERIC_SYMBOL_TOKENS.has(t))
        const passes =
          hasNonGeneric &&
          (matchedTokens.length >= 2 ||
            (fallbackTokens.length === 2 && nonGenericHeadingMatches.length >= 1))
        if (!passes) continue
        let score =
          matchedTokens.length * 10 +
          headingMatches.length * 18 +
          nonGenericHeadingMatches.length * 8
        if (section.end - section.start <= 60) score += 5
        if (section.isHeading) score += 2
        rankedSections.push({ section, score, matchedTokens, headingMatches })
      }
      rankedSections.sort(
        (a, b) =>
          b.score - a.score ||
          b.matchedTokens.length - a.matchedTokens.length ||
          b.headingMatches.length - a.headingMatches.length ||
          a.section.start - b.section.start,
      )

      if (rankedDecls.length > 0 || rankedSections.length > 0) {
        const sanitizeFallbackText = (s: string): string =>
          s.replace(/\s*\u2014\s*/g, ': ').replace(/\u2014/g, '-')
        const banner = `No exact substring match; showing ranked token-matched results (tokens: ${fallbackTokens.join(', ')}):`
        let fbRemaining = Math.max(0, contentBudget - banner.length - 2)
        const fbDeclHits: string[] = []
        const fbReadmeHits: string[] = []

        const declShare =
          rankedDecls.length > 0 && rankedSections.length > 0
            ? Math.min(SOURCE_CHARS, Math.floor(fbRemaining * 0.55))
            : Math.min(SOURCE_CHARS, fbRemaining)
        let fbDeclUsed = 0
        for (const item of rankedDecls.slice(0, 3)) {
          const declKey = `${item.decl.file.path}:${item.decl.start}`
          if (emittedKeysThisTerm.has(declKey)) continue
          const sepCost = fbDeclHits.length > 0 ? 2 : 0
          const avail = declShare - fbDeclUsed - sepCost
          if (avail < 80) break
          const priorTerm = deliveredDeclarations.get(declKey)
          if (priorTerm) {
            const ref = `${item.decl.file.path}:${item.decl.start + 1} (token match: ${item.matchedTokens.join(', ')}; already shown above under ${JSON.stringify(priorTerm)})`
            hadPriorReference = true
            if (ref.length <= avail) {
              fbDeclHits.push(ref)
              fbDeclUsed += sepCost + ref.length
              emittedKeysThisTerm.add(declKey)
            }
            continue
          }
          const rawText = sanitizeFallbackText(
            item.decl.file.lines
              .slice(item.decl.start, item.decl.end + 1)
              .join('\n')
              .trimEnd(),
          )
          const sigText = sanitizeFallbackText(
            item.decl.file.lines
              .slice(item.decl.declLine, item.decl.end + 1)
              .join('\n')
              .trimEnd(),
          )
          let lineNum = item.decl.start + 1
          const hitHeadFor = (ln: number): string =>
            `${item.decl.file.path}:${ln} (token match: ${item.matchedTokens.join(', ')})`
          let hitHead = hitHeadFor(lineNum)
          const maxBody = Math.min(DECLARATION_CHARS, avail - hitHead.length - 1)
          let body = rawText
          let clipped = false
          if (body.length > maxBody) {
            // Preserve the actual exported signature lines first (never slicing off `export declare ...`
            // underneath a verbose leading JSDoc block).
            lineNum = item.decl.declLine + 1
            hitHead = hitHeadFor(lineNum)
            const sigMaxBody = Math.min(DECLARATION_CHARS, avail - hitHead.length - 1)
            const docSummaryLine =
              item.decl.declLine > item.decl.start
                ? sanitizeFallbackText(
                    item.decl.file.lines
                      .slice(item.decl.start, item.decl.declLine)
                      .map((l) => l.replace(/^\s*(?:\/\*\*?|\*\/?)\s?/, '').trim())
                      .find((l) => l.length > 0 && !l.startsWith('@')) ?? '',
                  )
                : ''
            const docPrefix = docSummaryLine ? `/** ${docSummaryLine} */\n` : ''
            const sigWithSummary =
              docPrefix && docPrefix.length + sigText.length <= sigMaxBody
                ? `${docPrefix}${sigText}`
                : sigText
            if (sigWithSummary.length <= sigMaxBody) {
              body = sigWithSummary
              clipped = item.decl.declLine > item.decl.start
            } else {
              const clipAvail = sigMaxBody - truncatedDeclHint.length - 1
              if (clipAvail < 60) continue
              body = `${sliceAtCleanLineBoundary(sigText, clipAvail)}\n${truncatedDeclHint}`
              clipped = true
            }
          }
          const hit = `${hitHead}\n${body}`
          if (hit.length > avail) continue
          fbDeclHits.push(hit)
          fbDeclUsed += sepCost + hit.length
          emittedKeysThisTerm.add(declKey)
          if (!clipped) deliveredThisTerm.push(declKey)
        }
        fbRemaining = Math.max(0, fbRemaining - (fbDeclHits.length > 0 ? fbDeclUsed + 2 : 0))

        const readmeShare = Math.min(SOURCE_CHARS, fbRemaining)
        let fbReadmeUsed = 0
        for (const item of rankedSections.slice(0, 3)) {
          const { section, matchedTokens } = item
          const sepCost = fbReadmeHits.length > 0 ? 2 : 0
          const avail = readmeShare - fbReadmeUsed - sepCost
          if (avail < 80) break
          const hitHead = sanitizeFallbackText(
            `README.md:${section.start + 1}: section ${JSON.stringify(section.heading)} (token match: ${matchedTokens.join(', ')})`,
          )

          // Try compact section whole first.
          let trimmedEnd = section.end
          while (trimmedEnd > section.start && !readmeLines[trimmedEnd]!.trim()) trimmedEnd--
          const sectionIndices: number[] = []
          for (let lineIdx = section.start; lineIdx <= trimmedEnd; lineIdx++) {
            sectionIndices.push(lineIdx)
          }
          const hasOversizedLine = sectionIndices.some(
            (idx) => readmeLines[idx]!.length > MATCH_LINE_CHARS,
          )
          const overlapsPrior = sectionIndices.some((idx) => deliveredReadmeLines.has(idx))
          if (!hasOversizedLine && !overlapsPrior && sectionIndices.length >= 2) {
            const formatted = sectionIndices.map(
              (idx) => `${idx + 1}: ${sanitizeFallbackText(readmeLines[idx]!)}`,
            )
            const whole = `${hitHead}\n${formatted.join('\n')}`
            if (whole.length <= COMPACT_SECTION_MAX_CHARS && whole.length <= avail) {
              fbReadmeHits.push(whole)
              fbReadmeUsed += sepCost + whole.length
              for (const idx of sectionIndices) deliveredReadmeThisTerm.push(idx)
              continue
            }
          }

          // Otherwise extract top token-matching non-fence lines (plus heading line) within avail.
          const scoredLines: Array<{ idx: number; count: number }> = []
          for (let lineIdx = section.start; lineIdx <= trimmedEnd; lineIdx++) {
            if (deliveredReadmeLines.has(lineIdx) || fenceAtLine[lineIdx]) continue
            const lineHits = matchFallbackTokens(
              fallbackTokens,
              splitSymbolTokens(readmeLines[lineIdx]!),
            )
            if (lineHits.length > 0) scoredLines.push({ idx: lineIdx, count: lineHits.length })
          }
          scoredLines.sort((a, b) => b.count - a.count || a.idx - b.idx)
          const chosenLineSet = new Set<number>()
          if (section.isHeading && !deliveredReadmeLines.has(section.start)) {
            chosenLineSet.add(section.start)
          }
          for (const sl of scoredLines.slice(0, 6)) chosenLineSet.add(sl.idx)
          const orderedLineIndices = [...chosenLineSet].sort((a, b) => a - b)
          const excerptHead = `${hitHead} (excerpt)`
          const bodyLines: string[] = []
          const includedLines: number[] = []
          let used = excerptHead.length
          for (let k = 0; k < orderedLineIndices.length; k++) {
            const lineIdx = orderedLineIndices[k]!
            const rawLine = sanitizeFallbackText(readmeLines[lineIdx]!)
            const firstHitTok =
              matchFallbackTokens(fallbackTokens, splitSymbolTokens(rawLine))[0] ??
              fallbackTokens[0]!
            const rendered = `${lineIdx + 1}: ${searchLine(rawLine, firstHitTok, MATCH_LINE_CHARS)}`
            const gap = k > 0 && lineIdx > orderedLineIndices[k - 1]! + 1 ? 4 : 0
            if (used + gap + 1 + rendered.length > avail) break
            if (gap > 0) {
              bodyLines.push('...')
              used += 4
            }
            bodyLines.push(rendered)
            used += 1 + rendered.length
            includedLines.push(lineIdx)
          }
          if (bodyLines.length > 0) {
            const hit = `${excerptHead}\n${bodyLines.join('\n')}`
            fbReadmeHits.push(hit)
            fbReadmeUsed += sepCost + hit.length
            for (const idx of includedLines) deliveredReadmeThisTerm.push(idx)
          }
        }

        if (fbDeclHits.length > 0 || fbReadmeHits.length > 0) {
          bodyChunks.push(banner)
          const declLeads =
            fbDeclHits.length > 0 &&
            (fbReadmeHits.length === 0 ||
              (rankedDecls[0]?.nameMatches.length ?? 0) > 0 ||
              (rankedDecls[0]?.score ?? 0) >= (rankedSections[0]?.score ?? 0))
          if (declLeads) {
            bodyChunks.push(...fbDeclHits, ...fbReadmeHits)
          } else {
            bodyChunks.push(...fbReadmeHits, ...fbDeclHits)
          }
        }
      }
    }

    if (isSharedCapped && (readmeCut || declarationCut)) {
      bodyChunks.push('…(total search cap reached)')
    } else {
      if (readmeCut) bodyChunks.push('…(README matches truncated by the per-term cap)')
      if (declarationCut) bodyChunks.push('…(declaration matches truncated by the per-term cap)')
    }
    if (bodyChunks.length === 0) {
      bodyChunks.push('No matches in README.md or dist/**/*.d.ts.')
    }
    if (suggestionChunks.length > 0) bodyChunks.push(...suggestionChunks)

    const marker = isSharedCapped ? '…(total search cap reached)' : '…(per-term search cap reached)'
    const repacked = repackSearchChunksWithinBudget(headerLine, bodyChunks, marker, effectiveBudget)
    return {
      headerLine,
      bodyChunks,
      block: repacked.block,
      truncated: readmeCut || declarationCut || repacked.trimmed,
      trimmed: repacked.trimmed,
      hadPriorReference,
      deliveredDecls: deliveredThisTerm,
      deliveredReadme: deliveredReadmeThisTerm,
    }
  }

  const runPass = (
    budgets: readonly number[],
    sharedCapActive: boolean,
  ): { blocks: string[]; truncated: boolean; totalLength: number; hadPriorRef: boolean[] } => {
    const deliveredDeclarations = new Map<string, string>()
    const deliveredReadmeLines = new Map<number, string>()
    const blocks: string[] = []
    const hadPriorRef: boolean[] = []
    let anyTruncated = false
    let usedSoFar = 0
    let rollover = 0

    for (let termIndex = 0; termIndex < terms.length; termIndex++) {
      const term = terms[termIndex]!
      const remainingAfter = terms.length - termIndex - 1
      const baseBudget = budgets[termIndex]!
      const extra =
        sharedCapActive && rollover > 0 ? Math.floor(rollover / (remainingAfter + 1)) : 0
      const plannedLater = sharedCapActive
        ? budgets.slice(termIndex + 1).reduce((sum, n) => sum + n, 0)
        : 0
      const hardRoom = sharedCapActive
        ? Math.max(0, availableTotal - usedSoFar - plannedLater)
        : baseBudget
      const effectiveBudget = sharedCapActive ? Math.min(baseBudget + extra, hardRoom) : baseBudget

      const result = renderTerm(
        termIndex,
        effectiveBudget,
        deliveredDeclarations,
        deliveredReadmeLines,
        sharedCapActive,
      )
      hadPriorRef.push(result.hadPriorReference)

      let finalBlock = result.block
      let trimmed = result.trimmed
      let termTruncated = result.truncated
      if (sharedCapActive && finalBlock.length > hardRoom) {
        const repackedHard = repackSearchChunksWithinBudget(
          result.headerLine,
          result.bodyChunks,
          '…(total search cap reached)',
          hardRoom,
        )
        finalBlock = repackedHard.block
        trimmed = true
        termTruncated = true
      }

      blocks.push(finalBlock)
      usedSoFar += finalBlock.length
      if (sharedCapActive) {
        const saved = Math.max(0, baseBudget + extra - finalBlock.length)
        rollover = Math.max(0, rollover - extra + saved)
      }
      anyTruncated ||= termTruncated
      if (!trimmed) {
        for (const declKey of result.deliveredDecls) deliveredDeclarations.set(declKey, term)
        for (const lineIdx of result.deliveredReadme) {
          if (!deliveredReadmeLines.has(lineIdx)) deliveredReadmeLines.set(lineIdx, term)
        }
      }
    }

    const totalLength = blocks.reduce((sum, b) => sum + b.length, 0)
    return { blocks, truncated: anyTruncated, totalLength, hadPriorRef }
  }

  // Pass 1: run each term up to its own per-term cap. If everything already fits within
  // the total budget, return directly with zero starvation.
  const pass1 = runPass(
    terms.map(() => (terms.length === 1 ? availableTotal : Number.POSITIVE_INFINITY)),
    false,
  )
  let chosen = pass1
  if (terms.length > 1 && pass1.totalLength > availableTotal) {
    // Pass 2: water-fill the total budget across all terms so every term gets a fair share
    // and unused surplus from short/unmatched terms redistributes round-robin to hungry terms.
    const equalShare = Math.floor(availableTotal / terms.length)
    const demands = pass1.blocks.map((block, i) => {
      const base = Math.max(block.length, reservedExactPerTerm[i]!)
      return pass1.hadPriorRef[i] ? Math.max(base, equalShare) : base
    })
    const budgets = allocateTermBudgets(demands, reservedExactPerTerm, availableTotal)
    chosen = runPass(budgets, true)
  }

  const output = [...chosen.blocks]
  if (note) output.push(note)
  return {
    doc: output.join('\n\n'),
    search: terms,
    ...(chosen.truncated ? { truncated: true } : {}),
    ...(note ? { note } : {}),
  }
}
