import { readFile } from 'node:fs/promises'

import {
  type ContentRecord,
  readContentDirectory,
  setProvider as setContent,
} from '@molecule/api-content'
import { provider as mdContent } from '@molecule/api-content-markdown'
import { setProvider as setMd, type TocEntry } from '@molecule/app-markdown'
import {
  createProvider as createMarked,
  type MarkdownBlock,
  type MarkedConfig,
  parseMarkdownBlocks,
  provider as marked,
} from '@molecule/app-markdown-marked'

export { collectTags, paginate } from '@molecule/api-static-site'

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
  [key: string]: unknown
}

export interface LoadPostsOptions {
  basePath?: string
}

const SLUG_RE = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i
const RESERVED = new Set('about tags page posts 404 index rss atom sitemap'.split(' '))
let ready = false
let mdBase: string | undefined

const mdCfg = (bp?: string): MarkedConfig & { basePath?: string } => {
  const t = bp?.trim()
  return t && t !== '/' ? { basePath: t } : {}
}

export function initContentBonds(basePath?: string): void {
  if (!ready) {
    setContent(mdContent)
    ready = true
  }
  const norm = basePath?.trim() || '/'
  if (mdBase !== norm) {
    const cfg = mdCfg(norm)
    setMd(cfg.basePath ? createMarked(cfg) : marked)
    mdBase = norm
  }
}

async function toPost(r: ContentRecord, basePath?: string): Promise<Post> {
  const slug = r.slug.trim()
  if (!SLUG_RE.test(slug)) throw new Error(`Invalid post slug "${r.slug}" in ${r.path}`)
  if (RESERVED.has(slug.toLowerCase())) {
    throw new Error(`Reserved post slug "${r.slug}" in ${r.path}`)
  }
  const md = parseMarkdownBlocks(r.body, { gfm: true }, mdCfg(basePath))
  const desc = r.frontMatter.description
  const plain = r.body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const tags = Array.isArray(r.frontMatter.tags)
    ? [...new Set(r.frontMatter.tags.map((x) => String(x).trim().toLowerCase()).filter(Boolean))]
    : []
  return {
    slug,
    title: r.title ?? slug,
    date: (r.date ?? '').slice(0, 10),
    description:
      typeof desc === 'string' && desc.trim()
        ? desc.trim()
        : plain.length <= 160
          ? plain
          : `${plain.slice(0, 157).trimEnd()}...`,
    tags,
    body: r.body,
    html: md.html,
    toc: md.toc,
    blocks: md.blocks,
    readingMinutes: Math.max(
      1,
      Math.round(r.body.trim().split(/\s+/).filter(Boolean).length / 220),
    ),
    sourcePath: r.path,
    rawMarkdown: await readFile(r.path, 'utf8'),
    frontMatter: r.frontMatter,
  }
}

export async function loadPosts(postsDir: string, options: LoadPostsOptions = {}): Promise<Post[]> {
  initContentBonds(options.basePath)
  const records = await readContentDirectory(postsDir, { requiredFields: ['title', 'date'] })
  return Promise.all(records.map((r) => toPost(r, options.basePath)))
}
