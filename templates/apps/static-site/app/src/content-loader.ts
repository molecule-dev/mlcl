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

/** One published post as serialized into the browser client bundle (raw source omitted). */
export type ClientPost = Omit<Post, 'markdown'> & {
  /** Empty in client bundles; full raw source is emitted at `/<slug>.md` during prerender. */
  markdown: ''
}

/** Everything the content directory holds, newest post first. */
export interface SiteContent {
  posts: Post[]
}

/** Client-safe projection of {@link SiteContent} with server-only raw sources omitted. */
export interface ClientSiteContent {
  posts: ClientPost[]
}

/** Build context passed into {@link SiteBuilderOptions.enrichPosts}. */
export interface SiteBuildContext {
  /** `'build'` during production/prerender builds; `'dev'` during live Vite dev reloads. */
  mode: 'build' | 'dev'
  /** Resolved environment variables (including `.env` files loaded by Vite). */
  env: Record<string, string | undefined>
}

/** Options for {@link createSiteBuilder}. */
export interface SiteBuilderOptions {
  /** Directory holding `content/` (usually the app root). */
  root: string
  /** Optional relative posts directory override (defaults to {@link CONTENT_DIR}). */
  contentDir?: string
  /** Whether this load runs for a production build (`'build'`) or dev reload (`'dev'`). */
  mode?: 'build' | 'dev'
  /** Optional environment map (defaults to `process.env`; Vite passes merged `.env` values). */
  env?: Record<string, string | undefined>
  /**
   * Optional whole-corpus enrichment stage run once after all published posts are
   * parsed and sorted (drafts and superseded samples already excluded). Use this
   * to plug in search indexes, related-post rankings, or other build-only modules
   * without mutating module globals. Check `context.mode === 'build'` before
   * making networked build-time calls so `npm run dev` stays offline and fast.
   */
  enrichPosts?: (posts: Post[], context: SiteBuildContext) => Promise<Post[]> | Post[]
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
export function toClientContent(content: SiteContent): ClientSiteContent {
  return {
    posts: content.posts.map((post) => ({
      ...post,
      markdown: '',
    })),
  }
}

/**
 * Creates a composable, build-scoped site content builder with an optional
 * whole-corpus enrichment stage. Keeps domain build steps (such as related
 * posts, search indexes, or summaries) in separate modules with injected
 * dependencies instead of module-level singletons.
 *
 * @param options - Builder root, optional content directory, and optional `enrichPosts` stage.
 * @returns An object with `load()` returning full build-time {@link SiteContent}.
 */
export function createSiteBuilder(options: SiteBuilderOptions): {
  load: () => Promise<SiteContent>
} {
  return {
    async load(): Promise<SiteContent> {
      const all = await readContentDirectory(
        join(options.root, options.contentDir ?? CONTENT_DIR),
        {
          requiredFields: REQUIRED_FIELDS,
        },
      )
      const real = all.filter((record) => record.frontMatter[DEMO_FIELD] !== true)
      const records = real.length > 0 ? real : all
      if (records.length !== all.length) {
        const left = all.filter((record) => !records.includes(record))
        console.info(
          `[content] ${left.length} template sample post(s) left out — the site has real posts now. ` +
            `Delete them when you like: ${left.map((record) => record.path).join(', ')}`,
        )
      }
      const basePosts: Post[] = records.map((record) => {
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
      const context: SiteBuildContext = {
        mode: options.mode ?? 'build',
        env: options.env ?? process.env,
      }
      const posts = options.enrichPosts ? await options.enrichPosts(basePosts, context) : basePosts
      return { posts }
    },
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
 * @param options - Optional build context (`mode`, `env`, `contentDir`, `enrichPosts`).
 * @returns The posts, newest first; drafts and superseded samples excluded.
 * @throws When any post is malformed — the error names the file.
 */
export async function loadSiteContent(
  root: string,
  options?: Omit<SiteBuilderOptions, 'root'>,
): Promise<SiteContent> {
  return createSiteBuilder({ root, ...options }).load()
}
