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

import {
  DOC_BATCH_HARD_MAX_CHARS,
  DOC_BATCH_SOFT_MAX_CHARS,
  stripEmDashes,
  stripMarkdownEmDashes,
  summarizeGroupedMemberNames,
} from './package-contract.js'

/** Maximum characters for an explicit single-section view (`section: "..."`). */
export const DOC_VIEW_MAX_CHARS = 5_500

/** A README this long or shorter is returned whole; longer READMEs return a bounded overview within this budget. */
export const OVERVIEW_VIEW_MAX_CHARS = 2_000

/** Default aggregate soft ceiling for a bare prospective multi-package `read_package_doc` batch. */
export const BATCH_DOC_PROSPECTIVE_DEFAULT_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/** Default aggregate soft ceiling for a multi-package `read_package_doc` batch. */
export const BATCH_DOC_DEFAULT_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/** Default aggregate soft ceiling for an explicit detailed multi-package contract/section batch. */
export const BATCH_DOC_EXPLICIT_DEFAULT_MAX_CHARS = DOC_BATCH_SOFT_MAX_CHARS

/** Expanded hard ceiling for multi-package `read_package_doc` batches when required floors exceed soft ceiling. */
export const BATCH_DOC_EXPLICIT_MAX_CHARS = DOC_BATCH_HARD_MAX_CHARS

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

const PLAIN_FENCE_RE = /^\s*(```+|~~~+)/
const NUMBERED_FENCE_RE = /^\s*\d+:\s*(```+|~~~+)/

function matchFenceOpen(line: string): { char: string; len: number; numbered: boolean } | null {
  const plainMatch = PLAIN_FENCE_RE.exec(line)
  if (plainMatch?.[1]) {
    return { char: plainMatch[1][0]!, len: plainMatch[1].length, numbered: false }
  }
  const numMatch = NUMBERED_FENCE_RE.exec(line)
  if (numMatch?.[1]) {
    return { char: numMatch[1][0]!, len: numMatch[1].length, numbered: true }
  }
  return null
}

function isMatchingFenceClose(
  line: string,
  open: { char: string; len: number; numbered: boolean },
): boolean {
  const closeMatch = open.numbered ? NUMBERED_FENCE_RE.exec(line) : PLAIN_FENCE_RE.exec(line)
  const marker = closeMatch?.[1]
  if (!marker) return false
  if (marker[0] !== open.char || marker.length < open.len) return false
  // Closing fences carry only optional whitespace after the fence characters.
  const rest = line.slice(closeMatch.index + closeMatch[0].length).trim()
  return rest.length === 0
}

/**
 * Split Markdown into atomic top-level blocks so fenced code blocks (including numbered
 * search fences like `12: \`\`\`ts`) are never sliced mid-statement.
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
    const openMarker = matchFenceOpen(line)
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
        if (isMatchingFenceClose(nextLine, openMarker)) {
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
      if (!nextLine.trim() || matchFenceOpen(nextLine) !== null || /^#{1,6}\s/.test(nextLine)) {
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
  if (result.length <= max) return result
  const fallback = `...(truncated; budget ${max} chars)`
  return fallback.length <= max ? fallback : fallback.slice(0, Math.max(0, max))
}

/**
 * Repack whole semantic Markdown units so a FINAL serialized envelope (e.g. MCP tool JSON or
 * CLI `--json`) strictly obeys `measureSerializedLen(candidate) <= maxSerializedChars` without
 * ever slicing inside a fenced code block (plain or line-numbered) or cutting a continuation
 * marker mid-line.
 */
export function repackWholeUnitsForSerializedBudget(
  text: string,
  maxSerializedChars: number,
  measureSerializedLen: (candidate: string) => number,
  rest = 'narrow selector',
): string {
  if (measureSerializedLen(text) <= maxSerializedChars) return text
  const blocks = splitMarkdownBlocks(text)
  const makeNote = (hitFence: boolean, short = false): string =>
    short
      ? `...(budget ${maxSerializedChars} chars)`
      : hitFence
        ? `...(code block omitted to fit ${maxSerializedChars}-char budget; ${rest})`
        : `...(truncated at clean block boundary to fit ${maxSerializedChars}-char budget; ${rest})`

  const kept: MarkdownBlock[] = []
  let hitFence = false

  const assemble = (items: readonly MarkdownBlock[], note: string): string =>
    items.length > 0 ? `${items.map((b) => b.text).join('\n\n')}\n\n${note}` : note

  for (const block of blocks) {
    const trial = [...kept, block]
    const note = makeNote(hitFence, false)
    if (measureSerializedLen(assemble(trial, note)) <= maxSerializedChars) {
      kept.push(block)
      continue
    }
    if (block.isFence) {
      hitFence = true
      break
    }
    if (!block.isHeading) {
      // Non-fenced prose block: pack complete lines that fit under the serialized budget.
      const proseLines = block.text.split('\n')
      const fitLines: string[] = []
      const noteProse = makeNote(false, false)
      for (const line of proseLines) {
        const nextLines = [...fitLines, line]
        const candidateBlock: MarkdownBlock = {
          text: nextLines.join('\n'),
          start: block.start,
          end: block.end,
          isFence: false,
          isHeading: false,
        }
        if (
          measureSerializedLen(assemble([...kept, candidateBlock], noteProse)) <= maxSerializedChars
        ) {
          fitLines.push(line)
        } else {
          break
        }
      }
      if (fitLines.length > 0) {
        kept.push({
          text: fitLines.join('\n'),
          start: block.start,
          end: block.end,
          isFence: false,
          isHeading: false,
        })
      }
    }
    break
  }

  while (kept.length > 1 && kept[kept.length - 1]!.isHeading) {
    kept.pop()
  }

  for (const shortNote of [false, true]) {
    const note = makeNote(hitFence, shortNote)
    let candidate = assemble(kept, note)
    if (measureSerializedLen(candidate) <= maxSerializedChars) return candidate
    while (kept.length > 0) {
      kept.pop()
      while (kept.length > 1 && kept[kept.length - 1]!.isHeading) kept.pop()
      candidate = assemble(kept, note)
      if (measureSerializedLen(candidate) <= maxSerializedChars) return candidate
    }
  }

  const minimal = `...(budget ${maxSerializedChars} chars)`
  if (measureSerializedLen(minimal) <= maxSerializedChars) return minimal
  const tiny = '...'
  if (measureSerializedLen(tiny) <= maxSerializedChars) return tiny
  return ''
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
 * Extract compact, deduplicated H2 and H3 section heading names from a README
 * (outside code fences) for concise missing-section diagnostics.
 */
export function extractAvailableSectionHeadings(readme: string, limit = 12): string[] {
  const cleaned = stripGeneratedReferenceBoilerplate(readme.replace(/^\s*<!--[\s\S]*?-->\s*/, ''))
  const headings = docHeadings(cleaned)
  const out: string[] = []
  const seen = new Set<string>()
  for (const h of headings) {
    if (h.level < 2 || h.level > 3) continue
    const label = stripEmDashes(headingText(h.title))
    const key = label.toLowerCase()
    if (!label || seen.has(key)) continue
    seen.add(key)
    out.push(label)
    if (out.length >= limit) break
  }
  return out
}

function normalizeSubpathSlug(raw: string): string {
  return raw
    .replace(/`/g, '')
    .trim()
    .toLowerCase()
    .replace(/^\.\//, '')
    .replace(/^\//, '')
    .replace(/\.(?:[cm]?js|tsx?|d\.[cm]?ts)$/, '')
    .replace(/[^a-z0-9/]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Match a section/subpath query (such as `"Annotated"`, `"./annotated"`, `"Testing"`, or
 * `"query-guards"`) to the UNIQUE public non-root subpath in `availableSubpaths`.
 * Returns `null` when 0 or 2+ subpaths match so ambiguous requests never guess.
 */
export function matchUniqueSubpathForQuery(
  query: string,
  availableSubpaths: readonly string[],
): string | null {
  const cleanQuery = normalizeSubpathSlug(query)
  if (!cleanQuery) return null
  const nonRoot = [...new Set(availableSubpaths.filter((s) => s && s !== '.'))]
  if (nonRoot.length === 0) return null

  const exactMatches: string[] = []
  const segmentMatches: string[] = []
  for (const sub of nonRoot) {
    const fullSlug = normalizeSubpathSlug(sub)
    const flatFull = fullSlug.replace(/\//g, '-')
    if (fullSlug === cleanQuery || flatFull === cleanQuery) {
      exactMatches.push(sub)
      continue
    }
    const lastSeg = fullSlug.split('/').pop() ?? ''
    if (lastSeg && lastSeg === cleanQuery) {
      segmentMatches.push(sub)
    }
  }
  if (exactMatches.length === 1) return exactMatches[0]!
  if (exactMatches.length > 1) return null
  return segmentMatches.length === 1 ? segmentMatches[0]! : null
}

/** Extract concrete non-root subpath entries listed in a README's `## Entry Points` table or subpath headings. */
export function extractDocumentedSubpathsFromReadme(readme: string): string[] {
  const cleaned = stripGeneratedReferenceBoilerplate(readme.replace(/^\s*<!--[\s\S]*?-->\s*/, ''))
  const headings = docHeadings(cleaned)
  const out: string[] = []
  const add = (sub: string): void => {
    const trimmed = sub.trim()
    if (!trimmed || trimmed === '.' || !trimmed.startsWith('./') || trimmed.includes('*')) return
    if (!out.includes(trimmed)) out.push(trimmed)
  }

  for (const h of headings) {
    if (h.level < 2 || h.level > 3) continue
    for (const m of h.title.matchAll(/`(\.\/[A-Za-z0-9._/-]+)`/g)) {
      if (m[1]) add(m[1])
    }
  }

  const epIdx = headings.findIndex((h) => h.level === 2 && plain(h.title) === 'entry points')
  if (epIdx !== -1) {
    const epText = sectionText(cleaned, headings, epIdx)
    for (const line of epText.split('\n')) {
      const m = /^\|\s*`(\.\/[A-Za-z0-9._/-]+)`\s*\|/.exec(line.trim())
      if (m?.[1]) add(m[1])
    }
  }
  return out
}

/**
 * Find the dedicated subpath documentation section inside a README for a concrete subpath
 * (e.g. `## Annotated (\`./annotated\`)`, `## Subpath: \`./annotated\``, or `## \`./annotated\``).
 * Returns `{ found: false }` when no dedicated section exists; never returns root docs.
 */
export function extractSubpathDocSection(
  readme: string,
  subpath: string,
): { found: boolean; heading?: string; text?: string } {
  if (!subpath || subpath === '.') return { found: false }
  const cleaned = stripGeneratedReferenceBoilerplate(readme.replace(/^\s*<!--[\s\S]*?-->\s*/, ''))
  const headings = docHeadings(cleaned)
  const targetSlug = normalizeSubpathSlug(subpath)
  if (!targetSlug) return { found: false }

  const candidates: number[] = []
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i]!
    if (h.level < 2 || h.level > 3) continue
    const backtickSub = h.title.match(/`(\.\/[A-Za-z0-9._/-]+)`/)?.[1]
    if (backtickSub && normalizeSubpathSlug(backtickSub) === targetSlug) {
      candidates.push(i)
      continue
    }
    const subPrefix = /^subpath:\s*(.+)$/i.exec(headingText(h.title))?.[1]
    if (subPrefix && normalizeSubpathSlug(subPrefix) === targetSlug) {
      candidates.push(i)
      continue
    }
    const pkgSubMatch = /@[^/\s]+\/[^/\s]+\/([A-Za-z0-9._/-]+)/.exec(headingText(h.title))?.[1]
    if (pkgSubMatch && normalizeSubpathSlug(pkgSubMatch) === targetSlug) {
      candidates.push(i)
      continue
    }
    if (normalizeSubpathSlug(headingText(h.title)) === targetSlug) {
      candidates.push(i)
    }
  }

  if (candidates.length === 0) return { found: false }
  const chosenIdx = candidates[0]!
  return {
    found: true,
    heading: stripEmDashes(headingText(headings[chosenIdx]!.title)),
    text: sectionText(cleaned, headings, chosenIdx),
  }
}

function extractAvailableFromMissingViewText(viewText: string, limit = 12): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const line of viewText.split('\n')) {
    const m = /^\s*-\s+(.+)$/.exec(line)
    if (!m?.[1]) continue
    const label = stripEmDashes(headingText(m[1]))
    const key = label.toLowerCase()
    if (!label || seen.has(key)) continue
    seen.add(key)
    out.push(label)
    if (out.length >= limit) break
  }
  return out
}

/**
 * Format a missing-section response concisely while ALWAYS surfacing both close verified
 * matches (when any exist) and available README section headings so callers can jump straight
 * to a real heading without guessing.
 */
export function formatCompactMissingSectionResponse(
  section: string,
  view: { found: boolean; text: string },
  closestHeadings: readonly string[],
  availableHeadings?: readonly string[],
): string {
  const topClosest = closestHeadings.slice(0, 3)
  const formattedClosest = topClosest.map((h) => JSON.stringify(h)).join(', ')
  const rawAvail =
    availableHeadings && availableHeadings.length > 0
      ? availableHeadings.slice(0, 12)
      : extractAvailableFromMissingViewText(view.text, 12)
  const availFormatted = rawAvail.map((h) => stripEmDashes(h)).join(', ')

  if (!view.found) {
    if (view.text.startsWith(`Section ${JSON.stringify(section)} is ambiguous`)) {
      return availFormatted && !view.text.includes('Available sections:')
        ? `${view.text} Available sections: ${availFormatted}.`
        : view.text
    }
    const parts = [`No section ${JSON.stringify(section)} in this README.`]
    if (topClosest.length > 0) parts.push(`Closest sections: ${formattedClosest}.`)
    if (availFormatted) parts.push(`Available sections: ${availFormatted}.`)
    return parts.join(' ')
  }
  if (topClosest.length > 0 && view.text.startsWith('No section is named ')) {
    const nl = view.text.indexOf('\n')
    const closeLine = `Closest sections: ${formattedClosest}.${availFormatted ? ` Available sections: ${availFormatted}.` : ''}`
    if (nl >= 0) {
      return `${view.text.slice(0, nl)}\n${closeLine}${view.text.slice(nl)}`
    }
    return `${view.text}\n${closeLine}`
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
      const fenceMatch = openFence.match(/^(\s*)(`{3,}|~{3,})(.*)$/)
      const fenceIndent = fenceMatch?.[1] ?? ''
      const fenceTicks = fenceMatch?.[2] ?? '```'
      const origLang = (fenceMatch?.[3] ?? '').trim().split(/\s+/)[0] ?? ''
      const closeFence = /^\s*(```+|~~~+)\s*$/.test(blockLines[blockLines.length - 1]!)
        ? blockLines[blockLines.length - 1]!
        : `${fenceIndent}${fenceTicks}`
      const innerLines =
        closeFence === blockLines[blockLines.length - 1]
          ? blockLines.slice(1, -1)
          : blockLines.slice(1)
      // An oversized fenced code block cannot fit whole on a single page: emit lossless,
      // ordered fragments explicitly labeled as non-runnable fragments inside balanced `text`
      // fences so no fragment carries a false runnable `ts`/`tsx`/`js` label and reassembly
      // reproduces the exact lines with zero gaps or duplicates.
      const fragmentOpenFence = `${fenceIndent}${fenceTicks}text`
      const langNote = origLang ? ` (${origLang})` : ''
      const maxHeaderLen =
        `[code fragment 99/99${langNote}, lines 9999-9999; not runnable standalone; reassemble fragments 1-99 in order]\n`
          .length
      const fenceWrapLen = fragmentOpenFence.length + closeFence.length + 2 + maxHeaderLen
      const firstAvail = cur.length > 0 ? contentBudget - curLen - 2 : contentBudget
      const useFirstAvail =
        cur.length > 0 &&
        firstAvail - fenceWrapLen >= Math.min(200, Math.floor(contentBudget * 0.25))
      if (!useFirstAvail) flushPage()
      const pieceWidth = Math.max(80, contentBudget - fenceWrapLen)
      let chunkLimit = Math.max(80, (useFirstAvail ? firstAvail : contentBudget) - fenceWrapLen)
      const fragments: Array<{ startLine: number; endLine: number; lines: string[] }> = []
      let current: string[] = []
      let currentStartLine = 1
      let currentEndLine = 1
      let used = 0
      for (let lineIdx = 0; lineIdx < innerLines.length; lineIdx++) {
        const rawLine = innerLines[lineIdx]!
        const lineNum = lineIdx + 1
        const pieces =
          rawLine.length <= pieceWidth
            ? [rawLine]
            : Array.from({ length: Math.ceil(rawLine.length / pieceWidth) }, (_, idx) =>
                rawLine.slice(idx * pieceWidth, (idx + 1) * pieceWidth),
              )
        for (const piece of pieces) {
          const add = (current.length > 0 ? 1 : 0) + piece.length
          if (current.length > 0 && used + add > chunkLimit) {
            fragments.push({
              startLine: currentStartLine,
              endLine: currentEndLine,
              lines: current,
            })
            chunkLimit = pieceWidth
            current = [piece]
            currentStartLine = lineNum
            currentEndLine = lineNum
            used = piece.length
          } else if (current.length === 0 && piece.length > chunkLimit) {
            chunkLimit = pieceWidth
            current = [piece]
            currentStartLine = lineNum
            currentEndLine = lineNum
            used = piece.length
          } else {
            if (current.length === 0) currentStartLine = lineNum
            currentEndLine = lineNum
            current.push(piece)
            used += add
          }
        }
      }
      if (current.length > 0) {
        fragments.push({
          startLine: currentStartLine,
          endLine: currentEndLine,
          lines: current,
        })
      }
      const totalFrags = fragments.length
      for (let fragIdx = 0; fragIdx < totalFrags; fragIdx++) {
        const frag = fragments[fragIdx]!
        const label = `[code fragment ${fragIdx + 1}/${totalFrags}${langNote}, lines ${frag.startLine}-${frag.endLine}; not runnable standalone; reassemble fragments 1-${totalFrags} in order]`
        pushUnit(`${label}\n${fragmentOpenFence}\n${frag.lines.join('\n')}\n${closeFence}`)
        if (fragIdx < totalFrags - 1) flushPage()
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
export const SECTION_HEADING_ALIAS_GROUPS: ReadonlyArray<{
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
      'theming',
      'layout geometry',
    ],
    headingPatterns: [
      /\blayout\s+geometry\b.*\bcustom\s+properties\b/i,
      /\bcustom\s+properties\b/i,
      /\bcss\s+(?:variables|custom\s+properties|tokens)\b/i,
      /\bdesign\s+tokens\b/i,
      /\btheme\s+tokens\b/i,
      /\bstyling\b/i,
      /\btheming\b/i,
    ],
  },
  {
    queries: [
      'http routes',
      'http endpoints',
      'routes',
      'endpoints',
      'rest routes',
      'rest endpoints',
      'api routes',
      'api endpoints',
      'query parameters',
      'query params',
      'http routes and query parameters',
      'routes and query parameters',
      'http routes and endpoints',
    ],
    headingPatterns: [
      /\bhttp\s+routes\b.*\bquery\s+param/i,
      /\bhttp\s+(?:routes|endpoints)\b/i,
      /\b(?:rest|api)\s+(?:routes|endpoints)\b/i,
      /\broutes?\s*(?:&|and|\/)\s*(?:query\s+)?param/i,
      /\b(?:routes|endpoints)\b/i,
      /\bquery\s+param(?:eter)?s\b/i,
    ],
  },
  {
    queries: ['usage', 'quick start', 'quickstart', 'getting started', 'basic usage'],
    headingPatterns: [/^quick\s*start$/i, /^usage$/i, /^getting\s+started$/i, /^basic\s+usage$/i],
  },
  {
    queries: [
      'options',
      'configuration',
      'config',
      'defaults',
      'default options',
      'settings',
      'options and defaults',
      'configuration and defaults',
      'config and defaults',
    ],
    headingPatterns: [
      /^(?:options|configuration|config|defaults|settings)(?:\s*(?:&|and|\/)\s*(?:options|configuration|config|defaults|settings))*$/i,
      /\b(?:options|configuration|defaults)\b/i,
    ],
  },
]

/** Normalize a README heading or section query for punctuation/conjunction-insensitive matching. */
function normalizeHeadingForMatch(raw: string): string {
  return headingText(raw)
    .replace(/\(.*\)$/, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9$.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** True when a README heading introduces a dedicated non-root subpath entry point. */
function isSubpathHeadingTitle(title: string): boolean {
  if (/`\.\/[A-Za-z0-9._/-]+`/.test(title)) return true
  const text = headingText(title)
  if (/^subpath:\s*/i.test(text)) return true
  if (/@[^/\s]+\/[^/\s]+\/[A-Za-z0-9._/-]+/.test(text)) return true
  return false
}

type SectionHeadingResolution =
  | { kind: 'matched'; index: number }
  | { kind: 'ambiguous'; candidates: string[] }
  | { kind: 'none' }

function resolveSectionAliasHeadingMatch(
  headings: DocHeading[],
  wants: readonly string[],
): SectionHeadingResolution {
  const normWants = [...new Set(wants.map(normalizeHeadingForMatch).filter(Boolean))]
  for (const group of SECTION_HEADING_ALIAS_GROUPS) {
    if (!normWants.some((want) => group.queries.includes(want))) continue
    for (const pattern of group.headingPatterns) {
      const matchedIndices: number[] = []
      for (let i = 0; i < headings.length; i++) {
        const heading = headings[i]!
        if (heading.level < 2 || heading.level > 3) continue
        if (isSubpathHeadingTitle(heading.title)) continue
        if (pattern.test(headingText(heading.title))) {
          matchedIndices.push(i)
        }
      }
      if (matchedIndices.length === 1) {
        return { kind: 'matched', index: matchedIndices[0]! }
      }
      if (matchedIndices.length > 1) {
        const candidates = [
          ...new Set(matchedIndices.map((idx) => stripEmDashes(headingText(headings[idx]!.title)))),
        ]
        if (candidates.length === 1) {
          return { kind: 'matched', index: matchedIndices[0]! }
        }
        return { kind: 'ambiguous', candidates }
      }
    }
  }
  return { kind: 'none' }
}

/**
 * Resolve a canonical conceptual section alias (e.g. `"Styling"` -> `"Layout Geometry & Custom Properties"`,
 * `"HTTP Endpoints"` -> `"HTTP Routes & Query Parameters"`, `"Usage"` -> `"Quick Start"`,
 * `"Configuration"` -> `"Options"`) against non-subpath H2/H3 README headings when no exact match exists.
 * Returns `-1` when no unambiguous single heading matches.
 */
export function resolveSectionAliasHeadingIndex(
  headings: DocHeading[],
  wants: readonly string[],
): number {
  const resolved = resolveSectionAliasHeadingMatch(headings, wants)
  return resolved.kind === 'matched' ? resolved.index : -1
}

/**
 * Resolve a requested README section heading in deterministic priority order:
 * 1. Exact heading name / exact cleaned heading / exact single-word token
 * 2. Normalized punctuation & conjunction match (`&` <-> `and`, hyphens, extra whitespace)
 * 3. Unique non-subpath H2/H3 heading-prefix or compound-segment match
 *    (e.g. `"HTTP Routes"` -> `"HTTP Routes & Query Parameters"`)
 * 4. Unambiguous conceptual alias (`SECTION_HEADING_ALIAS_GROUPS`)
 *
 * Returns `{ kind: 'ambiguous', candidates }` whenever multiple distinct headings match at the
 * same tier so ambiguous queries never guess or silently substitute a different subpath.
 */
function resolveSectionHeadingMatch(
  headings: DocHeading[],
  wants: readonly string[],
): SectionHeadingResolution {
  // Stage 1: Exact heading match (exact plain or typed match first, then unique single-word token
  // inside a signature/API heading such as `findById(table, options)`). When a single-word token
  // matches multiple distinct headings at the same level (e.g. `Router Options` + `Cache Options`
  // for `"Options"`), report ambiguity rather than guessing the first one.
  const exactFullMatchers = [
    (title: string, want: string) => plain(title) === want,
    (title: string, want: string) => typed(headingText(title)) === want,
  ]
  for (const match of exactFullMatchers) {
    for (const want of wants) {
      const at = headings.findIndex((heading) => match(heading.title, want))
      if (at !== -1) return { kind: 'matched', index: at }
    }
  }
  for (const want of wants) {
    if (want.includes(' ')) continue
    const tokenMatches: number[] = []
    for (let i = 0; i < headings.length; i++) {
      if (headings[i]!.level < 2) continue
      if (
        typed(headingText(headings[i]!.title))
          .split(/[^\w$.]+/)
          .includes(want)
      ) {
        tokenMatches.push(i)
      }
    }
    if (tokenMatches.length === 1) return { kind: 'matched', index: tokenMatches[0]! }
    if (tokenMatches.length > 1) {
      const minLevel = Math.min(...tokenMatches.map((idx) => headings[idx]!.level))
      const top = tokenMatches.filter((idx) => headings[idx]!.level === minLevel)
      if (top.length === 1) return { kind: 'matched', index: top[0]! }
      const uniqueTitles = [
        ...new Set(top.map((idx) => stripEmDashes(headingText(headings[idx]!.title)))),
      ]
      if (uniqueTitles.length === 1) return { kind: 'matched', index: top[0]! }
      return { kind: 'ambiguous', candidates: uniqueTitles }
    }
  }

  const normWants = [...new Set(wants.map(normalizeHeadingForMatch).filter(Boolean))]
  if (normWants.length === 0) return { kind: 'none' }

  // Stage 2: Normalized match on H2-H4 non-subpath headings.
  for (const normWant of normWants) {
    const matched: number[] = []
    for (let i = 0; i < headings.length; i++) {
      const h = headings[i]!
      if (h.level < 2 || h.level > 4 || isSubpathHeadingTitle(h.title)) continue
      if (normalizeHeadingForMatch(h.title) === normWant) matched.push(i)
    }
    if (matched.length === 1) return { kind: 'matched', index: matched[0]! }
    if (matched.length > 1) {
      const minLevel = Math.min(...matched.map((idx) => headings[idx]!.level))
      const top = matched.filter((idx) => headings[idx]!.level === minLevel)
      if (top.length === 1) return { kind: 'matched', index: top[0]! }
      return {
        kind: 'ambiguous',
        candidates: [
          ...new Set(top.map((idx) => stripEmDashes(headingText(headings[idx]!.title)))),
        ],
      }
    }
  }

  // Stage 3: Unique non-subpath H2/H3 heading-prefix match, then unique compound-segment match.
  for (const normWant of normWants) {
    if (normWant.length < 4) continue
    const prefixMatches: number[] = []
    const segmentMatches: number[] = []
    for (let i = 0; i < headings.length; i++) {
      const h = headings[i]!
      if (h.level < 2 || h.level > 3 || isSubpathHeadingTitle(h.title)) continue
      const normTitle = normalizeHeadingForMatch(h.title)
      if (normTitle.startsWith(`${normWant} `)) {
        prefixMatches.push(i)
        continue
      }
      const segments = headingText(h.title)
        .split(/\s*(?:&|\band\b|\/|:|,)\s*/i)
        .map(normalizeHeadingForMatch)
        .filter(Boolean)
      if (segments.length > 1 && segments.includes(normWant)) {
        segmentMatches.push(i)
      }
    }
    if (prefixMatches.length === 1) return { kind: 'matched', index: prefixMatches[0]! }
    if (prefixMatches.length > 1) {
      return {
        kind: 'ambiguous',
        candidates: [
          ...new Set(prefixMatches.map((idx) => stripEmDashes(headingText(headings[idx]!.title)))),
        ],
      }
    }
    if (segmentMatches.length === 1) return { kind: 'matched', index: segmentMatches[0]! }
    if (segmentMatches.length > 1) {
      return {
        kind: 'ambiguous',
        candidates: [
          ...new Set(segmentMatches.map((idx) => stripEmDashes(headingText(headings[idx]!.title)))),
        ],
      }
    }
  }

  // Stage 4: Unambiguous conceptual aliases.
  return resolveSectionAliasHeadingMatch(headings, wants)
}

const PROSPECTIVE_BEHAVIOR_HEADING_RE =
  /^(?:compact\s+(?:[a-z0-9-]+\s+){0,3}contracts?|behavioral\s+guarantees|key\s+contracts|runtime\s+contract|behavior(?:\s*(?:&|and)\s*defaults)?|http\s+routes(?:\s*(?:&|and)\s*query\s+parameters)?|http\s+endpoints|routes|endpoints|http\s+status(?:es|\s+matrix)?|access\s+policy|authentication|authorization|error\s+handling|failure\s+behavior|error\s+behavior|limits|validation|constraints|caveats|retries|injection\s+notes)$/i

const PROSPECTIVE_OPTIONS_HEADING_RE =
  /^(?:options|configuration|config|defaults|options\s*(?:&|and)\s*defaults|configuration\s*(?:&|and)\s*defaults|inputs?|returns?|responses?|parameters|layout\s+geometry(?:\s*(?:&|and)\s*custom\s+properties)?|css\s+(?:variables|custom\s+properties|tokens)|custom\s+properties|styling|selectors(?:\s+for\s+tests)?)$/i

const PROSPECTIVE_OVERVIEW_CALLOUT_RE =
  /^\*\*(?:Tables?\s+owned|Storage|Persistence|Router\s*(?:&|and)\s*handlers?|Primary\s+(?:API|exports?|callable)|Exact\s+Router\s+vs\s+Service\s+Contract|Behavioral\s+Guarantees|Key\s+Contracts|Defaults|Access\s+policy|HTTP\s+Status\s+Matrix)/i

/** Clean inline markdown noise from a verbatim README bullet/callout without fabricating declarations. */
function cleanProspectiveBulletText(raw: string): string {
  return stripEmDashes(
    raw
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

/** Extract concise, complete-bullet lines from a README section body (skipping fenced code blocks). */
function extractVerbatimSectionBullets(body: string, maxItems = 10): string[] {
  const out: string[] = []
  const lines = body.split('\n')
  let fence: string | null = null
  let curPara: string[] = []

  const flush = (): void => {
    if (curPara.length === 0) return
    const joined = cleanProspectiveBulletText(curPara.join(' '))
    curPara = []
    if (!joined || joined.length < 10) return
    if (/^[-*]\s+\[\s*\]/.test(joined)) return
    out.push(joined)
  }

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx]!
    const marker = line.match(/^\s*(```+|~~~+)/)?.[1]
    if (marker) {
      flush()
      if (fence === null) fence = marker[0]!
      else if (marker[0] === fence) fence = null
      continue
    }
    if (fence !== null) continue
    const trimmed = line.trim()
    if (!trimmed) {
      flush()
      continue
    }
    if (/^#{1,6}\s/.test(trimmed)) {
      flush()
      continue
    }
    // Extract concise markdown table rows (e.g. HTTP Status Matrix or CSS custom properties),
    // skipping separator rows and the table header row directly preceding a separator row.
    if (trimmed.startsWith('|')) {
      flush()
      if (/^\|[\s:|-]+\|$/.test(trimmed)) continue
      const nextTrimmed = lines[lineIdx + 1]?.trim() ?? ''
      if (/^\|[\s:|-]+\|$/.test(nextTrimmed)) continue
      const cells = trimmed
        .split('|')
        .slice(1, -1)
        .map((c) => cleanProspectiveBulletText(c))
      if (
        cells.length >= 2 &&
        !/^(?:status|property|token|option|name|field|element|method)$/i.test(cells[0]!)
      ) {
        const rowText =
          cells.length >= 3 ? `${cells[0]} (${cells[1]}): ${cells[2]}` : `${cells[0]}: ${cells[1]}`
        if (rowText.length >= 8) out.push(`- ${rowText}`)
      }
      continue
    }
    if (/^[-*]\s+/.test(trimmed)) {
      flush()
      curPara.push(trimmed)
      continue
    }
    curPara.push(trimmed)
    if (out.length >= maxItems * 2) break
  }
  flush()
  return out.slice(0, maxItems)
}

/**
 * Extract structured verbatim behavioral contracts and related options from a README for
 * prospective retrieval (`omitSectionIndex: true`): prioritizes primary callable summary,
 * persistence/tables owned, defaults, access/auth restrictions, HTTP routes/query params,
 * failure behavior, and related configuration options BEFORE optional Quick Start blocks.
 * Never fabricates TypeScript declarations from README prose.
 */
function extractProspectiveBehavioralContract(
  readme: string,
  headings: DocHeading[],
  cleanedOverview: string,
): { behavioralItems: string[]; optionItems: string[] } {
  const behavioralItems: string[] = []
  const optionItems: string[] = []
  const seenKeys = new Set<string>()

  const pushUnique = (target: string[], raw: string): void => {
    const clean = cleanProspectiveBulletText(raw)
    if (!clean || clean.length < 12) return
    const key = clean
      .replace(/^[-*]\s+/, '')
      .replace(/[*`]/g, '')
      .toLowerCase()
      .slice(0, 64)
    if (seenKeys.has(key)) return
    seenKeys.add(key)
    target.push(clean.startsWith('- ') ? clean : `- ${clean}`)
  }

  // 1. Structured bold-lead contract callouts in overview (`Tables owned`, `Router & handlers`,
  //    `Exact Router vs Service Contract`, `HTTP Status Matrix`), never generic narrative prose.
  const overviewBlocks = splitMarkdownBlocks(cleanedOverview)
  let inContractCallout = false
  for (const block of overviewBlocks) {
    if (block.isHeading || block.isFence) {
      inContractCallout = false
      continue
    }
    const trimmed = block.text.trim()
    if (PROSPECTIVE_OVERVIEW_CALLOUT_RE.test(trimmed)) {
      inContractCallout = true
      if (/^\*\*[^*]+:\*\*\s*$/.test(trimmed)) continue
      for (const item of extractVerbatimSectionBullets(trimmed, 8)) {
        pushUnique(behavioralItems, item)
      }
      continue
    }
    if (inContractCallout && (/^[-*]\s+/.test(trimmed) || trimmed.startsWith('|'))) {
      for (const item of extractVerbatimSectionBullets(trimmed, 8)) {
        pushUnique(behavioralItems, item)
      }
      continue
    }
    inContractCallout = false
  }

  // 2. Dedicated behavioral sections (`Compact Contract`, `Behavioral Guarantees`, `Key Contracts`,
  //    `HTTP Routes & Query Parameters`, `Access Policy`, `Injection Notes`, etc.).
  const behaviorRank = (title: string): number => {
    const norm = normalizeHeadingForMatch(title)
    if (
      /^(?:compact (?:\S+ ){0,3}contracts?|behavioral guarantees|key contracts|runtime contract)$/.test(
        norm,
      )
    ) {
      return 0
    }
    if (/^(?:http routes|http endpoints|routes|endpoints)/.test(norm)) return 1
    return 2
  }
  const behaviorSecIndices = headings
    .map((h, idx) => ({ h, idx }))
    .filter(
      ({ h }) =>
        h.level >= 2 &&
        h.level <= 3 &&
        !isSubpathHeadingTitle(h.title) &&
        PROSPECTIVE_BEHAVIOR_HEADING_RE.test(headingText(h.title)),
    )
    .sort((a, b) => behaviorRank(a.h.title) - behaviorRank(b.h.title) || a.idx - b.idx)

  for (const { idx } of behaviorSecIndices) {
    const sec = sectionText(readme, headings, idx)
    const nl = sec.indexOf('\n')
    const body = nl >= 0 ? sec.slice(nl + 1) : ''
    for (const item of extractVerbatimSectionBullets(body, 10)) {
      pushUnique(behavioralItems, item)
    }
  }

  // 3. Related configuration options / styling token sections.
  for (let idx = 0; idx < headings.length; idx++) {
    const h = headings[idx]!
    if (
      h.level < 2 ||
      h.level > 3 ||
      isSubpathHeadingTitle(h.title) ||
      !PROSPECTIVE_OPTIONS_HEADING_RE.test(headingText(h.title))
    ) {
      continue
    }
    const sec = sectionText(readme, headings, idx)
    const nl = sec.indexOf('\n')
    const body = nl >= 0 ? sec.slice(nl + 1) : ''
    for (const item of extractVerbatimSectionBullets(body, 8)) {
      pushUnique(optionItems, item)
    }
  }

  return { behavioralItems, optionItems }
}

/** Pack whole complete bullets into a markdown section strictly within `budget` characters. */
function packProspectiveBulletSection(
  heading: string,
  items: readonly string[],
  budget: number,
): string | null {
  if (items.length === 0 || budget < heading.length + 24) return null
  const lines: string[] = [heading]
  let len = heading.length
  for (const item of items) {
    if (len + 1 + item.length <= budget) {
      lines.push(item)
      len += 1 + item.length
      continue
    }
    // If a single bullet is longer than remaining budget, keep complete leading sentences if
    // meaningful (never chopping mid-sentence with `...`).
    const avail = budget - len - 1
    if (lines.length === 1 && avail >= 80) {
      const sentenceCut = item.slice(0, avail)
      const lastPeriod = Math.max(sentenceCut.lastIndexOf('. '), sentenceCut.lastIndexOf('; '))
      if (lastPeriod >= 60) {
        const clean = sentenceCut.slice(0, lastPeriod + 1).trimEnd()
        lines.push(clean)
        len += 1 + clean.length
      }
    }
  }
  return lines.length > 1 ? lines.join('\n') : null
}

/**
 * Extract compact public import statements grouped by exact public import specifier
 * (preserving subpath boundaries such as `@scope/pkg/express` vs `@scope/pkg`) from
 * fenced code blocks in a README.
 */
function extractCompactReadmeImports(readme: string, maxChars = 260): string | null {
  const bySpec = new Map<string, string[]>()
  const blocks = splitMarkdownBlocks(readme)
  const importRe = /\bimport\s+(type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g

  for (const block of blocks) {
    if (!block.isFence) continue
    const lines = block.text.split('\n')
    const lang = (lines[0] ?? '')
      .replace(/^\s*(?:```+|~~~+)/, '')
      .trim()
      .toLowerCase()
    if (lang && !['ts', 'tsx', 'typescript', 'js', 'jsx', 'javascript'].includes(lang)) continue
    const code = lines.slice(1, lines.length - 1).join('\n')
    let match: RegExpExecArray | null
    importRe.lastIndex = 0
    while ((match = importRe.exec(code)) !== null) {
      const isTypeImport = Boolean(match[1])
      const clause = (match[2] ?? '').trim()
      const spec = (match[3] ?? '').trim()
      if (!spec || spec.startsWith('.') || spec.startsWith('node:')) continue
      const names = bySpec.get(spec) ?? []
      const braceStart = clause.indexOf('{')
      const braceEnd = clause.lastIndexOf('}')
      if (braceStart !== -1 && braceEnd > braceStart) {
        const inner = clause.slice(braceStart + 1, braceEnd)
        for (const rawItem of inner.split(',')) {
          const item = rawItem
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/\/\/[^\n]*/g, '')
            .trim()
          if (!item) continue
          const name =
            item
              .replace(/^type\s+/, '')
              .split(/\s+as\s+/)[0]
              ?.trim() ?? ''
          if (!name || !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) continue
          const display = isTypeImport || /^type\s+/.test(item) ? `type ${name}` : name
          if (!names.includes(display) && !names.includes(name)) names.push(display)
        }
      } else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(clause)) {
        if (!names.includes(clause)) names.push(clause)
      }
      if (names.length > 0) bySpec.set(spec, names)
    }
  }

  if (bySpec.size === 0) return null
  // Prefer `@molecule/*` or scoped package imports first, keeping exact public subpath order.
  const entries = [...bySpec.entries()].sort((a, b) => {
    const aMol = a[0].startsWith('@molecule/') ? 0 : 1
    const bMol = b[0].startsWith('@molecule/') ? 0 : 1
    return aMol - bMol
  })
  const parts: string[] = []
  let len = 'Imports (from README): '.length
  for (const [spec, syms] of entries) {
    const shown = syms.slice(0, 6).join(', ')
    const piece = `\`from '${spec}'\`: ${shown}`
    const sep = parts.length > 0 ? '; ' : ''
    if (parts.length > 0 && len + sep.length + piece.length > maxChars) break
    parts.push(piece)
    len += sep.length + piece.length
  }
  return parts.length > 0 ? `Imports (from README): ${parts.join('; ')}` : null
}

/** True when a fenced code snippet contains executable runtime code beyond imports/types/comments. */
function isRunnableExampleCode(code: string): boolean {
  const lines = code.split('\n')
  let inBlockComment = false
  let inImport = false
  for (const rawLine of lines) {
    let line = rawLine.trim()
    if (!line) continue
    if (inBlockComment) {
      const endIdx = line.indexOf('*/')
      if (endIdx === -1) continue
      inBlockComment = false
      line = line.slice(endIdx + 2).trim()
      if (!line) continue
    }
    if (line.startsWith('//') || line.startsWith('#')) continue
    if (line.startsWith('/*')) {
      const endIdx = line.indexOf('*/', 2)
      if (endIdx === -1) {
        inBlockComment = true
        continue
      }
      line = line.slice(endIdx + 2).trim()
      if (!line) continue
    }
    if (inImport) {
      if (/\bfrom\s+['"][^'"]+['"]/.test(line)) inImport = false
      continue
    }
    if (/^import\s+/.test(line)) {
      if (!/\bfrom\s+['"][^'"]+['"]/.test(line) && !/^import\s+['"][^'"]+['"]/.test(line)) {
        inImport = true
      }
      continue
    }
    if (/^(?:export\s+)?(?:type|interface)\s+/.test(line)) continue
    return true
  }
  return false
}

/**
 * Pick ONE complete runnable example from a README that fits completely within `budget`:
 * prefers Quick Start examples over overview examples, self-contained examples (carrying an
 * `import`) covering the principal API first, and among equivalent candidates picks the
 * shortest complete self-contained example.
 */
function selectBestFittingRunnableExample(
  readme: string,
  headings: DocHeading[],
  budget: number,
): { heading: string; fenceText: string } | null {
  if (budget < 80) return null
  const quickIdx = headings.findIndex(
    (heading) => heading.level === 2 && plain(heading.title) === 'quick start',
  )
  const sectionsToScan: Array<{ heading: string; text: string; isQuickStart: boolean }> = []
  if (quickIdx !== -1) {
    sectionsToScan.push({
      heading: '## Quick Start',
      text: sectionText(readme, headings, quickIdx),
      isQuickStart: true,
    })
  }
  const firstH2 = headings.find((h) => h.level >= 2)
  const introText = readme.slice(0, firstH2?.start ?? readme.length).trimEnd()
  if (introText) {
    sectionsToScan.push({ heading: '', text: introText, isQuickStart: false })
  }

  interface CandidateExample {
    heading: string
    fenceText: string
    renderedLen: number
    isQuickStart: boolean
    hasImport: boolean
    coversPrincipal: boolean
    order: number
  }

  const principalSymbols = new Set<string>()
  const candidates: CandidateExample[] = []
  let order = 0

  for (const src of sectionsToScan) {
    const blocks = splitMarkdownBlocks(src.text)
    for (const block of blocks) {
      if (!block.isFence) continue
      const lines = block.text.split('\n')
      if (lines.length < 3) continue
      const lang = (lines[0] ?? '')
        .replace(/^\s*(?:```+|~~~+)/, '')
        .trim()
        .toLowerCase()
      if (lang && !['ts', 'tsx', 'typescript', 'js', 'jsx', 'javascript'].includes(lang)) continue
      const code = lines.slice(1, -1).join('\n')
      if (!isRunnableExampleCode(code)) continue
      const importedSyms: string[] = []
      const importRe = /\bimport\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g
      let m: RegExpExecArray | null
      while ((m = importRe.exec(code)) !== null) {
        const spec = (m[2] ?? '').trim()
        if (spec.startsWith('node:')) continue
        const clause = m[1] ?? ''
        const bs = clause.indexOf('{')
        const be = clause.lastIndexOf('}')
        if (bs !== -1 && be > bs) {
          for (const item of clause.slice(bs + 1, be).split(',')) {
            const clean =
              item
                .replace(/^type\s+/, '')
                .split(/\s+as\s+/)[0]
                ?.trim() ?? ''
            if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(clean)) importedSyms.push(clean)
          }
        }
      }
      if (src.isQuickStart && principalSymbols.size === 0 && importedSyms.length > 0) {
        for (const sym of importedSyms) principalSymbols.add(sym)
      }
      const renderedLen = (src.heading ? src.heading.length + 2 : 0) + block.text.length
      if (renderedLen > budget) continue
      const coversPrincipal =
        principalSymbols.size > 0 &&
        [...principalSymbols].some((sym) => new RegExp(`\\b${sym}\\b`).test(code))
      candidates.push({
        heading: src.heading,
        fenceText: block.text,
        renderedLen,
        isQuickStart: src.isQuickStart,
        hasImport: importedSyms.length > 0,
        coversPrincipal,
        order: order++,
      })
    }
  }

  if (candidates.length === 0) return null
  candidates.sort(
    (a, b) =>
      Number(b.isQuickStart) - Number(a.isQuickStart) ||
      Number(b.coversPrincipal && b.hasImport) - Number(a.coversPrincipal && a.hasImport) ||
      Number(b.hasImport) - Number(a.hasImport) ||
      a.renderedLen - b.renderedLen ||
      a.order - b.order,
  )
  const best = candidates[0]!
  return { heading: best.heading, fenceText: best.fenceText }
}

const README_BUILTIN_BASE_INTERFACES = new Set([
  'Object',
  'Record',
  'Partial',
  'Required',
  'Readonly',
  'Pick',
  'Omit',
  'Array',
  'ReadonlyArray',
  'Map',
  'Set',
  'Error',
  'EventTarget',
  'HTMLElement',
  'HTMLAttributes',
  'AllHTMLAttributes',
  'AriaAttributes',
  'DOMAttributes',
  'ButtonHTMLAttributes',
  'InputHTMLAttributes',
  'TextareaHTMLAttributes',
  'LabelHTMLAttributes',
  'FormHTMLAttributes',
  'SelectHTMLAttributes',
  'AnchorHTMLAttributes',
])

interface ParsedReadmeInterfaceBlock {
  name: string
  parents: string[]
  methods: string[]
  properties: string[]
  signatures: string[]
}

/**
 * Parse a top-level `interface Name extends ParentA, ParentB { ... }` declaration inside a
 * README section's TypeScript fence (pure, no compiler dependency).
 */
function parseReadmeInterfaceFromSection(secText: string): ParsedReadmeInterfaceBlock | null {
  const blocks = splitMarkdownBlocks(secText)
  for (const block of blocks) {
    if (!block.isFence) continue
    const lines = block.text.split('\n')
    const lang = (lines[0] ?? '')
      .replace(/^\s*(?:```+|~~~+)/, '')
      .trim()
      .toLowerCase()
    if (lang && !['ts', 'tsx', 'typescript'].includes(lang)) continue
    const body = lines.slice(1, -1).join('\n')
    const headerMatch =
      /(?:^|\n)\s*(?:export\s+)?(?:declare\s+)?interface\s+([A-Za-z_$][\w$]*)(?:<[^>{]*>)?(?:\s+extends\s+([^{]+))?\s*\{/.exec(
        body,
      )
    if (!headerMatch) continue
    const name = headerMatch[1]!
    const rawExtends = headerMatch[2] ?? ''
    const parents: string[] = []
    if (rawExtends.trim()) {
      // Split top-level comma-separated parent heritage entries outside `<...>`.
      let depth = 0
      let start = 0
      const parts: string[] = []
      for (let i = 0; i < rawExtends.length; i++) {
        const ch = rawExtends[i]!
        if (ch === '<') depth++
        else if (ch === '>' && depth > 0) depth--
        else if (ch === ',' && depth === 0) {
          parts.push(rawExtends.slice(start, i).trim())
          start = i + 1
        }
      }
      parts.push(rawExtends.slice(start).trim())
      for (const p of parts) {
        const baseName = p
          .replace(/<[\s\S]*$/, '')
          .replace(/^.*\./, '')
          .trim()
        if (
          /^[A-Za-z_$][\w$]*$/.test(baseName) &&
          !README_BUILTIN_BASE_INTERFACES.has(baseName) &&
          !parents.includes(baseName)
        ) {
          parents.push(baseName)
        }
      }
    }

    // Extract top-level members inside the interface body (brace depth 1).
    const bodyStart = headerMatch.index + headerMatch[0].length
    const inner = body.slice(bodyStart)
    const methods: string[] = []
    const properties: string[] = []
    const signatures: string[] = []
    const seen = new Set<string>()
    let braceDepth = 1
    let parenDepth = 0
    let inBlockComment = false
    for (const rawLine of inner.split('\n')) {
      let line = rawLine
      if (inBlockComment) {
        const endC = line.indexOf('*/')
        if (endC === -1) continue
        line = line.slice(endC + 2)
        inBlockComment = false
      }
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) continue
      if (trimmed.startsWith('/*')) {
        const endC = trimmed.indexOf('*/', 2)
        if (endC === -1) {
          inBlockComment = true
          continue
        }
        line = trimmed.slice(endC + 2)
      }
      const cleanLine = line
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/, '')
        .trim()
      if (braceDepth === 1 && parenDepth === 0) {
        const memMatch = /^(?:readonly\s+)?([A-Za-z_$][\w$]*)(\?)?(\s*\(|\s*<|\s*:)/.exec(cleanLine)
        if (memMatch) {
          const mName = memMatch[1]!
          const isMethod = memMatch[3]!.trim() !== ':'
          if (!seen.has(mName)) {
            seen.add(mName)
            if (isMethod) methods.push(mName)
            else properties.push(mName)
            const sig = stripEmDashes(cleanLine.replace(/[;,]\s*$/, '').trim())
            if (sig && sig.length <= 160 && !sig.endsWith('{') && !sig.endsWith('(')) {
              signatures.push(sig)
            }
          }
        }
      }
      for (const ch of cleanLine) {
        if (ch === '{') braceDepth++
        else if (ch === '}') {
          braceDepth--
          if (braceDepth <= 0) break
        } else if (ch === '(') parenDepth++
        else if (ch === ')' && parenDepth > 0) parenDepth--
      }
      if (braceDepth <= 0) break
    }
    return { name, parents, methods, properties, signatures }
  }
  return null
}

/**
 * Resolve inherited public members for an interface section directly from other sections in
 * the same README so pure `packageDocView(readme, { section: "ChildInterface" })` calls never
 * stop at `extends ParentInterface`.
 */
function buildReadmeSectionInheritedSummary(
  readme: string,
  headings: DocHeading[],
  rawSectionText: string,
  sectionWasBounded: boolean,
  budget: number,
): string | null {
  const parsed = parseReadmeInterfaceFromSection(rawSectionText)
  if (!parsed || parsed.parents.length === 0 || budget < 180) return null

  const visited = new Set<string>([parsed.name])
  const claimed = new Set<string>([...parsed.methods, ...parsed.properties])
  const queue = [...parsed.parents]
  const parentGroups: Array<{
    parentName: string
    methods: string[]
    properties: string[]
    signatures: string[]
    total: number
  }> = []

  while (queue.length > 0 && parentGroups.length < 8) {
    const parentName = queue.shift()!
    if (visited.has(parentName)) continue
    visited.add(parentName)
    const pLower = parentName.toLowerCase()
    const pIdx = headings.findIndex((h) => plain(h.title) === pLower)
    if (pIdx === -1) continue
    const pParsed = parseReadmeInterfaceFromSection(sectionText(readme, headings, pIdx))
    if (!pParsed) continue
    for (const gp of pParsed.parents) {
      if (!visited.has(gp)) queue.push(gp)
    }
    const methods = pParsed.methods.filter((m) => !claimed.has(m))
    const properties = pParsed.properties.filter((p) => !claimed.has(p))
    for (const m of methods) claimed.add(m)
    for (const p of properties) claimed.add(p)
    const total = methods.length + properties.length
    if (total === 0) continue
    const sigs = pParsed.signatures.filter((s) => {
      const m = /^(?:readonly\s+)?([A-Za-z_$][\w$]*)/.exec(s)
      return Boolean(m && (methods.includes(m[1]!) || properties.includes(m[1]!)))
    })
    parentGroups.push({ parentName, methods, properties, signatures: sigs, total })
  }

  if (parentGroups.length === 0) return null
  const blocks: string[] = []
  let used = 0

  const ownTotal = parsed.methods.length + parsed.properties.length
  if (sectionWasBounded && ownTotal > 24) {
    const ownBudget = Math.floor(budget * 0.48)
    const lines = [
      `### Own member index (${parsed.name}, ${ownTotal}: ${parsed.methods.length} methods, ${parsed.properties.length} props)`,
    ]
    let rem = Math.max(60, ownBudget - lines[0]!.length - 4)
    if (parsed.methods.length > 0 && rem > 28) {
      const mShare = parsed.properties.length > parsed.methods.length * 3 ? 0.34 : 0.52
      const mText = summarizeGroupedMemberNames(
        parsed.methods,
        Math.max(24, Math.floor(rem * mShare) - 11),
      )
      if (mText) {
        const line = `- methods: ${mText}`
        lines.push(line)
        rem = Math.max(0, rem - line.length - 1)
      }
    }
    if (parsed.properties.length > 0 && rem > 28) {
      const pText = summarizeGroupedMemberNames(parsed.properties, Math.max(24, rem - 9))
      if (pText) lines.push(`- props: ${pText}`)
    }
    if (lines.length > 1) {
      const block = lines.join('\n')
      blocks.push(block)
      used += block.length + 2
    }
  }

  const ordered = [...parentGroups].sort((a, b) => b.total - a.total)
  const inhLines = [`### Inherited members (${parsed.name})`]
  let rem = Math.max(80, budget - used - inhLines[0]!.length - 2)
  for (let i = 0; i < ordered.length && rem > 36; i++) {
    const g = ordered[i]!
    if (g.total <= 12 && g.signatures.length > 0) {
      const fullLine = `- From \`${g.parentName}\` (${g.total}): ${g.signatures.map((s) => `\`${s}\``).join('; ')}`
      if (fullLine.length <= rem) {
        inhLines.push(fullLine)
        rem = Math.max(0, rem - fullLine.length - 1)
        continue
      }
    }
    const share = i < ordered.length - 1 ? Math.max(120, rem - (ordered.length - i - 1) * 100) : rem
    const head = `- From \`${g.parentName}\` (${g.total}: ${g.methods.length} methods, ${g.properties.length} props):`
    const sub = [head]
    let gRem = Math.max(40, share - head.length - 2)
    if (g.methods.length > 0 && gRem > 28) {
      const mText = summarizeGroupedMemberNames(
        g.methods,
        Math.max(24, Math.floor(gRem * (g.properties.length > 0 ? 0.68 : 0.9)) - 11),
      )
      if (mText) {
        const line = `  methods: ${mText}`
        sub.push(line)
        gRem = Math.max(0, gRem - line.length - 1)
      }
    }
    if (g.properties.length > 0 && gRem > 24) {
      const pText = summarizeGroupedMemberNames(g.properties, Math.max(20, gRem - 9))
      if (pText) sub.push(`  props: ${pText}`)
    }
    if (sub.length > 1) {
      const joined = sub.join('\n')
      inhLines.push(joined)
      rem = Math.max(0, rem - joined.length - 1)
    }
  }
  if (inhLines.length > 1) blocks.push(inhLines.join('\n'))
  return blocks.length > 0 ? stripEmDashes(blocks.join('\n\n')) : null
}

/**
 * A view of a README.
 *
 * @param readme - The README text.
 * @param options.section - A heading, or an exported symbol that names one, to read in full.
 * @param options.sectionHint - How the reader asks for one section, with `<heading>` where the
 *   heading goes (`npx mlcl docs @molecule/api-database --section "<heading>"`).
 * @param options.omitSectionIndex - When true (e.g. prospective / initial contract fallback),
 *   sets footer and section index reservations to zero and prioritizes source/version, compact
 *   public imports, ONE complete runnable example, then optional prose.
 * @param options.sourceLabel - Optional prospective source label (e.g. `"npm"`).
 * @param options.version - Optional version from the same prospective source.
 * @param options.catalogExports - Optional catalog exports used only when the README has no imports.
 * @returns The text to show, and whether a requested section was found.
 */
export function packageDocView(
  readme: string,
  options: {
    section?: string
    sectionHint: string
    maxChars?: number
    omitSectionIndex?: boolean
    omitTitle?: boolean
    sourceLabel?: string
    version?: string
    catalogExports?: readonly string[]
    /** Known concrete public subpaths from package.json exports (e.g. `['.', './annotated']`). */
    availableSubpaths?: readonly string[]
    /** Optional resolver returning subpath documentation when a section query uniquely matches a public subpath. */
    resolveSubpathSection?: (subpath: string) => string | null
  },
): { text: string; found: boolean } {
  // The generated READMEs open with a comment and a generated-reference blockquote boilerplate.
  // Strip both upfront, and remove em-dashes in prose and code comments (preserving string literals).
  readme = stripMarkdownEmDashes(
    stripGeneratedReferenceBoilerplate(readme.replace(/^\s*<!--[\s\S]*?-->\s*/, '')),
  )
  const headings = docHeadings(readme)
  const section = options.section?.trim()
  const sectionMax = options.maxChars ?? DOC_VIEW_MAX_CHARS
  const overviewMax = options.maxChars ?? OVERVIEW_VIEW_MAX_CHARS
  if (section) {
    const wants = requestForms(section)
    const resolvedHeading = resolveSectionHeadingMatch(headings, wants)
    if (resolvedHeading.kind === 'ambiguous') {
      const formattedCandidates = resolvedHeading.candidates
        .slice(0, 6)
        .map((h) => JSON.stringify(h))
        .join(', ')
      return {
        found: false,
        text: `Section ${JSON.stringify(section)} is ambiguous in this README. Matching sections: ${formattedCandidates}. Request one by exact heading.`,
      }
    }
    const index = resolvedHeading.kind === 'matched' ? resolvedHeading.index : -1
    if (index === -1) {
      // Subpath resolution: when `section: "Annotated"` (or `"./annotated"`) misses exact headings,
      // match it to the unique public `./annotated` subpath entry/section when present.
      const readmeSubpaths = extractDocumentedSubpathsFromReadme(readme)
      const allKnownSubpaths = [
        ...new Set([...(options.availableSubpaths ?? []), ...readmeSubpaths]),
      ]
      const uniqueSubpath = matchUniqueSubpathForQuery(section, allKnownSubpaths)
      if (uniqueSubpath) {
        const subDoc = extractSubpathDocSection(readme, uniqueSubpath)
        if (subDoc.found && subDoc.text) {
          return {
            found: true,
            text: bounded(
              subDoc.text,
              sectionMax,
              `ask for a narrower section: ${options.sectionHint}`,
            ),
          }
        }
        const resolvedSub = options.resolveSubpathSection?.(uniqueSubpath)
        if (resolvedSub && resolvedSub.trim().length > 0) {
          return {
            found: true,
            text: bounded(
              resolvedSub.trimEnd(),
              sectionMax,
              `ask for a narrower section: ${options.sectionHint}`,
            ),
          }
        }
      }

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
      const subpathHint =
        uniqueSubpath !== null
          ? ` Matching public subpath available: "${uniqueSubpath}" (request subpath: "${uniqueSubpath}").`
          : ''
      return {
        found: false,
        text: [
          `No section "${section}" in this README.${subpathHint} Its sections:`,
          '',
          sectionIndex(headings, Math.min(INDEX_MAX_CHARS, Math.max(180, sectionMax - 80))),
        ].join('\n'),
      }
    }
    const rawSec = sectionText(readme, headings, index)
    const sectionOverflows = rawSec.length > sectionMax
    const inhReserve =
      sectionMax >= 900
        ? Math.min(1_500, Math.floor(sectionMax * 0.42))
        : Math.floor(sectionMax * 0.4)
    const inhSummary = buildReadmeSectionInheritedSummary(
      readme,
      headings,
      rawSec,
      sectionOverflows,
      inhReserve,
    )
    if (inhSummary) {
      const bodyMax = Math.max(200, sectionMax - inhSummary.length - 2)
      const boundedBody = bounded(
        rawSec,
        bodyMax,
        `ask for a narrower section: ${options.sectionHint}`,
      )
      const combined = `${boundedBody}\n\n${inhSummary}`
      return {
        found: true,
        text:
          combined.length <= sectionMax
            ? combined
            : bounded(combined, sectionMax, `ask for a narrower section: ${options.sectionHint}`),
      }
    }
    return {
      found: true,
      text: bounded(rawSec, sectionMax, `ask for a narrower section: ${options.sectionHint}`),
    }
  }
  if (readme.length <= overviewMax) {
    if (options.omitTitle) {
      const stripped = readme.replace(/^#\s+[^\n]+\n+/, '').trimStart()
      return { found: true, text: stripped || readme }
    }
    return { found: true, text: readme }
  }
  const firstSection = headings.find((heading) => heading.level >= 2)
  const cleanedOverview = readme.slice(0, firstSection?.start ?? readme.length).trimEnd()
  const quick = headings.findIndex(
    (heading) => heading.level === 2 && plain(heading.title) === 'quick start',
  )
  const qsHint = options.sectionHint.split('<heading>').join('Quick Start')

  // Prospective mode (`omitSectionIndex: true`): zero footer reservation, zero index reservation.
  // Priority order:
  // 1. Exact import path, source, version, prospective label + compact README imports (or catalog exports)
  // 2. Primary callable / persistence / behavioral contracts, defaults, access restrictions, routes & failure rules
  // 3. Related configuration options
  // 4. Complete runnable Quick Start when space permits (or pointer if behavioral contract filled budget)
  // 5. Remaining short overview prose when space permits.
  // Never fabricates TypeScript declarations from README prose.
  if (options.omitSectionIndex) {
    const parts: string[] = []
    let used = 0
    const tryPush = (part: string): boolean => {
      const sep = parts.length > 0 ? 2 : 0
      if (used + sep + part.length > overviewMax) return false
      parts.push(part)
      used += sep + part.length
      return true
    }

    const overviewBlocks = splitMarkdownBlocks(cleanedOverview)
    if (!options.omitTitle) {
      const titleBlock = overviewBlocks.find((b) => b.isHeading && b.text.startsWith('# '))
      if (titleBlock) {
        const verSuffix = options.version ? `@${options.version}` : ''
        const sourceSuffix = options.sourceLabel
          ? ` (${options.sourceLabel}${verSuffix}, prospective: not installed)`
          : verSuffix
            ? ` (${verSuffix}, prospective)`
            : ''
        const titleLine = sourceSuffix ? `${titleBlock.text}${sourceSuffix}` : titleBlock.text
        tryPush(titleLine)
      } else if (options.sourceLabel || options.version) {
        const verSuffix = options.version ? `@${options.version}` : ''
        tryPush(
          `Source: ${options.sourceLabel ?? 'published'}${verSuffix} (prospective: install package for exact TypeScript contracts)`,
        )
      }
    }

    const compactImports = extractCompactReadmeImports(
      readme,
      Math.min(280, Math.max(120, Math.floor((overviewMax - used) * 0.35))),
    )
    const fallbackExports =
      !compactImports && options.catalogExports && options.catalogExports.length > 0
        ? `Catalog exports (prospective, unverified before install): ${options.catalogExports.slice(0, 8).join(', ')}`
        : null
    const importLine = compactImports ?? fallbackExports

    const { behavioralItems, optionItems } = extractProspectiveBehavioralContract(
      readme,
      headings,
      cleanedOverview,
    )
    const hasBehavioralContract = behavioralItems.length > 0 || optionItems.length > 0

    if (hasBehavioralContract) {
      // A2 packing order: (1) exact import path/imports, (2) required inputs/options & defaults,
      // (3) consequential behavioral guarantees & failure behavior, (4) one complete runnable example,
      // (5) optional overview prose.
      if (importLine) tryPush(importLine)
      const remainingAfterImports = Math.max(0, overviewMax - used - (parts.length > 0 ? 2 : 0))
      const behaviorReserve =
        behavioralItems.length > 0
          ? Math.min(
              Math.floor(remainingAfterImports * 0.65),
              Math.max(240, remainingAfterImports - 280),
            )
          : 0
      if (optionItems.length > 0) {
        const optionsBudget = Math.max(0, remainingAfterImports - behaviorReserve)
        const optionsBlock = packProspectiveBulletSection(
          'Options & defaults:',
          optionItems,
          optionsBudget,
        )
        if (optionsBlock) tryPush(optionsBlock)
      }

      const remainingAfterOptions = Math.max(0, overviewMax - used - (parts.length > 0 ? 2 : 0))
      if (behavioralItems.length > 0 && remainingAfterOptions >= 100) {
        const behaviorBlock = packProspectiveBulletSection(
          'Behavioral contract (prospective, from README):',
          behavioralItems,
          remainingAfterOptions,
        )
        if (behaviorBlock) tryPush(behaviorBlock)
      }

      const roomForQuickStart = Math.max(0, overviewMax - used - (parts.length > 0 ? 2 : 0))
      const fittingExample = selectBestFittingRunnableExample(readme, headings, roomForQuickStart)
      if (fittingExample) {
        const exBlock = fittingExample.heading
          ? `${fittingExample.heading}\n\n${fittingExample.fenceText}`
          : fittingExample.fenceText
        tryPush(exBlock)
      } else if (quick !== -1) {
        tryPush(`Quick Start omitted (exceeds budget): read it whole with ${qsHint}`)
      }
    } else {
      // No dedicated behavioral contract sections in README: prioritize compact imports and
      // complete runnable Quick Start ahead of generic overview prose.
      const roomWithImports = Math.max(
        0,
        overviewMax - used - (parts.length > 0 ? 2 : 0) - (importLine ? importLine.length + 2 : 0),
      )
      const roomWithoutImports = Math.max(0, overviewMax - used - (parts.length > 0 ? 2 : 0))
      const exampleWithImports = selectBestFittingRunnableExample(readme, headings, roomWithImports)
      const exampleWithoutImports = exampleWithImports
        ? null
        : selectBestFittingRunnableExample(readme, headings, roomWithoutImports)

      if (exampleWithImports) {
        if (importLine) tryPush(importLine)
        const exBlock = exampleWithImports.heading
          ? `${exampleWithImports.heading}\n\n${exampleWithImports.fenceText}`
          : exampleWithImports.fenceText
        tryPush(exBlock)
      } else if (exampleWithoutImports) {
        const exBlock = exampleWithoutImports.heading
          ? `${exampleWithoutImports.heading}\n\n${exampleWithoutImports.fenceText}`
          : exampleWithoutImports.fenceText
        tryPush(exBlock)
        if (importLine) tryPush(importLine)
      } else {
        if (importLine) tryPush(importLine)
        if (quick !== -1) {
          tryPush(`Quick Start omitted (exceeds budget): read it whole with ${qsHint}`)
        }
      }
    }

    // Fit optional prose (non-heading, non-fence paragraphs from overview) into whatever remains.
    const proseRoom = overviewMax - used - (parts.length > 0 ? 2 : 0)
    if (proseRoom >= 40) {
      const proseOnly = overviewBlocks
        .filter(
          (b) => !b.isHeading && !b.isFence && !PROSPECTIVE_OVERVIEW_CALLOUT_RE.test(b.text.trim()),
        )
        .map((b) => b.text)
        .join('\n\n')
        .trim()
      if (proseOnly) {
        const fittedProse =
          proseOnly.length <= proseRoom
            ? proseOnly
            : boundedAtCleanBoundary(
                proseOnly,
                proseRoom,
                `read a section with ${options.sectionHint}`,
              )
        if (fittedProse && !fittedProse.startsWith('...(')) {
          tryPush(fittedProse)
        }
      }
    }

    const renderedProspective = parts.join('\n\n')
    if (renderedProspective.length > 0 && renderedProspective.length <= overviewMax) {
      return { found: true, text: renderedProspective }
    }
    return {
      found: true,
      text: boundedAtCleanBoundary(
        renderedProspective || cleanedOverview,
        overviewMax,
        `read a section with ${options.sectionHint}`,
      ),
    }
  }

  let overview = bounded(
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

  // Include a complete runnable Quick Start BEFORE long overview prose: if the full overview
  // prose prevented Quick Start's fenced example from fitting, trim overview prose to a concise
  // opening summary first so complete runnable examples survive inside overview budgets.
  let quickStartPart: string | null = null
  if (quick !== -1) {
    const qsRaw = sectionText(readme, headings, quick)
    const minIndexRoom = Math.min(fullIndex.length, Math.min(650, Math.floor(overviewMax * 0.35)))
    const hasFence = /^\s*(```+|~~~+)/m.test(qsRaw)
    const tryFitQuickStart = (avail: number): string | null => {
      if (avail < 160) return null
      const candidate = boundedAtCleanBoundary(qsRaw, avail, `read it whole with ${qsHint}`)
      const keptCompleteFence = (candidate.match(/^\s*(```+|~~~+)/gm)?.length ?? 0) >= 2
      return !hasFence || keptCompleteFence ? candidate : null
    }
    const qsRoom = remaining - minIndexRoom - 2
    const fitted = tryFitQuickStart(qsRoom)
    if (fitted) {
      quickStartPart = fitted
    } else if (overview.length > 220) {
      const compactOverview = bounded(cleanedOverview, 200, 'the index below lists the rest')
      const compactRemaining = Math.max(
        0,
        overviewMax - (compactOverview.length + 2 + footer.length + 2),
      )
      const compactFitted = tryFitQuickStart(compactRemaining - minIndexRoom - 2)
      if (compactFitted) {
        overview = compactOverview
        quickStartPart = compactFitted
      } else {
        quickStartPart = `Quick Start omitted from overview (exceeds overview budget): read it whole with ${qsHint}`
      }
    } else {
      quickStartPart = `Quick Start omitted from overview (exceeds overview budget): read it whole with ${qsHint}`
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
  /** Optional Wave 29d per-entry target allowance (used for order-independent fair share). */
  allowance?: number
  /** Optional explicit per-entry character ceiling (including its heading). */
  maxChars?: number
}

/**
 * Estimate the minimum content character floor required for a bare prospective README:
 * prioritizes structured behavioral contracts and compact imports FIRST when present,
 * falling back to the atomic runnable Quick Start and compact imports when no dedicated
 * behavioral contract sections are documented.
 */
export function estimateProspectiveReadmeFloor(readme: string): number {
  const cleaned = stripGeneratedReferenceBoilerplate(readme.replace(/^\s*<!--[\s\S]*?-->\s*/, ''))
  const headings = docHeadings(cleaned)
  const firstSection = headings.find((h) => h.level >= 2)
  const cleanedOverview = cleaned.slice(0, firstSection?.start ?? cleaned.length).trimEnd()
  const { behavioralItems, optionItems } = extractProspectiveBehavioralContract(
    cleaned,
    headings,
    cleanedOverview,
  )
  const compactImports = extractCompactReadmeImports(cleaned, 260)
  const importsLen = compactImports ? compactImports.length + 2 : 0
  if (behavioralItems.length > 0 || optionItems.length > 0) {
    const behaviorLen = behavioralItems.slice(0, 6).reduce((sum, item) => sum + item.length + 1, 56)
    const optLen = optionItems.slice(0, 3).reduce((sum, item) => sum + item.length + 1, 0)
    return Math.min(2_000, Math.max(500, importsLen + behaviorLen + optLen + 140))
  }
  const bestExample = selectBestFittingRunnableExample(cleaned, headings, 2_000)
  if (bestExample) {
    const exLen =
      (bestExample.heading ? bestExample.heading.length + 2 : 0) + bestExample.fenceText.length
    return Math.min(2_000, Math.max(400, exLen + 280))
  }
  return Math.min(2_000, Math.max(300, Math.min(cleaned.length, 1_200)))
}

/**
 * Budget a multi-package `read_package_doc` batch ONCE instead of formatting each document
 * at full length and post-truncating afterward. Computes exact per-entry budgets up front
 * (water-filling surplus from shorter or inner-capped entries across all siblings) and renders
 * each entry directly to its allocated budget.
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
  const trimHintFor = (entry: SinglePassBatchDocEntry, budget: number): string => {
    const pkgSpec = entry.short.startsWith('@') ? entry.short : `@molecule/${entry.short}`
    return budget < 240
      ? `budget ${budget} chars`
      : toolStyle === 'cli'
        ? `trimmed for batch budget: run ${CLI_COMMAND} docs ${pkgSpec} --symbols "<symbol>" for the rest`
        : toolStyle === 'ide'
          ? `trimmed for batch budget: call read_molecule_doc({ name: "${pkgSpec}", symbols: ["<symbol>"] }) for the rest`
          : `trimmed for batch budget: call read_package_doc({ name: "${pkgSpec}", symbols: ["<symbol>"] }) for the rest`
  }

  if (entries.length === 1) {
    const only = entries[0]!
    const header = headerOf(only)
    const effectiveCap =
      only.maxChars !== undefined ? Math.min(maxTotalChars, only.maxChars) : maxTotalChars
    const avail = Math.max(120, effectiveCap - header.length)
    const raw = only.renderToBudget(avail)
    const body =
      raw.length <= avail ? raw : boundedAtCleanBoundary(raw, avail, trimHintFor(only, avail))
    return `${header}${body}`
  }

  const overhead =
    entries.reduce((sum, entry) => sum + headerOf(entry).length, 0) +
    Math.max(0, entries.length - 1) * sep.length
  const totalBodyBudget = Math.max(0, maxTotalChars - overhead)

  // If the batch budget is too tight to give every entry meaningful body content (e.g. an
  // 8-package batch at 500 chars), drop trailing entries cleanly up front so kept entries render
  // real bodies and an explicit `Omitted packages (budget ... chars): ...` footer survives.
  const minUsefulBody = 64
  if (totalBodyBudget < entries.length * minUsefulBody) {
    const active: SinglePassBatchDocEntry[] = [...entries]
    const droppedNames: string[] = []
    while (active.length > 1) {
      const omissionPreview =
        droppedNames.length > 0
          ? `Omitted packages (budget ${maxTotalChars} chars): ${droppedNames.join(', ')}.`
          : ''
      const curOverhead =
        active.reduce((sum, e) => sum + headerOf(e).length, 0) +
        Math.max(0, active.length - 1) * sep.length +
        (omissionPreview ? omissionPreview.length + 2 : 0)
      if (maxTotalChars - curOverhead >= active.length * minUsefulBody) break
      const removed = active.pop()!
      droppedNames.unshift(
        removed.short.startsWith('@') ? removed.short : `@molecule/${removed.short}`,
      )
    }
    if (droppedNames.length > 0) {
      const omissionLine = `Omitted packages (budget ${maxTotalChars} chars): ${droppedNames.join(', ')}.`
      const reserve = omissionLine.length + 2
      const keptBudget = Math.max(80, maxTotalChars - reserve)
      const keptText = renderSinglePassBatchDocs(active, keptBudget, toolStyle)
      const candidate = `${keptText}\n\n${omissionLine}`
      if (candidate.length <= maxTotalChars) return candidate
      const firstHeader = headerOf(active[0]!)
      const availBody = Math.max(40, maxTotalChars - reserve - firstHeader.length)
      const firstRaw = active[0]!.renderToBudget(availBody)
      const firstBody =
        firstRaw.length <= availBody
          ? firstRaw
          : boundedAtCleanBoundary(firstRaw, availBody, `budget ${maxTotalChars} chars`)
      const combined = `${firstHeader}${firstBody}\n\n${omissionLine}`
      return combined.length <= maxTotalChars
        ? combined
        : repackWholeUnitsForSerializedBudget(combined, maxTotalChars, (s) => s.length)
    }
  }

  const bodyCapFor = (entry: SinglePassBatchDocEntry): number | undefined =>
    entry.maxChars !== undefined ? Math.max(40, entry.maxChars - headerOf(entry).length) : undefined

  const order = entries
    .map((entry, index) => {
      const cap = bodyCapFor(entry)
      const baseEst = entry.estimatedChars ?? Math.floor(totalBodyBudget / entries.length)
      return {
        index,
        est: cap !== undefined ? Math.min(baseEst, cap) : baseEst,
      }
    })
    .sort((a, b) => a.est - b.est)

  const renderedBodies = new Array<string>(entries.length).fill('')
  const grantedBudgets = new Array<number>(entries.length).fill(0)
  const mayExpand = new Array<boolean>(entries.length).fill(false)
  let remainingBudget = totalBodyBudget

  for (let i = 0; i < order.length; i++) {
    const { index } = order[i]!
    const entry = entries[index]!
    const remainingEntries = order.slice(i)
    const remainingWeight = remainingEntries.reduce(
      (sum, item) => sum + Math.max(1, entries[item.index]!.allowance ?? 1),
      0,
    )
    const entryWeight = Math.max(1, entry.allowance ?? 1)
    const fairShare = Math.max(0, Math.floor((remainingBudget * entryWeight) / remainingWeight))
    const entryBodyCap = bodyCapFor(entry)
    const share = entryBodyCap !== undefined ? Math.min(fairShare, entryBodyCap) : fairShare
    const raw = entry.renderToBudget(share)
    const body =
      raw.length <= share ? raw : boundedAtCleanBoundary(raw, share, trimHintFor(entry, share))
    renderedBodies[index] = body
    grantedBudgets[index] = share
    const atInnerCap = entryBodyCap !== undefined && share >= entryBodyCap
    mayExpand[index] =
      !atInnerCap &&
      (raw.length > share ||
        (entry.estimatedChars !== undefined && entry.estimatedChars > body.length) ||
        body.includes('...(') ||
        body.includes('omitted'))
    remainingBudget = Math.max(0, remainingBudget - body.length)
  }

  // Reallocate unused slot budget across ALL expandable siblings (up to 3 water-fill rounds).
  for (let round = 0; round < 3 && remainingBudget >= 40; round++) {
    const expandableIndices = entries
      .map((_, idx) => idx)
      .filter((idx) => {
        if (!mayExpand[idx]) return false
        const cap = bodyCapFor(entries[idx]!)
        return cap === undefined || renderedBodies[idx]!.length < cap
      })
    if (expandableIndices.length === 0) break
    let grewAny = false
    for (let k = 0; k < expandableIndices.length && remainingBudget >= 40; k++) {
      const idx = expandableIndices[k]!
      const entry = entries[idx]!
      const prevBody = renderedBodies[idx]!
      const extraShare = Math.floor(remainingBudget / (expandableIndices.length - k))
      const entryBodyCap = bodyCapFor(entry)
      const nextTarget =
        entryBodyCap !== undefined
          ? Math.min(prevBody.length + extraShare, entryBodyCap)
          : prevBody.length + extraShare
      if (nextTarget <= grantedBudgets[idx]!) {
        mayExpand[idx] = false
        continue
      }
      const rawNext = entry.renderToBudget(nextTarget)
      const nextBody =
        rawNext.length <= nextTarget
          ? rawNext
          : boundedAtCleanBoundary(rawNext, nextTarget, trimHintFor(entry, nextTarget))
      const delta = nextBody.length - prevBody.length
      if (delta > 0 && delta <= remainingBudget) {
        renderedBodies[idx] = nextBody
        grantedBudgets[idx] = nextTarget
        remainingBudget -= delta
        grewAny = true
        if (entryBodyCap !== undefined && nextTarget >= entryBodyCap) mayExpand[idx] = false
      } else {
        mayExpand[idx] = false
      }
    }
    if (!grewAny) break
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
  return combined.length <= maxTotalChars
    ? combined
    : repackWholeUnitsForSerializedBudget(combined, maxTotalChars, (s) => s.length)
}
