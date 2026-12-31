import { randomBytes } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { AgentSession } from '@molecule/api-agent-transcript'
import { createFileSummaryCache } from '@molecule/api-ai-summarization-llm'
import { readContentDirectory, setProvider as setContentProvider } from '@molecule/api-content'
import { provider as markdownContentProvider } from '@molecule/api-content-markdown'
import { buildSite, DEFAULT_SITE_ROUTES, resolveSiteConfig } from '@molecule/api-static-site'
import {
  type AnnotatablePost,
  createAnnotatedAssetTags,
  createAnnotatedSiteHooks,
  createFixtureSummarizer,
  createMemorySummaryCache,
  prepareAnnotatedDocument,
} from '@molecule/api-static-site/annotated'
import { ProvenancePublicationError } from '@molecule/api-text-provenance'
import { escapeHtml } from '@molecule/app-margin-notes-html'
import { parseMarkdownBlocks } from '@molecule/app-markdown-marked'

import { composeAnnotatedSiteHooks, renderTranscriptLinks } from '../lib/site-hooks.js'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'annotated-docs-example-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

const SAMPLE_GUIDE_MD = [
  'Lead overview explaining our distributed storage protocol across multiple regions.',
  '',
  '## Storage Architecture',
  '',
  'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
  '',
  '- Checksum every segment before replication.',
  '- Checksum every segment before replication.',
].join('\n')

describe('static annotated documentation (@molecule/api-static-site/annotated)', () => {
  it('reuses warm summary cache offline with summarizers: [] using createFixtureSummarizer and createMemorySummaryCache', async () => {
    const cache = createMemorySummaryCache()
    const summarizer = createFixtureSummarizer(
      {
        '*': 'Nodes replicate write-ahead logs across three zones for consistent reads.',
      },
      { model: 'test-summary-model' },
    )

    // 1. Cold pass populates the cache without casts.
    const warm = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cache,
      summarizers: [summarizer],
      sectionPolicy: { headingLevel: 2, minWords: 20, maxWords: 25, maxCharacters: 160 },
      saveCache: true,
    })
    expect(warm.summaries).toHaveLength(1)
    expect(warm.summaries[0]?.available).toBe(true)
    expect(warm.summaries[0]?.cached).toBe(false)
    expect(summarizer.calls).toHaveLength(1)

    // 2. Keyless offline rebuild passes summarizers: [] and serves the verified cache hit.
    const offline = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cache,
      summarizers: [],
      sectionPolicy: { headingLevel: 2, minWords: 20, maxWords: 25, maxCharacters: 160 },
      saveCache: false,
    })
    const row = offline.summaries[0]!
    expect(row.available).toBe(true)
    if (row.available) {
      expect(row.cached).toBe(true)
      expect(row.model).toBe('test-summary-model')
      expect(row.summary).toBe(
        'Nodes replicate write-ahead logs across three zones for consistent reads.',
      )
    }

    // Original authorship stays isolated from auxiliary summary models.
    expect(offline.provenance.words).toBeGreaterThan(25)
    expect(offline.provenance.aiWords).toBe(0)
    expect(offline.provenance.models).toEqual([])
    expect(offline.provenance.auxiliary).toHaveLength(1)
    expect(offline.provenance.auxiliary[0]?.sectionId).toBe('storage-architecture')
    expect(offline.provenance.auxiliary[0]?.contentHash).toBe(row.contentKey)
    expect(offline.layout.hasNotes).toBe(true)
    expect(offline.assets['margin-notes.css']).toContain('[data-mn-root]')
    expect(offline.assets['margin-notes.js']).toBeTruthy()
  })

  it('supports disk cache persistence, terminal failure policies, and strict declared transcript containment', async () => {
    const dir = makeTempDir()
    const cacheFilePath = join(dir, '.cache', 'summaries.json')
    const summarizer = createFixtureSummarizer(
      { '*': 'Nodes replicate write-ahead logs across three zones.' },
      { model: 'disk-summary-model' },
    )

    await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cacheFilePath,
      summarizers: [summarizer],
      sectionPolicy: { minWords: 20 },
      saveCache: true,
    })

    const fromDisk = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cache: createFileSummaryCache(cacheFilePath),
      summarizers: [],
      sectionPolicy: { minWords: 20 },
      saveCache: false,
    })
    expect(fromDisk.summaries[0]?.available).toBe(true)
    expect(fromDisk.summaries[0]?.cached).toBe(true)

    await expect(
      prepareAnnotatedDocument({
        markdown: SAMPLE_GUIDE_MD,
        summarizers: [],
        sectionPolicy: { minWords: 20 },
        failurePolicy: 'throw',
      }),
    ).rejects.toThrow(/provider-missing/)

    const outsideDir = makeTempDir()
    writeFileSync(
      join(outsideDir, 'outside.md'),
      '# Codex conversation\n## User\nHi\n## Assistant\nOk\n',
    )
    const symlinkEscape = join(dir, 'escaped-transcripts')
    symlinkSync(outsideDir, symlinkEscape)
    await expect(
      prepareAnnotatedDocument({
        markdown: SAMPLE_GUIDE_MD,
        transcripts: { rootDir: dir, dir: symlinkEscape, files: ['outside.md'] },
        summarizers: [],
      }),
    ).rejects.toThrow(/escapes/i)

    const unresolvedSession: AgentSession = {
      format: 'codex',
      harness: 'Codex',
      turns: [
        { role: 'user', text: 'Draft the storage architecture section.', files: [] },
        {
          role: 'assistant',
          text: 'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
          files: [],
        },
      ],
    }
    await expect(
      prepareAnnotatedDocument({
        markdown: SAMPLE_GUIDE_MD,
        sessions: [unresolvedSession],
        summarizers: [],
        sectionPolicy: { minWords: 20 },
      }),
    ).rejects.toThrow(ProvenancePublicationError)
  })

  it('wires createAnnotatedSiteHooks, createAnnotatedAssetTags, and safe transcript links', async () => {
    const dir = makeTempDir()
    const transcriptsDir = join(dir, 'transcripts')
    mkdirSync(transcriptsDir, { recursive: true })
    writeFileSync(
      join(transcriptsDir, 'guide.md'),
      [
        '# Codex conversation',
        'Model: author-model-v2',
        '',
        '## User',
        'Explain write-ahead replication.',
        '',
        '## Assistant',
        'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
      ].join('\n'),
    )

    const site = resolveSiteConfig({
      rootDir: dir,
      basePath: '/docs/',
      siteUrl: 'https://docs.example.com',
      loadDotEnv: false,
    })
    const parsed = parseMarkdownBlocks(SAMPLE_GUIDE_MD, { gfm: true }, { basePath: site.basePath })
    const post: AnnotatablePost = {
      slug: 'storage-guide',
      title: 'Storage Guide',
      date: '2026-06-01',
      description: 'Distributed storage overview.',
      tags: ['storage'],
      body: SAMPLE_GUIDE_MD,
      html: parsed.html,
      blocks: parsed.blocks,
      frontMatter: { transcripts: ['guide.md'] },
    }

    const hooks = createAnnotatedSiteHooks({
      cache: createMemorySummaryCache(),
      summarizers: [],
      sectionPolicy: { minWords: 20 },
    })
    const enriched = await hooks.enrichPosts!([post], site)
    expect(enriched[0]?.annotated?.provenance.models).toEqual(['author-model-v2'])
    expect(enriched[0]?.html).toContain('data-mn-root')

    const extra = await hooks.extraFiles!({
      site,
      posts: enriched,
      tags: new Map(),
      routes: DEFAULT_SITE_ROUTES,
    })
    expect(extra['margin-notes.css']).toBeTruthy()
    expect(extra['margin-notes.js']).toBeTruthy()
    expect(extra['posts/storage-guide/provenance.json']).toBeTruthy()
    expect(extra['posts/storage-guide/summaries.json']).toBeTruthy()
    expect(extra['posts/storage-guide/transcripts/guide.md']).toBeTruthy()

    const tags = createAnnotatedAssetTags(site, true)
    expect(tags.headStyles).toContain('/docs/margin-notes.css')
    expect(tags.bodyEndExtra).toContain('/docs/margin-notes.js')
    expect(hooks.watchDirs!(site)).toEqual([transcriptsDir])

    const rawName = 'guide #1 & <draft>.md'
    const linksHtml = renderTranscriptLinks(site, DEFAULT_SITE_ROUTES.postPath('storage-guide'), [
      { outputName: rawName },
    ])
    expect(linksHtml).toContain(
      'href="/docs/posts/storage-guide/transcripts/guide%20%231%20%26%20%3Cdraft%3E.md"',
    )
    expect(linksHtml).toContain(`>${escapeHtml(rawName)}</a>`)
  })

  it('composes hooks with an isolated seeded cache without credentials, validates strict metadata/tags/bodies, allows localhost prose, rejects localhost deployment URLs, and redacts runtime-generated leaked secrets', async () => {
    setContentProvider(markdownContentProvider)
    const dir = makeTempDir()
    const postsDir = join(dir, 'posts')
    const publicDir = join(dir, 'public')
    const outDir = join(dir, 'dist')
    const transcriptsDir = join(dir, 'transcripts')
    const cacheFilePath = join(dir, '.cache', 'summaries.json')
    mkdirSync(postsDir, { recursive: true })
    mkdirSync(publicDir, { recursive: true })
    mkdirSync(transcriptsDir, { recursive: true })
    writeFileSync(join(publicDir, 'site.css'), 'body { margin: 0; }\n')

    const localExampleUrl = ['http:', '//localhost:3000'].join('')
    const guideBody = [
      `Run the local preview server at \`${localExampleUrl}\` before publishing.`,
      '',
      '## Storage Architecture',
      '',
      'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
      '',
      '```bash',
      `curl -i ${localExampleUrl}/health`,
      '```',
    ].join('\n')

    writeFileSync(
      join(postsDir, 'storage-guide.md'),
      [
        '---',
        'title: Storage Guide',
        'date: 2026-06-01',
        'description: Distributed storage overview.',
        'tags: [storage, replication]',
        '---',
        '',
        guideBody,
        '',
      ].join('\n'),
    )

    // Seed isolated cache file via deterministic fixture summarizer (zero live API credentials).
    const seeder = createFixtureSummarizer(
      { '*': 'Nodes replicate write-ahead logs across three zones for consistent reads.' },
      { model: 'seeded-offline-model' },
    )
    await prepareAnnotatedDocument({
      markdown: guideBody,
      cacheFilePath,
      summarizers: [seeder],
      sectionPolicy: { minWords: 20 },
      saveCache: true,
    })

    // Declared-field validation, invalid tags, and empty bodies fail loudly.
    const invalidDir = join(dir, 'invalid-posts')
    mkdirSync(invalidDir, { recursive: true })
    writeFileSync(
      join(invalidDir, 'missing-desc.md'),
      '---\ntitle: Missing Desc\ndate: 2026-06-01\ntags: [storage]\n---\n\nBody.\n',
    )
    await expect(
      readContentDirectory(invalidDir, {
        requiredFields: ['title', 'date', 'description', 'tags'],
      }),
    ).rejects.toThrow(/description/i)

    const loadStrictPosts = async (
      sourceDir: string,
      basePath: string,
    ): Promise<AnnotatablePost[]> => {
      const records = await readContentDirectory(sourceDir, {
        requiredFields: ['title', 'date', 'description', 'tags'],
      })
      return records.map((record) => {
        if (!record.body.trim()) throw new Error(`${record.path}: empty body`)
        const rawTags = record.frontMatter.tags
        if (
          !Array.isArray(rawTags) ||
          rawTags.length === 0 ||
          rawTags.some((tag) => typeof tag !== 'string' || !tag.trim())
        ) {
          throw new Error(`${record.path}: invalid "tags"`)
        }
        const parsed = parseMarkdownBlocks(record.body, { gfm: true }, { basePath })
        return {
          slug: record.slug,
          title: record.title ?? record.slug,
          date: (record.date ?? '').slice(0, 10),
          description: String(record.frontMatter.description).trim(),
          tags: rawTags.map((tag) => tag.trim().toLowerCase()),
          body: record.body,
          html: parsed.html,
          blocks: parsed.blocks,
          frontMatter: record.frontMatter,
        }
      })
    }

    const badTagsDir = join(dir, 'bad-tags')
    mkdirSync(badTagsDir, { recursive: true })
    writeFileSync(
      join(badTagsDir, 'bad-tags.md'),
      '---\ntitle: Bad Tags\ndate: 2026-06-01\ndescription: Bad tags\ntags: not-a-list\n---\n\nBody.\n',
    )
    await expect(loadStrictPosts(badTagsDir, '/')).rejects.toThrow(/invalid "tags"/i)

    const emptyBodyDir = join(dir, 'empty-body')
    mkdirSync(emptyBodyDir, { recursive: true })
    writeFileSync(
      join(emptyBodyDir, 'empty.md'),
      '---\ntitle: Empty Body\ndate: 2026-06-01\ndescription: Missing content\ntags: [storage]\n---\n\n   \n',
    )
    await expect(loadStrictPosts(emptyBodyDir, '/')).rejects.toThrow(/empty body/i)

    // Compose annotated hooks with project hooks and build offline with summarizers: [].
    const hooks = composeAnnotatedSiteHooks<AnnotatablePost>(
      {
        cache: () => createFileSummaryCache(cacheFilePath),
        summarizers: [],
        sectionPolicy: { minWords: 20 },
        env: {},
      },
      {
        validateDist: (distDir) => {
          if (!existsSync(join(distDir, 'margin-notes.css'))) {
            throw new Error('Missing margin-notes.css')
          }
        },
      },
    )

    const renderPage = (title: string, body: string, headStyles = '', bodyEndExtra = ''): string =>
      `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title>${headStyles}<link rel="stylesheet" href="/site.css" /></head><body><h1>${escapeHtml(title)}</h1>${body}${bodyEndExtra}</body></html>`

    const render = {
      homePage: (site: { title: string }) => renderPage(site.title, '<main>Home</main>'),
      postPage: (site: { basePath: string }, post: AnnotatablePost) => {
        const tags = createAnnotatedAssetTags(site, Boolean(post.annotated?.layout.hasNotes))
        return renderPage(
          post.title,
          `<article>${post.html}</article>`,
          tags.headStyles,
          tags.bodyEndExtra,
        )
      },
      tagsPage: () => renderPage('Tags', '<main>Tags</main>'),
      tagPage: (_site: unknown, tag: string) =>
        renderPage(`#${tag}`, `<main>${escapeHtml(tag)}</main>`),
      aboutPage: () => renderPage('About', '<main>About</main>'),
      notFoundPage: () => renderPage('Not Found', '<main>404</main>'),
    }

    const summary = await buildSite<AnnotatablePost>({
      site: {
        rootDir: dir,
        postsDir,
        publicDir,
        outDir,
        siteUrl: 'https://docs.example.com',
        basePath: '/',
        loadDotEnv: false,
      },
      hooks,
      loadPosts: (s) => loadStrictPosts(s.postsDir, s.basePath),
      render,
    })
    expect(summary.postCount).toBe(1)

    // Prose/code mentioning localhost passes while rendered HTML keeps the prose example.
    const postHtml = readFileSync(join(outDir, 'posts', 'storage-guide', 'index.html'), 'utf8')
    expect(postHtml).toContain(localExampleUrl)
    expect(postHtml).toContain('data-mn-root')
    const summariesJson = JSON.parse(
      readFileSync(join(outDir, 'posts', 'storage-guide', 'summaries.json'), 'utf8'),
    ) as Array<{ available: boolean; cached?: boolean; model?: string }>
    expect(summariesJson[0]?.available).toBe(true)
    expect(summariesJson[0]?.cached).toBe(true)
    expect(summariesJson[0]?.model).toBe('seeded-offline-model')

    // Invalid localhost deployment URL in a rendered link is rejected by staged verification.
    await expect(
      buildSite<AnnotatablePost>({
        site: {
          rootDir: dir,
          postsDir,
          publicDir,
          outDir: join(dir, 'dist-bad-url'),
          siteUrl: 'https://docs.example.com',
          basePath: '/',
          loadDotEnv: false,
        },
        hooks: composeAnnotatedSiteHooks<AnnotatablePost>(
          {
            cache: () => createFileSummaryCache(cacheFilePath),
            summarizers: [],
            sectionPolicy: { minWords: 20 },
            env: {},
          },
          {
            renderPost: async ({ defaultRender }) =>
              (await defaultRender()).replace(
                '</body>',
                `<a href="${localExampleUrl}/broken">Broken local deployment link</a></body>`,
              ),
          },
        ),
        loadPosts: (s) => loadStrictPosts(s.postsDir, s.basePath),
        render,
      }),
    ).rejects.toThrow(/Local deployment URL/i)

    // Runtime-generated synthetic secret (no hardcoded key literal) fails verification with redaction.
    const runtimeSecret = ['example', 'secret', randomBytes(12).toString('hex')].join('-')
    const prevKey = process.env.OPENAI_API_KEY
    process.env.OPENAI_API_KEY = runtimeSecret
    try {
      let caught: Error | undefined
      try {
        await buildSite<AnnotatablePost>({
          site: {
            rootDir: dir,
            postsDir,
            publicDir,
            outDir: join(dir, 'dist-leaked-secret'),
            siteUrl: 'https://docs.example.com',
            basePath: '/',
            loadDotEnv: false,
          },
          hooks: composeAnnotatedSiteHooks<AnnotatablePost>(
            {
              cache: () => createFileSummaryCache(cacheFilePath),
              summarizers: [],
              sectionPolicy: { minWords: 20 },
              env: {},
            },
            {
              extraFiles: () => ({ 'leaked.txt': `debug=${runtimeSecret}\n` }),
            },
          ),
          loadPosts: (s) => loadStrictPosts(s.postsDir, s.basePath),
          render,
        })
      } catch (error) {
        caught = error as Error
      }
      expect(caught?.message).toContain('OPENAI_API_KEY')
      expect(caught?.message).not.toContain(runtimeSecret)
    } finally {
      if (prevKey === undefined) delete process.env.OPENAI_API_KEY
      else process.env.OPENAI_API_KEY = prevKey
    }
  })
})
