import { readFile } from 'node:fs/promises'

import {
  type ContentRecord,
  readContentDirectory,
  setProvider as setContentProvider,
} from '@molecule/api-content'
import { provider as markdownContentProvider } from '@molecule/api-content-markdown'
import {
  setProvider as setMarkdownProvider,
  type TocEntry,
} from '@molecule/app-markdown'
import {
  createProvider as createMarkedProvider,
  type MarkdownBlock,
  type MarkedConfig,
  parseMarkdownBlocks,
  provider as markedProvider,
} from '@molecule/app-markdown-marked'

/** A parsed and rendered content post ready for HTML and feed generation. */
export interface Post {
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

/** Options for {@link loadPosts}. */
export interface LoadPostsOptions {
  /**
   * Optional deployment base path (for example `/blog/` or `/team/docs/`) applied
   * to root-relative Markdown links and images without double-prefixing.
   */
  basePath?: string
}

let contentBondReady = false
let configuredMarkdownBasePath: string | undefined

function buildMarkedConfig(basePath?: string): MarkedConfig & { basePath?: string } {
  const trimmed = basePath?.trim()
  return trimmed && trimmed !== '/' ? { basePath: trimmed } : {}
}

/** Wire the `@molecule/api-content` and `@molecule/app-markdown` providers. */
export function initContentBonds(basePath?: string): void {
  if (!contentBondReady) {
    setContentProvider(markdownContentProvider)
    contentBondReady = true
  }
  const normalized = basePath?.trim() || '/'
  if (configuredMarkdownBasePath !== normalized) {
    const config = buildMarkedConfig(normalized)
    setMarkdownProvider(config.basePath ? createMarkedProvider(config) : markedProvider)
    configuredMarkdownBasePath = normalized
  }
}

function extractTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => String(item).trim().toLowerCase())
    .filter((tag, idx, arr) => tag.length > 0 && arr.indexOf(tag) === idx)
}

function excerptFromBody(body: string): string {
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length <= 160 ? plain : `${plain.slice(0, 157).trimEnd()}...`
}

function estimateReadingMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 220))
}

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

function validatePostSlug(slug: string, sourcePath: string): string {
  const trimmed = slug.trim()
  if (!SLUG_RE.test(trimmed)) {
    throw new Error(
      `Invalid post slug "${slug}" in ${sourcePath}: use letters, digits, hyphens, or underscores only`,
    )
  }
  if (RESERVED_SLUGS.has(trimmed.toLowerCase())) {
    throw new Error(`Reserved post slug "${slug}" in ${sourcePath}: choose a non-reserved slug`)
  }
  return trimmed
}

async function toPost(record: ContentRecord, basePath?: string): Promise<Post> {
  const slug = validatePostSlug(record.slug, record.path)
  const rendered = parseMarkdownBlocks(record.body, { gfm: true }, buildMarkedConfig(basePath))
  const rawMarkdown = await readFile(record.path, 'utf8')
  const fmDescription =
    typeof record.frontMatter.description === 'string' && record.frontMatter.description.trim()
      ? record.frontMatter.description.trim()
      : excerptFromBody(record.body)
  return {
    slug,
    title: record.title ?? slug,
    date: (record.date ?? '').slice(0, 10),
    description: fmDescription,
    tags: extractTags(record.frontMatter.tags),
    body: record.body,
    html: rendered.html,
    toc: rendered.toc,
    blocks: rendered.blocks,
    readingMinutes: estimateReadingMinutes(record.body),
    sourcePath: record.path,
    rawMarkdown,
    frontMatter: record.frontMatter,
  }
}

/**
 * Load all published Markdown posts from `postsDir`, sorted newest first.
 * Drafts (`draft: true`) are automatically excluded by `@molecule/api-content`.
 */
export async function loadPosts(
  postsDir: string,
  options: LoadPostsOptions = {},
): Promise<Post[]> {
  initContentBonds(options.basePath)
  const records = await readContentDirectory(postsDir, {
    requiredFields: ['title', 'date'],
  })
  return Promise.all(records.map((record) => toPost(record, options.basePath)))
}

/** Group posts by tag name (sorted alphabetically). */
export function collectTags(posts: readonly Post[]): Map<string, Post[]> {
  const map = new Map<string, Post[]>()
  for (const post of posts) {
    for (const tag of post.tags) {
      const list = map.get(tag) ?? []
      list.push(post)
      map.set(tag, list)
    }
  }
  return new Map([...map.entries()].sort(([a], [b]) => a.localeCompare(b)))
}

/** Split an array into fixed-size pages (always returning at least one page). */
export function paginate<T>(items: readonly T[], pageSize: number): T[][] {
  if (items.length === 0) return [[]]
  const size = Math.max(1, pageSize)
  const pages: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size))
  }
  return pages
}
