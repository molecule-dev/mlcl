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
  renderAboutPage,
  renderHomePage,
  renderNotFoundPage,
  renderPostPage,
  renderTagPage,
  renderTagsPage,
} from './render.js'
import {
  absoluteUrl,
  resolveSiteConfig,
  type SiteConfig,
  type SiteConfigOverrides,
} from './site.js'
import { siteHooks } from './site-hooks.js'

/** Optional hooks to enrich posts or emit extra static files without rewriting {@link buildSite}. */
export interface BuildSiteHooks {
  /** Transform or augment parsed posts before rendering HTML, feeds, and indexes. */
  enrichPosts?: (posts: Post[], site: SiteConfig) => Promise<Post[]> | Post[]
  /** Emit additional files into staging (`relPath -> content`, e.g. `posts/<slug>/provenance.json`). */
  extraFiles?: (ctx: {
    site: SiteConfig
    posts: readonly Post[]
    tags: ReadonlyMap<string, Post[]>
  }) => Promise<Record<string, string>> | Record<string, string>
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

async function writeTextFile(outDir: string, relPath: string, content: string): Promise<void> {
  const fullPath = join(outDir, relPath)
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
        `- [${post.title}](${absoluteUrl(`posts/${encodeURIComponent(post.slug)}.md`, siteUrl, basePath)}): ${post.description}`,
    ),
    '',
  ]
  return lines.join('\n')
}

/**
 * Build the complete static site atomically into `dist/` (or `overrides.outDir`).
 * Uses a staging directory so a failed build never leaves partial output behind.
 */
export async function buildSite(
  overrides: SiteConfigOverrides = {},
  hooks: BuildSiteHooks = {},
): Promise<BuildSummary> {
  const site = resolveSiteConfig(overrides)
  const loadedPosts = await loadPosts(site.postsDir)
  const posts = hooks.enrichPosts ? await hooks.enrichPosts(loadedPosts, site) : loadedPosts
  const tags = collectTags(posts)
  const pages = paginate(posts, site.postsPerPage)

  const stagingDir = join(
    dirname(site.outDir),
    `.dist-staging-${process.pid}-${Date.now().toString(36)}`,
  )
  await rm(stagingDir, { recursive: true, force: true })
  await mkdir(stagingDir, { recursive: true })

  try {
    // Static public assets
    try {
      await cp(site.publicDir, stagingDir, { recursive: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }

    // Paginated home pages
    for (let i = 0; i < pages.length; i++) {
      const pageNum = i + 1
      const rel = pageNum === 1 ? 'index.html' : `page/${pageNum}/index.html`
      await writeTextFile(stagingDir, rel, renderHomePage(site, pages[i]!, pageNum, pages.length))
    }

    // Post HTML pages and raw Markdown copies
    for (let i = 0; i < posts.length; i++) {
      const post = posts[i]!
      const neighbors = {
        newer: i > 0 ? posts[i - 1] : undefined,
        older: i + 1 < posts.length ? posts[i + 1] : undefined,
      }
      await writeTextFile(
        stagingDir,
        `posts/${post.slug}/index.html`,
        renderPostPage(site, post, neighbors),
      )
      await writeTextFile(stagingDir, `posts/${post.slug}.md`, post.rawMarkdown)
    }

    // Tags, About, and 404
    await writeTextFile(stagingDir, 'tags/index.html', renderTagsPage(site, tags))
    for (const [tag, tagPosts] of tags) {
      await writeTextFile(
        stagingDir,
        `tags/${tag}/index.html`,
        renderTagPage(site, tag, tagPosts),
      )
    }
    await writeTextFile(stagingDir, 'about/index.html', renderAboutPage(site))
    await writeTextFile(stagingDir, '404.html', renderNotFoundPage(site))

    // Feeds and Sitemap via @molecule/api-sitemap + @molecule/api-sitemap-xml
    setSitemapProvider(xmlSitemapProvider)
    const siteHome = absoluteUrl('', site.siteUrl, site.basePath)
    addUrl({ loc: siteHome, changefreq: 'daily', priority: 1.0 })
    addUrl({ loc: absoluteUrl('about/', site.siteUrl, site.basePath), changefreq: 'monthly' })
    addUrl({ loc: absoluteUrl('tags/', site.siteUrl, site.basePath), changefreq: 'weekly' })
    for (const post of posts) {
      addUrl({
        loc: absoluteUrl(`posts/${encodeURIComponent(post.slug)}/`, site.siteUrl, site.basePath),
        lastmod: post.date || undefined,
        changefreq: 'monthly',
        priority: 0.8,
      })
    }
    for (const tag of tags.keys()) {
      addUrl({
        loc: absoluteUrl(`tags/${encodeURIComponent(tag)}/`, site.siteUrl, site.basePath),
        changefreq: 'weekly',
        priority: 0.5,
      })
    }
    const sitemapXml = await generateSitemap()
    await writeTextFile(stagingDir, 'sitemap.xml', sitemapXml)

    const rssXml = await buildRssFeed({
      title: site.title,
      description: site.description,
      link: siteHome,
      language: 'en-us',
      items: posts.map((post) => ({
        title: post.title,
        description: post.description,
        link: absoluteUrl(`posts/${encodeURIComponent(post.slug)}/`, site.siteUrl, site.basePath),
        pubDate: post.date || undefined,
        categories: post.tags,
      })),
    })
    await writeTextFile(stagingDir, 'rss.xml', rssXml)

    const atomXml = await buildAtomFeed({
      title: site.title,
      subtitle: site.description,
      link: siteHome,
      id: siteHome,
      updated: posts[0]?.date || undefined,
      entries: posts.map((post) => ({
        title: post.title,
        link: absoluteUrl(`posts/${encodeURIComponent(post.slug)}/`, site.siteUrl, site.basePath),
        updated: post.date || undefined,
        summary: post.description,
        content: post.html,
        categories: post.tags,
      })),
    })
    await writeTextFile(stagingDir, 'atom.xml', atomXml)

    // Machine-readable indexes
    await writeTextFile(
      stagingDir,
      'llms.txt',
      buildLlmsTxt(site.title, site.description, site.siteUrl, site.basePath, posts),
    )
    await writeTextFile(
      stagingDir,
      'posts.json',
      JSON.stringify(
        posts.map((post) => ({
          slug: post.slug,
          title: post.title,
          date: post.date,
          description: post.description,
          tags: post.tags,
          readingMinutes: post.readingMinutes,
          url: absoluteUrl(`posts/${encodeURIComponent(post.slug)}/`, site.siteUrl, site.basePath),
        })),
        null,
        2,
      ) + '\n',
    )

    if (hooks.extraFiles) {
      const extras = await hooks.extraFiles({ site, posts, tags })
      for (const [relPath, content] of Object.entries(extras)) {
        await writeTextFile(stagingDir, relPath, content)
      }
    }

    const fileCount = await verifyStagedOutput(stagingDir)

    await rm(site.outDir, { recursive: true, force: true })
    await rename(stagingDir, site.outDir)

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
  buildSite({}, siteHooks)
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
