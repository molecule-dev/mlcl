import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { createProvider as createXmlSitemapProvider } from '@molecule/api-sitemap-xml'
import {
  publishStagedBuild,
  verifyStagedOutput,
  type VerifyStagedOutputOptions,
} from '@molecule/api-static-verify'

import { collectTags, loadPosts, paginate, type Post } from './content.js'
import {
  DEFAULT_SITE_JS,
  DEFAULT_SITE_ROUTES,
  renderAboutPage,
  renderHomePage,
  renderNotFoundPage,
  renderPostPage,
  renderTagPage,
  renderTagsPage,
  type SiteRoutePolicy,
} from './render.js'
import {
  absoluteUrl,
  resolveSiteConfig,
  type SiteConfig,
  type SiteConfigOverrides,
} from './site.js'
import { siteHooks } from './site-hooks.js'

export { verifyStagedOutput, type VerifyStagedOutputOptions }

/** Optional hooks to customize routes, rendering, extra outputs, watched dirs, and validation without rewriting {@link buildSite}. */
export interface BuildSiteHooks {
  /** Override URL/output path templates (`postPath`, `postMarkdownPath`, `tagPath`). */
  routes?: Partial<SiteRoutePolicy>
  /** Transform or augment parsed posts before rendering HTML, feeds, and indexes. */
  enrichPosts?: (posts: Post[], site: SiteConfig) => Promise<Post[]> | Post[]
  /** Override individual post HTML rendering while keeping feeds, sitemap, and staging intact. */
  renderPost?: (ctx: {
    site: SiteConfig
    post: Post
    neighbors: { newer?: Post; older?: Post }
    routes: SiteRoutePolicy
    defaultRender: () => string
  }) => Promise<string> | string
  /** Emit additional files into staging (`relPath -> content`, e.g. `posts/<slug>/metadata.json`). */
  extraFiles?: (ctx: {
    site: SiteConfig
    posts: readonly Post[]
    tags: ReadonlyMap<string, Post[]>
    routes: SiteRoutePolicy
  }) => Promise<Record<string, string>> | Record<string, string>
  /** Additional directories for `src/dev.ts` to watch for rebuilds (e.g. `data/` or `content/`). */
  watchDirs?: (site: SiteConfig) => string[]
  /** Optional custom validation run on the staging directory before atomic swap into `dist/`. */
  validateDist?: (
    stagingDir: string,
    ctx: { site: SiteConfig; posts: readonly Post[]; tags: ReadonlyMap<string, Post[]> },
  ) => Promise<void> | void
}

/** Summary returned by {@link buildSite}. */
export interface BuildSummary {
  outDir: string
  postCount: number
  tagCount: number
  fileCount: number
}

function buildLlmsTxt(
  title: string,
  description: string,
  siteUrl: string,
  basePath: string,
  posts: readonly Post[],
  routes: SiteRoutePolicy,
): string {
  const lines = [
    `# ${title}`,
    '',
    `> ${description}`,
    '',
    '## Posts',
    '',
    ...posts.map(
      (post) =>
        `- [${post.title}](${absoluteUrl(routes.postMarkdownPath(post.slug), siteUrl, basePath)}): ${post.description}`,
    ),
    '',
  ]
  return lines.join('\n')
}

function toIndexRelPath(urlPath: string): string {
  const trimmed = urlPath.replace(/^\/+/, '').replace(/\/+$/, '')
  return trimmed ? `${trimmed}/index.html` : 'index.html'
}

/**
 * Merge base project hooks (`siteHooks`) with optional per-call overrides without
 * dropping unrelated default hooks or nested `routes` entries.
 */
export function mergeBuildSiteHooks(
  base: BuildSiteHooks,
  overrides: BuildSiteHooks = {},
): BuildSiteHooks {
  const mergedRoutes: Partial<SiteRoutePolicy> = { ...base.routes }
  if (overrides.routes) {
    for (const [key, value] of Object.entries(overrides.routes) as Array<
      [keyof SiteRoutePolicy, SiteRoutePolicy[keyof SiteRoutePolicy] | undefined]
    >) {
      if (value !== undefined) mergedRoutes[key] = value
    }
  }
  const merged: BuildSiteHooks = { ...base }
  if (overrides.enrichPosts !== undefined) merged.enrichPosts = overrides.enrichPosts
  if (overrides.renderPost !== undefined) merged.renderPost = overrides.renderPost
  if (overrides.extraFiles !== undefined) merged.extraFiles = overrides.extraFiles
  if (overrides.watchDirs !== undefined) merged.watchDirs = overrides.watchDirs
  if (overrides.validateDist !== undefined) merged.validateDist = overrides.validateDist
  if (Object.keys(mergedRoutes).length > 0) merged.routes = mergedRoutes
  return merged
}

/**
 * Build the complete static site atomically into `dist/` (or `overrides.outDir`).
 * Applies project-level {@link siteHooks} by default (matching CLI and dev builds) and merges
 * any partial per-call `hooks` overrides on top via {@link mergeBuildSiteHooks}.
 * Delegates staging, symlink/secret/HTML verification, and rollback-safe atomic swap to
 * `@molecule/api-static-verify`.
 */
export async function buildSite(
  overrides: SiteConfigOverrides = {},
  hooks?: BuildSiteHooks,
): Promise<BuildSummary> {
  const effectiveHooks = mergeBuildSiteHooks(siteHooks, hooks)
  const site = resolveSiteConfig(overrides)
  const routes: SiteRoutePolicy = { ...DEFAULT_SITE_ROUTES, ...effectiveHooks.routes }
  const loadedPosts = await loadPosts(site.postsDir, { basePath: site.basePath })
  const posts = effectiveHooks.enrichPosts
    ? await effectiveHooks.enrichPosts(loadedPosts, site)
    : loadedPosts
  const tags = collectTags(posts)
  const pages = paginate(posts, site.postsPerPage)

  const published = await publishStagedBuild({
    outDir: site.outDir,
    basePath: site.basePath,
    siteUrl: site.siteUrl,
    mountBasePath: site.mountBasePath,
    build: async (ctx) => {
      const emit = (relPath: string, content: string): Promise<void> =>
        ctx.writeTextFile(relPath, content)

      // Static public assets (reject symlinks before reading or writing; skip outDir/stagingDir if nested)
      await ctx.copyPublicDir(site.publicDir)
      if (!ctx.written.has(join(ctx.emitRoot, 'site.js'))) {
        await emit('site.js', DEFAULT_SITE_JS)
      }

      // Paginated home pages
      for (let i = 0; i < pages.length; i++) {
        const pageNum = i + 1
        const rel = pageNum === 1 ? 'index.html' : `page/${pageNum}/index.html`
        await emit(rel, renderHomePage(site, pages[i]!, pageNum, pages.length, routes))
      }

      // Post HTML pages and raw Markdown copies
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i]!
        const neighbors = {
          newer: i > 0 ? posts[i - 1] : undefined,
          older: i + 1 < posts.length ? posts[i + 1] : undefined,
        }
        const defaultRender = (): string => renderPostPage(site, post, neighbors, routes)
        const html = effectiveHooks.renderPost
          ? await effectiveHooks.renderPost({ site, post, neighbors, routes, defaultRender })
          : defaultRender()
        await emit(toIndexRelPath(decodeURIComponent(routes.postPath(post.slug))), html)
        await emit(
          decodeURIComponent(routes.postMarkdownPath(post.slug)).replace(/^\/+/, ''),
          post.rawMarkdown,
        )
      }

      // Tags, About, and 404
      await emit('tags/index.html', renderTagsPage(site, tags, routes))
      for (const [tag, tagPosts] of tags) {
        await emit(
          toIndexRelPath(decodeURIComponent(routes.tagPath(tag))),
          renderTagPage(site, tag, tagPosts, routes),
        )
      }
      await emit('about/index.html', renderAboutPage(site))
      await emit('404.html', renderNotFoundPage(site))

      // Feeds and Sitemap via a per-build @molecule/api-sitemap-xml instance (safe across watch rebuilds)
      const sitemap = createXmlSitemapProvider()
      const siteHome = absoluteUrl('', site.siteUrl, site.basePath)
      const latestDate = posts[0]?.date || undefined
      sitemap.addUrl({ loc: siteHome, changefreq: 'daily', priority: 1.0 })
      sitemap.addUrl({ loc: absoluteUrl('about/', site.siteUrl, site.basePath), changefreq: 'monthly' })
      sitemap.addUrl({ loc: absoluteUrl('tags/', site.siteUrl, site.basePath), changefreq: 'weekly' })
      for (const post of posts) {
        sitemap.addUrl({
          loc: absoluteUrl(routes.postPath(post.slug), site.siteUrl, site.basePath),
          lastmod: post.date || undefined,
          changefreq: 'monthly',
          priority: 0.8,
        })
      }
      for (const tag of tags.keys()) {
        sitemap.addUrl({
          loc: absoluteUrl(routes.tagPath(tag), site.siteUrl, site.basePath),
          changefreq: 'weekly',
          priority: 0.5,
        })
      }
      await emit('sitemap.xml', await sitemap.generate())

      const rssXml = await sitemap.rss({
        title: site.title,
        description: site.description,
        link: siteHome,
        language: 'en-us',
        lastBuildDate: latestDate,
        items: posts.map((post) => ({
          title: post.title,
          description: post.description,
          link: absoluteUrl(routes.postPath(post.slug), site.siteUrl, site.basePath),
          pubDate: post.date || undefined,
          categories: post.tags,
        })),
      })
      await emit('rss.xml', rssXml)

      const atomXml = await sitemap.atom({
        title: site.title,
        subtitle: site.description,
        link: siteHome,
        id: siteHome,
        updated: latestDate,
        entries: posts.map((post) => ({
          title: post.title,
          link: absoluteUrl(routes.postPath(post.slug), site.siteUrl, site.basePath),
          updated: post.date || undefined,
          summary: post.description,
          content: post.html,
          categories: post.tags,
        })),
      })
      await emit('atom.xml', atomXml)

      // Machine-readable indexes
      await emit(
        'llms.txt',
        buildLlmsTxt(site.title, site.description, site.siteUrl, site.basePath, posts, routes),
      )
      await emit(
        'posts.json',
        JSON.stringify(
          posts.map((post) => ({
            slug: post.slug,
            title: post.title,
            date: post.date,
            description: post.description,
            tags: post.tags,
            readingMinutes: post.readingMinutes,
            url: absoluteUrl(routes.postPath(post.slug), site.siteUrl, site.basePath),
          })),
          null,
          2,
        ) + '\n',
      )

      if (effectiveHooks.extraFiles) {
        const extras = await effectiveHooks.extraFiles({ site, posts, tags, routes })
        for (const [relPath, content] of Object.entries(extras)) {
          await emit(relPath, content)
        }
      }
    },
    validateDist: effectiveHooks.validateDist
      ? (emitRoot) => effectiveHooks.validateDist!(emitRoot, { site, posts, tags })
      : undefined,
  })

  return {
    outDir: published.outDir,
    postCount: posts.length,
    tagCount: tags.size,
    fileCount: published.fileCount,
  }
}

const isMain =
  process.argv[1] !== undefined && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])

if (isMain) {
  buildSite()
    .then((summary) => {
      console.log(
        `Built ${summary.fileCount} files (${summary.postCount} posts, ${summary.tagCount} tags) -> ${summary.outDir}`,
      )
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 1
    })
}
