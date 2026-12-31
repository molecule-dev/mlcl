import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { AgentSession } from '@molecule/api-agent-transcript'
import { createFileSummaryCache } from '@molecule/api-ai-summarization-llm'
import { DEFAULT_SITE_ROUTES, resolveSiteConfig } from '@molecule/api-static-site'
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

import { renderTranscriptLinks } from '../lib/site-hooks.js'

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
})
