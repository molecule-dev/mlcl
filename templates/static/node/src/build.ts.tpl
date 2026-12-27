import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  addUrl,
  atom as buildAtomFeed,
  generate as generateSitemap,
  rss as buildRssFeed,
  setProvider as setSitemapProvider,
} from '@molecule/api-sitemap'
import { provider as xmlSitemapProvider } from '@molecule/api-sitemap-xml'

import { collectTags, loadPosts, paginate, type Post } from './content.js'
import {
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
  resolveMountedDir,
  resolveSiteConfig,
  type SiteConfig,
  type SiteConfigOverrides,
} from './site.js'
import { siteHooks } from './site-hooks.js'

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
  /** Emit additional files into staging (`relPath -> content`, e.g. `posts/<slug>/provenance.json`). */
  extraFiles?: (ctx: {
    site: SiteConfig
    posts: readonly Post[]
    tags: ReadonlyMap<string, Post[]>
    routes: SiteRoutePolicy
  }) => Promise<Record<string, string>> | Record<string, string>
  /** Additional directories for `src/dev.ts` to watch for rebuilds (e.g. transcripts/data). */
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

const SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bsk-[A-Za-z0-9_-]{24,}\b/,
  /\bghp_[A-Za-z0-9]{30,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
]

async function writeTextFile(
  outDir: string,
  relPath: string,
  content: string,
  written: Set<string>,
): Promise<void> {
  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '')
  const root = resolve(outDir)
  const fullPath = resolve(root, normalized)
  if (fullPath !== root && !fullPath.startsWith(`${root}/`)) {
    throw new Error(`Refusing to write static output outside staging directory: ${relPath}`)
  }
  if (written.has(fullPath)) {
    throw new Error(`Duplicate static output path collision: ${normalized}`)
  }
  written.add(fullPath)
  await mkdir(dirname(fullPath), { recursive: true })
  await writeFile(fullPath, content, 'utf8')
}

async function verifyStagedOutput(stagingDir: string): Promise<number> {
  let fileCount = 0
  const walk = async (dir: string): Promise<void> => {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(fullPath)
        continue
      }
      fileCount++
      if (!/\.(?:html|xml|json|txt|md|css|js)$/i.test(entry.name)) continue
      const text = await readFile(fullPath, 'utf8')
      if (entry.name.endsWith('.html') && text.trim().length === 0) {
        throw new Error(`Empty HTML output at ${fullPath}`)
      }
      for (const pattern of SECRET_PATTERNS) {
        if (pattern.test(text)) {
          throw new Error(`Possible secret leaked into static output: ${fullPath}`)
        }
      }
    }
  }
  await walk(stagingDir)
  return fileCount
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
 * Uses a staging directory and rollback-safe swap so a failed build never loses previous output.
 */
export async function buildSite(
  overrides: SiteConfigOverrides = {},
  hooks?: BuildSiteHooks,
): Promise<BuildSummary> {
  const effectiveHooks = mergeBuildSiteHooks(siteHooks, hooks)
  const site = resolveSiteConfig(overrides)
  const routes: SiteRoutePolicy = { ...DEFAULT_SITE_ROUTES, ...effectiveHooks.routes }
  const loadedPosts = await loadPosts(site.postsDir)
  const posts = effectiveHooks.enrichPosts
    ? await effectiveHooks.enrichPosts(loadedPosts, site)
    : loadedPosts
  const tags = collectTags(posts)
  const pages = paginate(posts, site.postsPerPage)

  const stagingDir = join(
    dirname(site.outDir),
    `.dist-staging-${process.pid}-${Date.now().toString(36)}`,
  )
  await rm(stagingDir, { recursive: true, force: true })
  const emitRoot = resolveMountedDir(stagingDir, site.basePath, site.mountBasePath)
  await mkdir(emitRoot, { recursive: true })
  const written = new Set<string>()
  const emit = (relPath: string, content: string): Promise<void> =>
    writeTextFile(emitRoot, relPath, content, written)

  try {
    // Static public assets
    try {
      await cp(site.publicDir, emitRoot, { recursive: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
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

    // Feeds and Sitemap via @molecule/api-sitemap + @molecule/api-sitemap-xml
    setSitemapProvider(xmlSitemapProvider)
    const siteHome = absoluteUrl('', site.siteUrl, site.basePath)
    addUrl({ loc: siteHome, changefreq: 'daily', priority: 1.0 })
    addUrl({ loc: absoluteUrl('about/', site.siteUrl, site.basePath), changefreq: 'monthly' })
    addUrl({ loc: absoluteUrl('tags/', site.siteUrl, site.basePath), changefreq: 'weekly' })
    for (const post of posts) {
      addUrl({
        loc: absoluteUrl(routes.postPath(post.slug), site.siteUrl, site.basePath),
        lastmod: post.date || undefined,
        changefreq: 'monthly',
        priority: 0.8,
      })
    }
    for (const tag of tags.keys()) {
      addUrl({
        loc: absoluteUrl(routes.tagPath(tag), site.siteUrl, site.basePath),
        changefreq: 'weekly',
        priority: 0.5,
      })
    }
    const sitemapXml = await generateSitemap()
    await emit('sitemap.xml', sitemapXml)

    const rssXml = await buildRssFeed({
      title: site.title,
      description: site.description,
      link: siteHome,
      language: 'en-us',
      items: posts.map((post) => ({
        title: post.title,
        description: post.description,
        link: absoluteUrl(routes.postPath(post.slug), site.siteUrl, site.basePath),
        pubDate: post.date || undefined,
        categories: post.tags,
      })),
    })
    await emit('rss.xml', rssXml)

    const atomXml = await buildAtomFeed({
      title: site.title,
      subtitle: site.description,
      link: siteHome,
      id: siteHome,
      updated: posts[0]?.date || undefined,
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

    const fileCount = await verifyStagedOutput(emitRoot)
    if (effectiveHooks.validateDist) {
      await effectiveHooks.validateDist(emitRoot, { site, posts, tags })
    }

    // Staged swap with backup recovery: preserve previous output until the new directory is moved in.
    const backupDir = join(
      dirname(site.outDir),
      `.dist-backup-${process.pid}-${Date.now().toString(36)}`,
    )
    const hadPrevious = existsSync(site.outDir)
    if (hadPrevious) {
      await rm(backupDir, { recursive: true, force: true })
      await rename(site.outDir, backupDir)
    }
    try {
      await rename(stagingDir, site.outDir)
    } catch (swapError) {
      if (hadPrevious && existsSync(backupDir)) {
        try {
          await rename(backupDir, site.outDir)
        } catch (rollbackError) {
          throw new Error(
            `Swap failed (${swapError instanceof Error ? swapError.message : String(swapError)}) and rollback failed (${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)})`,
            { cause: rollbackError },
          )
        }
      }
      throw swapError
    }
    if (hadPrevious) {
      await rm(backupDir, { recursive: true, force: true }).catch(() => {
        // Best-effort cleanup after successful publication.
      })
    }

    return {
      outDir: site.outDir,
      postCount: posts.length,
      tagCount: tags.size,
      fileCount,
    }
  } catch (error) {
    await rm(stagingDir, { recursive: true, force: true })
    throw error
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
