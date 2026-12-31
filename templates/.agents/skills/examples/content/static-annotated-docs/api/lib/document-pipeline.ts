/**
 * Thin project entry point over `@molecule/api-static-site/annotated`.
 *
 * All section grouping, cache-first strict summaries, chronology-preserving
 * strict provenance, declared transcript containment, and render-time AST
 * margin notes live in `@molecule/api-static-site/annotated`.
 */
export {
  createFixtureSummarizer,
  createMemorySummaryCache,
  type DeclaredTranscriptsInput,
  DEFAULT_MARGIN_NOTE_KINDS,
  DEFAULT_MARK_LABEL,
  DEFAULT_SECTION_POLICY,
  DEFAULT_SUMMARY_PROMPT,
  type DocumentSection,
  type DocumentSectionPolicy,
  type FixtureSummarizer,
  groupBlocksIntoSections,
  type MarginNotesPresentationOptions,
  prepareAnnotatedDocument,
  type PrepareAnnotatedDocumentOptions,
  type PreparedAnnotatedDocument,
  processAnnotatedDocument,
  resolveDeclaredTranscripts,
  type SummaryFailurePolicy,
  summaryToAuxiliaryProvenance,
} from '@molecule/api-static-site/annotated'
