import { readFile } from 'node:fs/promises'

import { type ContentRecord, readContentDirectory, setProvider as setContent } from '@molecule/api-content'
import { provider as mdContent } from '@molecule/api-content-markdown'
import { setProvider as setMd, type TocEntry } from '@molecule/app-markdown'
import { type MarkdownBlock, type MarkedConfig, parseMarkdownBlocks, provider as marked } from '@molecule/app-markdown-marked'

export { collectTags, paginate } from '@molecule/api-static-site'

export interface Post {
  slug: string; title: string; date: string; description: string; tags: string[]
  body: string; html: string; toc: TocEntry[]; blocks: MarkdownBlock[]; readingMinutes: number
  sourcePath: string; rawMarkdown: string; frontMatter: Record<string, unknown>; [key: string]: unknown
}

export interface LoadPostsOptions {
  basePath?: string; strict?: boolean; requiredFields?: readonly string[]
  requireDescription?: boolean; requireTags?: boolean; requireBody?: boolean
}

export const CONTENT_DEFAULTS: Omit<LoadPostsOptions, 'basePath'> = {}
const SLUG_RE = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i
const RESERVED = new Set('about tags page posts 404 index rss atom sitemap'.split(' '))
let ready = false
const mdCfg = (bp?: string): MarkedConfig => { const t = bp?.trim(); return t && t !== '/' ? { basePath: t } : {} }
export const initContentBonds = (): void => { if (!ready) { setContent(mdContent); setMd(marked); ready = true } }

async function toPost(r: ContentRecord, o: { bp?: string; rd: boolean; rt: boolean; rb: boolean }): Promise<Post> {
  const slug = r.slug.trim()
  if (!SLUG_RE.test(slug)) throw new Error(`Invalid post slug "${r.slug}" in ${r.path}`)
  if (RESERVED.has(slug.toLowerCase())) throw new Error(`Reserved post slug "${r.slug}" in ${r.path}`)
  if (o.rb && !r.body.trim()) throw new Error(`${r.path}: empty body`)
  const md = parseMarkdownBlocks(r.body, { gfm: true }, mdCfg(o.bp))
  const fd = r.frontMatter.description
  if (fd !== undefined && typeof fd !== 'string') throw new Error(`${r.path}: invalid "description"`)
  const desc = typeof fd === 'string' ? fd.trim() : ''
  if (!desc && o.rd) throw new Error(`${r.path}: missing "description"`)
  const plain = desc ? '' : r.body.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`[\]()]/g, ' ').replace(/\s+/g, ' ').trim()
  const ft = r.frontMatter.tags
  const bt = ft !== undefined && (!Array.isArray(ft) || ft.some((x) => typeof x !== 'string' || !x.trim()))
  if (bt || (o.rt && (!Array.isArray(ft) || !ft.length))) throw new Error(`${r.path}: invalid "tags"`)
  const tags = Array.isArray(ft) ? [...new Set(ft.map((x) => String(x).trim().toLowerCase()).filter(Boolean))] : []
  return {
    slug, title: r.title ?? slug, date: (r.date ?? '').slice(0, 10),
    description: desc || (plain.length <= 160 ? plain : `${plain.slice(0, 157).trimEnd()}...`),
    tags, body: r.body, html: md.html, toc: md.toc, blocks: md.blocks,
    readingMinutes: Math.max(1, Math.round(r.body.trim().split(/\s+/).filter(Boolean).length / 220)),
    sourcePath: r.path, rawMarkdown: await readFile(r.path, 'utf8'), frontMatter: r.frontMatter,
  }
}

/** Reads/validates Markdown only; put enrichment in `siteHooks.enrichPosts` (`src/site-hooks.ts`). */
export async function loadPosts(postsDir: string, opt: LoadPostsOptions = {}): Promise<Post[]> {
  initContentBonds()
  const c = { ...CONTENT_DEFAULTS, ...opt }
  const st = opt.strict ?? (/^(?:1|true)$/.test(process.env.STRICT_CONTENT ?? '') || CONTENT_DEFAULTS.strict === true)
  const rd = st || c.requireDescription === true
  const rt = st || c.requireTags === true
  const rb = st || c.requireBody !== false
  const req = [...new Set(['title', 'date', ...(c.requiredFields ?? []), ...(rd ? ['description'] : []), ...(rt ? ['tags'] : [])])]
  const recs = await readContentDirectory(postsDir, { requiredFields: req })
  return Promise.all(recs.map((r) => toPost(r, { bp: c.basePath, rd, rt, rb })))
}
