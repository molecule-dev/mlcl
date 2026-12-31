import { existsSync, realpathSync } from 'node:fs'
import { resolve, sep } from 'node:path'

import type { AgentSession, AgentTranscriptReader } from '@molecule/api-agent-transcript'
import {
  prepareTranscriptArtifacts,
  provider as autodetectTranscriptReader,
  type PublishedTranscriptArtifact,
  readTranscriptFiles,
} from '@molecule/api-agent-transcript-autodetect'
import type { AISummarizationProvider, SummarizeInput } from '@molecule/api-ai-summarization'
import {
  type CachedSummary,
  createFileSummaryCache,
  createPublishedSummaries,
  type PublishedSummary,
  type PublishedSummaryFailure,
  type SummaryCache,
} from '@molecule/api-ai-summarization-llm'
import {
  type AuxiliaryProvenanceInput,
  createPublishedProvenance,
  setProvider as setProvenanceProvider,
  type StrictPublishedProvenance,
} from '@molecule/api-text-provenance'
import { provider as overlapProvenance } from '@molecule/api-text-provenance-overlap'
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
import {
  type MarkdownBlock,
  type MarkedConfig,
  parseMarkdownBlocks,
} from '@molecule/app-markdown-marked'

export const DEFAULT_SUMMARY_PROMPT = 'section-tldr-v1'
export const DEFAULT_MARK_LABEL = 'Drafted with AI assistance'

export const DEFAULT_SECTION_POLICY = {
  headingLevel: 2 as number | readonly number[],
  leadSectionId: 'lead',
  includeLead: true,
  minWords: 40,
  maxWords: 25,
  maxCharacters: 160,
  format: 'tldr' as SummarizeInput['format'],
} as const

/**
 * Default margin-note kinds for annotated static documentation:
 * - `summary` (`defaultOn: true`, `panel: 'follow'`): enabled by default; desktop displays notes
 *   in the gutter and phone follows the active reading-line section in the bottom panel while on.
 * - `provenance` (`defaultOn: false`, `panel: 'tap'`): starts off to keep reading uncluttered;
 *   switching it on displays notes in the desktop gutter and follows active sections on phone,
 *   while leaving it off allows tap-to-reveal pinning of marked passages on demand (dismissed by
 *   tapping the passage again, pressing Escape, or tapping the dismiss button).
 */
export const DEFAULT_MARGIN_NOTE_KINDS: readonly MarginNoteKind[] = [
  { id: 'summary', label: 'Summaries', barLabel: 'Summary', defaultOn: true, panel: 'follow' },
  { id: 'provenance', label: 'Provenance', barLabel: 'Origin', defaultOn: false, panel: 'tap' },
]

/** Configurable heading and threshold policy for section grouping and summarization. */
export interface DocumentSectionPolicy {
  /** Heading level (or list of heading levels, e.g. `2` or `[2, 3]`) that starts a new section. Defaults to `2`. */
  readonly headingLevel?: number | readonly number[]
  /** Section id assigned to blocks appearing before the first section heading. Defaults to `'lead'`. */
  readonly leadSectionId?: string
  /** Whether leading prose before the first section heading is eligible for summarization. Defaults to `true`. */
  readonly includeLead?: boolean
  /** Minimum prose word count required for a section to be summarized. Defaults to `40`. */
  readonly minWords?: number
  /** Hard word cap forwarded to `createPublishedSummaries`. Defaults to `25`. */
  readonly maxWords?: number
  /** Hard character cap forwarded to `createPublishedSummaries`. Defaults to `160`. */
  readonly maxCharacters?: number
  /** Optional sentence cap forwarded to `createPublishedSummaries`. */
  readonly sentences?: number
  /** Summary format forwarded to `createPublishedSummaries`. Defaults to `'tldr'`. */
  readonly format?: SummarizeInput['format']
  /** Optional steering focus hashed into both summary cache and content keys. */
  readonly focus?: string
}

/** Explicit transcript file declaration with optional root-directory containment. */
export interface DeclaredTranscriptsInput {
  /** Optional trusted root directory that `dir` must remain contained within after realpath resolution. */
  readonly rootDir?: string
  /** Directory containing the declared transcript files. */
  readonly dir: string
  /** Explicit relative transcript filenames declared by the document (never swept from disk). */
  readonly files: readonly string[]
  /** Optional transcript reader override (defaults to `@molecule/api-agent-transcript-autodetect`). */
  readonly reader?: AgentTranscriptReader
  /** Fail loudly on unrecognized transcript files (defaults to `true`). */
  readonly strict?: boolean
  /** Optional output filename mapper forwarded to `prepareTranscriptArtifacts`. */
  readonly outputName?: (file: { fileName: string; path: string }) => string
}

/**
 * Policy applied when one or more eligible sections resolve to `{ available: false }`:
 * - `'omit'` (default): keep `{ available: false }` in published JSON and omit unavailable items from reader-facing margin notes.
 * - `'throw-on-provider-error'`: allow keyless `'provider-missing'` and `'offline-cache-miss'` while throwing on provider/cap/metadata failures.
 * - `'throw'`: fail the build loudly if any eligible section is unavailable.
 */
export type SummaryFailurePolicy = 'omit' | 'throw' | 'throw-on-provider-error'

/** Configurable margin-notes kinds, alignment, and label presentation options. */
export interface MarginNotesPresentationOptions {
  /** Layout root id (defaults to `'margin-notes'`). */
  readonly id?: string
  /** Desktop vertical alignment mode (`'first-target'` default, or `'row'`). */
  readonly align?: 'row' | 'first-target'
  /** Dense collision resolution mode when `align === 'first-target'` (`'space-targets'` default, or `'stack'`). */
  readonly collision?: 'space-targets' | 'stack'
  /** Accessible description for marked passages (defaults to `DEFAULT_MARK_LABEL`). */
  readonly markLabel?: string
  /** Margin note kinds in switch order (defaults to `DEFAULT_MARGIN_NOTE_KINDS`). */
  readonly kinds?: readonly MarginNoteKind[]
  /** Kind id used for summary margin notes (defaults to `'summary'`). */
  readonly summaryKindId?: string
  /** Visible label shown above summary notes (defaults to `'TL;DR'`). */
  readonly summaryNoteLabel?: string
  /** Kind id used for provenance margin notes (defaults to `'provenance'`). */
  readonly provenanceKindId?: string
  /** Formats the visible label shown above AI provenance notes. */
  readonly formatProvenanceLabel?: (model: string) => string
}

export interface DocumentSection {
  readonly id: string
  readonly heading?: string
  readonly depth?: number
  readonly isLead: boolean
  readonly blocks: readonly MarkdownBlock[]
  readonly proseText: string
  readonly proseWords: number
}

export interface PrepareAnnotatedDocumentOptions {
  /** Raw Markdown body (required when `blocks` is omitted or when composite blocks need inner piece annotation). */
  readonly markdown?: string
  /** Pre-parsed Markdown blocks (for example `post.blocks` from `loadPosts`). */
  readonly blocks?: readonly MarkdownBlock[]
  /** Optional site `basePath` applied per call to Markdown links and images. */
  readonly basePath?: string
  /** Configurable heading level and summary threshold policy. */
  readonly sectionPolicy?: DocumentSectionPolicy
  /** In-memory normalized agent sessions for provenance attribution. */
  readonly sessions?: readonly AgentSession[]
  /** Explicitly declared transcript files loaded with realpath containment. */
  readonly transcripts?: DeclaredTranscriptsInput
  /** Shared summary cache instance (preferred across multi-post builds). */
  readonly cache?: SummaryCache
  /** File path used to open a `SummaryCache` when `cache` is omitted. */
  readonly cacheFilePath?: string
  /** Optional single summarizer provider override. */
  readonly summarizer?: AISummarizationProvider
  /** Ordered summarizer providers (pass `[]` in keyless builds so offline cache hits still resolve). */
  readonly summarizers?: readonly AISummarizationProvider[]
  /** Force cache-only offline summary lookup. */
  readonly offline?: boolean
  /** Maximum concurrent uncached summary calls. */
  readonly concurrency?: number
  /** Safe reusable prompt id/instruction recorded as summary provenance metadata. */
  readonly summaryPrompt?: string
  /** Require non-empty non-placeholder `model` and `prompt` on published summaries (defaults to `true`). */
  readonly requireSummaryMetadata?: boolean
  /** Persist cache after summarizing (defaults to `Boolean(cacheFilePath)` when `cache` is omitted). */
  readonly saveCache?: boolean
  /** Terminal failure policy when eligible sections return `{ available: false }` (defaults to `'omit'`). */
  readonly failurePolicy?: SummaryFailurePolicy
  /** Optional callback invoked for each unavailable summary item. */
  readonly onSummaryFailure?: (failure: PublishedSummaryFailure) => void
  /** Configurable margin-notes kinds, alignment, and label presentation options. */
  readonly presentation?: MarginNotesPresentationOptions
  /** Convenience shorthand for `sectionPolicy.minWords`. */
  readonly minSummaryWords?: number
  /** Convenience shorthand for `sectionPolicy.maxWords`. */
  readonly maxSummaryWords?: number
  /** Convenience shorthand for `sectionPolicy.maxCharacters`. */
  readonly maxSummaryCharacters?: number
  /** Convenience shorthand for `presentation.markLabel`. */
  readonly markLabel?: string
}

export type ProcessDocumentOptions = PrepareAnnotatedDocumentOptions

export interface PreparedAnnotatedDocument {
  readonly provenance: StrictPublishedProvenance
  readonly summaries: readonly PublishedSummary[]
  readonly transcriptArtifacts: readonly PublishedTranscriptArtifact[]
  readonly layout: RenderedMarginNotes
  readonly sections: readonly DocumentSection[]
  readonly assets: Readonly<Record<string, string>>
}

export type ProcessedDocument = PreparedAnnotatedDocument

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

function normalizeHeadingLevels(headingLevel?: number | readonly number[]): Set<number> {
  const raw = headingLevel ?? DEFAULT_SECTION_POLICY.headingLevel
  const list = Array.isArray(raw) ? raw : [raw]
  const levels = new Set<number>()
  for (const level of list) {
    if (Number.isInteger(level) && level >= 1 && level <= 6) {
      levels.add(level)
    }
  }
  return levels.size > 0 ? levels : new Set([2])
}

/**
 * Resolve explicitly declared transcript files with symlink-safe containment.
 * When `rootDir` is provided, verifies that `dir` itself stays inside `rootDir`
 * before delegating file reads and artifact preparation to
 * `@molecule/api-agent-transcript-autodetect`.
 */
export function resolveDeclaredTranscripts(input: DeclaredTranscriptsInput): {
  readonly sessions: readonly AgentSession[]
  readonly artifacts: readonly PublishedTranscriptArtifact[]
} {
  if (input.files.length === 0) {
    return { sessions: [], artifacts: [] }
  }
  const resolvedDir = resolve(input.dir)
  if (input.rootDir !== undefined) {
    const resolvedRoot = resolve(input.rootDir)
    if (!existsSync(resolvedRoot)) {
      throw new Error(`Transcript root directory does not exist: ${resolvedRoot}`)
    }
    if (!existsSync(resolvedDir)) {
      throw new Error(
        `Transcript directory does not exist: ${resolvedDir} (referenced by ${input.files.join(', ')})`,
      )
    }
    const rootReal = realpathSync(resolvedRoot)
    const dirReal = realpathSync(resolvedDir)
    const rootPrefix = rootReal.endsWith(sep) ? rootReal : `${rootReal}${sep}`
    if (dirReal !== rootReal && !dirReal.startsWith(rootPrefix)) {
      throw new Error(`Transcript directory "${input.dir}" escapes trusted root "${input.rootDir}"`)
    }
  }

  const loaded = readTranscriptFiles(resolvedDir, input.files, {
    reader: input.reader ?? autodetectTranscriptReader,
    strict: input.strict ?? true,
  })
  const artifacts = prepareTranscriptArtifacts(
    loaded,
    input.outputName ? { outputName: input.outputName } : undefined,
  )
  return {
    sessions: loaded.map((entry) => entry.session),
    artifacts,
  }
}

/**
 * Group parsed Markdown blocks into logical reading sections anchored by the
 * configured heading level(s), with an optional leading section before the
 * first matching heading.
 */
export function groupBlocksIntoSections(
  blocks: readonly MarkdownBlock[],
  policy?: Pick<DocumentSectionPolicy, 'headingLevel' | 'leadSectionId'>,
): DocumentSection[] {
  const headingLevels = normalizeHeadingLevels(policy?.headingLevel)
  const leadSectionId = policy?.leadSectionId ?? DEFAULT_SECTION_POLICY.leadSectionId
  const sections: Array<{
    id: string
    heading?: string
    depth?: number
    isLead: boolean
    blocks: MarkdownBlock[]
  }> = []
  let current: {
    id: string
    heading?: string
    depth?: number
    isLead: boolean
    blocks: MarkdownBlock[]
  } | null = null

  for (const block of blocks) {
    if (block.kind === 'heading' && block.depth !== undefined && headingLevels.has(block.depth)) {
      current = {
        id: block.id,
        heading: block.text,
        depth: block.depth,
        isLead: false,
        blocks: [block],
      }
      sections.push(current)
      continue
    }
    if (!current) {
      current = { id: leadSectionId, isLead: true, blocks: [] }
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
      ...(section.depth !== undefined ? { depth: section.depth } : {}),
      isLead: section.isLead,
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

function enforceSummaryFailurePolicy(
  items: readonly PublishedSummary[],
  policy: SummaryFailurePolicy,
): void {
  if (policy === 'omit') return
  const blocking = items.filter((row) => {
    if (row.available) return false
    if (
      policy === 'throw-on-provider-error' &&
      (row.reason === 'provider-missing' || row.reason === 'offline-cache-miss')
    ) {
      return false
    }
    return true
  })
  if (blocking.length === 0) return
  const detail = blocking
    .map((row) =>
      row.available ? '' : `${row.id} (${row.reason}${row.error ? `: ${row.error}` : ''})`,
    )
    .filter(Boolean)
    .join(', ')
  throw new Error(`Summary publication failed under policy "${policy}": ${detail}`)
}

/**
 * Compose M1 (cached strict summaries), M2 (strict text provenance over
 * explicitly declared transcripts), and M3 (render-time AST margin notes with
 * strict-CSP assets) for one static Markdown document.
 *
 * Accepts either pre-parsed `blocks` (such as `post.blocks` from `loadPosts`)
 * or raw `markdown`, along with configurable section thresholds, root-contained
 * transcripts, injected summarizers/cache/failure policy, and margin-notes
 * presentation options.
 */
export async function prepareAnnotatedDocument(
  options: PrepareAnnotatedDocumentOptions,
): Promise<PreparedAnnotatedDocument> {
  if (options.markdown === undefined && options.blocks === undefined) {
    throw new Error('prepareAnnotatedDocument requires markdown source or pre-parsed blocks')
  }
  ensureProvenanceBond()

  const trimmedBase = options.basePath?.trim()
  const mdCfg: MarkedConfig = trimmedBase && trimmedBase !== '/' ? { basePath: trimmedBase } : {}
  const sourceBlocks =
    options.blocks ?? parseMarkdownBlocks(options.markdown!, { gfm: true }, mdCfg).blocks
  const sectionPolicy = options.sectionPolicy
  const sections = groupBlocksIntoSections(sourceBlocks, sectionPolicy)

  // Flatten original annotatable pieces in document order for strict provenance attribution.
  const pieceEntries: Array<{ id: string; text: string }> = []
  for (const block of sourceBlocks) {
    for (const piece of block.pieces) {
      pieceEntries.push({ id: piece.id, text: piece.text })
    }
  }

  // Resolve explicitly declared transcripts with root containment (never sweeping disk).
  const resolvedTranscripts = options.transcripts
    ? resolveDeclaredTranscripts(options.transcripts)
    : {
        sessions: [] as readonly AgentSession[],
        artifacts: [] as readonly PublishedTranscriptArtifact[],
      }
  const allSessions: AgentSession[] = [...resolvedTranscripts.sessions, ...(options.sessions ?? [])]

  // M1: Cache-first strict summaries. Pass summarizers straight through (including [])
  // so offline cache hits still resolve; publish accepted row.summary unchanged.
  const minWords =
    sectionPolicy?.minWords ?? options.minSummaryWords ?? DEFAULT_SECTION_POLICY.minWords
  const maxWords =
    sectionPolicy?.maxWords ?? options.maxSummaryWords ?? DEFAULT_SECTION_POLICY.maxWords
  const maxCharacters =
    sectionPolicy?.maxCharacters ??
    options.maxSummaryCharacters ??
    DEFAULT_SECTION_POLICY.maxCharacters
  const format = sectionPolicy?.format ?? DEFAULT_SECTION_POLICY.format
  const includeLead = sectionPolicy?.includeLead ?? DEFAULT_SECTION_POLICY.includeLead

  const summaryCandidates = sections
    .filter((section) => (includeLead || !section.isLead) && section.proseWords >= minWords)
    .map((section) => ({
      id: section.id,
      input: {
        text: section.proseText,
        format,
        maxWords,
        maxCharacters,
        ...(sectionPolicy?.sentences !== undefined ? { sentences: sectionPolicy.sentences } : {}),
        ...(sectionPolicy?.focus !== undefined ? { focus: sectionPolicy.focus } : {}),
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
          ...(options.summarizer !== undefined ? { summarizer: options.summarizer } : {}),
          summarizers,
          ...(options.offline !== undefined ? { offline: options.offline } : {}),
          ...(options.concurrency !== undefined ? { concurrency: options.concurrency } : {}),
          prompt: summaryPrompt,
          requireMetadata: options.requireSummaryMetadata ?? true,
          saveCache: options.saveCache ?? Boolean(options.cacheFilePath && !options.cache),
          ...(options.onSummaryFailure ? { onFailure: options.onSummaryFailure } : {}),
        })
      : {
          items: [] as readonly PublishedSummary[],
          byId: {},
          stats: { total: 0, available: 0, unavailable: 0, cached: 0 },
        }

  enforceSummaryFailurePolicy(summaryBundle.items, options.failurePolicy ?? 'omit')

  // M2: Strict public provenance isolating original spans and models from auxiliary summaries.
  // Never mutate span origins without recomputing totals, and never substitute unrelated models.
  const auxiliary: AuxiliaryProvenanceInput[] = summaryBundle.items.map(
    summaryToAuxiliaryProvenance,
  )
  const provenance = createPublishedProvenance({
    paragraphs: pieceEntries.map((entry) => entry.text),
    sessions: allSessions,
    auxiliary,
    mode: 'strict',
  })

  // Presentation options (all configurable, zero locked defaults).
  const presentation = options.presentation
  const markLabel = presentation?.markLabel ?? options.markLabel ?? DEFAULT_MARK_LABEL
  const summaryKindId = presentation?.summaryKindId ?? 'summary'
  const summaryNoteLabel = presentation?.summaryNoteLabel ?? 'TL;DR'
  const provenanceKindId = presentation?.provenanceKindId ?? 'provenance'
  const formatProvenanceLabel =
    presentation?.formatProvenanceLabel ?? ((model: string) => `Prompt (${model})`)
  const kinds = presentation?.kinds ?? DEFAULT_MARGIN_NOTE_KINDS

  // Build reader-facing margin notes: publish accepted row.summary unchanged and
  // filter unavailable ({ available: false }) summaries out of margin notes while
  // keeping them in summaries JSON and provenance.auxiliary.
  const notes: MarginNote[] = []
  const summaryNoteBySection = new Map<string, string>()
  for (const row of summaryBundle.items) {
    if (!row.available) continue
    const noteId = `sum-${row.id}`
    summaryNoteBySection.set(row.id, noteId)
    notes.push({
      id: noteId,
      kind: summaryKindId,
      label: summaryNoteLabel,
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
      kind: provenanceKindId,
      label: formatProvenanceLabel(span.model),
      html: `<p>${escapeHtml(span.prompt)}</p>`,
      groupKey: `prompt:${span.model}:${span.prompt}`,
    })
  }

  // M3: Attach inner piece attributes during Markdown AST rendering (zero indexOf or regex surgery).
  const needsCompositeAnnotation = sourceBlocks.some(
    (block) => block.pieces.length > 1 && block.pieces.some((p) => promptNoteByPiece.has(p.id)),
  )
  let renderBlocks: readonly MarkdownBlock[] = sourceBlocks
  if (promptNoteByPiece.size > 0 && options.markdown !== undefined) {
    renderBlocks = parseMarkdownBlocks(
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
    ).blocks
  } else if (needsCompositeAnnotation) {
    throw new Error(
      'prepareAnnotatedDocument requires markdown source to attach inner piece attributes to multi-piece composite blocks without HTML surgery',
    )
  }

  const leadSectionId = sectionPolicy?.leadSectionId ?? DEFAULT_SECTION_POLICY.leadSectionId
  const sectionByBlockId = new Map<string, string>()
  for (const section of sections) {
    for (const block of section.blocks) {
      sectionByBlockId.set(block.id, section.id)
    }
  }

  const marginBlocks: MarginNotesBlock[] = renderBlocks.map((block) => {
    const sectionId = sectionByBlockId.get(block.id) ?? leadSectionId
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

  const layout = renderMarginNotes({
    ...(presentation?.id !== undefined ? { id: presentation.id } : {}),
    align: presentation?.align ?? 'first-target',
    ...(presentation?.collision !== undefined ? { collision: presentation.collision } : {}),
    blocks: marginBlocks,
    notes,
    kinds: [...kinds],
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
    transcriptArtifacts: resolvedTranscripts.artifacts,
    layout,
    sections,
    assets,
  }
}

/** Backwards-compatible alias for {@link prepareAnnotatedDocument}. */
export const processAnnotatedDocument = prepareAnnotatedDocument
