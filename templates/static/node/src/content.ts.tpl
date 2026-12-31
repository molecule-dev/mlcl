import { readFile } from 'node:fs/promises'

import { type ContentRecord, readContentDirectory, setProvider as setContent } from '@molecule/api-content'
import { provider as mdContent } from '@molecule/api-content-markdown'
import { setProvider as setMd, type TocEntry } from '@molecule/app-markdown'
import { createProvider as createMarked, type MarkdownBlock, type MarkedConfig, parseMarkdownBlocks, provider as marked } from '@molecule/app-markdown-marked'

export { collectTags, paginate } from '@molecule/api-static-site'

export interface Post {
  slug: string; title: string; date: string; description: string; tags: string[]
  body: string; html: string; toc: TocEntry[]; blocks: MarkdownBlock[]; readingMinutes: number
  sourcePath: string; rawMarkdown: string; frontMatter: Record<string, unknown>; [key: string]: unknown
}

export interface LoadPostsOptions {
  basePath?: string; strict?: boolean; requiredFields?: readonly string[]
  requireDescription?: boolean; requireTags?: boolean
}

export const CONTENT_DEFAULTS: Omit<LoadPostsOptions, 'basePath'> = {}
const SLUG_RE = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i
const RESERVED = new Set('about tags page posts 404 index rss atom sitemap'.split(' '))
let ready = false
let mdBase: string | undefined
const mdCfg = (bp?: string): MarkedConfig & { basePath?: string } => {
  const t = bp?.trim()
  return t && t !== '/' ? { basePath: t } : {}
}

function checkDate(raw: unknown, path: string): void {
  const m = typeof raw === 'string' ? /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(raw.trim()) : null
  if (!m) return
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3])
    throw new Error(`${path}: invalid calendar date ${JSON.stringify(raw)}`)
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

async function toPost(
  r: ContentRecord,
  o: { basePath?: string; reqDesc: boolean; reqTags: boolean },
): Promise<Post> {
  const slug = r.slug.trim()
  if (!SLUG_RE.test(slug)) throw new Error(`Invalid post slug "${r.slug}" in ${r.path}`)
  if (RESERVED.has(slug.toLowerCase())) throw new Error(`Reserved post slug "${r.slug}" in ${r.path}`)
  checkDate(r.frontMatter.date, r.path)
  const md = parseMarkdownBlocks(r.body, { gfm: true }, mdCfg(o.basePath))
  const desc = typeof r.frontMatter.description === 'string' ? r.frontMatter.description.trim() : ''
  if (!desc && o.reqDesc) throw new Error(`${r.path}: missing "description"`)
  const plain = desc
    ? ''
    : r.body
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#>*_`[\]()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
  const rawTags = r.frontMatter.tags
  if (o.reqTags && (!Array.isArray(rawTags) || !rawTags.length || rawTags.some((x) => typeof x !== 'string' || !x.trim())))
    throw new Error(`${r.path}: invalid "tags"`)
  const tags = Array.isArray(rawTags)
    ? [...new Set(rawTags.map((x) => String(x).trim().toLowerCase()).filter(Boolean))]
    : []
  return {
    slug,
    title: r.title ?? slug,
    date: (r.date ?? '').slice(0, 10),
    description: desc || (plain.length <= 160 ? plain : `${plain.slice(0, 157).trimEnd()}...`),
    tags,
    body: r.body,
    html: md.html,
    toc: md.toc,
    blocks: md.blocks,
    readingMinutes: Math.max(1, Math.round(r.body.trim().split(/\s+/).filter(Boolean).length / 220)),
    sourcePath: r.path,
    rawMarkdown: await readFile(r.path, 'utf8'),
    frontMatter: r.frontMatter,
  }
}

export async function loadPosts(postsDir: string, opt: LoadPostsOptions = {}): Promise<Post[]> {
  initContentBonds(opt.basePath)
  const c = { ...CONTENT_DEFAULTS, ...opt }
  const strict = c.strict ?? /^(?:1|true)$/.test(process.env.STRICT_CONTENT ?? '')
  const reqDesc = c.requireDescription ?? strict
  const reqTags = c.requireTags ?? strict
  const req = [
    ...new Set([
      'title',
      'date',
      ...(c.requiredFields ?? []),
      ...(reqDesc ? ['description'] : []),
      ...(reqTags ? ['tags'] : []),
    ]),
  ]
  const records = await readContentDirectory(postsDir, { requiredFields: req })
  return Promise.all(records.map((r) => toPost(r, { basePath: c.basePath, reqDesc, reqTags })))
}
