import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { AgentSession } from '@molecule/api-agent-transcript'
import type { AISummarizationProvider } from '@molecule/api-ai-summarization'
import { createFileSummaryCache } from '@molecule/api-ai-summarization-llm'
import { DEFAULT_SITE_ROUTES, resolveSiteConfig } from '@molecule/api-static-site'
import { ProvenancePublicationError } from '@molecule/api-text-provenance'
import { escapeHtml } from '@molecule/app-margin-notes-html'
import { parseMarkdownBlocks } from '@molecule/app-markdown-marked'

import { prepareAnnotatedDocument, processAnnotatedDocument } from '../lib/document-pipeline.js'
import {
  type AnnotatablePost,
  createAnnotatedAssetTags,
  createAnnotatedSiteHooks,
  renderTranscriptLinks,
} from '../lib/site-hooks.js'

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

const NESTED_HEADINGS_MD = [
  'Short lead paragraph.',
  '',
  '### Replication Quorum',
  '',
  'Quorum writes wait for acknowledgment from a strict majority of healthy replicas before returning success to clients across availability zones.',
  '',
  '### Snapshot Compaction',
  '',
  'Background workers compact closed write-ahead segments into immutable sorted tables while throttling disk bandwidth so foreground reads remain predictable.',
].join('\n')

describe('static annotated documentation pipeline (M1 + M2 + M3)', () => {
  it('reuses warm summary cache offline with summarizers: [] and keeps human word counts and models clean', async () => {
    const dir = makeTempDir()
    const cacheFilePath = join(dir, '.cache', 'summaries.json')

    const stubSummarizer: AISummarizationProvider = {
      name: 'stub-summarizer',
      async summarize() {
        return {
          summary: 'Nodes replicate write-ahead logs across three zones for consistent reads.',
          model: 'test-summary-model',
          withinCap: true,
        }
      },
    }

    // 1. Cold build populates the disk summary cache.
    const warm = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cacheFilePath,
      summarizers: [stubSummarizer],
      sectionPolicy: { headingLevel: 2, minWords: 20, maxWords: 25, maxCharacters: 160 },
      saveCache: true,
    })
    expect(warm.summaries).toHaveLength(1)
    expect(warm.summaries[0]?.available).toBe(true)
    expect(warm.summaries[0]?.cached).toBe(false)

    // 2. Keyless offline rebuild passes summarizers: [] directly and serves the verified cache hit.
    const offline = await processAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cache: createFileSummaryCache(cacheFilePath),
      summarizers: [],
      sectionPolicy: { headingLevel: 2, minWords: 20, maxWords: 25, maxCharacters: 160 },
      saveCache: false,
    })
    expect(offline.summaries).toHaveLength(1)
    const row = offline.summaries[0]!
    expect(row.available).toBe(true)
    if (row.available) {
      expect(row.cached).toBe(true)
      expect(row.model).toBe('test-summary-model')
      expect(row.summary).toBe(
        'Nodes replicate write-ahead logs across three zones for consistent reads.',
      )
    }

    // M2: Zero sessions still report real original word counts and exclude the summary model.
    expect(offline.provenance.words).toBeGreaterThan(25)
    expect(offline.provenance.aiWords).toBe(0)
    expect(offline.provenance.aiShare).toBe(0)
    expect(offline.provenance.models).toEqual([])
    expect(offline.provenance.auxiliary).toHaveLength(1)
    expect(offline.provenance.auxiliary[0]?.sectionId).toBe('storage-architecture')
    expect(offline.provenance.auxiliary[0]?.contentHash).toBe(row.contentKey)
    expect(offline.provenance.auxiliary[0]?.sectionId).not.toBe(
      offline.provenance.auxiliary[0]?.contentHash,
    )

    // M3: External strict-CSP assets emitted cleanly.
    expect(offline.layout.hasNotes).toBe(true)
    expect(offline.assets['margin-notes.css']).toContain('[data-mn-root]')
    expect(offline.assets['margin-notes.js']).toBeTruthy()
  })

  it('supports pre-parsed blocks, configurable section policies, presentation options, and terminal failure policies', async () => {
    const dir = makeTempDir()
    const parsed = parseMarkdownBlocks(NESTED_HEADINGS_MD, { gfm: true })

    const stubSummarizer: AISummarizationProvider = {
      name: 'policy-stub',
      async summarize(input) {
        return {
          summary: input.text.includes('Quorum')
            ? 'Writes wait for majority replica acknowledgment before succeeding.'
            : 'Background compaction merges closed segments with throttled disk usage.',
          model: 'summary-policy-model',
          withinCap: true,
        }
      },
    }

    const prepared = await prepareAnnotatedDocument({
      blocks: parsed.blocks,
      summarizers: [stubSummarizer],
      sectionPolicy: {
        headingLevel: 3,
        includeLead: false,
        minWords: 15,
        maxWords: 20,
        maxCharacters: 140,
      },
      presentation: {
        id: 'guide-notes',
        align: 'row',
        markLabel: 'Assisted draft',
        summaryNoteLabel: 'Key point',
        kinds: [
          {
            id: 'summary',
            label: 'Key points',
            barLabel: 'Summary',
            defaultOn: true,
            panel: 'follow',
          },
        ],
      },
    })
    expect(prepared.sections.map((s) => s.id)).toEqual([
      'lead',
      'replication-quorum',
      'snapshot-compaction',
    ])
    expect(prepared.summaries).toHaveLength(2)
    expect(prepared.layout.html).toContain('id="guide-notes"')
    expect(prepared.layout.html).toContain('Key point')

    // Default failurePolicy: 'omit' keeps { available: false } in JSON and omits reader-facing margin notes.
    const coldOmit = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cacheFilePath: join(dir, 'empty-cache.json'),
      summarizers: [],
      sectionPolicy: { minWords: 20 },
      saveCache: false,
    })
    expect(coldOmit.summaries).toHaveLength(1)
    expect(coldOmit.summaries[0]?.available).toBe(false)
    if (!coldOmit.summaries[0]!.available) {
      expect(coldOmit.summaries[0]!.reason).toBe('provider-missing')
    }
    expect(coldOmit.provenance.auxiliary[0]?.available).toBe(false)
    expect(coldOmit.layout.hasNotes).toBe(false)
    expect(coldOmit.assets['margin-notes.js']).toBeUndefined()

    // failurePolicy: 'throw' fails loudly on any unavailable eligible section.
    await expect(
      prepareAnnotatedDocument({
        markdown: SAMPLE_GUIDE_MD,
        summarizers: [],
        sectionPolicy: { minWords: 20 },
        failurePolicy: 'throw',
      }),
    ).rejects.toThrow(/provider-missing/)

    // failurePolicy: 'throw-on-provider-error' allows keyless provider-missing but throws on provider errors.
    await expect(
      prepareAnnotatedDocument({
        markdown: SAMPLE_GUIDE_MD,
        summarizers: [],
        sectionPolicy: { minWords: 20 },
        failurePolicy: 'throw-on-provider-error',
      }),
    ).resolves.toMatchObject({ layout: { hasNotes: false } })

    const failingSummarizer: AISummarizationProvider = {
      name: 'failing-stub',
      async summarize() {
        throw new Error('Upstream 503')
      },
    }
    await expect(
      prepareAnnotatedDocument({
        markdown: SAMPLE_GUIDE_MD,
        summarizers: [failingSummarizer],
        sectionPolicy: { minWords: 20 },
        failurePolicy: 'throw-on-provider-error',
      }),
    ).rejects.toThrow(/provider-error/)
  })

  it('loads only explicitly declared transcripts with root containment and enforces strict provenance metadata', async () => {
    const dir = makeTempDir()
    const transcriptsDir = join(dir, 'transcripts')
    mkdirSync(transcriptsDir, { recursive: true })
    writeFileSync(
      join(transcriptsDir, 'storage-session.md'),
      [
        '# Codex conversation',
        'Model: author-model-v1',
        '',
        '## User',
        'Draft the storage architecture section.',
        '',
        '## Assistant',
        'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
      ].join('\n'),
    )
    // Undeclared sibling transcript stays private and is never published or attributed.
    writeFileSync(
      join(transcriptsDir, 'private-notes.md'),
      '# Codex conversation\nModel: private-model\n\n## User\nPrivate\n\n## Assistant\nSecret.\n',
    )

    const result = await prepareAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      transcripts: {
        rootDir: dir,
        dir: transcriptsDir,
        files: ['storage-session.md'],
      },
      summarizers: [],
      sectionPolicy: { minWords: 20 },
    })
    expect(result.provenance.models).toEqual(['author-model-v1'])
    expect(result.provenance.aiWords).toBeGreaterThan(0)
    expect(result.transcriptArtifacts.map((a) => a.outputName)).toEqual(['storage-session.md'])
    expect(result.layout.hasNotes).toBe(true)
    expect(result.layout.html).toContain('data-mn-marked')

    // Escaping transcript directory outside rootDir is rejected.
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
        transcripts: {
          rootDir: dir,
          dir: symlinkEscape,
          files: ['outside.md'],
        },
        summarizers: [],
      }),
    ).rejects.toThrow(/escapes trusted root/i)

    // Missing model on an AI-matched session throws ProvenancePublicationError in strict mode.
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

  it('wires composition through siteHooks.enrichPosts, extraFiles, and watchDirs while loadPosts stays pure', async () => {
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
    const loadedPost: AnnotatablePost = {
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
      summarizers: [],
      sectionPolicy: { minWords: 20 },
    })

    const enriched = await hooks.enrichPosts!([loadedPost], site)
    expect(enriched).toHaveLength(1)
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
    expect(linksHtml).not.toContain('<draft>')
    expect(linksHtml).toContain(`>${escapeHtml(rawName)}</a>`)

    // Escaping transcriptsDir outside site.rootDir is rejected by siteHooks.
    const outsideDir = makeTempDir()
    writeFileSync(
      join(outsideDir, 'outside.md'),
      '# Codex conversation\nModel: m\n\n## User\nHi\n\n## Assistant\nOk\n',
    )
    const escapingHooks = createAnnotatedSiteHooks({
      transcriptsDir: outsideDir,
      summarizers: [],
    })
    await expect(
      escapingHooks.enrichPosts!(
        [{ ...loadedPost, frontMatter: { transcripts: ['outside.md'] } }],
        site,
      ),
    ).rejects.toThrow(/escapes site root/i)

    // Declaring a parent-relative file trying to escape transcriptsDir into site.rootDir is rejected.
    writeFileSync(
      join(dir, 'root-secret.md'),
      '# Codex conversation\nModel: m\n\n## User\nHi\n\n## Assistant\nSecret\n',
    )
    await expect(
      hooks.enrichPosts!(
        [{ ...loadedPost, frontMatter: { transcripts: ['../root-secret.md'] } }],
        site,
      ),
    ).rejects.toThrow()
  })
})
