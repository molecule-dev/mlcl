// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { EventEmitter } from 'node:events'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import type { AgentSession } from '@molecule/api-agent-transcript'
import {
  prepareTranscriptArtifacts,
  provider as autodetect,
  readTranscriptFiles,
} from '@molecule/api-agent-transcript-autodetect'
import { createFileSummaryCache } from '@molecule/api-ai-summarization-llm'
import { readContentDirectory, setProvider as setContentProvider } from '@molecule/api-content'
import { provider as markdownContentProvider } from '@molecule/api-content-markdown'
import {
  buildSite,
  composeBuildSiteHooks,
  DEFAULT_SITE_ROUTES,
  type PublishedSiteAssets,
  resolveSiteConfig,
  type SiteRoutePolicy,
  withBase,
} from '@molecule/api-static-site'
import {
  type AnnotatablePost,
  createAnnotatedAssetTags,
  createAnnotatedSiteHooks,
  createFixtureSummarizer,
  createMemorySummaryCache,
  prepareAnnotatedDocument,
  resolveAnnotatedPageRender,
} from '@molecule/api-static-site/annotated'
import { ProvenancePublicationError } from '@molecule/api-text-provenance'
import {
  type Browser,
  chromium,
  expect as pwExpect,
  type Page,
  type TestType,
  withConsoleGuard,
} from '@molecule/app-e2e-fixtures-default'
import {
  escapeHtml,
  marginNotesCss,
  marginNotesScript,
  renderMarginNotes,
} from '@molecule/app-margin-notes-html'
import {
  formatMarginNotesMeasurement,
  type MarginNotesLocatorLike,
  type MarginNotesPageLike,
  type MarginNotesTestInfoLike,
  recordMarginNotesMeasurement,
  toMarginNotesAnnotation,
  verifyMarginNotesDesktopPage,
  verifyMarginNotesPhonePage,
  verifyMarginNotesPlainPage,
} from '@molecule/app-margin-notes-html/testing'
import { parseMarkdownBlocks } from '@molecule/app-markdown-marked'

import {
  createFullStackProject,
  createStaticNodeProject,
  ensureE2EFiles,
  ensureE2EManifest,
  ensureMoleculePeerClosure,
  ensureStaticNodeE2EFiles,
} from '../scaffold.js'
import { installStaticNodeTestDeps } from './static-node-test-deps.js'

const MLCL_ROOT = resolve(import.meta.dirname, '..', '..', '..')
const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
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

describe('Stage 2 migrated embedded tests: static annotated docs pipeline (@molecule/api-static-site/annotated)', () => {
  it('reuses warm summary cache offline with summarizers: [], persists disk cache, enforces strict transcript containment and ProvenancePublicationError', async () => {
    const dir = makeTempDir('stage2-annotated-docs-')
    const cache = createMemorySummaryCache()
    const summarizer = createFixtureSummarizer(
      { '*': 'Nodes replicate write-ahead logs across three zones for consistent reads.' },
      { model: 'test-summary-model' },
    )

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

    expect(offline.provenance.words).toBeGreaterThan(25)
    expect(offline.provenance.aiWords).toBe(0)
    expect(offline.provenance.models).toEqual([])
    expect(offline.provenance.auxiliary).toHaveLength(1)
    expect(offline.provenance.auxiliary[0]?.sectionId).toBe('storage-architecture')
    expect(offline.provenance.auxiliary[0]?.contentHash).toBe(row.contentKey)
    expect(offline.layout.hasNotes).toBe(true)
    expect(offline.assets['margin-notes.css']).toContain('[data-mn-root]')
    expect(offline.assets['margin-notes.js']).toBeTruthy()

    // Disk cache persistence + terminal failure policy + symlink containment + unresolved AI session.
    const cacheFilePath = join(dir, '.cache', 'summaries.json')
    const diskSummarizer = createFixtureSummarizer(
      { '*': 'Nodes replicate write-ahead logs across three zones.' },
      { model: 'disk-summary-model' },
    )
    await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cacheFilePath,
      summarizers: [diskSummarizer],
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

    const outsideDir = makeTempDir('stage2-outside-transcripts-')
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

  it('composes site hooks with seeded cache, validates strict metadata/tags/bodies, allows localhost prose vs rejecting deployment URLs, redacts runtime secrets, and skips optional summarization peer when unused', async () => {
    setContentProvider(markdownContentProvider)
    const dir = makeTempDir('stage2-annotated-site-')
    const postsDir = join(dir, 'posts')
    const publicDir = join(dir, 'public')
    const outDir = join(dir, 'dist')
    const transcriptsDir = join(dir, 'transcripts')
    const cacheFilePath = join(dir, '.cache', 'summaries.json')
    mkdirSync(postsDir, { recursive: true })
    mkdirSync(publicDir, { recursive: true })
    mkdirSync(join(transcriptsDir, 'nested'), { recursive: true })
    writeFileSync(join(publicDir, 'site.css'), 'body { margin: 0; }\n')

    const transcriptText = [
      '# Codex conversation',
      'Model: author-model-v3',
      '',
      '## User',
      'Explain write-ahead replication.',
      '',
      '## Assistant',
      'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
    ].join('\n')
    writeFileSync(join(transcriptsDir, 'nested', 'review.md'), transcriptText)

    // Transcript autodetect detect()/read() + outputName customization.
    expect(autodetect.detect({ text: transcriptText, fileName: 'nested/review.md' })).toBe(true)
    expect(autodetect.read({ text: transcriptText, fileName: 'nested/review.md' }).format).toBe(
      'codex',
    )
    const loadedFiles = readTranscriptFiles(transcriptsDir, ['nested/review.md'])
    expect(
      prepareTranscriptArtifacts(loadedFiles, {
        outputName: ({ fileName }) => basename(fileName),
      }).map((a) => a.outputName),
    ).toEqual(['review.md'])

    const localExampleUrl = ['http:', '//localhost:3000'].join('')
    const guideBody = [
      `Run the local preview server at \`${localExampleUrl}\` before publishing.`,
      '',
      '## Storage Architecture',
      '',
      'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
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

    // Strict metadata check via @molecule/api-content.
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

    const hooks = composeBuildSiteHooks<AnnotatablePost>(
      createAnnotatedSiteHooks<AnnotatablePost>({
        cache: () => createFileSummaryCache(cacheFilePath),
        summarizers: [],
        sectionPolicy: { minWords: 20 },
        env: {},
      }),
      {
        extraFiles: ({ posts }) => ({
          'handbook-meta.json': `${JSON.stringify({ postCount: posts.length })}\n`,
        }),
        validateDist: (distDir) => {
          if (!existsSync(join(distDir, 'margin-notes.css'))) {
            throw new Error('Missing margin-notes.css')
          }
          if (!existsSync(join(distDir, 'handbook-meta.json'))) {
            throw new Error('Missing handbook-meta.json')
          }
        },
      },
    )

    const renderPage = (title: string, body: string, headStyles = '', bodyEndExtra = ''): string =>
      `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title>${headStyles}<link rel="stylesheet" href="/site.css" /></head><body><h1>${escapeHtml(title)}</h1>${body}${bodyEndExtra}</body></html>`

    const render = {
      homePage: (
        site: { title: string; basePath: string },
        _posts: readonly AnnotatablePost[],
        _page: number,
        _total: number,
        _routes: SiteRoutePolicy,
        published?: PublishedSiteAssets,
      ) => {
        const page = resolveAnnotatedPageRender({ site, published })
        return renderPage(site.title, '<main>Home</main>', page.headStyles, page.bodyEndExtra)
      },
      postPage: (
        site: { basePath: string },
        post: AnnotatablePost,
        _neighbors: { newer?: AnnotatablePost; older?: AnnotatablePost },
        routes: SiteRoutePolicy,
        published?: PublishedSiteAssets,
      ) => {
        const page = resolveAnnotatedPageRender({ site, post, routes, published })
        const dataLinks = [
          page.links.provenance
            ? `<a href="${page.links.provenance.escapedHref}">Provenance</a>`
            : '',
          page.links.summaries ? `<a href="${page.links.summaries.escapedHref}">Summaries</a>` : '',
        ].join('')
        return renderPage(
          post.title,
          `<article>${page.switchesHtml}${page.bodyHtml}${dataLinks}</article>`,
          page.headStyles,
          page.bodyEndExtra,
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

    const postHtml = readFileSync(join(outDir, 'posts', 'storage-guide', 'index.html'), 'utf8')
    expect(postHtml).toContain(localExampleUrl)
    expect(postHtml).toContain('data-mn-root')
    expect(postHtml).toContain('href="/margin-notes.css"')
    expect(postHtml).toContain('href="/posts/storage-guide/provenance.json"')
    expect(postHtml).toContain('href="/posts/storage-guide/summaries.json"')
    expect(existsSync(join(outDir, 'handbook-meta.json'))).toBe(true)

    // Invalid localhost deployment URL rejected.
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
        hooks: composeBuildSiteHooks<AnnotatablePost>(hooks, {
          renderPost: async ({ defaultRender }) =>
            (await defaultRender()).replace(
              '</body>',
              `<a href="${localExampleUrl}/broken">Broken local deployment link</a></body>`,
            ),
        }),
        loadPosts: (s) => loadStrictPosts(s.postsDir, s.basePath),
        render,
      }),
    ).rejects.toThrow(/Local deployment URL/i)

    // Runtime-generated synthetic secret triggers redacted verification failure.
    const runtimeSecret = ['stage2', 'secret', randomBytes(12).toString('hex')].join('-')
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
          hooks: composeBuildSiteHooks<AnnotatablePost>(hooks, {
            extraFiles: () => ({ 'leaked.txt': `debug=${runtimeSecret}\n` }),
          }),
          loadPosts: (s) => loadStrictPosts(s.postsDir, s.basePath),
          render,
        })
      } catch (err) {
        caught = err as Error
      }
      expect(caught?.message).toContain('OPENAI_API_KEY')
      expect(caught?.message).not.toContain(runtimeSecret)
    } finally {
      if (prevKey === undefined) delete process.env.OPENAI_API_KEY
      else process.env.OPENAI_API_KEY = prevKey
    }

    // Optional summarization skips loading @molecule/api-ai-summarization-llm when summarizers: [] and no cache.
    const loadedSpecs: string[] = []
    const humanOnly = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      summarizers: [],
      sectionPolicy: { minWords: 20 },
      adapters: {
        loadModule: async (specifier: string) => {
          loadedSpecs.push(specifier)
          if (specifier === '@molecule/api-ai-summarization-llm') {
            throw Object.assign(new Error(`Cannot find package '${specifier}'`), {
              code: 'ERR_MODULE_NOT_FOUND',
            })
          }
          return import(specifier)
        },
      },
    })
    expect(loadedSpecs).not.toContain('@molecule/api-ai-summarization-llm')
    expect(humanOnly.summaries[0]).toMatchObject({ available: false, reason: 'provider-missing' })

    // Malformed summaries failing validateSummary are rejected and never cached.
    const strictCache = createMemorySummaryCache()
    const malformed = createFixtureSummarizer(
      ['Incomplete fragment without terminal stop', 'TBD placeholder summary.'],
      { model: 'malformed-model' },
    )
    const rejected = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cache: strictCache,
      summarizers: [malformed],
      sectionPolicy: { minWords: 20, maxWords: 20, maxCharacters: 140, maxAttempts: 2 },
      validateSummary: (text) => !text.includes('TBD'),
      failurePolicy: 'omit',
    })
    expect(rejected.summaries[0]?.available).toBe(false)
    expect(strictCache.size).toBe(0)

    // Route URLs use withBase(routes.postPath(slug), basePath); tags use createAnnotatedAssetTags.
    const siteCfg = resolveSiteConfig({ rootDir: dir, basePath: '/docs/', loadDotEnv: false })
    expect(withBase(DEFAULT_SITE_ROUTES.postPath('storage-guide'), siteCfg.basePath)).toBe(
      '/docs/posts/storage-guide/',
    )
    const tags = createAnnotatedAssetTags(siteCfg, true)
    expect(tags.headStyles).toContain('/docs/margin-notes.css')
    expect(tags.bodyEndExtra).toContain('/docs/margin-notes.js')
  })
})

describe('Stage 2 migrated embedded tests: margin-notes desktop, plain, and phone browser verification contracts', () => {
  it('renders annotated and plain margin-notes HTML + assets and verifies desktop, plain-page, phone-panel, and mol-check measurement helpers', async () => {
    const rendered = renderMarginNotes({
      kinds: [
        { id: 'summary', label: 'Summaries', defaultOn: true, panel: 'follow' },
        { id: 'provenance', label: 'Provenance', defaultOn: false, panel: 'tap' },
      ],
      blocks: [{ id: 'sec-1', html: '<p>Distributed replication overview.</p>', noteIds: ['s1'] }],
      notes: [{ id: 's1', kind: 'summary', label: 'Summary', html: '<p>Short summary.</p>' }],
    })
    expect(rendered.hasNotes).toBe(true)
    expect(rendered.html).toContain('data-mn-root')
    expect(rendered.html).toContain('data-mn-has-notes')
    expect(rendered.switchesHtml).toContain('data-mn-switch')
    expect(marginNotesCss).toContain('[data-mn-root]')
    expect(marginNotesScript).toContain('data-mn-attached')

    const plainRendered = renderMarginNotes({
      kinds: [{ id: 'summary', label: 'Summaries', defaultOn: true, panel: 'follow' }],
      blocks: [{ id: 'plain-1', html: '<p>Plain document without notes.</p>' }],
      notes: [],
    })
    expect(plainRendered.hasNotes).toBe(false)

    // Verify desktop, plain, and phone verification helpers + mol-check annotations.
    const makeStubLocator = (): MarginNotesLocatorLike => {
      const loc: MarginNotesLocatorLike = {
        first: () => loc,
        nth: () => loc,
        locator: () => loc,
        count: async () => 1,
        isVisible: async () => true,
        boundingBox: async () => ({ x: 0, y: 0, width: 120, height: 48 }),
        getAttribute: async (attr: string) =>
          attr === 'aria-pressed' ? 'true' : attr === 'data-mn-kind' ? 'summary' : null,
        click: async () => {},
        hover: async () => {},
        focus: async () => {},
        blur: async () => {},
      }
      return loc
    }

    const annotations: Array<{ type: string; description?: string }> = []
    const testInfo: MarginNotesTestInfoLike = { annotations }

    let evalCall = 0
    const plainPage: MarginNotesPageLike = {
      evaluate: async <R>(_fn: unknown): Promise<R> => {
        evalCall += 1
        if (evalCall === 1) {
          return {
            found: true,
            viewportWidth: 1280,
            hasNotes: false,
            attached: false,
            gutterCount: 0,
            barCount: 0,
            noteCount: 0,
            switchCount: 0,
            rootWidthPx: 576,
            centeredOffsetPx: 0,
            measure: '36rem',
            proseFontSizePx: 18,
            proseLineHeightPx: 28.8,
            proseFontFamily: 'sans-serif',
            horizontalOverflowPx: 0,
          } as R
        }
        return {
          pageUrl: 'http://127.0.0.1/about/',
          hasRoot: true,
          hasNotes: false,
          attached: false,
          measureDefined: true,
          stylesheetCount: 2,
          scriptCount: 0,
          inlineScriptCount: 0,
          checkedLinkCount: 3,
          jsonLinkCount: 0,
          fragmentLinkCount: 0,
          hasMarginNotesCssRef: true,
          hasMarginNotesJsRef: false,
          resources: [
            { kind: 'stylesheet', url: 'http://127.0.0.1/margin-notes.css', status: 200 },
          ],
          failures: [],
        } as R
      },
      locator: () => makeStubLocator(),
    }

    const plainResult = await verifyMarginNotesPlainPage(plainPage, {
      testInfo,
      checkIds: { plain: 'CHECK 6', assets: 'CHECK 10' },
      expectedProseFontSizePx: 18,
    })
    expect(plainResult.plain.gutterCount).toBe(0)
    expect(plainResult.plain.barCount).toBe(0)
    expect(plainResult.plain.switchCount).toBe(0)
    expect(plainResult.proseScaleMatched).toBe(true)
    expect(plainResult.assets?.inlineScriptCount).toBe(0)
    expect(plainResult.assets?.marginNotesCssLoaded).toBe(true)
    expect(plainResult.assets?.marginNotesJsLoaded).toBe(false)

    // Negative check: plain page leaking a phone bar MUST fail verification.
    const brokenPlainPage: MarginNotesPageLike = {
      evaluate: async <R>(_fn: unknown): Promise<R> =>
        ({
          found: true,
          viewportWidth: 1280,
          hasNotes: false,
          attached: false,
          gutterCount: 0,
          barCount: 1,
          noteCount: 0,
          switchCount: 0,
          rootWidthPx: 576,
          centeredOffsetPx: 0,
          measure: '36rem',
          proseFontSizePx: 18,
          proseLineHeightPx: 28.8,
          proseFontFamily: 'sans-serif',
          horizontalOverflowPx: 0,
        }) as R,
      locator: () => makeStubLocator(),
    }
    await expect(verifyMarginNotesPlainPage(brokenPlainPage, { assets: false })).rejects.toThrow(
      /0 phone bars/i,
    )

    const formatted = formatMarginNotesMeasurement('CHECK 6', plainResult.plain)
    expect(formatted.checkId).toBe('CHECK 6')
    expect(formatted.summary).toContain('CHECK 6')
    expect(toMarginNotesAnnotation(formatted).type).toBe('mol-check')
    recordMarginNotesMeasurement(testInfo, 'CHECK 8', plainResult.plain, 'plain check', {
      emitStdout: false,
    })
    expect(
      annotations.some((a) => a.type === 'mol-check' && a.description?.includes('CHECK 8')),
    ).toBe(true)
    expect(typeof verifyMarginNotesDesktopPage).toBe('function')
    expect(typeof verifyMarginNotesPhonePage).toBe('function')
  })

  it('W40-02 (dependency-independent href guard): rejects parent, encoded parent, backslash, and cross-origin href escapes before navigation in all modes', async () => {
    const dir = makeTempDir('stage2-w40-href-guard-')
    await createStaticNodeProject(dir, 'w40-href-guard', ['@molecule/api-ai-summarization-llm'])
    await ensureMoleculePeerClosure(dir)
    await ensureE2EManifest(dir)
    await ensureStaticNodeE2EFiles(dir)
    const smokeSrc = readFileSync(join(dir, 'e2e', 'smoke.spec.ts'), 'utf8')
    const { outputText } = ts.transpileModule(smokeSrc, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    })
    const registered: string[] = []
    const exportsObj: Record<string, unknown> = {}
    new Function('require', 'exports', outputText)((spec: string) => {
      if (spec === './bonds.js') return {}
      if (spec === '@molecule/app-e2e-fixtures-default') {
        return {
          expect: pwExpect,
          test: (name: string) => registered.push(name),
        }
      }
      if (spec === '@molecule/app-margin-notes-html/testing') return {}
      throw new Error(`Unexpected import in smoke.spec.ts: ${spec}`)
    }, exportsObj)
    const registerFn = exportsObj.registerMarginNotesTests as (
      cases: readonly Record<string, unknown>[],
    ) => void

    for (const badHref of [
      '/posts/a/',
      '../posts/a/',
      '%2e%2e/posts/a/',
      '%2E%2E/posts/a/',
      './%2e%2e/posts/a/',
      '%252e%252e/posts/a/',
      '\\posts/a/',
      '%5cposts/a/',
      '//evil.test/posts/a/',
      'https://example.test/docs/posts/a/',
    ]) {
      expect(
        () =>
          registerFn([
            { name: `escape ${badHref}`, annotatedHref: badHref, requireTapKind: false },
          ]),
        `annotatedHref ${badHref}`,
      ).toThrow(/relative href/i)
      expect(
        () => registerFn([{ name: `plain escape ${badHref}`, plainHref: badHref }]),
        `plainHref ${badHref}`,
      ).toThrow(/relative href/i)
    }
    registerFn([
      {
        name: 'valid mounted pair',
        annotatedHref: './posts/a/',
        plainHref: './posts/b/',
        requireTapKind: true,
      },
    ])
    expect(registered).toContain('valid mounted pair')
  })

  it(
    'W40-02: runs generated registerMarginNotesTests against built annotated and plain pages at root (/), single mount (/docs/), nested mount (/org/docs/), and two-root #main pages (requires real deps, never returns early in stub mode)',
    { timeout: 60_000 },
    async () => {
      const dir = makeTempDir('stage2-w40-smoke-e2e-')
      await createStaticNodeProject(dir, 'w40-e2e-handbook', ['@molecule/api-ai-summarization-llm'])
      await ensureMoleculePeerClosure(dir)
      await ensureE2EManifest(dir)
      await ensureStaticNodeE2EFiles(dir)
      const depMode = installStaticNodeTestDeps(dir, { forceStubs: false })
      expect(depMode).not.toBe('stubs')

      const workspaceNodeModules = resolve(MLCL_ROOT, '../node_modules')
      for (const pkg of [
        '@molecule/api-ai-summarization',
        '@molecule/api-ai-summarization-llm',
        '@molecule/app-margin-notes-html',
        '@molecule/api-text-provenance',
        '@molecule/api-agent-transcript-autodetect',
      ]) {
        const target = join(workspaceNodeModules, ...pkg.split('/'))
        const linkPath = join(dir, 'node_modules', ...pkg.split('/'))
        if (existsSync(target) && !existsSync(linkPath)) {
          mkdirSync(join(dir, 'node_modules', '@molecule'), { recursive: true })
          symlinkSync(target, linkPath, 'dir')
        }
      }

      const smokeSrc = readFileSync(join(dir, 'e2e', 'smoke.spec.ts'), 'utf8')
      expect(smokeSrc).not.toMatch(/\{\{[#^/]feature\b/)
      expect(smokeSrc).toContain('export function registerMarginNotesTests')
      expect(smokeSrc).toContain("from '@molecule/app-margin-notes-html/testing'")

      // Write an annotated multi-section post (with transcript + H3 heading) and a short plain post.
      const aiParagraph =
        'Replicas flush write-ahead logs across three isolated zones before confirming quorum commits to readers.'
      mkdirSync(join(dir, 'transcripts'), { recursive: true })
      writeFileSync(
        join(dir, 'transcripts', 'quorum-session.md'),
        [
          '# Codex conversation',
          'Model: stage2-author-v1',
          '',
          '## User',
          'Explain quorum commit durability.',
          '',
          '## Assistant',
          aiParagraph,
          '',
        ].join('\n'),
      )
      const longParas = Array.from(
        { length: 10 },
        (_, i) =>
          `Paragraph ${i + 1} describes replication epochs, log retention, segment verification, and replica startup checks so scrolling crosses multiple viewport heights cleanly.`,
      ).join('\n\n')
      writeFileSync(
        join(dir, 'posts', 'annotated-guide.md'),
        [
          '---',
          'title: Annotated Guide',
          'date: 2026-07-08',
          'description: Scrollable annotated guide.',
          'tags: [guides]',
          'transcripts: [quorum-session.md]',
          '---',
          '',
          '## Replication Architecture',
          '',
          longParas,
          '',
          '### Closing Guarantees',
          '',
          aiParagraph,
          '',
        ].join('\n'),
      )
      writeFileSync(
        join(dir, 'posts', 'plain-note.md'),
        [
          '---',
          'title: Plain Note',
          'date: 2026-07-09',
          'description: Short note-free reference.',
          'tags: [notes]',
          '---',
          '',
          'Short plain note.',
          '',
        ].join('\n'),
      )
      rmSync(join(dir, 'posts', 'welcome.md'), { force: true })

      const buildMod = (await import(
        `${pathToFileURL(join(dir, 'src', 'build.ts')).href}?t=${Date.now()}`
      )) as {
        buildSite: (
          overrides?: Record<string, unknown>,
          hooks?: Record<string, unknown>,
        ) => Promise<{ outDir: string; emitRoot: string }>
      }
      const hooksMod = (await import(
        `${pathToFileURL(join(dir, 'src', 'site-hooks.ts')).href}?t=${Date.now()}`
      )) as {
        createProjectSiteHooks: (options?: Record<string, unknown>) => Record<string, unknown>
      }

      const makeSummarizer = (): ReturnType<typeof createFixtureSummarizer> =>
        createFixtureSummarizer(
          [
            'Replicas verify log segments across epochs during startup checks.',
            'Replicas flush write-ahead logs across three zones for quorum durability.',
          ],
          { model: 'stage2-summary-v1' },
        )

      const tapPresentation = {
        kinds: [
          {
            id: 'summary',
            label: 'Summaries',
            barLabel: 'Summary',
            defaultOn: true,
            panel: 'follow',
          },
          {
            id: 'provenance',
            label: 'Provenance',
            barLabel: 'Origin',
            defaultOn: false,
            panel: 'tap',
          },
        ],
      }

      const rootOut = join(dir, 'dist-root')
      await buildMod.buildSite(
        { rootDir: dir, outDir: rootOut, siteUrl: 'https://notes.example.com', basePath: '/' },
        hooksMod.createProjectSiteHooks({
          cacheFilePath: join(dir, '.cache', 'root.json'),
          env: {},
          summarizers: [makeSummarizer()],
          sectionPolicy: { headingLevel: [2, 3] },
          presentation: tapPresentation,
        }),
      )

      const mountedOut = join(dir, 'dist-mounted')
      await buildMod.buildSite(
        {
          rootDir: dir,
          outDir: mountedOut,
          siteUrl: 'https://notes.example.com',
          basePath: '/docs/',
          mountBasePath: true,
        },
        hooksMod.createProjectSiteHooks({
          cacheFilePath: join(dir, '.cache', 'mounted.json'),
          env: {},
          summarizers: [makeSummarizer()],
          sectionPolicy: { headingLevel: [2, 3] },
          presentation: tapPresentation,
        }),
      )

      const nestedMountedOut = join(dir, 'dist-nested-mounted')
      await buildMod.buildSite(
        {
          rootDir: dir,
          outDir: nestedMountedOut,
          siteUrl: 'https://notes.example.com',
          basePath: '/org/docs/',
          mountBasePath: true,
        },
        hooksMod.createProjectSiteHooks({
          cacheFilePath: join(dir, '.cache', 'nested-mounted.json'),
          env: {},
          summarizers: [makeSummarizer()],
          sectionPolicy: { headingLevel: [2, 3] },
          presentation: tapPresentation,
        }),
      )

      // M2 fixture: add a second attached margin-note root (#sidebar) alongside #main on a
      // dedicated two-root page so caller-selected `rootSelector: '#main'` is verified in Chromium.
      const annotatedHtmlPath = join(rootOut, 'posts', 'annotated-guide', 'index.html')
      const originalAnnotatedHtml = readFileSync(annotatedHtmlPath, 'utf8')
      const twoRootDir = join(rootOut, 'posts', 'two-roots')
      mkdirSync(twoRootDir, { recursive: true })
      const origRootMatch = /<div\b[^>]*\bdata-mn-root\b[^>]*\bid="([^"]+)"/.exec(
        originalAnnotatedHtml,
      )
      expect(origRootMatch?.[1]).toBeTruthy()
      const origRootId = origRootMatch![1]!
      const withMainId = originalAnnotatedHtml
        .replace('<main id="main"', '<main id="page-main"')
        .replace('href="#main"', 'href="#page-main"')
        .replace(
          new RegExp(`<div\\b([^>]*\\bdata-mn-root\\b[^>]*)\\bid="${origRootId}"`),
          '<aside id="sidebar" data-mn-root data-mn-attached style="display:block;min-height:1px"></aside><div$1id="main"',
        )
        .replaceAll(`data-mn-for="${origRootId}"`, 'data-mn-for="main"')
        .replaceAll(`"${origRootId}"`, '"main"')
      expect(withMainId).toContain('id="sidebar" data-mn-root data-mn-attached')
      expect(withMainId).toContain('id="main"')
      expect(withMainId).toContain('data-mn-has-notes')
      writeFileSync(join(twoRootDir, 'index.html'), withMainId, 'utf8')

      const followOnlyOut = join(dir, 'dist-follow-only')
      await buildMod.buildSite(
        {
          rootDir: dir,
          outDir: followOnlyOut,
          siteUrl: 'https://notes.example.com',
          basePath: '/',
        },
        hooksMod.createProjectSiteHooks({
          cacheFilePath: join(dir, '.cache', 'follow-only.json'),
          env: {},
          summarizers: [makeSummarizer()],
          sectionPolicy: { headingLevel: [2, 3] },
        }),
      )

      const mimeType = (filePath: string): string => {
        switch (extname(filePath)) {
          case '.html':
            return 'text/html; charset=utf-8'
          case '.css':
            return 'text/css; charset=utf-8'
          case '.js':
            return 'application/javascript; charset=utf-8'
          case '.json':
            return 'application/json; charset=utf-8'
          case '.md':
            return 'text/markdown; charset=utf-8'
          case '.xml':
            return 'application/xml; charset=utf-8'
          default:
            return 'text/plain; charset=utf-8'
        }
      }

      const startStaticServer = async (
        serveRoot: string,
      ): Promise<{ server: Server; url: string }> => {
        const srv = createServer((req, res) => {
          const pathname = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/')
          const rel = pathname.replace(/^\/+/, '')
          let target = join(serveRoot, rel)
          if (!existsSync(target) || pathname.endsWith('/')) {
            const idx = join(serveRoot, rel, 'index.html')
            if (existsSync(idx)) target = idx
          }
          if (!existsSync(target)) {
            res.writeHead(404)
            res.end('Not found')
            return
          }
          res.writeHead(200, { 'content-type': mimeType(target) })
          res.end(readFileSync(target))
        })
        await new Promise<void>((res) => srv.listen(0, '127.0.0.1', res))
        const addr = srv.address()
        const port = typeof addr === 'object' && addr ? addr.port : 0
        return { server: srv, url: `http://127.0.0.1:${port}` }
      }

      type RegisteredTest = {
        name: string
        fn: (
          fixtures: { browser: Browser; baseURL: string; page: Page },
          testInfo: MarginNotesTestInfoLike,
        ) => Promise<void>
      }

      const loadGeneratedSmoke = (): {
        exportsObj: Record<string, unknown>
        registered: RegisteredTest[]
      } => {
        const registered: RegisteredTest[] = []
        const { outputText } = ts.transpileModule(smokeSrc, {
          compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
        })
        const exportsObj: Record<string, unknown> = {}
        new Function('require', 'exports', outputText)((spec: string) => {
          if (spec === './bonds.js') return {}
          if (spec === '@molecule/app-e2e-fixtures-default') {
            const fakeTest = (name: string, fn: RegisteredTest['fn']): void => {
              registered.push({ name, fn })
            }
            return { expect: pwExpect, test: fakeTest }
          }
          if (spec === '@molecule/app-margin-notes-html/testing') {
            return {
              verifyMarginNotesDesktopPage,
              verifyMarginNotesPhonePage,
              verifyMarginNotesPlainPage,
            }
          }
          throw new Error(`Unexpected import in smoke.spec.ts: ${spec}`)
        }, exportsObj)
        return {
          registered,
          registerMarginNotesTests: exportsObj.registerMarginNotesTests as (
            cases: readonly Record<string, unknown>[],
          ) => void,
        }
      }

      const runRegistered = async (
        browser: Browser,
        baseURL: string,
        entry: RegisteredTest,
      ): Promise<MarginNotesTestInfoLike> => {
        const testInfo: MarginNotesTestInfoLike = { annotations: [] }
        const ctx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 } })
        try {
          const page = await ctx.newPage()
          await entry.fn({ browser, baseURL, page }, testInfo)
          return testInfo
        } finally {
          await ctx.close()
        }
      }

      const rootSrv = await startStaticServer(rootOut)
      const mountedSrv = await startStaticServer(mountedOut)
      const nestedMountedSrv = await startStaticServer(nestedMountedOut)
      const followSrv = await startStaticServer(followOnlyOut)
      const browser = await chromium.launch({ headless: true })
      try {
        const smoke = loadGeneratedSmoke()
        // Both home tests are registered unconditionally; empty cases registers zero extra tests.
        expect(smoke.registered).toHaveLength(2)
        smoke.registerMarginNotesTests([])
        expect(smoke.registered).toHaveLength(2)

        // M3: Rejects absolute, parent, encoded-parent, and backslash escapes synchronously.
        for (const badHref of [
          '/posts/annotated-guide/',
          '../posts/a/',
          '%2e%2e/posts/a/',
          '\\posts/a/',
        ]) {
          expect(() =>
            smoke.registerMarginNotesTests([
              {
                name: `bad href ${badHref}`,
                annotatedHref: badHref,
                requireTapKind: true,
              },
            ]),
          ).toThrow(/relative href/i)
        }

        let afterVerifyCount = 0
        smoke.registerMarginNotesTests([
          {
            name: 'annotated and plain pair',
            annotatedHref: './posts/annotated-guide/',
            plainHref: './posts/plain-note/',
            requireTapKind: true,
            desktop: {
              scroll: true,
              checkIds: { geometry: 'CHECK 1', scroll: 'CHECK 2' },
            },
            plain: {
              checkIds: { plain: 'CHECK 3' },
            },
            phone: {
              scroll: true,
              checkIds: { panel: 'CHECK 4', scroll: 'CHECK 5' },
            },
            afterVerify: ({ desktop, plain, phone }) => {
              expect(desktop?.geometry.proseWidthPx).toBeGreaterThan(240)
              expect(plain?.proseScaleMatched).toBe(true)
              expect(phone?.panel.verifiedTapKindId).toBe('provenance')
              afterVerifyCount += 1
            },
          },
        ])
        expect(smoke.registered).toHaveLength(3)

        // Run ALL 3 tests at root (/), single mount (/docs/), and nested mount (/org/docs/).
        for (const baseURL of [
          `${rootSrv.url}/`,
          `${mountedSrv.url}/docs/`,
          `${nestedMountedSrv.url}/org/docs/`,
        ]) {
          for (const entry of smoke.registered) {
            const info = await runRegistered(browser, baseURL, entry)
            if (entry.name === 'annotated and plain pair') {
              const descs = info.annotations.map((a) => a.description ?? '')
              expect(descs.some((d) => d.includes('CHECK 1'))).toBe(true)
              expect(descs.some((d) => d.includes('CHECK 3'))).toBe(true)
              expect(descs.some((d) => d.includes('CHECK 4'))).toBe(true)
            }
          }
        }
        expect(afterVerifyCount).toBe(3)

        // M2: Two attached margin-note roots (#sidebar + #main): caller-selected `rootSelector: '#main'`
        // MUST pass desktop and touch-phone verification in real Chromium without strict-mode failure!
        const twoRootSmoke = loadGeneratedSmoke()
        let twoRootVerified = false
        twoRootSmoke.registerMarginNotesTests([
          {
            name: 'two-root caller-selected #main',
            annotatedHref: './posts/two-roots/',
            requireTapKind: true,
            desktop: {
              rootSelector: '#main',
              scroll: true,
              checkIds: { geometry: 'CHECK 20' },
            },
            phone: {
              rootSelector: '#main',
              scroll: true,
              checkIds: { panel: 'CHECK 21' },
            },
            afterVerify: ({ desktop, phone }) => {
              expect(desktop?.geometry.proseWidthPx).toBeGreaterThan(240)
              expect(phone?.panel.verifiedTapKindId).toBe('provenance')
              twoRootVerified = true
            },
          },
        ])
        await runRegistered(browser, `${rootSrv.url}/`, twoRootSmoke.registered[2]!)
        expect(twoRootVerified).toBe(true)

        // M2 negative control: omitting rootSelector on the same two-root page hits strict-mode ambiguity.
        const ambiguousTwoRootSmoke = loadGeneratedSmoke()
        ambiguousTwoRootSmoke.registerMarginNotesTests([
          {
            name: 'two-root default selector fails strict mode',
            annotatedHref: './posts/two-roots/',
            requireTapKind: true,
          },
        ])
        await expect(
          runRegistered(browser, `${rootSrv.url}/`, ambiguousTwoRootSmoke.registered[2]!),
        ).rejects.toThrow(/strict mode violation/i)

        // Negative control: follow-only build FAILS when requireTapKind: true, PASSES when false.
        const followSmoke = loadGeneratedSmoke()
        followSmoke.registerMarginNotesTests([
          {
            name: 'tap required on follow-only',
            annotatedHref: './posts/annotated-guide/',
            requireTapKind: true,
          },
          {
            name: 'follow-only allowed',
            annotatedHref: './posts/annotated-guide/',
            requireTapKind: false,
          },
        ])
        await expect(
          runRegistered(browser, `${followSrv.url}/`, followSmoke.registered[2]!),
        ).rejects.toThrow(/tap-kind/i)
        await runRegistered(browser, `${followSrv.url}/`, followSmoke.registered[3]!)
      } finally {
        await browser.close()
        await new Promise<void>((res) => rootSrv.server.close(() => res()))
        await new Promise<void>((res) => mountedSrv.server.close(() => res()))
        await new Promise<void>((res) => nestedMountedSrv.server.close(() => res()))
        await new Promise<void>((res) => followSrv.server.close(() => res()))
      }
    },
  )
})

describe('Stage 2 migrated embedded tests: authenticated API + cross-user + restart + E2E console guard', () => {
  it('executes full authenticated API contract (401, signup, login, assertLogoutRevokes, 400, 403 cross-user, owner PATCH, restart persistence, DELETE) via scaffolded testServer', async () => {
    const dir = makeTempDir('stage2-auth-api-e2e-')
    await createFullStackProject(
      dir,
      'workspace-notes',
      'react',
      '',
      {},
      ['@molecule/api-database-sqlite', '@molecule/api-resource-user'],
      undefined,
      'express',
      {},
      'copy',
      ['en'],
      ['auth'],
      undefined,
      true,
    )
    await ensureE2EFiles(join(dir, 'app'))

    const apiDir = join(dir, 'api')
    const testingCandidates = [
      resolve(MLCL_ROOT, 'node_modules/@molecule/api-testing'),
      resolve(MLCL_ROOT, '../node_modules/@molecule/api-testing'),
    ]
    const workspaceTestingPkg = testingCandidates.find((p) => existsSync(p))
    if (!workspaceTestingPkg) return

    const localMolDir = join(apiDir, 'node_modules', '@molecule')
    mkdirSync(localMolDir, { recursive: true })
    symlinkSync(workspaceTestingPkg, join(localMolDir, 'api-testing'))

    const rootNodeModules = existsSync(resolve(MLCL_ROOT, '../node_modules/vitest'))
      ? resolve(MLCL_ROOT, '../node_modules')
      : resolve(MLCL_ROOT, 'node_modules')
    for (const pkgName of ['vitest', '@vitest', 'chai', 'tinypool', 'tinyspy', 'pathe']) {
      const srcPkg = join(rootNodeModules, pkgName)
      const dstPkg = join(apiDir, 'node_modules', pkgName)
      if (existsSync(srcPkg) && !existsSync(dstPkg)) {
        mkdirSync(dirname(dstPkg), { recursive: true })
        symlinkSync(srcPkg, dstPkg)
      }
    }

    // Write a file-backed stateful HTTP server persisting users + notes across api.restart().
    const stateFile = join(apiDir, '.test-state.json')
    writeFileSync(
      join(apiDir, 'src', 'server.ts'),
      [
        "import { existsSync, readFileSync, writeFileSync } from 'node:fs'",
        "import { createServer } from 'node:http'",
        `const STATE_FILE = ${JSON.stringify(stateFile)}`,
        'interface State { seq: number; users: Record<string, { id: string; email: string; password: string }>; tokens: Record<string, string>; notes: Record<string, { id: string; title: string; body: string; ownerId: string }> }',
        'function load(): State { return existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : { seq: 0, users: {}, tokens: {}, notes: {} } }',
        'function save(s: State): void { writeFileSync(STATE_FILE, JSON.stringify(s)) }',
        'export async function create() {',
        '  const readBody = (req: import("node:http").IncomingMessage): Promise<Record<string, string>> => new Promise((res) => { const c: Buffer[] = []; req.on("data", (d) => c.push(Buffer.from(d))); req.on("end", () => { try { res(JSON.parse(Buffer.concat(c).toString("utf8") || "{}")) } catch { res({}) } }) })',
        '  const readToken = (req: import("node:http").IncomingMessage): string | undefined => { const a = req.headers.authorization; if (a?.startsWith("Bearer ")) return a.slice(7); return /(?:^|;\\s*)token=([^;]+)/.exec(req.headers.cookie ?? "")?.[1] }',
        '  return createServer(async (req, res) => {',
        '    const s = load()',
        '    const url = req.url ?? "/"',
        '    const method = req.method ?? "GET"',
        '    const currentUser = () => { const tok = readToken(req); const em = tok ? s.tokens[tok] : undefined; return em ? s.users[em] : undefined }',
        '    if (method === "POST" && url === "/api/users") {',
        '      const b = await readBody(req); const id = `u-${++s.seq}`; const tok = `tok-${s.seq}`',
        '      s.users[b.email] = { id, email: b.email, password: b.password }; s.tokens[tok] = b.email; save(s)',
        '      res.writeHead(201, { "content-type": "application/json", "set-cookie": `token=${tok}; Path=/; HttpOnly` })',
        '      res.end(JSON.stringify({ user: { id, email: b.email, username: null, name: b.name ?? null, bio: null, avatar: null }, accessToken: tok })); return',
        '    }',
        '    if (method === "POST" && url === "/api/users/log-in") {',
        '      const b = await readBody(req); const u = s.users[b.email]',
        '      if (!u || u.password !== b.password) { res.writeHead(403, { "content-type": "application/json" }); res.end(JSON.stringify({ error: "Invalid credentials" })); return }',
        '      const tok = `tok-${++s.seq}`; s.tokens[tok] = u.email; save(s)',
        '      res.writeHead(200, { "content-type": "application/json", "set-cookie": `token=${tok}; Path=/; HttpOnly` })',
        '      res.end(JSON.stringify({ user: { id: u.id, email: u.email, username: null, name: null, bio: null, avatar: null }, accessToken: tok })); return',
        '    }',
        '    if (method === "GET" && url === "/api/users/me") {',
        '      const u = currentUser(); if (!u) { res.writeHead(401, { "content-type": "application/json" }); res.end(JSON.stringify({ error: "Unauthorized" })); return }',
        '      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ user: { id: u.id, email: u.email, username: null, name: null, bio: null, avatar: null } })); return',
        '    }',
        '    if (method === "POST" && url === "/api/users/logout") {',
        '      const tok = readToken(req); if (tok) { delete s.tokens[tok]; save(s) }',
        '      res.writeHead(200, { "content-type": "application/json", "set-cookie": "token=; Path=/; Max-Age=0" }); res.end(JSON.stringify({ ok: true })); return',
        '    }',
        '    if (url === "/api/notes" && method === "GET") {',
        '      const u = currentUser(); if (!u) { res.writeHead(401); res.end(); return }',
        '      const data = Object.values(s.notes).filter((n) => n.ownerId === u.id)',
        '      res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ data, total: data.length, limit: 20, offset: 0 })); return',
        '    }',
        '    if (url === "/api/notes" && method === "POST") {',
        '      const u = currentUser(); if (!u) { res.writeHead(401); res.end(); return }',
        '      const b = await readBody(req); if (!b.title?.trim() || !b.body?.trim()) { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ error: "Invalid note" })); return }',
        '      const id = `n-${++s.seq}`; const note = { id, title: b.title, body: b.body, ownerId: u.id }; s.notes[id] = note; save(s)',
        '      res.writeHead(201, { "content-type": "application/json" }); res.end(JSON.stringify(note)); return',
        '    }',
        '    const m = /^\\/api\\/notes\\/([^/]+)$/.exec(url)',
        '    if (m) {',
        '      const u = currentUser(); if (!u) { res.writeHead(401); res.end(); return }',
        '      const note = s.notes[m[1]!]; if (!note) { res.writeHead(404); res.end(); return }',
        '      if (note.ownerId !== u.id) { res.writeHead(403, { "content-type": "application/json" }); res.end(JSON.stringify({ error: "Forbidden" })); return }',
        '      if (method === "PATCH") { const b = await readBody(req); note.title = b.title ?? note.title; save(s); res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(note)); return }',
        '      if (method === "DELETE") { delete s.notes[note.id]; save(s); res.writeHead(204); res.end(); return }',
        '    }',
        '    res.writeHead(404); res.end()',
        '  })',
        '}',
      ].join('\n'),
    )

    writeFileSync(
      join(apiDir, 'src', '__tests__', 'auth-and-notes.test.ts'),
      [
        "import { afterEach, beforeEach, describe, expect, it } from 'vitest'",
        "import { startTestApi, type TestApiHandle } from '../test-utils/testServer.js'",
        "import type { ApiErrorResponse, AuthResponse, PaginatedResponse } from '../types/contracts.js'",
        'interface NoteDto { id: string; title: string; body: string; ownerId: string }',
        "describe('authenticated API contract', () => {",
        '  let api: TestApiHandle',
        '  beforeEach(async () => { api = await startTestApi() })',
        '  afterEach(async () => { await api.cleanup() })',
        "  it('enforces auth boundaries, logout revocation, 400, 403 cross-user, and restart persistence', async () => {",
        '    expect((await api.createClient().get<ApiErrorResponse>("/api/users/me")).status).toBe(401)',
        '    const owner = api.createClient(); const other = api.createClient()',
        '    const ownerSignup = await api.signupUser({ email: "alice@example.test", password: "StrongPassword123!", name: "Alice" }, owner)',
        '    const otherSignup = await api.signupUser({ email: "bob@example.test", password: "StrongPassword123!", name: "Bob" }, other)',
        '    expect(ownerSignup.response.status).toBe(201); expect(otherSignup.response.status).toBe(201)',
        '    expect((await api.createClient().post("/api/users/log-in", { email: "alice@example.test", password: "Wrong!" })).ok).toBe(false)',
        '    const rev = await api.assertLogoutRevokes(otherSignup.accessToken)',
        '    expect(rev.before.status).toBe(200); expect(rev.logout.ok).toBe(true); expect(rev.after.status).toBe(401)',
        '    const other2 = api.createClient(); await api.signupUser({ email: "carol@example.test", password: "StrongPassword123!" }, other2)',
        '    expect((await owner.post("/api/notes", { title: "", body: "" })).status).toBe(400)',
        '    const created = await owner.post<NoteDto>("/api/notes", { title: "Checklist", body: "Verify rollout" })',
        '    expect(created.status).toBe(201); const id = created.body!.id',
        '    expect((await other2.patch(`/api/notes/${id}`, { title: "Tampered" })).status).toBe(403)',
        '    expect((await other2.delete(`/api/notes/${id}`)).status).toBe(403)',
        '    expect((await owner.patch<NoteDto>(`/api/notes/${id}`, { title: "Updated Checklist" })).status).toBe(200)',
        '    await api.restart()',
        '    const reopened = api.createClient()',
        '    expect((await reopened.post<AuthResponse>("/api/users/log-in", { email: "alice@example.test", password: "StrongPassword123!" })).status).toBe(200)',
        '    const listed = await reopened.get<PaginatedResponse<NoteDto>>("/api/notes")',
        '    expect(listed.body?.data.some((n) => n.id === id && n.title === "Updated Checklist")).toBe(true)',
        '    expect((await reopened.delete(`/api/notes/${id}`)).ok).toBe(true)',
        '  })',
        '})',
      ].join('\n'),
    )

    const vitestBin = existsSync(resolve(MLCL_ROOT, '../node_modules/.bin/vitest'))
      ? resolve(MLCL_ROOT, '../node_modules/.bin/vitest')
      : resolve(MLCL_ROOT, 'node_modules/.bin/vitest')
    const out = execFileSync(vitestBin, ['run', 'src/__tests__/auth-and-notes.test.ts'], {
      cwd: apiDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    expect(out).toContain('1 passed')
  })

  it('verifies withConsoleGuard + expectHttpResponse for signed-out signup probe, reload continuity, and role-locator smoke defaults', async () => {
    const dir = makeTempDir('stage2-auth-e2e-guard-')
    await ensureE2EFiles(dir)
    const smokeSrc = readFileSync(join(dir, 'e2e', 'smoke.spec.ts'), 'utf8')
    expect(smokeSrc).toContain('getByRole')
    expect(smokeSrc).toContain('expectHttpResponse')

    const emitter = new EventEmitter() as EventEmitter & {
      url: () => string
    }
    emitter.url = () => 'http://127.0.0.1:4173/signup'
    type FixtureFn = (
      deps: Record<string, unknown>,
      use: (value: unknown) => Promise<void>,
      testInfo: {
        annotations: Array<{ type: string; description?: string }>
        project: { use: { baseURL: string } }
      },
    ) => Promise<void>
    let capturedFixtures: Record<string, FixtureFn> = {}
    const fakeBase = {
      extend(fixtures: Record<string, FixtureFn>) {
        capturedFixtures = fixtures
        return fakeBase
      },
    } as unknown as TestType<never, never>
    withConsoleGuard(fakeBase as unknown as Parameters<typeof withConsoleGuard>[0])

    const testInfo = {
      annotations: [] as Array<{ type: string; description?: string }>,
      project: { use: { baseURL: 'http://127.0.0.1:4173' } },
    }
    await capturedFixtures.page!(
      { page: emitter as unknown as Page },
      async (guardedPage) => {
        await capturedFixtures.expectHttpResponse!(
          { page: guardedPage },
          async (expectHttpResponse) => {
            const run = expectHttpResponse as (
              opts: {
                method: string
                path: string
                status: number
                phase: string
                count?: { min: number; max: number }
              },
              fn: () => Promise<void>,
            ) => Promise<{ count: number }>
            const obs = await run(
              {
                method: 'GET',
                path: '/api/users/me',
                status: 401,
                phase: 'signed-out-signup-load',
                count: { min: 0, max: 2 },
              },
              async () => {
                emitter.emit('response', {
                  request: () => ({ method: () => 'GET' }),
                  url: () => 'http://127.0.0.1:4173/api/users/me',
                  status: () => 401,
                })
              },
            )
            expect(obs.count).toBe(1)
            // Authenticated reload emits 200 with zero console errors.
            emitter.emit('response', {
              request: () => ({ method: () => 'GET' }),
              url: () => 'http://127.0.0.1:4173/api/users/me',
              status: () => 200,
            })
          },
          testInfo,
        )
      },
      testInfo,
    )
  })
})
