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
const TRUNCATED_DECL_HINT =
  '…(declaration truncated; call read_package_doc({ name, section: "<symbol>" }) or read_package_doc({ name, sections: [...] }) for the complete API)'

const EXPORTED_SYMBOL_RE =
  /^\s*(?:(?:export|declare|default|abstract)\s+)+(?:interface|type|class|function|const|let|var|enum|namespace)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/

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
): { doc: string; search: readonly string[]; truncated?: boolean; note?: string } {
  let truncated = false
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
  // Map each line index to its containing section's [start, end] line bounds so hits inside
  // compact README sections (<= COMPACT_SECTION_MAX_CHARS) can return the whole compact section
  // instead of a +-1 line fragment.
  const sectionBounds: Array<[number, number]> = new Array(readmeLines.length)
  for (let i = 0; i < readmeLines.length; i++) {
    let secStart = 0
    let secEnd = readmeLines.length - 1
    for (const hLine of headingLines) {
      if (hLine <= i) secStart = hLine
      else {
        secEnd = hLine - 1
        break
      }
    }
    sectionBounds[i] = [secStart, secEnd]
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
    tokens: string[]
    file: (typeof files)[number]
    start: number
    end: number
  }
  const exportedSymbols: ExportedSymbolDecl[] = []
  const seenExportedSymbols = new Set<string>()
  for (const file of files) {
    for (const [start, end] of file.ranges) {
      for (let i = start; i <= end; i++) {
        const match = EXPORTED_SYMBOL_RE.exec(file.lines[i])
        const symbol = match?.[1]
        if (!symbol) continue
        if (!seenExportedSymbols.has(symbol)) {
          seenExportedSymbols.add(symbol)
          exportedSymbols.push({
            symbol,
            tokens: splitSymbolTokens(symbol),
            file,
            start,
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
  // reserve their real budget before earlier terms spend space on README prose.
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
    return len + JSON.stringify(terms[idx]).length + 24
  })
  const totalReservedExact = reservedExactPerTerm.reduce((sum, n) => sum + n, 0)
  const totalCap =
    terms.length > 1 && totalReservedExact > 0
      ? Math.min(8_200, Math.max(DOC_SEARCH_TOTAL_CHARS, totalReservedExact + 600))
      : DOC_SEARCH_TOTAL_CHARS

  const output: string[] = []
  // Map `${file.path}:${start}` -> first term that delivered the COMPLETE (non-truncated, non-omitted)
  // declaration so truncated/omitted blocks never suppress a subsequent exact-symbol lookup.
  const deliveredDeclarations = new Map<string, string>()
  // Track README line indexes already delivered by earlier terms so multi-term searches never
  // repeat the same example block or prose passage while never falsely reporting "No matches".
  const deliveredReadmeLines = new Map<number, string>()
  for (const [termIndex, term] of terms.entries()) {
    const needle = term.toLowerCase()
    const readmeHits: string[] = []
    const declarationHits: string[] = []
    const deliveredThisTerm: string[] = []
    const deliveredReadmeThisTerm: number[] = []
    let alreadyShownReadme: { line: number; term: string } | undefined
    const emittedKeysThisTerm = new Set<string>()
    let readmeCut = false
    let declarationCut = false
    let hasExactSymbolHit = false
    let readmeSize = 0
    let declarationSize = 0
    let last = -1

    const symbolName = extractSymbolTerm(term)
    const symbolNeedle = symbolName?.toLowerCase() ?? null
    const remainingAfter = terms.length - termIndex - 1
    const usedSoFar = output.length > 0 ? output.join('\n\n').length + 2 : 0
    const exactReserveAfter = reservedExactPerTerm
      .slice(termIndex + 1)
      .reduce((sum, n) => sum + n, 0)
    // Reserve exact declaration space for later terms (at least their actual exact declaration size,
    // or a baseline floor when later terms have non-exact matches) before spending space on README prose.
    const reserveForLater = Math.max(remainingAfter * 700 + 250, exactReserveAfter + 250)
    const roomForThisTerm = Math.max(0, totalCap - usedSoFar - reserveForLater)

    const candidates = termCandidates[termIndex]
    const termHasExact = candidates.some((c) => c.exact)
    for (const { file, start, end, match, exact } of candidates) {
      const declKey = `${file.path}:${start}`
      if (emittedKeysThisTerm.has(declKey)) continue
      const priorTerm = deliveredDeclarations.get(declKey)
      if (priorTerm) {
        declarationHits.push(
          `${file.path}:${start + 1} (complete declaration already shown above under ${JSON.stringify(priorTerm)})`,
        )
        emittedKeysThisTerm.add(declKey)
        continue
      }
      let text = file.lines
        .slice(start, end + 1)
        .join('\n')
        .trimEnd()
      let at = start
      let wasTruncated = false
      const declCap = exact ? EXACT_DECLARATION_CHARS : DECLARATION_CHARS
      const sourceCap = exact || termHasExact ? EXACT_SOURCE_CHARS : SOURCE_CHARS
      if (text.length > declCap) {
        // Keep the matching line visible even inside a very large interface.
        at = Math.max(start, match - 1)
        const lineNeedle = file.lines[match].toLowerCase().includes(needle)
          ? needle
          : (symbolNeedle ?? needle)
        const before = at < match ? searchLine(file.lines[at], lineNeedle, 200) + '\n' : ''
        text = (
          before +
          searchLine(file.lines[match], lineNeedle, MATCH_LINE_CHARS) +
          '\n' +
          file.lines.slice(match + 1, end + 1).join('\n')
        ).slice(0, declCap)
        text += `\n${TRUNCATED_DECL_HINT}`
        declarationCut = true
        wasTruncated = true
      }
      const hit = `${file.path}:${at + 1}\n${text}`
      if (declarationSize + hit.length > sourceCap) {
        declarationCut = true
        break
      }
      if (!wasTruncated) deliveredThisTerm.push(declKey)
      emittedKeysThisTerm.add(declKey)
      if (exact) hasExactSymbolHit = true
      declarationHits.push(hit)
      declarationSize += hit.length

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
              const tHit = `${targetFile.path}:${tStart + 1}\n${aliasTruncated ? `${tText.slice(0, EXACT_DECLARATION_CHARS)}\n${TRUNCATED_DECL_HINT}` : tText}`
              if (declarationSize + tHit.length <= sourceCap) {
                declarationHits.push(tHit)
                declarationSize += tHit.length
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

    // Keep the first copyable matching example together before spending the README
    // budget on prose hits. In multi-term searches, cap README prose to the room
    // left after reserving declaration space for later terms.
    const rawTermCap = hasExactSymbolHit ? EXACT_TERM_CHARS : TERM_CHARS
    const readmeBudget = hasExactSymbolHit
      ? Math.max(
          0,
          Math.min(
            SOURCE_CHARS,
            rawTermCap - declarationSize - 250,
            roomForThisTerm - declarationSize - 180,
          ),
        )
      : Math.max(0, Math.min(SOURCE_CHARS, Math.max(400, roomForThisTerm - declarationSize - 180)))
    let example: [number, number] | undefined
    for (const [start, end] of examples) {
      const text = readmeLines.slice(start, end + 1).join('\n')
      if (!text.toLowerCase().includes(needle) || text.length > DECLARATION_CHARS) continue
      const match = readmeLines.findIndex(
        (line, i) => i >= start && i <= end && line.toLowerCase().includes(needle),
      )
      const priorTerm = deliveredReadmeLines.get(start)
      if (priorTerm) {
        alreadyShownReadme ??= { line: match + 1, term: priorTerm }
        continue
      }
      const hit =
        `README.md:${match + 1} — section ${JSON.stringify(headings[match])}\n` +
        readmeLines
          .slice(start, end + 1)
          .map((line, j) => `${start + j + 1}: ${line}`)
          .join('\n')
      if (hit.length <= readmeBudget) {
        readmeHits.push(hit)
        readmeSize += hit.length
        example = [start, end]
        for (let lineIdx = start; lineIdx <= end; lineIdx++) deliveredReadmeThisTerm.push(lineIdx)
        break
      }
    }
    for (let i = 0; i < readmeLines.length; i++) {
      if (i <= last) continue
      if (!readmeLines[i].toLowerCase().includes(needle)) continue
      if (example && i >= example[0] && i <= example[1]) continue
      const priorTerm = deliveredReadmeLines.get(i)
      if (priorTerm) {
        alreadyShownReadme ??= { line: i + 1, term: priorTerm }
        continue
      }
      // When a match lands inside a compact README heading section (<= COMPACT_SECTION_MAX_CHARS),
      // return the compact section together so short grammar/options/example blocks arrive intact
      // (excluding unrelated fenced blocks when the heading itself did not match the search term).
      const [secStart, rawSecEnd] = sectionBounds[i] ?? [i, i]
      const isHeadingSection =
        secStart > last && /^\s{0,3}#{2,6}\s+/.test(readmeLines[secStart] ?? '')
      if (isHeadingSection && !fenceAtLine[i]) {
        const headingMatches = readmeLines[secStart].toLowerCase().includes(needle)
        let expStart = secStart
        let expEnd = rawSecEnd
        while (expEnd > expStart && !readmeLines[expEnd].trim()) expEnd--
        if (!headingMatches) {
          for (const [fStart, fEnd] of examples) {
            if (fEnd < expStart || fStart > expEnd) continue
            const fenceText = readmeLines.slice(fStart, fEnd + 1).join('\n')
            if (fenceText.toLowerCase().includes(needle)) continue
            if (i < fStart) {
              expEnd = Math.min(expEnd, fStart - 1)
            } else if (i > fEnd) {
              expStart = Math.max(expStart, fEnd + 1)
            }
          }
          while (expEnd > expStart && !readmeLines[expEnd].trim()) expEnd--
          while (expStart < expEnd && !readmeLines[expStart].trim()) expStart++
        }
        const overlapsPrior =
          (example && expStart <= example[1] && expEnd >= example[0]) ||
          Array.from({ length: expEnd - expStart + 1 }, (_, k) => expStart + k).some((lineIdx) =>
            deliveredReadmeLines.has(lineIdx),
          )
        const hasOversizedLine = readmeLines
          .slice(expStart, expEnd + 1)
          .some((line) => line.length > MATCH_LINE_CHARS)
        if (!overlapsPrior && !hasOversizedLine && expEnd >= expStart + 1) {
          const sectionHit =
            `README.md:${i + 1} — section ${JSON.stringify(headings[i])}\n` +
            readmeLines
              .slice(expStart, expEnd + 1)
              .map((line, j) => `${expStart + j + 1}: ${line}`)
              .join('\n')
          if (
            sectionHit.length <= COMPACT_SECTION_MAX_CHARS &&
            readmeSize + sectionHit.length <= readmeBudget
          ) {
            readmeHits.push(sectionHit)
            readmeSize += sectionHit.length
            for (let lineIdx = expStart; lineIdx <= expEnd; lineIdx++) {
              deliveredReadmeThisTerm.push(lineIdx)
            }
            last = expEnd
            continue
          }
        }
      }
      const start = Math.max(last + 1, i - 1, 0)
      const end = Math.min(readmeLines.length - 1, i + 1)
      if (start > end) continue
      const hit =
        `README.md:${i + 1} — section ${JSON.stringify(headings[i])}\n` +
        readmeLines
          .slice(start, end + 1)
          .map(
            (line, j) =>
              `${start + j + 1}: ${searchLine(line, needle, start + j === i ? MATCH_LINE_CHARS : 220)}`,
          )
          .join('\n')
      if (hit.includes('…(line truncated)')) readmeCut = true
      if (readmeSize + hit.length > readmeBudget) {
        readmeCut = true
        break
      }
      readmeHits.push(hit)
      readmeSize += hit.length
      for (let lineIdx = start; lineIdx <= end; lineIdx++) deliveredReadmeThisTerm.push(lineIdx)
      last = end
    }
    if (!readmeHits.length && alreadyShownReadme) {
      readmeHits.push(
        `README.md:${alreadyShownReadme.line} (already shown above under ${JSON.stringify(alreadyShownReadme.term)})`,
      )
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
            ? `${fullText.slice(0, CLOSE_SYMBOL_DECL_CHARS)}\n${TRUNCATED_DECL_HINT}`
            : fullText
          const hit = `${top.decl.file.path}:${top.decl.start + 1}\n${snippet}`
          if (hit.length <= SOURCE_CHARS) {
            suggestionChunks.push(hit)
            if (!clipped) deliveredThisTerm.push(topKey)
          }
        }
      }
    }

    const chunks = hasExactSymbolHit
      ? [`### Search: ${JSON.stringify(term)}`, ...declarationHits, ...readmeHits]
      : [`### Search: ${JSON.stringify(term)}`, ...readmeHits, ...declarationHits]
    if (readmeCut) chunks.push('…(README matches truncated by the per-term cap)')
    if (declarationCut) chunks.push('…(declaration matches truncated by the per-term cap)')
    if (!readmeHits.length && !declarationHits.length && !readmeCut && !declarationCut)
      chunks.push('No matches in README.md or dist/**/*.d.ts.')
    if (suggestionChunks.length > 0) chunks.push(...suggestionChunks)
    let block = chunks.join('\n\n')
    let blockTrimmed = false
    const termCap = hasExactSymbolHit ? EXACT_TERM_CHARS : TERM_CHARS
    if (block.length > termCap) {
      block = block.slice(0, termCap - 100) + '\n…(per-term search cap reached)'
      truncated = true
      blockTrimmed = true
    }
    const footerReserve =
      (!declarations.length ? 60 : 0) + (sourceNote ? Math.min(sourceNote.length, 500) + 4 : 0)
    const reserve = terms
      .slice(termIndex + 1)
      .reduce((size, value) => size + JSON.stringify(value).length + 100, footerReserve)
    if (output.join('\n\n').length + block.length > totalCap - reserve) {
      output.push(`### Search: ${JSON.stringify(term)}\nOmitted — total search cap reached.`)
      truncated = true
    } else {
      output.push(block)
      truncated ||= readmeCut || declarationCut
      if (!blockTrimmed) {
        for (const declKey of deliveredThisTerm) deliveredDeclarations.set(declKey, term)
        for (const lineIdx of deliveredReadmeThisTerm) {
          if (!deliveredReadmeLines.has(lineIdx)) deliveredReadmeLines.set(lineIdx, term)
        }
      }
    }
  }
  const note = [
    !declarations.length ? 'No installed dist/**/*.d.ts declarations available.' : '',
    sourceNote?.slice(0, 500),
  ]
    .filter(Boolean)
    .join(' ')
  if (note) output.push(note)
  return {
    doc: output.join('\n\n'),
    search: terms,
    ...(truncated ? { truncated: true } : {}),
    ...(note ? { note } : {}),
  }
}
