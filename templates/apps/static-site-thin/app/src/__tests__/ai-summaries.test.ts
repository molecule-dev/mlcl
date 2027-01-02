import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Scripted upstream responses from the mocked DeepSeek chat provider, in call order.
const scriptedReplies: Array<string | Error> = []
let chatCalls = 0
let responder: ((text: string) => string | Error) | null = null

vi.mock('@molecule/api-ai-deepseek', () => ({
  provider: {
    name: 'deepseek',
    async *chat(params: {
      model?: string
      messages: Array<{ role: string; content: string | unknown }>
    }) {
      chatCalls += 1
      const userMessage = params.messages.find((m) => m.role === 'user')
      const userText = typeof userMessage?.content === 'string' ? userMessage.content : ''
      const next =
        scriptedReplies.length > 0
          ? scriptedReplies.shift()!
          : responder
            ? responder(userText)
            : 'A concise summary of this section.'
      if (next instanceof Error) throw next
      yield { type: 'text' as const, content: next }
      yield {
        type: 'done' as const,
        usage: { inputTokens: 10, outputTokens: 8 },
        provider: { model: params.model ?? 'deepseek-flash' },
      }
    },
  },
}))

const { proseWords, sectionSummaries } = await import('../ai-summaries.js')
const { buildSite } = await import('../build.js')

const long = (word: string): string => Array.from({ length: 90 }, () => word).join(' ') + '.'

const tempDirs: string[] = []

function makeTempRoot(prefix = 'summaries-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

describe('sectionSummaries', () => {
  beforeEach(() => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'test-key')
    scriptedReplies.length = 0
    chatCalls = 0
    responder = null
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    while (tempDirs.length > 0) {
      rmSync(tempDirs.pop()!, { recursive: true, force: true })
    }
  })

  it('leaves out a summary the summarizer could not finish within the cap and does not cache it', async () => {
    const tooLong =
      Array.from({ length: 32 }, (_, i) => `word${i}`).join(' ') +
      ' that keeps running past the twenty five word ceiling.'
    scriptedReplies.push(
      'The first section explains the idea.',
      // All 3 internal cap attempts exceed MAX_WORDS (25).
      tooLong,
      tooLong,
      tooLong,
    )
    const root = makeTempRoot()
    const out = await sectionSummaries(
      root,
      'post',
      [
        { index: 0, text: long('alpha') },
        { index: 4, text: long('beta') },
      ],
      { retryDelayMs: 0 },
    )
    expect(out).toEqual({ 0: 'The first section explains the idea.' })
    const cachePath = join(root, '.cache', 'summaries.json')
    expect(existsSync(cachePath)).toBe(true)
    const persisted = JSON.parse(readFileSync(cachePath, 'utf8')) as {
      entries: Record<string, { summary: string }>
    }
    expect(Object.keys(persisted.entries)).toHaveLength(1)
  })

  it('a failed call costs only its own section, and is retried once', async () => {
    scriptedReplies.push(
      new Error('429 rate limited'),
      'The first section explains the idea.',
      new Error('timeout'),
      new Error('timeout'),
      'The third section closes it.',
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const root = makeTempRoot()
    const out = await sectionSummaries(
      root,
      'post',
      [
        { index: 0, text: long('alpha') },
        { index: 4, text: long('beta') },
        { index: 9, text: long('gamma') },
      ],
      { retryDelayMs: 0 },
    )
    expect(out).toEqual({
      0: 'The first section explains the idea.',
      9: 'The third section closes it.',
    })
    expect(
      warn.mock.calls.some(([line]) => /1 of 3 long sections have NO summary/.test(String(line))),
    ).toBe(true)
    warn.mockRestore()
  })

  it('recovers warm cached summaries on keyless rebuilds with zero provider calls', async () => {
    const root = makeTempRoot('warm-keyless-')
    const sections = [
      { index: 0, text: long('alpha') },
      { index: 4, text: long('beta') },
    ]
    scriptedReplies.push('Alpha section summary.', 'Beta section summary.')

    const seeded = await sectionSummaries(root, 'post', sections, { retryDelayMs: 0 })
    expect(seeded).toEqual({
      0: 'Alpha section summary.',
      4: 'Beta section summary.',
    })
    expect(chatCalls).toBe(2)
    expect(existsSync(join(root, '.cache', 'summaries.json'))).toBe(true)

    // Keyless rebuild: clear DEEPSEEK_API_KEY and verify disk cache serves every section offline.
    vi.stubEnv('DEEPSEEK_API_KEY', '')
    chatCalls = 0
    const recovered = await sectionSummaries(root, 'post', sections, { retryDelayMs: 0 })
    expect(recovered).toEqual(seeded)
    expect(chatCalls).toBe(0)

    // Fresh process / unbonded summarizer module also recovers warm disk cache with zero calls.
    vi.resetModules()
    const freshMod = await import('../ai-summaries.js')
    const recoveredFresh = await freshMod.sectionSummaries(root, 'post', sections, {
      retryDelayMs: 0,
    })
    expect(recoveredFresh).toEqual(seeded)
    expect(chatCalls).toBe(0)
  })

  it('returns empty summaries on cold keyless builds with zero provider calls and no cache file written', async () => {
    const root = makeTempRoot('cold-keyless-')
    vi.stubEnv('DEEPSEEK_API_KEY', '')

    const out = await sectionSummaries(
      root,
      'post',
      [
        { index: 0, text: long('alpha') },
        { index: 4, text: long('beta') },
      ],
      { retryDelayMs: 0 },
    )
    expect(out).toEqual({})
    expect(chatCalls).toBe(0)
    expect(existsSync(join(root, '.cache', 'summaries.json'))).toBe(false)
  })

  it('serves warm cache hits and omits cold misses during mixed keyless builds without dialing out', async () => {
    const root = makeTempRoot('mixed-keyless-')
    const warmSection = { index: 0, text: long('alpha') }
    const coldSection = { index: 4, text: long('delta') }
    scriptedReplies.push('Alpha summary already cached.')

    const seeded = await sectionSummaries(root, 'post', [warmSection], { retryDelayMs: 0 })
    expect(seeded).toEqual({ 0: 'Alpha summary already cached.' })
    expect(chatCalls).toBe(1)

    vi.stubEnv('DEEPSEEK_API_KEY', '')
    chatCalls = 0
    const mixed = await sectionSummaries(root, 'post', [warmSection, coldSection], {
      retryDelayMs: 0,
    })
    expect(mixed).toEqual({ 0: 'Alpha summary already cached.' })
    expect(chatCalls).toBe(0)
  })

  it('shares one persistent cache lifecycle across parallel posts in buildSite', async () => {
    const root = makeTempRoot('parallel-build-')
    mkdirSync(join(root, 'content', 'posts'), { recursive: true })
    writeFileSync(
      join(root, 'content', 'posts', 'post-a.md'),
      `---\ntitle: 'Post A'\ndate: 2026-06-01\ndescription: 'First post.'\n---\n\n${long('alpha')}\n`,
    )
    writeFileSync(
      join(root, 'content', 'posts', 'post-b.md'),
      `---\ntitle: 'Post B'\ndate: 2026-06-02\ndescription: 'Second post.'\n---\n\n${long('omega')}\n`,
    )
    responder = (text) =>
      text.includes('alpha') ? 'Summary for alpha post.' : 'Summary for omega post.'

    const outOnline = join(root, 'dist-online')
    await buildSite({ root, outDir: outOnline })
    expect(chatCalls).toBe(2)

    const cachePath = join(root, '.cache', 'summaries.json')
    expect(existsSync(cachePath)).toBe(true)
    const persisted = JSON.parse(readFileSync(cachePath, 'utf8')) as {
      entries: Record<string, { summary: string }>
    }
    expect(Object.keys(persisted.entries)).toHaveLength(2)

    // Keyless parallel rebuild recovers BOTH posts' summaries from the shared disk cache.
    vi.stubEnv('DEEPSEEK_API_KEY', '')
    chatCalls = 0
    const outKeyless = join(root, 'dist-keyless')
    await buildSite({ root, outDir: outKeyless })
    expect(chatCalls).toBe(0)
    expect(JSON.parse(readFileSync(join(outKeyless, 'post-a', 'summaries.json'), 'utf8'))).toEqual({
      0: 'Summary for alpha post.',
    })
    expect(JSON.parse(readFileSync(join(outKeyless, 'post-b', 'summaries.json'), 'utf8'))).toEqual({
      0: 'Summary for omega post.',
    })
  })

  it('retains generated summaries and warns instead of throwing when cache.save fails in sectionSummaries or buildSite', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    try {
      // 1. Direct sectionSummaries call with a failing cache.save()
      const root = makeTempRoot('readonly-save-')
      scriptedReplies.push('Summary preserved despite cache write failure.')
      const failingCache = {
        file: join(root, '.cache', 'summaries.json'),
        get: () => undefined,
        set: () => undefined,
        save: () => {
          throw new Error('EROFS: read-only file system')
        },
        entries: () => ({}),
      }
      const direct = await sectionSummaries(root, 'post', [{ index: 0, text: long('alpha') }], {
        cache: failingCache,
        saveCache: true,
        retryDelayMs: 0,
      })
      expect(direct).toEqual({ 0: 'Summary preserved despite cache write failure.' })
      expect(
        warn.mock.calls.some(([line]) => /could not save summary cache:.*EROFS/.test(String(line))),
      ).toBe(true)

      // 2. Full buildSite call where .cache/summaries.json cannot be replaced on disk
      warn.mockClear()
      const buildRoot = makeTempRoot('build-readonly-save-')
      mkdirSync(join(buildRoot, 'content', 'posts'), { recursive: true })
      writeFileSync(
        join(buildRoot, 'content', 'posts', 'resilient.md'),
        `---\ntitle: 'Resilient Post'\ndate: 2026-06-05\ndescription: 'Build survives cache save error.'\n---\n\n${long('gamma')}\n`,
      )
      // Make `.cache/summaries.json` a non-empty directory so createFileSummaryCache.save() throws on rename/write.
      const blockingDir = join(buildRoot, '.cache', 'summaries.json')
      mkdirSync(join(blockingDir, 'nested'), { recursive: true })
      writeFileSync(join(blockingDir, 'nested', 'lock'), 'blocked\n')

      responder = () => 'Published summary despite read-only cache path.'
      const outDir = join(buildRoot, 'dist')
      const result = await buildSite({ root: buildRoot, outDir })
      expect(result.posts).toHaveLength(1)
      expect(JSON.parse(readFileSync(join(outDir, 'resilient', 'summaries.json'), 'utf8'))).toEqual(
        {
          0: 'Published summary despite read-only cache path.',
        },
      )
      expect(
        warn.mock.calls.some(([line]) => /could not save summary cache:/.test(String(line))),
      ).toBe(true)
    } finally {
      warn.mockRestore()
    }
  })
})

describe('proseWords', () => {
  it('does not count fenced code, so a command cheatsheet section is short (X0 x391)', () => {
    const commands = Array.from(
      { length: 30 },
      (_, i) => `git log --oneline --graph --all --decorate -n ${i}`,
    ).join('\n')
    const section = `### Show the history\n\nA compact graph of every branch.\n\n\`\`\`sh\n${commands}\n\`\`\``
    expect(proseWords(section)).toBe(9)
  })
})
