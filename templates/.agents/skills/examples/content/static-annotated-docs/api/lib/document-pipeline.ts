import type { AgentSession } from '@molecule/api-agent-transcript'
import type { AISummarizationProvider } from '@molecule/api-ai-summarization'
import {
  type CachedSummary,
  createFileSummaryCache,
  createPublishedSummaries,
  type PublishedSummary,
  type SummaryCache,
} from '@molecule/api-ai-summarization-llm'
import {
  type AuxiliaryProvenanceInput,
  createPublishedProvenance,
  type StrictPublishedProvenance,
  setProvider as setProvenanceProvider,
} from '@molecule/api-text-provenance'
import { provider as overlapProvenance } from '@molecule/api-text-provenance-overlap'
import { type MarkdownBlock, parseMarkdownBlocks } from '@molecule/app-markdown-marked'
import {
  createMarginNotesPieceAttributes,
  escapeHtml,
  type MarginNote,
  type MarginNoteKind,
  type MarginNotesBlock,
  marginNotesCss,
  marginNotesScript,
  type RenderedMarginNotes,
  renderMarginNotes,
} from '@molecule/app-margin-notes-html'

export const DEFAULT_SUMMARY_PROMPT = 'section-tldr-v1'
export const DEFAULT_MARK_LABEL = 'Drafted with AI assistance'

export interface DocumentSection {
  readonly id: string
  readonly heading?: string
  readonly blocks: readonly MarkdownBlock[]
  readonly proseText: string
  readonly proseWords: number
}

export interface ProcessDocumentOptions {
  readonly markdown: string
  readonly basePath?: string
  readonly sessions?: readonly AgentSession[]
  readonly cache?: SummaryCache
  readonly cacheFilePath?: string
  readonly summarizers?: readonly AISummarizationProvider[]
  readonly summaryPrompt?: string
  readonly minSummaryWords?: number
  readonly maxSummaryWords?: number
  readonly maxSummaryCharacters?: number
  readonly requireSummaryMetadata?: boolean
  readonly saveCache?: boolean
  readonly markLabel?: string
}

export interface ProcessedDocument {
  readonly provenance: StrictPublishedProvenance
  readonly summaries: readonly PublishedSummary[]
  readonly layout: RenderedMarginNotes
  readonly sections: readonly DocumentSection[]
  readonly assets: Readonly<Record<string, string>>
}

let provenanceBonded = false

function ensureProvenanceBond(): void {
  if (!provenanceBonded) {
    setProvenanceProvider(overlapProvenance)
    provenanceBonded = true
  }
}

function createInMemorySummaryCache(): SummaryCache {
  const store = new Map<string, CachedSummary>()
  return {
    file: '',
    get: (key) => store.get(key),
    set: (key, value) => {
      store.set(key, value)
    },
    entries: () => Object.fromEntries(store.entries()),
    save: () => undefined,
  }
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/**
 * Group parsed Markdown blocks into logical reading sections anchored by
 * level-2 headings (with an optional leading `'lead'` section before the first
 * `##` heading).
 */
export function groupBlocksIntoSections(blocks: readonly MarkdownBlock[]): DocumentSection[] {
  const sections: Array<{ id: string; heading?: string; blocks: MarkdownBlock[] }> = []
  let current: { id: string; heading?: string; blocks: MarkdownBlock[] } | null = null

  for (const block of blocks) {
    if (block.kind === 'heading' && block.depth === 2) {
      current = { id: block.id, heading: block.text, blocks: [block] }
      sections.push(current)
      continue
    }
    if (!current) {
      current = { id: 'lead', blocks: [] }
      sections.push(current)
    }
    current.blocks.push(block)
  }

  return sections.map((section) => {
    const proseText = section.blocks
      .filter((b) => b.kind !== 'heading' && b.proseText.trim().length > 0)
      .map((b) => b.proseText.trim())
      .join('\n\n')
    return {
      id: section.id,
      ...(section.heading !== undefined ? { heading: section.heading } : {}),
      blocks: section.blocks,
      proseText,
      proseWords: countWords(proseText),
    }
  })
}

/**
 * Map a published summary row directly into an auxiliary provenance record so
 * `sectionId` stays distinct from `contentHash` and summary models stay isolated
 * from original document authorship.
 */
export function summaryToAuxiliaryProvenance(row: PublishedSummary): AuxiliaryProvenanceInput {
  return {
    id: `summary:${row.id}`,
    kind: 'summary',
    sectionId: row.id,
    contentHash: row.contentKey,
    available: row.available,
    ...(row.available
      ? { text: row.summary, model: row.model, prompt: row.prompt }
      : { reason: row.reason }),
  }
}

/**
 * Run the full M1 + M2 + M3 pipeline for one static Markdown document:
 * 1. Parse blocks once to extract stable piece texts and prose sections.
 * 2. Produce cached strict summaries via `createPublishedSummaries` (passing
 *    `summarizers` straight through, including `[]`, so offline cache hits work).
 * 3. Build strict public provenance via `createPublishedProvenance` separating
 *    original authored spans from auxiliary summaries.
 * 4. Re-render Markdown with render-time `createMarginNotesPieceAttributes`
 *    (zero `indexOf` or regex HTML surgery) and lay out strict-CSP margin notes.
 */
export async function processAnnotatedDocument(
  options: ProcessDocumentOptions,
): Promise<ProcessedDocument> {
  ensureProvenanceBond()

  const mdCfg = options.basePath && options.basePath !== '/' ? { basePath: options.basePath } : {}
  const initialDoc = parseMarkdownBlocks(options.markdown, { gfm: true }, mdCfg)
  const sections = groupBlocksIntoSections(initialDoc.blocks)

  // Flatten original annotatable pieces in document order for provenance attribution.
  const pieceEntries: Array<{ id: string; text: string }> = []
  for (const block of initialDoc.blocks) {
    for (const piece of block.pieces) {
      pieceEntries.push({ id: piece.id, text: piece.text })
    }
  }

  // M1: Cache-first strict summaries. Always pass summarizers (including []) directly.
  const minSummaryWords = options.minSummaryWords ?? 40
  const summaryCandidates = sections
    .filter((section) => section.proseWords >= minSummaryWords)
    .map((section) => ({
      id: section.id,
      input: {
        text: section.proseText,
        format: 'tldr' as const,
        maxWords: options.maxSummaryWords ?? 25,
        maxCharacters: options.maxSummaryCharacters ?? 160,
      },
    }))

  const cache: SummaryCache =
    options.cache ??
    (options.cacheFilePath
      ? createFileSummaryCache(options.cacheFilePath)
      : createInMemorySummaryCache())
  const summaryPrompt = options.summaryPrompt ?? DEFAULT_SUMMARY_PROMPT
  const summarizers = options.summarizers ?? []

  const summaryBundle =
    summaryCandidates.length > 0
      ? await createPublishedSummaries(summaryCandidates, {
          cache,
          summarizers,
          prompt: summaryPrompt,
          requireMetadata: options.requireSummaryMetadata ?? true,
          saveCache: options.saveCache ?? Boolean(options.cacheFilePath),
        })
      : {
          items: [] as readonly PublishedSummary[],
          byId: {},
          stats: { total: 0, available: 0, unavailable: 0, cached: 0 },
        }

  // M2: Strict public provenance isolating original spans and models from auxiliary summaries.
  const auxiliary: AuxiliaryProvenanceInput[] = summaryBundle.items.map(
    summaryToAuxiliaryProvenance,
  )
  const provenance = createPublishedProvenance({
    paragraphs: pieceEntries.map((entry) => entry.text),
    sessions: options.sessions ?? [],
    auxiliary,
    mode: 'strict',
  })

  // Build margin notes and per-piece attribute mappings from provenance spans and available summaries.
  const notes: MarginNote[] = []
  const summaryNoteBySection = new Map<string, string>()
  for (const row of summaryBundle.items) {
    if (!row.available) continue
    const noteId = `sum-${row.id}`
    summaryNoteBySection.set(row.id, noteId)
    notes.push({
      id: noteId,
      kind: 'summary',
      label: 'TL;DR',
      html: `<p>${escapeHtml(row.summary)}</p>`,
      groupKey: `summary:${row.id}`,
    })
  }

  const promptNoteByPiece = new Map<string, { noteId: string; marked: boolean }>()
  for (let i = 0; i < provenance.spans.length; i += 1) {
    const span = provenance.spans[i]
    const piece = pieceEntries[i]
    if (!span || !piece || span.origin !== 'ai') continue
    const noteId = `prov-${piece.id}`
    promptNoteByPiece.set(piece.id, { noteId, marked: true })
    notes.push({
      id: noteId,
      kind: 'provenance',
      label: `Prompt (${span.model})`,
      html: `<p>${escapeHtml(span.prompt)}</p>`,
      groupKey: `prompt:${span.model}:${span.prompt}`,
    })
  }

  // M3: Attach inner piece attributes during Markdown AST rendering (zero indexOf or regex surgery).
  const markLabel = options.markLabel ?? DEFAULT_MARK_LABEL
  const annotatedDoc = parseMarkdownBlocks(
    options.markdown,
    {
      gfm: true,
      pieceAttributes: createMarginNotesPieceAttributes(
        (piece) => {
          const hit = promptNoteByPiece.get(piece.id)
          return hit ? { noteIds: [hit.noteId], marked: hit.marked } : undefined
        },
        { markLabel },
      ),
    },
    mdCfg,
  )

  const sectionByBlockId = new Map<string, string>()
  for (const section of sections) {
    for (const block of section.blocks) {
      sectionByBlockId.set(block.id, section.id)
    }
  }

  const marginBlocks: MarginNotesBlock[] = annotatedDoc.blocks.map((block) => {
    const sectionId = sectionByBlockId.get(block.id) ?? 'lead'
    const sectionSummaryId = summaryNoteBySection.get(sectionId)
    const pieceNotes = block.pieces
      .map((piece) => promptNoteByPiece.get(piece.id)?.noteId)
      .filter((id): id is string => Boolean(id))
    const noteIds = [...(sectionSummaryId ? [sectionSummaryId] : []), ...pieceNotes]
    const hasInnerTargets = block.pieces.length > 1 && pieceNotes.length > 0
    return {
      id: block.id,
      section: sectionId,
      html: block.html,
      ...(noteIds.length > 0 ? { noteIds } : {}),
      ...(hasInnerTargets
        ? { targetsInHtml: true }
        : pieceNotes.length > 0
          ? { marked: true }
          : {}),
    }
  })

  const kinds: MarginNoteKind[] = [
    { id: 'summary', label: 'Summaries', barLabel: 'Summary', defaultOn: true, panel: 'follow' },
    { id: 'provenance', label: 'Provenance', barLabel: 'Origin', defaultOn: false, panel: 'tap' },
  ]

  const layout = renderMarginNotes({
    align: 'first-target',
    blocks: marginBlocks,
    notes,
    kinds,
    markLabel,
  })

  // Strict CSP external assets: load margin-notes.css BEFORE site.css on every reading page,
  // and load margin-notes.js with defer only when layout.hasNotes is true.
  const assets: Record<string, string> = {
    'margin-notes.css': marginNotesCss,
    ...(layout.hasNotes ? { 'margin-notes.js': marginNotesScript } : {}),
  }

  return {
    provenance,
    summaries: summaryBundle.items,
    layout,
    sections,
    assets,
  }
}
