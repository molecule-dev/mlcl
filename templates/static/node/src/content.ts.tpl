import { readFile } from 'node:fs/promises'

import {
  type ContentRecord,
  readContentDirectory,
  setProvider as setContent,
} from '@molecule/api-content'
import { provider as markdownContent } from '@molecule/api-content-markdown'
import type { AnnotatablePost } from '@molecule/api-static-site/annotated'
import { setProvider as setMarkdown, type TocEntry } from '@molecule/app-markdown'
import {
  type MarkdownBlock,
  type MarkedConfig,
  parseMarkdownBlocks,
  provider as marked,
} from '@molecule/app-markdown-marked'

export { collectTags, paginate } from '@molecule/api-static-site'

/**
 * Project-specific fields attached to {@link Post} during `siteHooks.enrichPosts`.
 * Add typed optional fields here (or augment via `declare module './content.js'`) instead of
 * using an untyped index signature.
 */
export interface PostExtensions {
  annotated?: AnnotatablePost['annotated']
}

export interface Post extends AnnotatablePost, PostExtensions {
  slug: string
  title: string
  date: string
  description: string
  tags: string[]
  body: string
  html: string
  toc: TocEntry[]
  blocks: MarkdownBlock[]
  readingMinutes: number
  sourcePath: string
  rawMarkdown: string
  frontMatter: Record<string, unknown>
}

export interface LoadPostsOptions {
  basePath?: string
  /** Include `draft: true` posts when loading content directly (defaults to `false`). */
  includeDrafts?: boolean
  strict?: boolean
  requiredFields?: readonly string[]
  requireDescription?: boolean
  requireTags?: boolean
  requireBody?: boolean
}

export const CONTENT_DEFAULTS: Omit<LoadPostsOptions, 'basePath'> = {}

const SLUG_RE = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i
const RESERVED_SLUGS = new Set([
  'about',
  'tags',
  'page',
  'posts',
  '404',
  'index',
  'rss',
  'atom',
  'sitemap',
])

let contentBondsReady = false

function buildMarkedConfig(basePath?: string): MarkedConfig {
  const trimmed = basePath?.trim()
  return trimmed && trimmed !== '/' ? { basePath: trimmed } : {}
}

export function initContentBonds(): void {
  if (!contentBondsReady) {
    setContent(markdownContent)
    setMarkdown(marked)
    contentBondsReady = true
  }
}

interface PostValidationOptions {
  basePath?: string
  requireDescription: boolean
  requireTags: boolean
  requireBody: boolean
}

async function toPost(record: ContentRecord, options: PostValidationOptions): Promise<Post> {
  const slug = record.slug.trim()
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Invalid post slug "${record.slug}" in ${record.path}`)
  }
  if (RESERVED_SLUGS.has(slug.toLowerCase())) {
    throw new Error(`Reserved post slug "${record.slug}" in ${record.path}`)
  }
  if (options.requireBody && !record.body.trim()) {
    throw new Error(`${record.path}: empty body`)
  }

  const parsedMarkdown = parseMarkdownBlocks(
    record.body,
    { gfm: true },
    buildMarkedConfig(options.basePath),
  )

  const rawDescription = record.frontMatter.description
  if (rawDescription !== undefined && typeof rawDescription !== 'string') {
    throw new Error(`${record.path}: invalid "description"`)
  }
  const trimmedDescription = typeof rawDescription === 'string' ? rawDescription.trim() : ''
  if (!trimmedDescription && options.requireDescription) {
    throw new Error(`${record.path}: missing "description"`)
  }
  const plainText = trimmedDescription
    ? ''
    : record.body
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#>*_`[\]()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
  const description =
    trimmedDescription ||
    (plainText.length <= 160 ? plainText : `${plainText.slice(0, 157).trimEnd()}...`)

  const rawTags = record.frontMatter.tags
  const hasInvalidTags =
    rawTags !== undefined &&
    (!Array.isArray(rawTags) || rawTags.some((tag) => typeof tag !== 'string' || !tag.trim()))
  if (
    hasInvalidTags ||
    (options.requireTags && (!Array.isArray(rawTags) || rawTags.length === 0))
  ) {
    throw new Error(`${record.path}: invalid "tags"`)
  }
  const tags = Array.isArray(rawTags)
    ? [...new Set(rawTags.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean))]
    : []

  const wordCount = record.body.trim().split(/\s+/).filter(Boolean).length

  return {
    slug,
    title: record.title ?? slug,
    // Retain normalized record.date from @molecule/api-content-markdown (valid ISO, leap, and
    // RFC-2822 dates); avoid re-parsing frontMatter.date with a strict YYYY-MM-DD regex.
    date: (record.date ?? '').slice(0, 10),
    description,
    tags,
    body: record.body,
    html: parsedMarkdown.html,
    toc: parsedMarkdown.toc,
    blocks: parsedMarkdown.blocks,
    readingMinutes: Math.max(1, Math.round(wordCount / 220)),
    sourcePath: record.path,
    rawMarkdown: await readFile(record.path, 'utf8'),
    frontMatter: record.frontMatter,
    ...(record.draft ? { draft: true } : {}),
  }
}

/**
 * Reads and validates Markdown posts only; put enrichment in `siteHooks.enrichPosts`
 * (`src/site-hooks.ts`).
 *
 * Draft exclusion stage:
 * - `loadPosts()` omits `draft: true` posts at read time via `readContentDirectory()` unless
 *   `options.includeDrafts` is `true`, and throws immediately if front-matter `draft` is not a
 *   boolean (for example `draft: "yes"`).
 * - `buildSite()` also re-filters `post.draft === true` before and after `enrichPosts()`.
 */
export async function loadPosts(postsDir: string, options: LoadPostsOptions = {}): Promise<Post[]> {
  initContentBonds()
  const config = { ...CONTENT_DEFAULTS, ...options }
  const strict =
    options.strict ??
    (/^(?:1|true)$/.test(process.env.STRICT_CONTENT ?? '') || CONTENT_DEFAULTS.strict === true)
  const requireDescription = strict || config.requireDescription === true
  const requireTags = strict || config.requireTags === true
  const requireBody = strict || config.requireBody !== false
  const includeDrafts = config.includeDrafts === true
  const requiredFields = [
    ...new Set([
      'title',
      'date',
      ...(config.requiredFields ?? []),
      ...(requireDescription ? ['description'] : []),
      ...(requireTags ? ['tags'] : []),
    ]),
  ]
  const records = await readContentDirectory(postsDir, { requiredFields, includeDrafts })
  return Promise.all(
    records.map((record) =>
      toPost(record, {
        basePath: config.basePath,
        requireDescription,
        requireTags,
        requireBody,
      }),
    ),
  )
}
