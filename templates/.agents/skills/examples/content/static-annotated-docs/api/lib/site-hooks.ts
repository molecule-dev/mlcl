import { existsSync, realpathSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

import type { PublishedTranscriptArtifact } from '@molecule/api-agent-transcript-autodetect'
import type { AISummarizationProvider } from '@molecule/api-ai-summarization'
import {
  createFileSummaryCache,
  type PublishedSummaryFailure,
} from '@molecule/api-ai-summarization-llm'
import {
  type BuildSiteHooks,
  defineSiteHooks,
  type SiteConfig,
  type StaticSitePost,
  withBase,
} from '@molecule/api-static-site'
import { escapeHtml, marginNotesCss, marginNotesScript } from '@molecule/app-margin-notes-html'
import type { MarkdownBlock } from '@molecule/app-markdown-marked'

import {
  type DocumentSectionPolicy,
  type MarginNotesPresentationOptions,
  prepareAnnotatedDocument,
  type PreparedAnnotatedDocument,
  type SummaryFailurePolicy,
} from './document-pipeline.js'

/**
 * Post shape returned by `loadPosts` (`src/content.ts`), extended with the
 * optional build-time `annotated` payload attached inside `siteHooks.enrichPosts`.
 * Keep `loadPosts` purely responsible for reading and validating Markdown.
 */
export interface AnnotatablePost extends StaticSitePost {
  body: string
  blocks: MarkdownBlock[]
  sourcePath?: string
  frontMatter?: Record<string, unknown>
  annotated?: PreparedAnnotatedDocument
}

export interface AnnotatedSiteHooksOptions<TPost extends AnnotatablePost = AnnotatablePost> {
  /** Summary cache JSON path (defaults to `<site.rootDir>/.cache/summaries.json`). */
  readonly cacheFilePath?: string | ((site: SiteConfig) => string)
  /** Directory containing declared transcript files (defaults to `<site.rootDir>/transcripts`). */
  readonly transcriptsDir?: string | ((site: SiteConfig) => string)
  /** Extract explicitly declared transcript filenames from a post (defaults to `post.frontMatter?.transcripts`). */
  readonly getDeclaredTranscripts?: (post: TPost) => readonly string[]
  /** Ordered summarizers (pass `[]` in keyless builds so offline cache hits still resolve). */
  readonly summarizers?:
    readonly AISummarizationProvider[] | ((site: SiteConfig) => readonly AISummarizationProvider[])
  /** Configurable heading level and word/character thresholds. */
  readonly sectionPolicy?: DocumentSectionPolicy
  /** Safe reusable prompt id or instruction recorded as summary provenance metadata. */
  readonly summaryPrompt?: string
  /** Require non-empty non-placeholder `model` and `prompt` on published summaries (defaults to `true`). */
  readonly requireSummaryMetadata?: boolean
  /** Terminal failure policy for unavailable section summaries (defaults to `'omit'`). */
  readonly failurePolicy?: SummaryFailurePolicy
  /** Optional callback invoked for each unavailable summary item. */
  readonly onSummaryFailure?: (post: TPost, failure: PublishedSummaryFailure) => void
  /** Configurable margin-notes kinds, alignment, and labels. */
  readonly presentation?: MarginNotesPresentationOptions
  /** Persist summary cache once after enriching all posts (defaults to `true` when summarizers are non-empty). */
  readonly saveCache?: boolean
}

function defaultDeclaredTranscripts(post: AnnotatablePost): readonly string[] {
  const raw = post.frontMatter?.transcripts
  if (raw === undefined || raw === null) return []
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    return trimmed ? [trimmed] : []
  }
  if (!Array.isArray(raw)) {
    throw new Error(
      `Invalid "transcripts" front matter on post "${post.slug}": expected string or string[]`,
    )
  }
  return raw.map((entry, idx) => {
    if (typeof entry !== 'string' || !entry.trim()) {
      throw new Error(
        `Invalid "transcripts[${idx}]" front matter on post "${post.slug}": expected non-empty string`,
      )
    }
    return entry.trim()
  })
}

/**
 * Verify that `transcriptsDir` stays strictly inside `rootDir` after symlink resolution
 * before resolving individual declared transcript files within `transcriptsDir`.
 */
function assertTranscriptsDirInsideRoot(transcriptsDir: string, rootDir: string): void {
  const resolvedRoot = resolve(rootDir)
  const resolvedDir = resolve(transcriptsDir)
  if (!existsSync(resolvedRoot)) {
    throw new Error(`Site root directory does not exist: ${resolvedRoot}`)
  }
  if (!existsSync(resolvedDir)) {
    throw new Error(`Transcript directory does not exist: ${resolvedDir}`)
  }
  const rootReal = realpathSync(resolvedRoot)
  const dirReal = realpathSync(resolvedDir)
  const rootPrefix = rootReal.endsWith(sep) ? rootReal : `${rootReal}${sep}`
  if (dirReal !== rootReal && !dirReal.startsWith(rootPrefix)) {
    throw new Error(`Transcript directory "${transcriptsDir}" escapes site root "${rootDir}"`)
  }
}

/**
 * Builds strict-CSP asset tags for `renderLayout`'s `headStyles` (before
 * `site.css` on every reading page) and `bodyEndExtra` (deferred script only
 * when `hasNotes` is true).
 */
export function createAnnotatedAssetTags(
  site: Pick<SiteConfig, 'basePath'>,
  hasNotes: boolean,
): { readonly headStyles: string; readonly bodyEndExtra: string } {
  const cssHref = escapeHtml(withBase('margin-notes.css', site.basePath))
  const jsHref = escapeHtml(withBase('margin-notes.js', site.basePath))
  return {
    headStyles: `<link rel="stylesheet" href="${cssHref}" />`,
    bodyEndExtra: hasNotes ? `<script src="${jsHref}" defer></script>` : '',
  }
}

/**
 * Render safe HTML links to published transcript artifacts under a post directory.
 * Encodes each output filename segment with `encodeURIComponent(artifact.outputName)`
 * first, then escapes the full URL and label with `escapeHtml(...)`.
 */
export function renderTranscriptLinks(
  site: Pick<SiteConfig, 'basePath'>,
  postPath: string,
  artifacts: readonly Pick<PublishedTranscriptArtifact, 'outputName'>[],
): string {
  if (artifacts.length === 0) return ''
  const postDir = postPath.replace(/^\/+|\/+$/g, '')
  const prefix = postDir ? `${postDir}/` : ''
  const items = artifacts.map((artifact) => {
    const encodedSegment = encodeURIComponent(artifact.outputName)
    const href = escapeHtml(withBase(`${prefix}transcripts/${encodedSegment}`, site.basePath))
    const label = escapeHtml(artifact.outputName)
    return `<li><a href="${href}">${label}</a></li>`
  })
  return `<ul>${items.join('')}</ul>`
}

/**
 * Composes `prepareAnnotatedDocument` inside `siteHooks.enrichPosts`,
 * `siteHooks.extraFiles`, and `siteHooks.watchDirs` while leaving `loadPosts`
 * (`src/content.ts`) strictly focused on reading and validating Markdown.
 */
export function createAnnotatedSiteHooks<TPost extends AnnotatablePost = AnnotatablePost>(
  options: AnnotatedSiteHooksOptions<TPost> = {},
): BuildSiteHooks<TPost> {
  const resolveCachePath = (site: SiteConfig): string =>
    typeof options.cacheFilePath === 'function'
      ? options.cacheFilePath(site)
      : (options.cacheFilePath ?? join(site.rootDir, '.cache', 'summaries.json'))

  const resolveTranscriptsDir = (site: SiteConfig): string =>
    typeof options.transcriptsDir === 'function'
      ? options.transcriptsDir(site)
      : (options.transcriptsDir ?? join(site.rootDir, 'transcripts'))

  const getDeclaredTranscripts = options.getDeclaredTranscripts ?? defaultDeclaredTranscripts

  return defineSiteHooks<TPost>({
    enrichPosts: async (posts, site) => {
      const cache = createFileSummaryCache(resolveCachePath(site))
      const transcriptsDir = resolveTranscriptsDir(site)
      const summarizers =
        typeof options.summarizers === 'function'
          ? options.summarizers(site)
          : (options.summarizers ?? [])
      const shouldSave = options.saveCache ?? summarizers.length > 0

      const enriched: TPost[] = []
      let validatedTranscriptsDir = false
      for (const post of posts) {
        const declaredFiles = getDeclaredTranscripts(post)
        if (declaredFiles.length > 0 && !validatedTranscriptsDir) {
          assertTranscriptsDirInsideRoot(transcriptsDir, site.rootDir)
          validatedTranscriptsDir = true
        }
        const prepared = await prepareAnnotatedDocument({
          markdown: post.body,
          blocks: post.blocks,
          basePath: site.basePath,
          sectionPolicy: options.sectionPolicy,
          transcripts: {
            rootDir: transcriptsDir,
            dir: transcriptsDir,
            files: declaredFiles,
          },
          cache,
          summarizers,
          saveCache: false,
          ...(options.summaryPrompt !== undefined ? { summaryPrompt: options.summaryPrompt } : {}),
          ...(options.requireSummaryMetadata !== undefined
            ? { requireSummaryMetadata: options.requireSummaryMetadata }
            : {}),
          ...(options.failurePolicy !== undefined ? { failurePolicy: options.failurePolicy } : {}),
          ...(options.onSummaryFailure
            ? { onSummaryFailure: (failure) => options.onSummaryFailure!(post, failure) }
            : {}),
          ...(options.presentation !== undefined ? { presentation: options.presentation } : {}),
        })
        enriched.push({
          ...post,
          html: prepared.layout.html,
          annotated: prepared,
        })
      }

      if (shouldSave) {
        cache.save()
      }
      return enriched
    },

    extraFiles: ({ posts, routes }) => {
      const files: Record<string, string> = {
        'margin-notes.css': marginNotesCss,
      }
      let anyNotes = false

      for (const post of posts) {
        const annotated = post.annotated
        if (!annotated) continue
        if (annotated.layout.hasNotes) anyNotes = true
        const postDir = routes.postPath(post.slug).replace(/^\/+|\/+$/g, '')
        const prefix = postDir ? `${postDir}/` : ''
        files[`${prefix}provenance.json`] = `${JSON.stringify(annotated.provenance, null, 2)}\n`
        files[`${prefix}summaries.json`] = `${JSON.stringify(annotated.summaries, null, 2)}\n`
        for (const artifact of annotated.transcriptArtifacts) {
          files[`${prefix}transcripts/${artifact.outputName}`] = artifact.text
        }
      }

      if (anyNotes) {
        files['margin-notes.js'] = marginNotesScript
      }
      return files
    },

    watchDirs: (site) => [resolveTranscriptsDir(site)],
  })
}
