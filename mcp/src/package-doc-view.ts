// GENERATED FILE — DO NOT EDIT.
//
// Byte-for-byte copy of `mlcl/src/lib/package-doc-view.ts`, made standalone so this package keeps its own
// build and deploy closure. Regenerate after ANY edit to the owner:
//   node scripts/generate-mcp-package-docs.mjs
// Drift fails src/lib/__tests__/mcp-doc-owner-drift.test.ts.

/**
 * A bounded view of a package README: the whole file when it is small, otherwise its overview and
 * an index of its sections; or one named section.
 *
 * `@molecule/*` READMEs are generated and some run past 100 KB, so printing one whole puts most of
 * it in an agent's context to find one function. The Molecule harness's doc tool reads the same
 * way (overview and index past 16 KB, or a section by heading or exported symbol). `mlcl docs` and
 * the MCP `read_package_doc` tool use this module; it is pure, so the MCP package carries a
 * generated copy (scripts/generate-mcp-package-docs.mjs).
 *
 * @module
 */

import { CLI_COMMAND } from '#cli-command'

/** Maximum characters for an explicit single-section view (`section: "..."`). */
export const DOC_VIEW_MAX_CHARS = 5_500

/** A README this long or shorter is returned whole; longer READMEs return a bounded overview within this budget. */
export const OVERVIEW_VIEW_MAX_CHARS = 2_500

/** Maximum total characters for a default multi-package `read_package_doc` batch. */
export const BATCH_DOC_DEFAULT_MAX_CHARS = 6_000

/** Maximum total characters for an explicit section/search multi-package `read_package_doc` batch. */
export const BATCH_DOC_EXPLICIT_MAX_CHARS = 7_800

/** The longest overview printed above the Quick Start and index of a long README. */
const OVERVIEW_MAX_CHARS = 600

/** The longest section index printed for a missing-section fallback. */
const INDEX_MAX_CHARS = 500

/**
 * The most a request that names no heading prints of the sections or passages found for it
 * instead. Codex asked for `--section uploadParser` (the core has `createUploadParser` and
 * `UploadParserFactory`) and `--section invalidateDeviceExistsCache` (named only in a paragraph);
 * each answer was the index and exit 1, and each cost another call (harness evals, 2026-11-25).
 */
const FALLBACK_MAX_CHARS = 4_000

/** The shortest request whose text is looked for inside heading names (`api` would match most). */
const CONTAINS_MIN_CHARS = 4

/** One Markdown heading of a README, outside code fences. */
interface DocHeading {
  /** 1 for `#`, 2 for `##`, … */
  level: number
  /** The heading text, without `#` marks. */
  title: string
  /** Index of the heading's first character in the README. */
  start: number
}

/**
 * The README's headings, skipping lines inside fenced code blocks.
 *
 * @param readme - The README text.
 * @returns Every heading, in order.
 */
export function docHeadings(readme: string): DocHeading[] {
  const headings: DocHeading[] = []
  let fence: string | null = null
  let offset = 0
  for (const line of readme.split('\n')) {
    const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (marker) {
      if (fence === null) fence = marker[0]
      else if (marker[0] === fence) fence = null
    } else if (fence === null) {
      const match = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
      if (match) headings.push({ level: match[1].length, title: match[2], start: offset })
    }
    offset += line.length + 1
  }
  return headings
}

/** Emphasis markers around words (`_(deprecated)_`, `**Note**`), never the underscores inside a name. */
const EMPHASIS = /(^|[\s(])[*_]+(?=\S)|(?<=\S)[*_]+(?=[\s).,:;!?]|$)/g

/**
 * A heading's text without code or emphasis markers.
 *
 * @param title - The heading text.
 * @returns The text.
 */
function headingText(title: string): string {
  return title.replace(/`/g, '').replace(EMPHASIS, '$1').trim()
}

/**
 * A heading's name: the code span it opens with, as written (`BLOCKED_UPLOAD_TYPES`), or its text,
 * without call parentheses (`findMany(table, options)` is `findMany`). The index showed
 * `BLOCKEDUPLOADTYPES` when underscores were stripped as emphasis, a name no code can import.
 *
 * @param title - The heading text.
 * @returns The name.
 */
function headingName(title: string): string {
  const code = title.match(/^`([^`]+)`/)?.[1]
  return (code ?? headingText(title)).replace(/\(.*\)$/, '').trim()
}

/**
 * A heading's name as a reader would type it, for matching.
 *
 * @param title - The heading text.
 * @returns The lower-case name.
 */
function plain(title: string): string {
  return headingName(title).toLowerCase()
}

/**
 * A requested section as the reader typed it, for matching: no code markers or call parentheses.
 *
 * @param section - The requested section.
 * @returns The lower-case request.
 */
function typed(section: string): string {
  return section
    .replace(/`/g, '')
    .replace(/\(.*\)$/, '')
    .trim()
    .toLowerCase()
}

/**
 * The forms a request is matched in: as typed, then without emphasis markers, so a heading asked
 * for with its badge (`email _(deprecated)_`, as the search prints it) is found.
 *
 * @param section - The requested section.
 * @returns The distinct forms, the typed one first.
 */
function requestForms(section: string): string[] {
  return [...new Set([typed(section), typed(headingText(section))])]
}

/**
 * The text of a heading's section, up to the next heading of its level or higher.
 *
 * @param readme - The README text.
 * @param headings - The README's headings.
 * @param index - The heading's position in `headings`.
 * @returns The section text.
 */
function sectionText(readme: string, headings: DocHeading[], index: number): string {
  const heading = headings[index]
  const next = headings.slice(index + 1).find((later) => later.level <= heading.level)
  return readme.slice(heading.start, next?.start ?? readme.length).trimEnd()
}

/** One top-level Markdown block: an atomic fenced code block, a heading, or a prose paragraph. */
interface MarkdownBlock {
  text: string
  start: number
  end: number
  isFence: boolean
  isHeading: boolean
}

/**
 * Split Markdown into atomic top-level blocks so fenced code blocks are never sliced mid-statement.
 */
function splitMarkdownBlocks(text: string): MarkdownBlock[] {
  const lines = text.split('\n')
  const blocks: MarkdownBlock[] = []
  let i = 0
  let offset = 0
  const lineStart = (idx: number): number => {
    let pos = 0
    for (let k = 0; k < idx; k++) pos += lines[k]!.length + 1
    return pos
  }
  while (i < lines.length) {
    const line = lines[i]!
    if (!line.trim()) {
      offset += line.length + 1
      i++
      continue
    }
    const openMarker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (openMarker) {
      const start = offset
      const chunk: string[] = [line]
      offset += line.length + 1
      i++
      while (i < lines.length) {
        const nextLine = lines[i]!
        chunk.push(nextLine)
        offset += nextLine.length + 1
        i++
        const closeMarker = nextLine.match(/^\s*(```+|~~~+)/)?.[1]
        if (
          closeMarker &&
          closeMarker[0] === openMarker[0] &&
          closeMarker.length >= openMarker.length
        ) {
          break
        }
      }
      blocks.push({
        text: chunk.join('\n'),
        start,
        end: Math.min(text.length, offset),
        isFence: true,
        isHeading: false,
      })
      continue
    }
    if (/^#{1,6}\s/.test(line)) {
      const start = offset
      offset += line.length + 1
      i++
      blocks.push({
        text: line,
        start,
        end: Math.min(text.length, offset),
        isFence: false,
        isHeading: true,
      })
      continue
    }
    const start = lineStart(i)
    const chunk: string[] = []
    while (i < lines.length) {
      const nextLine = lines[i]!
      if (!nextLine.trim() || /^\s*(```+|~~~+)/.test(nextLine) || /^#{1,6}\s/.test(nextLine)) {
        break
      }
      chunk.push(nextLine)
      offset += nextLine.length + 1
      i++
    }
    blocks.push({
      text: chunk.join('\n'),
      start,
      end: Math.min(text.length, offset),
      isFence: false,
      isHeading: false,
    })
  }
  return blocks
}

/**
 * Cut Markdown text to at most `max` characters at a clean block, paragraph, heading, or
 * complete-fenced-block boundary. NEVER cuts inside a fenced code block mid-statement.
 * Includes a clear continuation note naming omitted sections when present.
 *
 * @param text - The Markdown text to bound.
 * @param max - Maximum characters of the returned text (including continuation note).
 * @param rest - Guidance on how the caller can request omitted content.
 * @returns The original text if within `max`, otherwise a cleanly bounded view plus note.
 */
export function boundedAtCleanBoundary(text: string, max: number, rest: string): string {
  if (text.length <= max) return text
  const blocks = splitMarkdownBlocks(text)
  const makeNote = (omittedTail: string, reason: string, maxSections = 8): string => {
    const omittedHeadings = docHeadings(omittedTail)
      .filter((h) => h.level >= 2)
      .map((h) => headingName(h.title))
    const unique: string[] = []
    for (const name of omittedHeadings) {
      if (name && !unique.includes(name)) unique.push(name)
    }
    const listed =
      unique.length > 0 && maxSections > 0
        ? ` omitted sections: ${unique.slice(0, maxSections).join(', ')}${unique.length > maxSections ? ', ...' : ''};`
        : ''
    return `...(${reason};${listed} ${rest})`
  }

  const kept: MarkdownBlock[] = []
  let omittedFrom = 0
  let hitFenceOverflow = false

  // Reserve room for the continuation note while accumulating whole blocks.
  const baseNote = makeNote('', 'truncated at clean block boundary', 0)
  const reserve = Math.min(Math.floor(max * 0.45), baseNote.length + 80)
  const contentLimit = Math.max(0, max - reserve - 2)

  let keptChars = 0
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i]!
    const sep = kept.length > 0 ? 2 : 0
    if (keptChars + sep + block.text.length <= contentLimit) {
      kept.push(block)
      keptChars += sep + block.text.length
      omittedFrom = block.end
      continue
    }
    if (block.isFence) {
      hitFenceOverflow = true
      omittedFrom = block.start
      break
    }
    if (!block.isHeading) {
      // Non-fenced prose block: include complete lines that fit, or cleanly trim a single giant line.
      const avail = contentLimit - keptChars - sep
      if (avail > 20) {
        const proseLines = block.text.split('\n')
        const fitLines: string[] = []
        let used = 0
        for (const line of proseLines) {
          const add = (fitLines.length > 0 ? 1 : 0) + line.length
          if (used + add <= avail) {
            fitLines.push(line)
            used += add
          } else {
            break
          }
        }
        if (fitLines.length > 0) {
          const joined = fitLines.join('\n')
          kept.push({
            text: joined,
            start: block.start,
            end: block.start + joined.length,
            isFence: false,
            isHeading: false,
          })
          omittedFrom = block.start + joined.length
        } else if (!kept.some((b) => !b.isHeading)) {
          const raw = proseLines[0]!.slice(0, avail)
          const ws = raw.lastIndexOf(' ')
          const clean = (ws > avail / 2 ? raw.slice(0, ws) : raw).trimEnd()
          if (clean.length > 0) {
            kept.push({
              text: clean,
              start: block.start,
              end: block.start + clean.length,
              isFence: false,
              isHeading: false,
            })
            omittedFrom = block.start + clean.length
          } else {
            omittedFrom = block.start
          }
        } else {
          omittedFrom = block.start
        }
      } else {
        omittedFrom = block.start
      }
    } else {
      omittedFrom = block.start
    }
    break
  }

  // Drop trailing dangling sub-headings that have no body after them, except keep a sole leading
  // section heading when it introduces an omitted code block.
  while (kept.length > 1 && kept[kept.length - 1]!.isHeading) {
    const popped = kept.pop()!
    omittedFrom = popped.start
  }

  const reason = hitFenceOverflow
    ? 'code block omitted to avoid mid-statement truncation'
    : 'truncated at clean block boundary'

  const renderWith = (items: MarkdownBlock[], cutAt: number, maxSections: number): string => {
    const note = makeNote(text.slice(cutAt), reason, maxSections)
    if (items.length === 0) return note
    return `${items.map((b) => b.text).join('\n\n')}\n\n${note}`
  }

  let result = renderWith(kept, omittedFrom, 8)
  if (result.length <= max) return result
  result = renderWith(kept, omittedFrom, 3)
  if (result.length <= max) return result
  result = renderWith(kept, omittedFrom, 0)
  while (result.length > max && kept.length > 0) {
    const popped = kept.pop()!
    omittedFrom = popped.start
    while (kept.length > 1 && kept[kept.length - 1]!.isHeading) {
      const h = kept.pop()!
      omittedFrom = h.start
    }
    result = renderWith(kept, omittedFrom, 0)
  }
  return result
}

function bounded(text: string, max: number, rest: string): string {
  return boundedAtCleanBoundary(text, max, rest)
}

/**
 * The sections whose names contain a request, for a request that names no heading: in README
 * order, each section bounded, those past the budget listed by name. The package title is left
 * out, and so is a heading inside a section already printed.
 *
 * @param readme - The README text.
 * @param headings - The README's headings.
 * @param wants - The request's forms (see {@link requestForms}).
 * @param hint - How the reader asks for one section.
 * @returns The text, or null when no heading's name contains the request.
 */
function containingSections(
  readme: string,
  headings: DocHeading[],
  wants: string[],
  hint: string,
): string | null {
  const keys = wants.filter((want) => want.length >= CONTAINS_MIN_CHARS)
  const chosen: number[] = []
  let end = -1
  for (const [index, heading] of headings.entries()) {
    if (heading.level < 2 || heading.start < end) continue
    if (!keys.some((key) => plain(heading.title).includes(key))) continue
    chosen.push(index)
    end = heading.start + sectionText(readme, headings, index).length
  }
  if (!chosen.length) return null
  const parts: string[] = []
  const rest: string[] = []
  let size = 0
  for (const index of chosen) {
    const text = bounded(
      sectionText(readme, headings, index),
      FALLBACK_MAX_CHARS / 2,
      `ask for it alone: ${hint}`,
    )
    if (parts.length && size + text.length > FALLBACK_MAX_CHARS)
      rest.push(headingName(headings[index].title))
    else {
      parts.push(text)
      size += text.length
    }
  }
  if (rest.length) parts.push(`Also named like it (ask for one by name): ${rest.join(', ')}`)
  return parts.join('\n\n')
}

/**
 * The passages that mention a request as a whole name (not `one` inside `findOne`), for one that
 * no heading's name contains: each paragraph, or code block, with the heading it sits under,
 * bounded.
 *
 * @param readme - The README text.
 * @param wants - The request's forms (see {@link requestForms}).
 * @returns The text, or null when the README does not mention it.
 */
function mentioningPassages(readme: string, wants: string[]): string | null {
  const names = wants
    .filter((want) => want.length >= CONTAINS_MIN_CHARS)
    .map(
      (want) =>
        new RegExp(`(?<![\\w$])${want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w$])`, 'i'),
    )
  if (!names.length) return null
  const lines = readme.split('\n')
  // Each line's heading and, inside a code fence, the fence's first and last lines.
  const under: string[] = []
  const fences: Array<[number, number] | null> = []
  let heading = ''
  let open: { marker: string; start: number } | null = null
  for (const [index, line] of lines.entries()) {
    const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (marker && open === null) open = { marker, start: index }
    else if (
      marker &&
      open &&
      marker[0] === open.marker[0] &&
      marker.length >= open.marker.length
    ) {
      for (let at = open.start; at <= index; at++) fences[at] = [open.start, index]
      open = null
    } else if (open === null && /^#{1,6}\s/.test(line)) heading = line.trim()
    under.push(heading)
  }
  const passages: string[] = []
  let size = 0
  let taken = -1
  for (const [index, line] of lines.entries()) {
    if (index <= taken || /^#{1,6}\s/.test(line)) continue
    if (!names.some((name) => name.test(line))) continue
    let [start, end] = fences[index] ?? [index, index]
    if (!fences[index]) {
      while (
        start > 0 &&
        lines[start - 1].trim() &&
        !/^(#{1,6}\s|\s*(```|~~~))/.test(lines[start - 1])
      )
        start--
      while (
        end < lines.length - 1 &&
        lines[end + 1].trim() &&
        !/^(#{1,6}\s|\s*(```|~~~))/.test(lines[end + 1])
      )
        end++
    }
    taken = end
    const text = `From ${under[index] ? `"${under[index]}"` : 'the overview'}:\n${bounded(
      lines.slice(start, end + 1).join('\n'),
      FALLBACK_MAX_CHARS / 4,
      'read the section it is in',
    )}`
    if (passages.length && size + text.length > FALLBACK_MAX_CHARS) {
      passages.push('…(more mentions past this bound: read the sections they are in)')
      break
    }
    passages.push(text)
    size += text.length
  }
  return passages.length ? passages.join('\n\n') : null
}

/**
 * What a guessed camelCase name acts on: the name without its first word (`useLogout` →
 * `logout`, `createPropsSchema` → `propsSchema`).
 *
 * @param section - The requested section.
 * @returns The rest of the name, or null for a request that is not one camelCase name or whose
 *   rest is too short to look for.
 */
function guessedNoun(section: string): string | null {
  const name = section
    .replace(/`/g, '')
    .replace(/\(.*\)$/, '')
    .trim()
  const first = name.match(/^[a-z]+(?=[A-Z][A-Za-z0-9]*$)/)?.[0]
  if (!first) return null
  const rest = name.slice(first.length)
  return rest.length >= CONTAINS_MIN_CHARS ? rest[0].toLowerCase() + rest.slice(1) : null
}

/**
 * The README's section index lines: each `##` and `###` heading on its own line, and the `####`
 * headings under one (the exported functions, types and components the generated READMEs
 * document) as one line of names.
 *
 * @param headings - The README's headings.
 * @returns The index lines.
 */
function sectionIndexLines(headings: DocHeading[]): string[] {
  const lines: string[] = []
  for (const heading of headings) {
    if (heading.level === 2) lines.push(`- ${heading.title}`)
    else if (heading.level === 3) lines.push(`  - ${heading.title}`)
    else if (heading.level === 4) {
      const last = lines.at(-1)
      if (last?.startsWith('    '))
        lines[lines.length - 1] = `${last}, ${headingName(heading.title)}`
      else lines.push(`    ${headingName(heading.title)}`)
    }
  }
  return lines
}

function sectionIndex(headings: DocHeading[], maxChars: number = INDEX_MAX_CHARS): string {
  return bounded(
    sectionIndexLines(headings).join('\n'),
    maxChars,
    'ask for a section above to see its part',
  )
}

/**
 * Format a missing-section response compactly: when close heading matches exist, return ONLY
 * the concise missing-section diagnostic + up to 3 closest matches (without dumping the entire
 * heading tree or repeating the README overview). When no close match exists, keep the bounded
 * section index fallback.
 */
export function formatCompactMissingSectionResponse(
  section: string,
  view: { found: boolean; text: string },
  closestHeadings: readonly string[],
): string {
  const topClosest = closestHeadings.slice(0, 3)
  if (topClosest.length === 0) return view.text
  const formatted = topClosest.map((h) => JSON.stringify(h)).join(', ')
  if (!view.found) {
    return `No section ${JSON.stringify(section)} in this README. Closest sections: ${formatted}.`
  }
  if (view.text.startsWith('No section is named ')) {
    const nl = view.text.indexOf('\n')
    if (nl >= 0) {
      return `${view.text.slice(0, nl)}\nClosest sections: ${formatted}.${view.text.slice(nl)}`
    }
    return `${view.text}\nClosest sections: ${formatted}.`
  }
  return view.text
}

/**
 * Split a Markdown document into deterministic, bounded pages (`<= maxChars` each) at clean
 * block/line boundaries so explicit `view: "full"` responses never exceed the hard per-page
 * ceiling while keeping 100% of every section, declaration, and fenced code block recoverable
 * across advancing pages (`page: 1`, `page: 2`, ...).
 */
export function paginateDocAtCleanBoundary(
  text: string,
  maxChars: number,
  page = 1,
  nextPageHint?: (nextPage: number) => string,
): { text: string; page: number; totalPages: number; hasMore: boolean } {
  const safeMax = Math.max(400, maxChars)
  const safePage = Number.isInteger(page) && page >= 1 ? page : 1
  if (text.length <= safeMax && safePage === 1) {
    return { text, page: 1, totalPages: 1, hasMore: false }
  }

  const sampleHint = nextPageHint ? nextPageHint(999) : 'pass page: 2 for the next page'
  const footerReserve = Math.min(Math.floor(safeMax * 0.35), Math.max(120, sampleHint.length + 52))
  const contentBudget = Math.max(200, safeMax - footerReserve - 2)

  // Pack atomic blocks into pages, splitting oversized individual blocks cleanly at complete
  // line boundaries (reconstructing balanced fences if a single fence exceeds one page) and
  // filling substantial space after a leading heading so page 1 is never a bare orphan heading.
  const rawBlocks = splitMarkdownBlocks(text)
  const pages: string[] = []
  let cur: string[] = []
  let curLen = 0
  const flushPage = (): void => {
    if (cur.length > 0) {
      pages.push(cur.join('\n\n'))
      cur = []
      curLen = 0
    }
  }
  const pushUnit = (unit: string): void => {
    const sep = cur.length > 0 ? 2 : 0
    if (cur.length > 0 && curLen + sep + unit.length > contentBudget) {
      flushPage()
    }
    cur.push(unit)
    curLen += (cur.length > 1 ? 2 : 0) + unit.length
  }

  for (const block of rawBlocks) {
    if (block.text.length <= contentBudget) {
      pushUnit(block.text)
      continue
    }
    const blockLines = block.text.split('\n')
    if (block.isFence && blockLines.length >= 2) {
      const openFence = blockLines[0]!
      const closeFence = /^\s*(```+|~~~+)/.test(blockLines[blockLines.length - 1]!)
        ? blockLines[blockLines.length - 1]!
        : '```'
      const innerLines =
        closeFence === blockLines[blockLines.length - 1]
          ? blockLines.slice(1, -1)
          : blockLines.slice(1)
      const fenceWrapLen = openFence.length + closeFence.length + 2
      const firstAvail = cur.length > 0 ? contentBudget - curLen - 2 : contentBudget
      const useFirstAvail =
        cur.length > 0 &&
        firstAvail - fenceWrapLen >= Math.min(200, Math.floor(contentBudget * 0.25))
      if (!useFirstAvail) flushPage()
      let chunkLimit = Math.max(80, (useFirstAvail ? firstAvail : contentBudget) - fenceWrapLen)
      let current: string[] = []
      let used = 0
      for (const rawLine of innerLines) {
        const pieceWidth = Math.max(80, contentBudget - fenceWrapLen)
        const pieces =
          rawLine.length <= pieceWidth
            ? [rawLine]
            : Array.from({ length: Math.ceil(rawLine.length / pieceWidth) }, (_, idx) =>
                rawLine.slice(idx * pieceWidth, (idx + 1) * pieceWidth),
              )
        for (const piece of pieces) {
          const add = (current.length > 0 ? 1 : 0) + piece.length
          if (current.length > 0 && used + add > chunkLimit) {
            pushUnit(`${openFence}\n${current.join('\n')}\n${closeFence}`)
            flushPage()
            chunkLimit = pieceWidth
            current = [piece]
            used = piece.length
          } else if (current.length === 0 && piece.length > chunkLimit) {
            flushPage()
            chunkLimit = pieceWidth
            current = [piece]
            used = piece.length
          } else {
            current.push(piece)
            used += add
          }
        }
      }
      if (current.length > 0) {
        pushUnit(`${openFence}\n${current.join('\n')}\n${closeFence}`)
      }
      continue
    }

    // Non-fenced oversized prose block: split cleanly by lines, filling available space on the
    // current page first when substantial headroom remains (e.g. directly under a heading).
    const firstAvail = cur.length > 0 ? contentBudget - curLen - 2 : contentBudget
    const useFirstAvail =
      cur.length > 0 && firstAvail >= Math.min(200, Math.floor(contentBudget * 0.25))
    if (!useFirstAvail) flushPage()
    let chunkLimit = useFirstAvail ? firstAvail : contentBudget
    let current: string[] = []
    let used = 0
    for (const rawLine of blockLines) {
      const pieces =
        rawLine.length <= contentBudget
          ? [rawLine]
          : Array.from({ length: Math.ceil(rawLine.length / contentBudget) }, (_, idx) =>
              rawLine.slice(idx * contentBudget, (idx + 1) * contentBudget),
            )
      for (const piece of pieces) {
        const add = (current.length > 0 ? 1 : 0) + piece.length
        if (current.length > 0 && used + add > chunkLimit) {
          pushUnit(current.join('\n'))
          flushPage()
          chunkLimit = contentBudget
          current = [piece]
          used = piece.length
        } else if (current.length === 0 && piece.length > chunkLimit) {
          flushPage()
          chunkLimit = contentBudget
          current = [piece]
          used = piece.length
        } else {
          current.push(piece)
          used += add
        }
      }
    }
    if (current.length > 0) pushUnit(current.join('\n'))
  }
  flushPage()
  if (pages.length === 0) pages.push('')

  const totalPages = pages.length
  if (safePage > totalPages) {
    return {
      text: `Page ${safePage} exceeds the ${totalPages}-page document (${text.length} chars). Request page 1..${totalPages}.`,
      page: safePage,
      totalPages,
      hasMore: false,
    }
  }

  const body = pages[safePage - 1]!
  const hasMore = safePage < totalPages
  if (!hasMore) {
    if (totalPages === 1) return { text: body, page: 1, totalPages: 1, hasMore: false }
    const endNote = `...(page ${safePage}/${totalPages}; end of document)`
    return {
      text: body.length + 2 + endNote.length <= safeMax ? `${body}\n\n${endNote}` : body,
      page: safePage,
      totalPages,
      hasMore: false,
    }
  }

  const hint = nextPageHint ? nextPageHint(safePage + 1) : `request page ${safePage + 1}`
  const rawFooter = `...(page ${safePage}/${totalPages}; continue with ${hint})`
  const maxFooterLen = Math.max(48, safeMax - body.length - 2)
  const footer =
    rawFooter.length <= maxFooterLen
      ? rawFooter
      : `...(page ${safePage}/${totalPages}; request page ${safePage + 1})`
  return {
    text: `${body}\n\n${footer}`,
    page: safePage,
    totalPages,
    hasMore: true,
  }
}

/**
 * Strip the generated `> **Auto-generated, AI-first package reference**...` blockquote
 * boilerplate from Markdown text outside fenced code blocks so neither overviews nor
 * section slices waste budget on generator boilerplate.
 */
export function stripGeneratedReferenceBoilerplate(text: string): string {
  if (!text.includes('Auto-generated, AI-first package reference')) return text
  const lines = text.split('\n')
  const out: string[] = []
  let fence: { char: string; len: number } | null = null
  let skippingQuote = false
  for (const line of lines) {
    const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (marker) {
      skippingQuote = false
      if (fence === null) fence = { char: marker[0]!, len: marker.length }
      else if (marker[0] === fence.char && marker.length >= fence.len) fence = null
      out.push(line)
      continue
    }
    if (fence !== null) {
      out.push(line)
      continue
    }
    if (!skippingQuote && /^\s*>\s*\*\*Auto-generated, AI-first package reference\*\*/.test(line)) {
      skippingQuote = true
      continue
    }
    if (skippingQuote) {
      if (/^\s*>/.test(line)) continue
      skippingQuote = false
      if (!line.trim() && out.length > 0 && !out[out.length - 1]!.trim()) continue
    }
    out.push(line)
  }
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()
}

/** Canonical conceptual README section aliases shared consistently by CLI and MCP. */
const SECTION_HEADING_ALIAS_GROUPS: ReadonlyArray<{
  queries: readonly string[]
  headingPatterns: readonly RegExp[]
}> = [
  {
    queries: [
      'styling',
      'style',
      'styles',
      'css',
      'css variables',
      'css custom properties',
      'custom properties',
      'css tokens',
      'design tokens',
      'theme tokens',
      'layout geometry',
    ],
    headingPatterns: [
      /\blayout\s+geometry\b.*\bcustom\s+properties\b/i,
      /\bcustom\s+properties\b/i,
      /\bcss\s+(?:variables|custom\s+properties|tokens)\b/i,
      /\bstyling\b/i,
      /\btheming\b/i,
    ],
  },
]

/**
 * Resolve a canonical conceptual section alias (e.g. `"Styling"` -> `"Layout Geometry & Custom Properties"`)
 * against H2/H3 README headings when no exact heading match exists.
 */
function resolveSectionAliasHeadingIndex(headings: DocHeading[], wants: readonly string[]): number {
  for (const group of SECTION_HEADING_ALIAS_GROUPS) {
    if (!wants.some((want) => group.queries.includes(want))) continue
    for (const pattern of group.headingPatterns) {
      const idx = headings.findIndex(
        (heading) =>
          heading.level >= 2 && heading.level <= 3 && pattern.test(headingText(heading.title)),
      )
      if (idx !== -1) return idx
    }
  }
  return -1
}

/**
 * A view of a README.
 *
 * @param readme - The README text.
 * @param options.section - A heading, or an exported symbol that names one, to read in full.
 * @param options.sectionHint - How the reader asks for one section, with `<heading>` where the
 *   heading goes (`npx mlcl docs @molecule/api-database --section "<heading>"`).
 * @param options.omitSectionIndex - When true (e.g. initial contract fallback), omit the
 *   unsolicited heading table of contents.
 * @returns The text to show, and whether a requested section was found.
 */
export function packageDocView(
  readme: string,
  options: { section?: string; sectionHint: string; maxChars?: number; omitSectionIndex?: boolean },
): { text: string; found: boolean } {
  // The generated READMEs open with a comment and a generated-reference blockquote boilerplate.
  // Strip both upfront so neither overviews nor section slices carry generator boilerplate.
  readme = stripGeneratedReferenceBoilerplate(readme.replace(/^\s*<!--[\s\S]*?-->\s*/, ''))
  const headings = docHeadings(readme)
  const section = options.section?.trim()
  const sectionMax = options.maxChars ?? DOC_VIEW_MAX_CHARS
  const overviewMax = options.maxChars ?? OVERVIEW_VIEW_MAX_CHARS
  if (section) {
    const matches = [
      (title: string, want: string) => plain(title) === want,
      (title: string, want: string) => typed(headingText(title)) === want,
      (title: string, want: string) =>
        typed(headingText(title))
          .split(/[^\w$.]+/)
          .includes(want),
    ]
    const wants = requestForms(section)
    const exactIndex =
      matches
        .flatMap((match) =>
          wants.map((want) => headings.findIndex((heading) => match(heading.title, want))),
        )
        .find((at) => at !== -1) ?? -1
    const index = exactIndex !== -1 ? exactIndex : resolveSectionAliasHeadingIndex(headings, wants)
    if (index === -1) {
      // A name the reader guessed: the sections named like it, else the passages that mention it.
      const named = containingSections(readme, headings, wants, options.sectionHint)
      if (named)
        return {
          found: true,
          text: bounded(
            `No section is named "${section}". The sections whose names contain it:\n\n${named}`,
            sectionMax,
            `ask for a narrower section: ${options.sectionHint}`,
          ),
        }
      const mentioned = mentioningPassages(readme, wants)
      if (mentioned)
        return {
          found: true,
          text: bounded(
            `No section is named "${section}". The README mentions it here (read a whole section with ${options.sectionHint}):\n\n${mentioned}`,
            sectionMax,
            `ask for a narrower section: ${options.sectionHint}`,
          ),
        }
      // A hook or factory guessed from what it acts on (`useLogout`, where `useAuth()` returns
      // `logout`): the passages that mention that word.
      const noun = guessedNoun(section)
      const nounMentioned = noun ? mentioningPassages(readme, requestForms(noun)) : null
      if (noun && nounMentioned)
        return {
          found: true,
          text: bounded(
            `No section or mention of "${section}". The README mentions "${noun}" here (read a whole section with ${options.sectionHint}):\n\n${nounMentioned}`,
            sectionMax,
            `ask for a narrower section: ${options.sectionHint}`,
          ),
        }
      return {
        found: false,
        text: [
          `No section "${section}" in this README. Its sections:`,
          '',
          sectionIndex(headings, Math.min(INDEX_MAX_CHARS, Math.max(180, sectionMax - 80))),
        ].join('\n'),
      }
    }
    return {
      found: true,
      text: bounded(
        sectionText(readme, headings, index),
        sectionMax,
        `ask for a narrower section: ${options.sectionHint}`,
      ),
    }
  }
  if (readme.length <= overviewMax) return { found: true, text: readme }
  const firstSection = headings.find((heading) => heading.level >= 2)
  const cleanedOverview = readme.slice(0, firstSection?.start ?? readme.length).trimEnd()
  const overview = bounded(
    cleanedOverview,
    Math.min(OVERVIEW_MAX_CHARS, Math.max(120, Math.floor(overviewMax * 0.35))),
    'the index below lists the rest',
  )
  const batchTrimTag =
    options.maxChars !== undefined &&
    options.maxChars < OVERVIEW_VIEW_MAX_CHARS &&
    readme.length <= OVERVIEW_VIEW_MAX_CHARS
      ? ' (trimmed for batch budget)'
      : ''
  const footer = `This README is ${Math.max(1, Math.round(readme.length / 1000))} KB${batchTrimTag}. Read one section, a heading or an exported name below, with ${options.sectionHint}:`
  const fullIndex = sectionIndexLines(headings).join('\n')
  const baseUsed = overview.length + 2 + footer.length + 2
  const remaining = Math.max(0, overviewMax - baseUsed)

  // Include a concise Quick Start only if it fits completely (or cleanly before a second overflowing
  // fenced block) without ever cutting inside a fenced code block mid-statement.
  const quick = headings.findIndex(
    (heading) => heading.level === 2 && plain(heading.title) === 'quick start',
  )
  let quickStartPart: string | null = null
  if (quick !== -1) {
    const qsRaw = sectionText(readme, headings, quick)
    const qsHint = options.sectionHint.split('<heading>').join('Quick Start')
    const minIndexRoom = Math.min(fullIndex.length, Math.min(650, Math.floor(overviewMax * 0.35)))
    const qsRoom = remaining - minIndexRoom - 2
    const hasFence = /^\s*(```+|~~~+)/m.test(qsRaw)
    if (qsRoom >= 200) {
      const candidate = boundedAtCleanBoundary(qsRaw, qsRoom, `read it whole with ${qsHint}`)
      // If the Quick Start contains fenced code and NOT EVEN ONE complete fenced block fit,
      // emit a crisp 1-line pointer instead of a barren heading.
      const keptCompleteFence = (candidate.match(/^\s*(```+|~~~+)/gm)?.length ?? 0) >= 2
      if (!hasFence || keptCompleteFence) {
        quickStartPart = candidate
      } else {
        quickStartPart = `Quick Start omitted from overview (exceeds overview budget): read it whole with ${qsHint}`
      }
    } else {
      quickStartPart = `Quick Start omitted from overview (exceeds overview budget): read it whole with ${qsHint}`
    }
  }

  if (options.omitSectionIndex) {
    const qsOnly = quickStartPart ? [overview, quickStartPart] : [overview]
    const joinedQs = qsOnly.join('\n\n')
    if (joinedQs.length <= overviewMax) return { found: true, text: joinedQs }
    return {
      found: true,
      text: boundedAtCleanBoundary(
        joinedQs,
        overviewMax,
        `read a section with ${options.sectionHint}`,
      ),
    }
  }

  const fixedLen =
    overview.length + 2 + (quickStartPart ? quickStartPart.length + 2 : 0) + footer.length + 2
  let chosenQs = quickStartPart
  let indexRoom = overviewMax - fixedLen
  if (indexRoom < 80 && chosenQs) {
    // At tight overview budgets (e.g. 500 chars), drop the Quick Start pointer so the overview +
    // bounded section index fit strictly within `overviewMax`.
    chosenQs = null
    indexRoom = overviewMax - (overview.length + 2 + footer.length + 2)
  }
  const index = indexRoom >= 60 ? sectionIndex(headings, indexRoom) : ''
  const parts = [overview, ...(chosenQs ? [chosenQs] : []), footer, ...(index ? [index] : [])]
  const rendered = parts.join('\n\n')
  if (rendered.length <= overviewMax) {
    return {
      found: true,
      text: rendered,
    }
  }
  return {
    found: true,
    text: boundedAtCleanBoundary(
      rendered,
      overviewMax,
      `read a section with ${options.sectionHint}`,
    ),
  }
}

/**
 * Format a multi-package `read_package_doc` batch within a strict total character budget using
 * fair water-filling allocation and {@link boundedAtCleanBoundary} so no fenced code block is
 * ever cut mid-statement.
 *
 * @param entries - Ordered package short names and rendered bodies.
 * @param maxTotalChars - Maximum total characters across the joined batch output.
 * @returns Joined multi-package output strictly within `maxTotalChars`.
 */
export function formatBatchPackageDocs(
  entries: ReadonlyArray<{ short: string; body: string }>,
  maxTotalChars: number = BATCH_DOC_DEFAULT_MAX_CHARS,
): string {
  const sep = '\n\n===\n\n'
  const headerOf = (short: string): string => `## @molecule/${short}\n\n`
  const render = (items: ReadonlyArray<{ short: string; body: string }>): string =>
    items.map((item) => `${headerOf(item.short)}${item.body}`).join(sep)
  const full = render(entries)
  if (entries.length < 2 || full.length <= maxTotalChars) return full

  const overhead =
    entries.reduce((sum, entry) => sum + headerOf(entry.short).length, 0) +
    Math.max(0, entries.length - 1) * sep.length
  const bodyBudget = Math.max(0, maxTotalChars - overhead)
  const order = entries
    .map((entry, index) => ({ index, len: entry.body.length }))
    .sort((a, b) => a.len - b.len)

  const trimmed = entries.map((entry) => ({ ...entry }))
  let remainingBudget = bodyBudget
  for (let i = 0; i < order.length; i++) {
    const { index } = order[i]!
    const remainingCount = order.length - i
    const share = Math.floor(remainingBudget / remainingCount)
    const entry = trimmed[index]!
    if (entry.body.length <= share) {
      remainingBudget -= entry.body.length
      continue
    }
    const hint = `trimmed for batch budget: call read_package_doc({ name: "@molecule/${entry.short}", search: ["<symbol>"] }) for the rest`
    const boundedBody = boundedAtCleanBoundary(entry.body, Math.max(120, share), hint)
    entry.body = boundedBody
    remainingBudget = Math.max(0, remainingBudget - boundedBody.length)
  }
  return render(trimmed)
}

/** One structured entry for single-pass multi-package batch rendering. */
export interface SinglePassBatchDocEntry {
  /** Package short name (or full specifier) shown in the `##` heading. */
  short: string
  /** Optional custom heading (defaults to `## @molecule/${short}`). */
  heading?: string
  /** Callback that renders this entry directly to its allocated character budget. */
  renderToBudget: (budget: number) => string
  /** Estimated natural length (used for fair water-fill ordering without pre-truncating). */
  estimatedChars?: number
}

/**
 * Budget a multi-package `read_package_doc` batch ONCE instead of formatting each document
 * at full length and post-truncating afterward. Computes exact per-entry budgets up front
 * (water-filling surplus from shorter entries to later entries) and renders each entry
 * directly to its allocated budget.
 */
export function renderSinglePassBatchDocs(
  entries: ReadonlyArray<SinglePassBatchDocEntry>,
  maxTotalChars: number = BATCH_DOC_DEFAULT_MAX_CHARS,
  toolStyle: 'mcp' | 'cli' | 'ide' = 'mcp',
): string {
  if (entries.length === 0) return ''
  const sep = '\n\n===\n\n'
  const headerOf = (entry: SinglePassBatchDocEntry): string =>
    entry.heading
      ? `${entry.heading}\n\n`
      : entry.short.startsWith('@')
        ? `## ${entry.short}\n\n`
        : `## @molecule/${entry.short}\n\n`
  if (entries.length === 1) {
    const only = entries[0]!
    const header = headerOf(only)
    const avail = Math.max(120, maxTotalChars - header.length)
    return `${header}${only.renderToBudget(avail)}`
  }

  const overhead =
    entries.reduce((sum, entry) => sum + headerOf(entry).length, 0) +
    Math.max(0, entries.length - 1) * sep.length
  const totalBodyBudget = Math.max(0, maxTotalChars - overhead)

  const order = entries
    .map((entry, index) => ({
      index,
      est: entry.estimatedChars ?? Math.floor(totalBodyBudget / entries.length),
    }))
    .sort((a, b) => a.est - b.est)

  const renderedBodies = new Array<string>(entries.length).fill('')
  let remainingBudget = totalBodyBudget

  for (let i = 0; i < order.length; i++) {
    const { index } = order[i]!
    const entry = entries[index]!
    const remainingCount = order.length - i
    const share = Math.max(0, Math.floor(remainingBudget / remainingCount))
    const raw = entry.renderToBudget(share)
    const pkgSpec = entry.short.startsWith('@') ? entry.short : `@molecule/${entry.short}`
    const trimHint =
      share < 240
        ? `budget ${share} chars`
        : toolStyle === 'cli'
          ? `trimmed for batch budget: run ${CLI_COMMAND} docs ${pkgSpec} --symbols "<symbol>" for the rest`
          : toolStyle === 'ide'
            ? `trimmed for batch budget: call read_molecule_doc({ name: "${pkgSpec}", symbols: ["<symbol>"] }) for the rest`
            : `trimmed for batch budget: call read_package_doc({ name: "${pkgSpec}", symbols: ["<symbol>"] }) for the rest`
    const body = raw.length <= share ? raw : boundedAtCleanBoundary(raw, share, trimHint)
    renderedBodies[index] = body
    remainingBudget = Math.max(0, remainingBudget - body.length)
  }

  const joined = entries.map((entry, idx) => `${headerOf(entry)}${renderedBodies[idx]}`).join(sep)
  if (joined.length <= maxTotalChars) return joined

  // Hard aggregate budget guarantee: if multiple entries + headers exceed `maxTotalChars`
  // (e.g. a 500-char multi-package batch), drop trailing entries cleanly and emit ONE aggregate
  // omission line reserving its exact space upfront so output NEVER exceeds `maxTotalChars`.
  const droppedNames: string[] = []
  const keptIndices = entries.map((_, idx) => idx)
  while (keptIndices.length > 1) {
    const removedIdx = keptIndices.pop()!
    const removed = entries[removedIdx]!
    droppedNames.unshift(
      removed.short.startsWith('@') ? removed.short : `@molecule/${removed.short}`,
    )
    const omissionLine = `Omitted packages (budget ${maxTotalChars} chars): ${droppedNames.join(', ')}.`
    const keptText = keptIndices
      .map((idx) => `${headerOf(entries[idx]!)}${renderedBodies[idx]}`)
      .join(sep)
    const candidate = `${keptText}\n\n${omissionLine}`
    if (candidate.length <= maxTotalChars) return candidate
  }

  const omissionLine =
    droppedNames.length > 0
      ? `Omitted packages (budget ${maxTotalChars} chars): ${droppedNames.join(', ')}.`
      : ''
  const firstEntry = entries[0]!
  const firstHeader = headerOf(firstEntry)
  const firstBody = renderedBodies[0] ?? ''
  const reserve = omissionLine ? omissionLine.length + 2 : 0
  const availFirst = Math.max(0, maxTotalChars - reserve)
  if (firstHeader.length + firstBody.length <= availFirst) {
    return omissionLine
      ? `${firstHeader}${firstBody}\n\n${omissionLine}`
      : `${firstHeader}${firstBody}`
  }
  const availBody = Math.max(40, availFirst - firstHeader.length)
  const trimmedFirst = boundedAtCleanBoundary(firstBody, availBody, `budget ${maxTotalChars} chars`)
  const combined = omissionLine
    ? `${firstHeader}${trimmedFirst}\n\n${omissionLine}`
    : `${firstHeader}${trimmedFirst}`
  return combined.length <= maxTotalChars ? combined : combined.slice(0, maxTotalChars)
}
