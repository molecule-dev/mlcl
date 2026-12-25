import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { readContentDirectory, setProvider as setContentProvider } from '@molecule/api-content'
import { provider as markdownFiles } from '@molecule/api-content-markdown'
import { provider as markdown } from '@molecule/app-markdown-marked'

/**
 * Build-time content loader for the static site.
 *
 * Reads published posts from `content/posts/*.md`, validates front matter
 * strictly (missing title, bad date, duplicate slug, or unclosed front matter
 * fails the build with file and line), excludes drafts and superseded template
 * samples, and renders each post body to sanitized HTML once in Node.
 *
 * Kept separate from `vite-content-plugin.ts` so domain build steps (such as
 * search indexing, related posts, or provenance pipelines) can compose or test
 * `loadSiteContent` cleanly outside the Vite plugin wrapper.
 */

/** Where the posts live, relative to the app root. */
export const CONTENT_DIR = 'content/posts'

/** Front-matter flag marking a post as this template's placeholder content. */
export const DEMO_FIELD = 'templateDemo'

/** Front-matter fields every post must carry. */
const REQUIRED_FIELDS = ['title', 'date', 'description']

const TAG_RE = /^[a-z0-9][a-z0-9-]*$/
const WORDS_PER_MINUTE = 200

/** A heading in a post, for a table of contents. */
export interface PostHeading {
  id: string
  text: string
  level: number
}

/** One published post, as the app receives it. */
export interface Post {
  /** URL slug — the file name, or the front matter's `slug`. */
  slug: string
  title: string
  /** ISO-8601 publication date. */
  date: string
  description: string
  /** Lowercase tag slugs, in the order the post lists them. */
  tags: string[]
  /** The body rendered to sanitized HTML. */
  html: string
  /** The headings in the body, in order. */
  headings: PostHeading[]
  /** The source file, front matter included — served at `/<slug>.md` (stripped from browser bundle). */
  markdown: string
  /** Estimated reading time in minutes, never below 1. */
  readingMinutes: number
}

/** Everything the content directory holds, newest post first. */
export interface SiteContent {
  posts: Post[]
}

setContentProvider(markdownFiles)

function readTags(raw: unknown, path: string): string[] {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw) || raw.some((t) => typeof t !== 'string')) {
    throw new Error(`${path}: tags must be a list of strings`)
  }
  const tags = (raw as string[]).map((t) => t.trim().toLowerCase())
  for (const tag of tags) {
    if (!TAG_RE.test(tag)) {
      throw new Error(
        `${path}: tag "${tag}" is not lowercase letters, digits and hyphens starting with a letter or digit`,
      )
    }
  }
  return [...new Set(tags)]
}

/**
 * Strips server-only raw sources (`markdown`) before serializing `SiteContent`
 * into the browser client bundle. Prerender / SSR receives the full object so
 * static files such as `/<slug>.md` are emitted from the untouched source.
 *
 * @param content - Full build-time site content.
 * @returns Client-safe projection with raw markdown omitted.
 */
export function toClientContent(content: SiteContent): SiteContent {
  return {
    posts: content.posts.map((post) => ({
      ...post,
      markdown: '',
    })),
  }
}

/**
 * Reads and renders every published post under `<root>/content/posts`.
 *
 * Posts marked `templateDemo: true` are the template's placeholder samples:
 * they are kept while they are ALL the site has, and left out as soon as one
 * unmarked post exists. An unmarked post is never left out.
 *
 * @param root - The app root (the directory holding `content/`).
 * @returns The posts, newest first; drafts and superseded samples excluded.
 * @throws When any post is malformed — the error names the file.
 */
export async function loadSiteContent(root: string): Promise<SiteContent> {
  const all = await readContentDirectory(join(root, CONTENT_DIR), {
    requiredFields: REQUIRED_FIELDS,
  })
  const real = all.filter((record) => record.frontMatter[DEMO_FIELD] !== true)
  const records = real.length > 0 ? real : all
  if (records.length !== all.length) {
    const left = all.filter((record) => !records.includes(record))
    console.info(
      `[content] ${left.length} template sample post(s) left out — the site has real posts now. ` +
        `Delete them when you like: ${left.map((record) => record.path).join(', ')}`,
    )
  }
  const posts: Post[] = records.map((record) => {
    const { html, toc } = markdown.render(record.body)
    const words = record.body.split(/\s+/).filter(Boolean).length
    return {
      slug: record.slug,
      title: String(record.title),
      date: String(record.date),
      description: String(record.frontMatter.description),
      tags: readTags(record.frontMatter.tags, record.path),
      html,
      headings: toc ?? [],
      markdown: readFileSync(record.path, 'utf8'),
      readingMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    }
  })
  return { posts }
}
