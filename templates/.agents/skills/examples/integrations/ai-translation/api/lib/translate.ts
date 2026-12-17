import { createHash } from 'node:crypto'

import {
  requireProvider,
  type SupportedLanguage,
  type TranslateParams,
} from '@molecule/api-ai-translation'
import { getLogger } from '@molecule/api-bond'
import { create, findMany } from '@molecule/api-database'

const logger = getLogger()

/** The core documents at most 50 texts per `translate()` request; stay under it for every provider. */
const BATCH_SIZE = 50
/** Language lists change rarely; refetch hourly instead of on every page load. */
const LANGUAGE_CACHE_MS = 60 * 60 * 1000

export type Formality = NonNullable<TranslateParams['formality']>

/** The languages the bonded provider accepts, each list in the provider's own codes. */
export interface LanguageLists {
  source: SupportedLanguage[]
  target: SupportedLanguage[]
}

let languageCache: { loadedAt: number; lists: Promise<LanguageLists> } | null = null

/**
 * The provider's source and target language lists, cached for an hour. Pickers are built from
 * these, never from a hand-written list: codes are provider-flavored (DeepL targets `EN-US` /
 * `EN-GB` and `PT-BR` / `PT-PT`, sources plain `EN`), and a guessed code fails at request time.
 *
 * @returns The cached lists.
 */
export function getLanguages(): Promise<LanguageLists> {
  if (!languageCache || Date.now() - languageCache.loadedAt > LANGUAGE_CACHE_MS) {
    const provider = requireProvider()
    const lists = Promise.all([
      provider.getSupportedLanguages('source'),
      provider.getSupportedLanguages('target'),
    ]).then(([source, target]) => ({ source, target }))
    languageCache = { loadedAt: Date.now(), lists }
    // A failed fetch (bad key, outage) must not stay cached for an hour.
    lists.catch(() => {
      if (languageCache?.lists === lists) languageCache = null
    })
  }
  return languageCache.lists
}

/**
 * Match a requested code (an app locale such as `en`, `pt-BR`, or a provider code) to one the
 * provider supports: an exact match first, then the bare language (`EN-US` → source `EN`), then
 * its first regional variant (`en` → target `EN-GB` or `EN-US`, in the provider's order).
 *
 * @param code - The requested language code.
 * @param languages - One of the provider's lists.
 * @returns The supported language, or `null` when the provider has none for it.
 */
export function resolveLanguage(
  code: string,
  languages: readonly SupportedLanguage[],
): SupportedLanguage | null {
  const wanted = code.trim().replace('_', '-').toUpperCase()
  const base = wanted.split('-')[0]
  const byCode = (value: string) => languages.find((l) => l.language.toUpperCase() === value)
  return (
    byCode(wanted) ??
    byCode(base) ??
    languages.find((l) => l.language.toUpperCase().startsWith(`${base}-`)) ??
    null
  )
}

/** One paragraph of the input, with the whitespace around it kept out of the translator's reach. */
interface Segment {
  lead: string
  core: string
  trail: string
  /** The blank-line separator that followed this paragraph in the source ('' for the last). */
  separator: string
}

/**
 * Split a document on blank lines, keeping every separator, so the translation reassembles with
 * the source's exact paragraph layout. Each paragraph is translated as one text: sentences inside
 * it keep their context, and a long document becomes a batch instead of one oversized request.
 *
 * @param text - The document.
 * @returns Its paragraphs.
 */
function splitParagraphs(text: string): Segment[] {
  const segments: Segment[] = []
  const separator = /\n[ \t]*\n\s*/g
  let start = 0
  for (const match of text.matchAll(separator)) {
    const at = match.index ?? 0
    segments.push(toSegment(text.slice(start, at), match[0]))
    start = at + match[0].length
  }
  segments.push(toSegment(text.slice(start), ''))
  return segments
}

function toSegment(part: string, separator: string): Segment {
  const [, lead = '', core = '', trail = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(part) ?? []
  return { lead, core, trail, separator }
}

/** One row of the `content_translations` cache table (see the README migration). */
interface CacheRow {
  source_hash: string
  translated_text: string
  detected_source_lang: string | null
}

/**
 * The cache key of one paragraph under one set of options. Hashing keeps the key short and means
 * a cache hit is only possible for a caller who already has the identical source text.
 */
function cacheKey(core: string, options: TranslateDocumentInput): string {
  return createHash('sha256')
    .update(
      [options.targetLang, options.sourceLang ?? '', options.formality ?? '', core].join('\0'),
    )
    .digest('hex')
}

async function readCache(keys: string[]): Promise<Map<string, CacheRow>> {
  if (keys.length === 0) return new Map()
  const rows = await findMany<CacheRow>('content_translations', {
    where: [{ field: 'source_hash', operator: 'in', value: keys }],
    limit: keys.length,
  })
  return new Map(rows.map((row) => [row.source_hash, row]))
}

async function writeCache(entries: CacheRow[]): Promise<void> {
  await Promise.all(
    entries.map((entry) =>
      create('content_translations', { ...entry, created_at: new Date().toISOString() }).catch(
        // Two requests translating the same paragraph race on the unique key; either row is right.
        (error: unknown) => logger.debug('translate: cache write skipped', { error }),
      ),
    ),
  )
}

/** What to translate. Language codes must already be resolved against the provider's lists. */
export interface TranslateDocumentInput {
  text: string
  targetLang: string
  sourceLang?: string
  formality?: Formality
}

/** The translated document. */
export interface TranslateDocumentResult {
  text: string
  /** The provider's detected (or the given) source language code, when any paragraph was sent. */
  detectedSourceLang: string | null
  /** Characters sent to the provider (billed). Cached paragraphs cost nothing. */
  billedCharacters: number
  /** Paragraphs served from the cache. */
  cachedParagraphs: number
}

/** Hooks the caller uses to meter the provider call. */
export interface MeterHooks {
  /** Reserve quota for `characters`; return false to stop before anything is sent. */
  charge(characters: number): Promise<boolean>
  /** Give the quota back when the provider call fails. */
  refund(characters: number): Promise<void>
}

/**
 * Translate a plain-text document through the bonded provider, paragraph by paragraph, reusing
 * cached paragraphs so the same post shown to many readers is translated (and billed) once.
 *
 * @param input - The text and resolved language codes.
 * @param meter - Quota hooks, called with the characters that will actually be sent.
 * @returns The translation, or `'rate-limited'` when `charge` refused.
 * @throws The provider's error (it carries the HTTP `status`, e.g. DeepL 456 = quota exhausted).
 */
export async function translateDocument(
  input: TranslateDocumentInput,
  meter: MeterHooks,
): Promise<TranslateDocumentResult | 'rate-limited'> {
  const segments = splitParagraphs(input.text)
  const keyOf = new Map<string, string>()
  for (const { core } of segments) {
    if (core && !keyOf.has(core)) keyOf.set(core, cacheKey(core, input))
  }

  const cached = await readCache([...keyOf.values()])
  const missing = [...keyOf.keys()].filter((core) => !cached.has(keyOf.get(core) ?? ''))
  const billedCharacters = missing.reduce((sum, core) => sum + core.length, 0)

  const translated = new Map<string, CacheRow>()
  if (missing.length > 0) {
    if (!(await meter.charge(billedCharacters))) return 'rate-limited'
    try {
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        const batch = missing.slice(i, i + BATCH_SIZE)
        const { translations } = await requireProvider().translate({
          text: batch,
          targetLang: input.targetLang,
          ...(input.sourceLang ? { sourceLang: input.sourceLang } : {}),
          ...(input.formality ? { formality: input.formality } : {}),
        })
        if (translations.length !== batch.length) {
          throw new Error(`Expected ${batch.length} translations, got ${translations.length}`)
        }
        batch.forEach((core, index) => {
          translated.set(core, {
            source_hash: keyOf.get(core) ?? '',
            translated_text: translations[index].text,
            detected_source_lang: translations[index].detectedSourceLang || null,
          })
        })
      }
    } catch (error) {
      await meter.refund(billedCharacters)
      throw error
    }
    await writeCache([...translated.values()])
  }

  let text = ''
  let detectedSourceLang: string | null = null
  for (const { lead, core, trail, separator } of segments) {
    const row = core ? (translated.get(core) ?? cached.get(keyOf.get(core) ?? '')) : undefined
    if (!detectedSourceLang && row?.detected_source_lang) {
      detectedSourceLang = row.detected_source_lang
    }
    text += lead + (row ? row.translated_text : core) + trail + separator
  }

  return {
    text,
    detectedSourceLang: detectedSourceLang ?? input.sourceLang ?? null,
    billedCharacters,
    cachedParagraphs: keyOf.size - missing.length,
  }
}
