import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { buildSite } from '../build.js'
import { DEFAULT_SITE_ROUTES, type SiteRoutePolicy } from '../render.js'
import { absoluteUrl, normalizeBasePath, withBase } from '../site.js'
import { siteHooks } from '../site-hooks.js'

const tempDirs: string[] = []

function effectiveRoutes(): SiteRoutePolicy {
  return { ...DEFAULT_SITE_ROUTES, ...siteHooks.routes }
}

function relIndexPath(routePath: string): string {
  const clean = routePath.replace(/^\/+|\/+$/g, '')
  return clean ? `${clean}/index.html` : 'index.html'
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function makeFixture(posts: Record<string, string>): {
  root: string
  postsDir: string
  publicDir: string
  outDir: string
} {
  const root = mkdtempSync(join(tmpdir(), 'static-node-test-'))
  tempDirs.push(root)
  const postsDir = join(root, 'posts')
  const publicDir = join(root, 'public')
  const outDir = join(root, 'dist')
  mkdirSync(postsDir, { recursive: true })
  mkdirSync(publicDir, { recursive: true })
  writeFileSync(join(publicDir, 'site.css'), 'body { margin: 0; }\n')
  for (const [name, content] of Object.entries(posts)) {
    writeFileSync(join(postsDir, name), content)
  }
  return { root, postsDir, publicDir, outDir }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('buildSite', () => {
  it('builds HTML pages, feeds, sitemap, llms.txt, and posts.json while excluding drafts', async () => {
    const routes = effectiveRoutes()
    const helloRelIndex = relIndexPath(routes.postPath('hello'))
    const draftRelIndex = relIndexPath(routes.postPath('secret-draft'))
    const helloHref = withBase(routes.postPath('hello'), '/blog/')
    const helloAbsUrl = absoluteUrl(routes.postPath('hello'), 'https://notes.example.com', '/blog/')
    const helloMdUrl = absoluteUrl(
      routes.postMarkdownPath('hello'),
      'https://notes.example.com',
      '/blog/',
    )

    const { root, postsDir, publicDir, outDir } = makeFixture({
      'hello.md':
        '---\ntitle: Hello World\ndate: 2026-05-01\ndescription: First post\ntags: [intro]\n---\n\n## Section\n\nBody text.\n',
      'secret-draft.md':
        '---\ntitle: Secret Draft\ndate: 2026-05-02\ndraft: true\n---\n\nUnpublished.\n',
    })
    const opts = {
      rootDir: root,
      postsDir,
      publicDir,
      outDir,
      siteUrl: 'https://notes.example.com',
      basePath: '/blog/',
    }
    const summary = await buildSite(opts)

    expect(summary.postCount).toBe(1)
    expect(existsSync(join(outDir, 'index.html'))).toBe(true)
    expect(existsSync(join(outDir, 'site.css'))).toBe(true)
    expect(existsSync(join(outDir, helloRelIndex))).toBe(true)
    expect(existsSync(join(outDir, draftRelIndex))).toBe(false)
    expect(existsSync(join(outDir, '404.html'))).toBe(true)

    const homeHtml = readFileSync(join(outDir, 'index.html'), 'utf8')
    expect(homeHtml).toContain('Hello World')
    expect(homeHtml).not.toContain('Secret Draft')
    expect(homeHtml).toContain(helloHref)
    expect(homeHtml).toContain('/blog/site.css')
    expect(homeHtml).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i)

    for (const file of ['rss.xml', 'atom.xml', 'sitemap.xml']) {
      expect(readFileSync(join(outDir, file), 'utf8')).toContain(helloAbsUrl)
    }
    const llmsTxt = readFileSync(join(outDir, 'llms.txt'), 'utf8')
    expect(llmsTxt).toContain('Hello World')
    expect(llmsTxt).toContain(helloMdUrl)

    // Rebuilding in the same process must not accumulate duplicate sitemap entries.
    await buildSite(opts)
    const rebuiltSitemap = readFileSync(join(outDir, 'sitemap.xml'), 'utf8')
    expect(rebuiltSitemap.match(new RegExp(escapeRegExp(helloAbsUrl), 'g'))).toHaveLength(1)

    const postsJson = JSON.parse(readFileSync(join(outDir, 'posts.json'), 'utf8')) as Array<{
      slug: string
    }>
    expect(postsJson.map((p) => p.slug)).toEqual(['hello'])
  })

  it('writes nested subpath output when mountBasePath is enabled and rejects traversal paths', async () => {
    const routes = effectiveRoutes()
    const helloRelIndex = relIndexPath(routes.postPath('hello'))
    const { root, postsDir, publicDir, outDir } = makeFixture({
      'hello.md': '---\ntitle: Hello Mounted\ndate: 2026-05-01\n---\n\nMounted body.\n',
    })
    await buildSite({
      rootDir: root,
      postsDir,
      publicDir,
      outDir,
      siteUrl: 'https://notes.example.com',
      basePath: '/blog/',
      mountBasePath: true,
    })

    expect(existsSync(join(outDir, 'blog', 'index.html'))).toBe(true)
    expect(existsSync(join(outDir, 'blog', 'site.css'))).toBe(true)
    expect(existsSync(join(outDir, 'blog', helloRelIndex))).toBe(true)
    expect(() => normalizeBasePath('/../escape/')).toThrow(/Invalid BASE_PATH/)
  })

  it('fails staging verification on broken local assets, broken internal links, and leaked secret env vars', async () => {
    const routes = effectiveRoutes()
    const brokenRelIndex = relIndexPath(routes.postPath('broken-img'))
    const { root, postsDir, publicDir, outDir } = makeFixture({
      'broken-img.md':
        '---\ntitle: Broken Image\ndate: 2026-05-01\n---\n\n![Missing](/blog/images/missing.png)\n',
    })
    const opts = { rootDir: root, postsDir, publicDir, outDir, basePath: '/blog/' }

    await expect(buildSite(opts)).rejects.toThrow(
      new RegExp(`Broken local image.*${escapeRegExp(brokenRelIndex)}.*/blog/images/missing\\.png`),
    )

    writeFileSync(
      join(postsDir, 'broken-img.md'),
      '---\ntitle: Broken Link\ndate: 2026-05-01\n---\n\n[Missing page](/blog/does-not-exist/)\n',
    )
    await expect(buildSite(opts)).rejects.toThrow(
      new RegExp(
        `Broken local internal link.*${escapeRegExp(brokenRelIndex)}.*/blog/does-not-exist/`,
      ),
    )

    const prevKey = process.env.DEEPSEEK_API_KEY
    const fakeSecret = 'dsk-test-secret-value-9876543210'
    process.env.DEEPSEEK_API_KEY = fakeSecret
    try {
      writeFileSync(
        join(postsDir, 'broken-img.md'),
        `---\ntitle: Leak Test\ndate: 2026-05-01\n---\n\nOops ${fakeSecret}\n`,
      )
      let caught: Error | undefined
      try {
        await buildSite(opts)
      } catch (err) {
        caught = err as Error
      }
      expect(caught?.message).toContain('DEEPSEEK_API_KEY')
      expect(caught?.message).not.toContain(fakeSecret)
    } finally {
      if (prevKey === undefined) delete process.env.DEEPSEEK_API_KEY
      else process.env.DEEPSEEK_API_KEY = prevKey
    }
  })

  it('enforces mounted subtree URL ownership for anchors vs embedded resources and relative escapes', async () => {
    const routes = effectiveRoutes()
    const helloSubtreeUrl = absoluteUrl(
      routes.postPath('hello'),
      'https://notes.example.com',
      '/team/docs/',
    )
    const { root, postsDir, publicDir } = makeFixture({
      'hello.md': [
        '---',
        'title: Mounted Ownership',
        'date: 2026-05-01',
        '---',
        '',
        '## Details',
        '',
        'See [main site](https://notes.example.com/) and [pricing](https://notes.example.com/pricing).',
        `Also see [in-subtree](${helloSubtreeUrl}#details).`,
        '',
      ].join('\n'),
    })
    const nestedOpts = (name: string) => ({
      rootDir: root,
      postsDir,
      publicDir,
      outDir: join(root, name),
      siteUrl: 'https://notes.example.com',
      basePath: '/team/docs/',
    })

    // Parent-domain navigation anchors pass while same-origin anchors inside the mount are verified.
    await buildSite(nestedOpts('dist-nested-ok'))

    for (const [label, snippet, pattern] of [
      [
        'inside-missing',
        '<a href="https://notes.example.com/team/docs/missing/">Missing</a>',
        /target not found/,
      ],
      [
        'inside-bad-frag',
        `<a href="${helloSubtreeUrl}#missing-anchor">Bad Frag</a>`,
        /target anchor not found/,
      ],
      ['root-relative', '<a href="/pricing">Pricing</a>', /outside configured basePath/],
      [
        'relative-escape',
        '<a href="../../../../outside">Outside</a>',
        /outside configured basePath/,
      ],
      [
        'iframe',
        '<iframe src="https://notes.example.com/embed/"></iframe>',
        /outside configured basePath/,
      ],
      [
        'object',
        '<object data="https://notes.example.com/widget.html"></object>',
        /outside configured basePath/,
      ],
      ['embed', '<embed src="https://notes.example.com/doc.pdf" />', /outside configured basePath/],
      ['img', '<img src="https://notes.example.com/logo.png" />', /outside configured basePath/],
      [
        'script',
        '<script src="https://notes.example.com/app.js"></script>',
        /outside configured basePath/,
      ],
      [
        'link',
        '<link rel="stylesheet" href="https://notes.example.com/global.css" />',
        /outside configured basePath/,
      ],
      [
        'source',
        '<picture><source srcset="https://notes.example.com/hero.webp 1x" /></picture>',
        /outside configured basePath/,
      ],
    ] as const) {
      await expect(
        buildSite(nestedOpts(`dist-${label}`), {
          renderPost: async ({ defaultRender }) =>
            (await defaultRender()).replace('</body>', `${snippet}</body>`),
        }),
      ).rejects.toThrow(pattern)
    }
  })
})
