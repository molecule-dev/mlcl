/**
 * The TL;DR beside each section of a post, written at build time.
 *
 * A static site has no server to summarize on request, so the summaries are
 * generated once, when the site is built, and shipped in the page — the switch
 * under a post's title only shows and hides them. Each one is a single sentence
 * (at most 25 words) written from that section's own text, so a summary can
 * only tell a reader what the section already says.
 *
 * How it works: the AI chat bond is the project's DeepSeek key
 * (`DEEPSEEK_API_KEY`, server-side only — this runs in the build, never in the
 * browser), and `@molecule/api-ai-summarization-llm` composes it into a
 * summarizer that enforces the word cap in code rather than trusting the model
 * to obey it. `summarizeCached` keeps every answer in `.cache/summaries.json`,
 * keyed by the section's content, so a rebuild only pays for sections that
 * actually changed.
 *
 * Nothing here may break a build. A missing key, a rate limit or a provider
 * outage means the site is built without summaries — the posts still render and
 * every page still works, because a reader who cannot see a summary is better
 * off than a site that failed to build. The reason is logged.
 */
import { join } from 'node:path'

import { provider as deepseek } from '@molecule/api-ai-deepseek'
import { setProvider as setSummarizer } from '@molecule/api-ai-summarization'
import {
  countWords,
  createFileSummaryCache,
  provider as summarizer,
  summarizeCached,
  type SummaryCache,
} from '@molecule/api-ai-summarization-llm'
import { bond } from '@molecule/api-bond'

/**
 * Sections with fewer PROSE words than this are not worth a summary — the
 * paragraph is one already. Prose only: fenced code is not counted, so a
 * cheatsheet section of one sentence and five commands is short.
 *
 * The build applies this to EVERY summary, generated or passed in by hand
 * (`worthSummary`, used by src/build.ts): a short section shows no TL;DR,
 * however its summary was written.
 */
export const MIN_WORDS = 80

/**
 * A section's prose words: fenced code blocks removed, inline code kept as
 * words, markdown markers (#, >, *, _, |, -) not counted.
 *
 * @param text - The section's markdown.
 * @returns The number of prose words.
 */
export function proseWords(text: string): number {
  return countWords(
    text
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`\n]*)`/g, '$1')
      .replace(/[#>*_|-]/g, ' '),
  )
}

/**
 * Whether a section is long enough to carry a TL;DR (`MIN_WORDS` prose words).
 *
 * @param text - The section's markdown.
 * @returns True when the section gets a summary.
 */
export function worthSummary(text: string): boolean {
  return proseWords(text) >= MIN_WORDS
}

/**
 * The model that writes the summaries. A TL;DR of a paragraph needs no frontier
 * model, and a build summarizes every long section of every post, so the
 * cheapest capable one: DeepSeek V4.1 Flash.
 */
const MODEL = 'deepseek-flash'

/** The hard cap on a summary, in words: one complete sentence. */
const MAX_WORDS = 25

/** Where summaries are cached between builds, relative to the app root. */
const CACHE_FILE = join('.cache', 'summaries.json')

/** Optional cache and retry controls for {@link sectionSummaries}. */
export interface SectionSummariesOptions {
  /** Shared persistent cache opened once per build (avoids parallel save races across posts). */
  cache?: SummaryCache
  /** Persist fresh cache writes before returning (defaults to true when opening a local cache). */
  saveCache?: boolean
  /** Retry delay in milliseconds after a transient section failure (defaults to 1500). */
  retryDelayMs?: number
}

/**
 * Opens the persistent summary cache under `<root>/.cache/summaries.json`.
 *
 * Call once per build and pass the returned cache into parallel
 * {@link sectionSummaries} calls so every post shares one cache lifecycle.
 *
 * @param root - The app root directory.
 * @returns Persistent file-backed {@link SummaryCache}.
 */
export function openSummaryCache(root: string): SummaryCache {
  return createFileSummaryCache(join(root, CACHE_FILE))
}

let ready = false

/**
 * Bond the AI summarizer: the `ai` chat bond first, then the summarizer that
 * composes it. Bonded once per process, on the first cache miss with credentials.
 */
function bondSummarizer(): void {
  if (ready) return
  bond('ai', 'deepseek', deepseek)
  setSummarizer(summarizer)
  ready = true
}

/**
 * One sentence about each section of a post, keyed by the section's first block
 * index (`sectionStarts()` in src/post-notes.ts).
 *
 * Sections below `MIN_WORDS` are skipped. Persistent cache lookup runs first
 * independently of credentials so warm keyless rebuilds recover cached
 * summaries without dialing out. Providers are initialized only when
 * credentials exist and at least one eligible section misses the cache.
 * A summary that runs past the cap comes back with `withinCap: false` and is
 * not stored, so the next online build tries it again.
 *
 * @param root - The app root (where `.cache/summaries.json` lives).
 * @param slug - The post's slug, for the log lines.
 * @param sections - Each section: the index of its first block, and its text.
 * @param options - Optional shared cache, save control, and retry delay.
 * @returns The summaries recovered from cache and/or generated online.
 */
export async function sectionSummaries(
  root: string,
  slug: string,
  sections: Array<{ index: number; text: string }>,
  options?: SectionSummariesOptions,
): Promise<Record<number, string>> {
  const wanted = sections.filter((section) => worthSummary(section.text))
  if (wanted.length === 0) return {}

  const ownsCache = options?.cache === undefined
  const shouldSaveCache = options?.saveCache ?? ownsCache
  const retryDelayMs = options?.retryDelayMs ?? 1500

  let cache: SummaryCache
  try {
    cache = options?.cache ?? openSummaryCache(root)
  } catch (error) {
    // A build without summaries is a working site; a build that fails is not.
    console.warn(`[summaries] ${slug}: no section summaries this build: ${message(error)}`)
    return {}
  }

  // Always check persistent cache first independently of credentials so warm
  // keyless and mixed-cache rebuilds reuse cached summaries with zero provider calls.
  const summaries: Record<number, string> = {}
  const uncached: Array<{ index: number; text: string }> = []
  for (const section of wanted) {
    try {
      const hit = await summarizeCached(
        { text: section.text, format: 'tldr', maxWords: MAX_WORDS, model: MODEL },
        { cache, offline: true, strictCap: true },
      )
      if (hit.cached && hit.withinCap !== false && hit.summary) {
        summaries[section.index] = hit.summary
        continue
      }
    } catch (error) {
      console.warn(
        `[summaries] ${slug}: offline cache lookup failed at block ${section.index}: ${message(error)}`,
      )
    }
    uncached.push(section)
  }

  if (uncached.length === 0) return summaries

  // No key, no model: keep every warm cache hit and leave only uncached misses empty.
  if (!process.env.DEEPSEEK_API_KEY?.trim()) return summaries

  try {
    bondSummarizer()
  } catch (error) {
    console.warn(`[summaries] ${slug}: could not initialize summarizer: ${message(error)}`)
    return summaries
  }

  // Each uncached section on its own, with one retry: one failed call (a rate
  // limit, a timeout) costs only that section, the cache keeps every answer
  // that came back, and the build reports how many are missing.
  const missed: number[] = []
  let wroteFresh = false
  for (const section of uncached) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await summarizeCached(
          { text: section.text, format: 'tldr', maxWords: MAX_WORDS, model: MODEL },
          { cache, strictCap: true },
        )
        // Over the cap or unfinished: leave the section without one so the
        // next online build asks again instead of publishing a clipped sentence.
        if (result.withinCap !== false && result.summary) {
          summaries[section.index] = result.summary
          if (!result.cached) wroteFresh = true
        }
        break
      } catch (error) {
        if (attempt === 1) {
          missed.push(section.index)
          console.warn(
            `[summaries] ${slug}: section at block ${section.index} has no summary this build: ${message(error)}`,
          )
        } else if (retryDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, retryDelayMs))
        }
      }
    }
  }
  if (shouldSaveCache && wroteFresh) {
    try {
      cache.save()
    } catch (error) {
      console.warn(`[summaries] ${slug}: could not save summary cache: ${message(error)}`)
    }
  }
  if (missed.length > 0) {
    console.warn(
      `[summaries] ${slug}: ${missed.length} of ${wanted.length} long sections have NO summary: rebuild before deploying (answers that came back are cached, so a rebuild only asks for these).`,
    )
  }
  return summaries
}

/** An error's message, for a log line. */
function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
