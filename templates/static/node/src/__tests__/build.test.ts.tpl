import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { buildSite } from '../build.js'
import { loadPosts } from '../content.js'
import { DEFAULT_SITE_ROUTES, type SiteRoutePolicy } from '../render.js'
import { absoluteUrl, normalizeBasePath, withBase } from '../site.js'
import { composeSiteHooks, defineSiteHooks, siteHooks } from '../site-hooks.js'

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

    // Parallel loadPosts calls with distinct basePath values stay isolated (no shared singleton race).
    const concurrent = makeFixture({
      'links.md':
        '---\ntitle: Links\ndate: 2026-05-01\n---\n\nSee [About](/about/) and ![Diagram](/images/diagram.svg).\n',
    })
    const [blogPosts, docsPosts, rootPosts] = await Promise.all([
      loadPosts(concurrent.postsDir, { basePath: '/blog/' }),
      loadPosts(concurrent.postsDir, { basePath: '/docs/' }),
      loadPosts(concurrent.postsDir, { basePath: '/' }),
    ])
    expect(blogPosts[0]?.html).toContain('href="/blog/about/"')
    expect(blogPosts[0]?.html).toContain('src="/blog/images/diagram.svg"')
    expect(blogPosts[0]?.html).not.toContain('/docs/')
    expect(docsPosts[0]?.html).toContain('href="/docs/about/"')
    expect(docsPosts[0]?.html).toContain('src="/docs/images/diagram.svg"')
    expect(docsPosts[0]?.html).not.toContain('/blog/')
    expect(rootPosts[0]?.html).toContain('href="/about/"')
    expect(rootPosts[0]?.html).toContain('src="/images/diagram.svg"')
    expect(rootPosts[0]?.html).not.toContain('/blog/')
    expect(rootPosts[0]?.html).not.toContain('/docs/')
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
    const fakeSecret = ['fixture', 'leak', randomBytes(12).toString('hex')].join('-')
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
    const nestedOpts = (
      name: string,
    ): {
      rootDir: string
      postsDir: string
      publicDir: string
      outDir: string
      siteUrl: string
      basePath: string
    } => ({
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

  it('validates front-matter dates via @molecule/api-content-markdown (rejecting invalid dates with filename and accepting valid leap/RFC-2822 dates)', async () => {
    const valid = makeFixture({
      'leap-day.md': '---\ntitle: Leap Day\ndate: 2024-02-29\n---\n\nValid leap date.\n',
      'rfc-date.md':
        '---\ntitle: RFC Date\ndate: "Fri, 01 May 2026 12:00:00 GMT"\n---\n\nValid RFC-2822 date.\n',
    })
    const summary = await buildSite({
      rootDir: valid.root,
      postsDir: valid.postsDir,
      publicDir: valid.publicDir,
      outDir: valid.outDir,
      siteUrl: 'https://notes.example.com',
    })
    expect(summary.postCount).toBe(2)

    const relativeDate = makeFixture({
      'bad-relative.md': '---\ntitle: Bad Relative\ndate: next week\n---\n\nInvalid date.\n',
    })
    await expect(
      buildSite({
        rootDir: relativeDate.root,
        postsDir: relativeDate.postsDir,
        publicDir: relativeDate.publicDir,
        outDir: relativeDate.outDir,
      }),
    ).rejects.toThrow(/bad-relative\.md.*not a date/i)

    const nonLeapDate = makeFixture({
      'non-leap.md': '---\ntitle: Non Leap\ndate: 2025-02-29\n---\n\nInvalid leap day.\n',
    })
    await expect(
      buildSite({
        rootDir: nonLeapDate.root,
        postsDir: nonLeapDate.postsDir,
        publicDir: nonLeapDate.publicDir,
        outDir: nonLeapDate.outDir,
      }),
    ).rejects.toThrow(/non-leap\.md.*valid calendar date/i)
  })

  it('allows localhost mentions in technical prose and code blocks while rejecting localhost deployment URLs', async () => {
    const routes = effectiveRoutes()
    const proseRelIndex = relIndexPath(routes.postPath('local-dev-guide'))
    const localExampleUrl = ['http:', '//localhost:3000'].join('')
    const { root, postsDir, publicDir, outDir } = makeFixture({
      'local-dev-guide.md': [
        '---',
        'title: Local Dev Guide',
        'date: 2026-05-01',
        'description: Running the preview locally.',
        'tags: [dev]',
        '---',
        '',
        `During local development, start the server and open \`${localExampleUrl}\` in your browser.`,
        '',
        '```bash',
        `curl -i ${localExampleUrl}/health`,
        '```',
        '',
      ].join('\n'),
    })
    const opts = {
      rootDir: root,
      postsDir,
      publicDir,
      outDir,
      siteUrl: 'https://notes.example.com',
      basePath: '/',
    }

    await buildSite(opts)
    const rendered = readFileSync(join(outDir, proseRelIndex), 'utf8')
    expect(rendered).toContain(localExampleUrl)

    await expect(
      buildSite(
        { ...opts, outDir: join(root, 'dist-bad-link') },
        {
          renderPost: async ({ defaultRender }) =>
            (await defaultRender()).replace(
              '</body>',
              `<a href="${localExampleUrl}/docs">Broken local link</a></body>`,
            ),
        },
      ),
    ).rejects.toThrow(/Local deployment URL/i)

    await expect(
      buildSite(
        { ...opts, outDir: join(root, 'dist-bad-canonical') },
        {
          renderPost: async ({ defaultRender }) =>
            (await defaultRender()).replace(
              '</head>',
              `<link rel="canonical" href="${localExampleUrl}/local-dev-guide/" /></head>`,
            ),
        },
      ),
    ).rejects.toThrow(/Local deployment URL/i)
  })

  it('sanitizes hostile Markdown XSS payloads and escapes XML metadata in feeds', async () => {
    const routes = effectiveRoutes()
    const hostileRelIndex = relIndexPath(routes.postPath('security-notes'))
    const { root, postsDir, publicDir, outDir } = makeFixture({
      'security-notes.md': [
        '---',
        'title: "R&D <Security> & \\"Quotes\\" \'2026\'"',
        'date: 2026-05-02',
        'description: "Safe handling of <tags> & \\"entities\\"."',
        'tags: [security]',
        '---',
        '',
        '<script>window.__xss = true</script>',
        '',
        'Check [safe label](javascript:alert(1)) and inline <img src="x" onerror="alert(1)">.',
        '',
      ].join('\n'),
    })

    await buildSite({
      rootDir: root,
      postsDir,
      publicDir,
      outDir,
      siteUrl: 'https://notes.example.com',
      basePath: '/',
    })

    const postHtml = readFileSync(join(outDir, hostileRelIndex), 'utf8')
    expect(postHtml).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i)
    expect(postHtml).not.toMatch(/href\s*=\s*["']\s*javascript:/i)
    expect(postHtml).not.toMatch(/<img\b[^>]*\bonerror\s*=/i)
    expect(postHtml).toContain('safe label')

    const rss = readFileSync(join(outDir, 'rss.xml'), 'utf8')
    const atom = readFileSync(join(outDir, 'atom.xml'), 'utf8')
    expect(rss).toContain('R&amp;D &lt;Security&gt;')
    expect(rss).not.toContain('<Security>')
    expect(atom).toContain('R&amp;D &lt;Security&gt;')
    expect(atom).not.toContain('<Security>')
  })

  it('validates declared metadata fields, tags, and empty bodies and composes isolated seeded-cache hooks without credentials', async () => {
    const missingMeta = makeFixture({
      'missing-author.md':
        '---\ntitle: Missing Author\ndate: 2026-05-03\ndescription: Has description\ntags: [notes]\n---\n\nValid body.\n',
    })
    await expect(
      loadPosts(missingMeta.postsDir, { strict: true, requiredFields: ['author'] }),
    ).rejects.toThrow(/author/i)

    const badTags = makeFixture({
      'bad-tags.md':
        '---\ntitle: Bad Tags\ndate: 2026-05-03\ndescription: Invalid tags type\ntags: not-a-list\n---\n\nValid body.\n',
    })
    await expect(loadPosts(badTags.postsDir)).rejects.toThrow(/invalid "tags"/i)

    const blankTag = makeFixture({
      'blank-tag.md':
        '---\ntitle: Blank Tag\ndate: 2026-05-03\ndescription: Blank tag item\ntags: ["   "]\n---\n\nValid body.\n',
    })
    await expect(loadPosts(blankTag.postsDir)).rejects.toThrow(/invalid "tags"/i)

    const emptyBody = makeFixture({
      'empty-body.md':
        '---\ntitle: Empty Body\ndate: 2026-05-03\ndescription: No body content\ntags: [notes]\n---\n\n   \n',
    })
    await expect(loadPosts(emptyBody.postsDir)).rejects.toThrow(/empty body/i)
    await expect(loadPosts(emptyBody.postsDir, { strict: true })).rejects.toThrow(/empty body/i)

    // Compose isolated seeded-cache enrichment with project hooks cleanly without API credentials.
    const seeded = makeFixture({
      'cached-post.md':
        '---\ntitle: Cached Post\ndate: 2026-05-04\ndescription: Uses seeded cache offline.\ntags: [cache]\n---\n\nOffline body.\n',
    })
    const cacheDir = join(seeded.root, '.cache')
    mkdirSync(cacheDir, { recursive: true })
    const cachePath = join(cacheDir, 'seeded-notes.json')
    writeFileSync(cachePath, JSON.stringify({ 'cached-post': 'Seeded offline note' }))

    const cacheHooks = defineSiteHooks({
      enrichPosts: (posts) => {
        const table = JSON.parse(readFileSync(cachePath, 'utf8')) as Record<string, string>
        return posts.map((post) => ({ ...post, cachedNote: table[post.slug] ?? null }))
      },
      extraFiles: ({ posts }) => ({
        'seeded-cache-report.json': `${JSON.stringify(
          posts.map((post) => ({ slug: post.slug, note: post.cachedNote })),
        )}\n`,
      }),
    })
    const composed = composeSiteHooks(cacheHooks, {
      validateDist: (distDir) => {
        if (!existsSync(join(distDir, 'seeded-cache-report.json'))) {
          throw new Error('Missing seeded-cache-report.json')
        }
      },
    })

    await buildSite(
      {
        rootDir: seeded.root,
        postsDir: seeded.postsDir,
        publicDir: seeded.publicDir,
        outDir: seeded.outDir,
        siteUrl: 'https://notes.example.com',
        basePath: '/',
      },
      composed,
    )
    const report = JSON.parse(
      readFileSync(join(seeded.outDir, 'seeded-cache-report.json'), 'utf8'),
    ) as Array<{ slug: string; note: string | null }>
    expect(report).toEqual([{ slug: 'cached-post', note: 'Seeded offline note' }])
  })
})
