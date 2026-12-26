import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { provider as markdown } from '@molecule/app-markdown-marked'

import { injectPage } from '../../scripts/inject-page.mjs'
import {
  ABOUT_PATH,
  findPost,
  PAGE_SIZE,
  pageCount,
  pagePath,
  postMarkdownPath,
  postPath,
  posts,
  postsOnPage,
  postsWithTag,
  sitePaths,
  tagCounts,
  tagPath,
  TAGS_PATH,
} from '../content.js'
import { createSiteBuilder, toClientContent } from '../content-loader.js'

// `posts` comes from content/posts/*.md through the content plugin (vitest
// loads vite.config.ts), so these tests run against the real sample content.
describe('site content', () => {
  it('reads every published post, newest first, and never a draft', () => {
    expect(posts.length).toBeGreaterThan(PAGE_SIZE)
    for (let i = 1; i < posts.length; i++) {
      expect(posts[i - 1]!.date >= posts[i]!.date).toBe(true)
    }
    expect(posts.some((post) => post.slug === 'unfinished-thoughts-on-editors')).toBe(false)
    for (const post of posts) {
      expect(post.title).not.toBe('')
      expect(post.description).not.toBe('')
      expect(post.html).toContain('<')
      expect(post.markdown.startsWith('---')).toBe(true)
      expect(post.readingMinutes).toBeGreaterThanOrEqual(1)
    }
  })

  it('renders markdown to HTML with heading ids', () => {
    const post = findPost('hello-field-notes')
    expect(post).toBeDefined()
    expect(post!.html).toContain('<h2 id="how-it-is-built">How it is built</h2>')
    expect(post!.headings.map((h) => h.id)).toEqual(['how-it-is-built', 'what-to-expect'])
  })

  it('paginates PAGE_SIZE posts per page', () => {
    const pages = pageCount(posts)
    expect(pages).toBe(Math.ceil(posts.length / PAGE_SIZE))
    expect(postsOnPage(posts, 1)).toHaveLength(PAGE_SIZE)
    expect(postsOnPage(posts, pages)).toHaveLength(posts.length - PAGE_SIZE * (pages - 1))
    expect(postsOnPage(posts, pages + 1)).toHaveLength(0)
    expect(pagePath(1)).toBe('/')
    expect(pagePath(2)).toBe('/page/2/')
  })

  it('collects tags with counts and finds posts by tag', () => {
    const tags = tagCounts()
    expect(tags.length).toBeGreaterThan(0)
    for (const { tag, count } of tags) {
      expect(postsWithTag(tag)).toHaveLength(count)
    }
    expect(postsWithTag('no-such-tag')).toHaveLength(0)
    expect(tagPath('web')).toBe('/tags/web/')
  })

  it('lists every page the build writes, each once, with trailing slashes', () => {
    const paths = sitePaths()
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths[0]).toBe('/')
    expect(paths).toContain(ABOUT_PATH)
    expect(paths).toContain(TAGS_PATH)
    for (const post of posts) expect(paths).toContain(postPath(post.slug))
    for (const path of paths) expect(path.endsWith('/')).toBe(true)
    expect(postMarkdownPath('x')).toBe('/x.md')
  })

  it('sanitizes raw HTML and unsafe URL schemes in rendered markdown', () => {
    const { html } = markdown.render(
      'Hello <script>alert(1)</script> <img src=x onerror=alert(1)> [click](javascript:alert(1))',
    )
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('javascript:')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
  })

  it('strips raw markdown in toClientContent while preserving rendered HTML and metadata', () => {
    const client = toClientContent({ posts })
    expect(client.posts).toHaveLength(posts.length)
    for (const post of client.posts) {
      expect(post.markdown).toBe('')
      expect(post.html).toContain('<')
      expect(post.title).not.toBe('')
    }
  })

  it('injects per-page title and multiline description meta tags into index.html', () => {
    const shell = readFileSync(resolve(import.meta.dirname, '../../index.html'), 'utf8')
    const out = injectPage(shell, {
      html: '<main>Post body</main>',
      title: 'Custom Post Title',
      description: 'Custom per-post description & summary.',
    })
    expect(out).toContain('<title>Custom Post Title</title>')
    expect(out).toContain('property="og:title" content="Custom Post Title"')
    expect(out).toContain('name="twitter:title" content="Custom Post Title"')
    expect(out).toContain('content="Custom per-post description &amp; summary."')
    expect(out).not.toContain(
      'Short notes on building software, published as a static site from markdown files.',
    )
  })

  it('encodes path segments in URL helpers and supports composable createSiteBuilder enrichment', async () => {
    expect(postPath('a/b c')).toBe('/a%2Fb%20c/')
    expect(postMarkdownPath('a/b c')).toBe('/a%2Fb%20c.md')
    expect(tagPath('c++')).toBe('/tags/c%2B%2B/')

    const appRoot = resolve(import.meta.dirname, '../..')
    let seenMode: string | undefined
    let seenKey: string | undefined
    const builder = createSiteBuilder({
      root: appRoot,
      mode: 'dev',
      env: { CUSTOM_FLAG: 'enabled' },
      enrichPosts: (loaded, ctx) => {
        seenMode = ctx.mode
        seenKey = ctx.env.CUSTOM_FLAG
        return loaded.map((p) => ({ ...p, title: `${p.title} [enriched]` }))
      },
    })
    const built = await builder.load()
    expect(seenMode).toBe('dev')
    expect(seenKey).toBe('enabled')
    expect(built.posts.length).toBeGreaterThan(0)
    expect(built.posts.every((p) => p.title.endsWith(' [enriched]'))).toBe(true)
  })
})
