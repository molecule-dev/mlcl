import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { buildSite } from '../build.js'
import { normalizeBasePath } from '../site.js'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'static-node-test-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('buildSite', () => {
  it('builds HTML pages, feeds, sitemap, llms.txt, and posts.json while excluding drafts', async () => {
    const root = makeTempDir()
    const postsDir = join(root, 'posts')
    const publicDir = join(root, 'public')
    const outDir = join(root, 'dist')
    mkdirSync(postsDir, { recursive: true })
    mkdirSync(publicDir, { recursive: true })
    writeFileSync(join(publicDir, 'site.css'), 'body { margin: 0; }\n')
    writeFileSync(
      join(postsDir, 'hello.md'),
      '---\ntitle: Hello World\ndate: 2026-05-01\ndescription: First post\ntags: [intro]\n---\n\n## Section\n\nBody text.\n',
    )
    writeFileSync(
      join(postsDir, 'secret-draft.md'),
      '---\ntitle: Secret Draft\ndate: 2026-05-02\ndraft: true\n---\n\nUnpublished.\n',
    )

    const summary = await buildSite({
      rootDir: root,
      postsDir,
      publicDir,
      outDir,
      siteUrl: 'https://notes.example.com',
      basePath: '/blog/',
    })

    expect(summary.postCount).toBe(1)
    expect(existsSync(join(outDir, 'index.html'))).toBe(true)
    expect(existsSync(join(outDir, 'site.css'))).toBe(true)
    expect(existsSync(join(outDir, 'posts', 'hello', 'index.html'))).toBe(true)
    expect(existsSync(join(outDir, 'posts', 'secret-draft', 'index.html'))).toBe(false)
    expect(existsSync(join(outDir, '404.html'))).toBe(true)

    const homeHtml = readFileSync(join(outDir, 'index.html'), 'utf8')
    expect(homeHtml).toContain('Hello World')
    expect(homeHtml).not.toContain('Secret Draft')
    expect(homeHtml).toContain('/blog/posts/hello/')
    expect(homeHtml).toContain('/blog/site.css')

    const rssXml = readFileSync(join(outDir, 'rss.xml'), 'utf8')
    expect(rssXml).toContain('https://notes.example.com/blog/posts/hello/')

    const atomXml = readFileSync(join(outDir, 'atom.xml'), 'utf8')
    expect(atomXml).toContain('https://notes.example.com/blog/posts/hello/')

    const sitemapXml = readFileSync(join(outDir, 'sitemap.xml'), 'utf8')
    expect(sitemapXml).toContain('https://notes.example.com/blog/posts/hello/')

    const postsJson = JSON.parse(readFileSync(join(outDir, 'posts.json'), 'utf8')) as Array<{
      slug: string
    }>
    expect(postsJson.map((p) => p.slug)).toEqual(['hello'])
  })

  it('writes nested subpath output when mountBasePath is enabled and rejects traversal paths', async () => {
    const root = makeTempDir()
    const postsDir = join(root, 'posts')
    const publicDir = join(root, 'public')
    const outDir = join(root, 'dist')
    mkdirSync(postsDir, { recursive: true })
    mkdirSync(publicDir, { recursive: true })
    writeFileSync(join(publicDir, 'site.css'), 'body { margin: 0; }\n')
    writeFileSync(
      join(postsDir, 'hello.md'),
      '---\ntitle: Hello Mounted\ndate: 2026-05-01\n---\n\nMounted body.\n',
    )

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
    expect(existsSync(join(outDir, 'blog', 'posts', 'hello', 'index.html'))).toBe(true)
    expect(() => normalizeBasePath('/../escape/')).toThrow(/Invalid BASE_PATH/)
  })

  it('fails staging verification on broken local assets, broken internal links, and leaked secret env vars', async () => {
    const root = makeTempDir()
    const postsDir = join(root, 'posts')
    const publicDir = join(root, 'public')
    const outDir = join(root, 'dist')
    mkdirSync(postsDir, { recursive: true })
    mkdirSync(publicDir, { recursive: true })
    writeFileSync(join(publicDir, 'site.css'), 'body { margin: 0; }\n')
    writeFileSync(
      join(postsDir, 'broken-img.md'),
      '---\ntitle: Broken Image\ndate: 2026-05-01\n---\n\n![Missing](/blog/images/missing.png)\n',
    )

    await expect(
      buildSite({ rootDir: root, postsDir, publicDir, outDir, basePath: '/blog/' }),
    ).rejects.toThrow(/Broken local image.*posts\/broken-img\/index\.html.*\/blog\/images\/missing\.png/)

    writeFileSync(
      join(postsDir, 'broken-img.md'),
      '---\ntitle: Broken Link\ndate: 2026-05-01\n---\n\n[Missing page](/blog/does-not-exist/)\n',
    )
    await expect(
      buildSite({ rootDir: root, postsDir, publicDir, outDir, basePath: '/blog/' }),
    ).rejects.toThrow(/Broken local internal link.*posts\/broken-img\/index\.html.*\/blog\/does-not-exist\//)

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
        await buildSite({ rootDir: root, postsDir, publicDir, outDir, basePath: '/blog/' })
      } catch (err) {
        caught = err as Error
      }
      expect(caught).toBeDefined()
      expect(caught!.message).toContain('DEEPSEEK_API_KEY')
      expect(caught!.message).not.toContain(fakeSecret)
    } finally {
      if (prevKey === undefined) delete process.env.DEEPSEEK_API_KEY
      else process.env.DEEPSEEK_API_KEY = prevKey
    }
  })
})
