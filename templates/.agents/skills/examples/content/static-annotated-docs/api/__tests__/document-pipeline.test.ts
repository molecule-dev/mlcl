import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { AgentSession } from '@molecule/api-agent-transcript'
import type { AISummarizationProvider } from '@molecule/api-ai-summarization'
import { createFileSummaryCache } from '@molecule/api-ai-summarization-llm'
import { ProvenancePublicationError } from '@molecule/api-text-provenance'

import { processAnnotatedDocument } from '../lib/document-pipeline.js'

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
    const warm = await processAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cacheFilePath,
      summarizers: [stubSummarizer],
      minSummaryWords: 20,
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
      minSummaryWords: 20,
      saveCache: false,
    })
    expect(offline.summaries).toHaveLength(1)
    const row = offline.summaries[0]!
    expect(row.available).toBe(true)
    if (row.available) {
      expect(row.cached).toBe(true)
      expect(row.model).toBe('test-summary-model')
      expect(row.summary).toContain('write-ahead logs')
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

  it('degrades cold misses with summarizers: [] cleanly without prose-copying fallbacks', async () => {
    const dir = makeTempDir()
    const cold = await processAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      cacheFilePath: join(dir, 'empty-cache.json'),
      summarizers: [],
      minSummaryWords: 20,
      saveCache: false,
    })
    expect(cold.summaries).toHaveLength(1)
    const row = cold.summaries[0]!
    expect(row.available).toBe(false)
    if (!row.available) {
      expect(row.reason).toBe('provider-missing')
    }
    expect(cold.layout.hasNotes).toBe(false)
    expect(cold.assets['margin-notes.css']).toBeTruthy()
    expect(cold.assets['margin-notes.js']).toBeUndefined()
  })

  it('annotates repeated identical pieces by AST token identity and enforces strict provenance metadata', async () => {
    const sessions: AgentSession[] = [
      {
        format: 'codex',
        harness: 'Codex',
        model: 'author-model-v1',
        turns: [
          {
            role: 'user',
            text: 'Draft the storage architecture section.',
            files: [],
          },
          {
            role: 'assistant',
            model: 'author-model-v1',
            text: 'Storage nodes replicate write-ahead logs across three availability zones using deterministic quorum epochs so readers can verify consistency even during partial network partitions and planned node maintenance windows.',
            files: [],
          },
        ],
      },
    ]

    const result = await processAnnotatedDocument({
      markdown: SAMPLE_GUIDE_MD,
      sessions,
      summarizers: [],
      minSummaryWords: 20,
    })
    expect(result.provenance.models).toEqual(['author-model-v1'])
    expect(result.provenance.aiWords).toBeGreaterThan(0)
    expect(result.layout.hasNotes).toBe(true)
    expect(result.layout.html).toContain('data-mn-marked')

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
      processAnnotatedDocument({
        markdown: SAMPLE_GUIDE_MD,
        sessions: [unresolvedSession],
        summarizers: [],
        minSummaryWords: 20,
      }),
    ).rejects.toThrow(ProvenancePublicationError)
  })
})
