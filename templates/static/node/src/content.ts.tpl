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
  type MarkdownBlock,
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

let bondsReady = false

/** Wire the `@molecule/api-content` and `@molecule/app-markdown` providers once. */
export function initContentBonds(): void {
  if (bondsReady) return
  setContentProvider(markdownContentProvider)
  setMarkdownProvider(markedProvider)
  bondsReady = true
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

async function toPost(record: ContentRecord): Promise<Post> {
  const rendered = parseMarkdownBlocks(record.body, { gfm: true })
  const rawMarkdown = await readFile(record.path, 'utf8')
  const fmDescription =
    typeof record.frontMatter.description === 'string' && record.frontMatter.description.trim()
      ? record.frontMatter.description.trim()
      : excerptFromBody(record.body)
  return {
    slug: record.slug,
    title: record.title ?? record.slug,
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
export async function loadPosts(postsDir: string): Promise<Post[]> {
  initContentBonds()
  const records = await readContentDirectory(postsDir, {
    requiredFields: ['title', 'date'],
  })
  return Promise.all(records.map(toPost))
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
