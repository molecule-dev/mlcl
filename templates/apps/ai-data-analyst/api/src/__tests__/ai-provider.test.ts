import type { Request, Response, Router } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The analysis/queries handlers used to fetch a vendor-specific bond
// (get('ai','anthropic')) whose shape was a private {generateText} contract,
// gated on that vendor's API key, and stored a hard-coded vendor model id on
// the analysis row. They must go through the bonded provider's standard
// interface — getProvider() + chat(), no model argument, provider.name for
// the stored model — so swapping the bond to another vendor changes nothing.

const provider = vi.hoisted(() => {
  const chat = vi.fn()
  return { name: 'test-provider', chat }
})
vi.mock('@molecule/api-ai', () => ({
  getProvider: () => provider,
  hasProvider: () => true,
  requireProvider: () => provider,
}))

const db = {
  count: vi.fn(async (..._a: unknown[]) => 0),
  create: vi.fn(async (..._a: unknown[]) => ({ data: { id: 'a1' } })),
  findById: vi.fn(async (..._a: unknown[]) => ({ id: 'ds1', user_id: 'u1' })),
  findMany: vi.fn(async (..._a: unknown[]) => [] as unknown[]),
  findOne: vi.fn(async (..._a: unknown[]) => null),
}
vi.mock('@molecule/api-database', () => ({
  count: (...a: unknown[]) => db.count(...a),
  create: (...a: unknown[]) => db.create(...a),
  findById: (...a: unknown[]) => db.findById(...a),
  findMany: (...a: unknown[]) => db.findMany(...a),
  findOne: (...a: unknown[]) => db.findOne(...a),
}))
vi.mock('@molecule/api-bonds-default-express', () => ({
  getParamId: () => 'ds1',
  getUserId: () => 'u1',
}))
vi.mock('@molecule/api-entitlements', () => ({
  enforceLimit: () => (_req: Request, _res: Response, next: () => void) => next(),
}))
vi.mock('@molecule/api-i18n', () => ({
  t: (key: string, _v?: unknown, o?: { defaultValue?: string }) => o?.defaultValue ?? key,
}))
vi.mock('@molecule/api-middleware-validation', () => ({
  validateBody: () => (_req: Request, _res: Response, next: () => void) => next(),
  validateQuery: () => (_req: Request, _res: Response, next: () => void) => next(),
}))

import analysisRouter from '../handlers/analysis.js'
import queriesRouter from '../handlers/queries.js'

type Handler = (req: Request, res: Response) => Promise<void>

function handlerOf(router: Router, path: string, method: string): Handler {
  const layer = (
    router.stack as unknown as Array<{
      route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown }> }
    }>
  ).find((l) => l.route?.path === path && l.route.methods[method])
  if (!layer?.route) throw new Error(`${method.toUpperCase()} ${path} not found`)
  const s = layer.route.stack
  return s[s.length - 1].handle as Handler
}

const makeRes = () =>
  ({
    locals: { session: { userId: 'u1' } },
    json: vi.fn(),
    status: vi.fn().mockReturnThis(),
  }) as unknown as Response

const chatOnce = (content: string) => {
  provider.chat.mockReturnValue(
    (async function* () {
      yield { type: 'text', content }
      yield { type: 'done', usage: { inputTokens: 10, outputTokens: 5 } }
    })(),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('POST /:datasetId/ask uses the bonded provider for the narrative', () => {
  it('persists the provider narrative with provider.name and real token usage', async () => {
    chatOnce('Revenue climbed in every region.')
    const ask = handlerOf(analysisRouter, '/:datasetId/ask', 'post')
    await ask({ body: { prompt_text: 'What changed?' } } as unknown as Request, makeRes())
    expect(provider.chat).toHaveBeenCalledTimes(1)
    const params = provider.chat.mock.calls[0]?.[0] as { model?: string } | undefined
    expect(params).toBeDefined()
    // No model argument: the bond's default model applies.
    expect(params!.model).toBeUndefined()
    const payload = db.create.mock.calls[0]?.[1] as Record<string, unknown>
    expect(payload.narrative_md).toBe('Revenue climbed in every region.')
    expect(payload.model).toBe('test-provider')
    expect(payload.tokens_used).toBe(15)
    expect(JSON.stringify(payload)).not.toMatch(/claude/i)
  })

  it('falls back to the deterministic narrative when the call fails', async () => {
    provider.chat.mockImplementationOnce(() => {
      throw new Error('offline')
    })
    const ask = handlerOf(analysisRouter, '/:datasetId/ask', 'post')
    await ask({ body: { prompt_text: 'What changed?' } } as unknown as Request, makeRes())
    const payload = db.create.mock.calls[0]?.[1] as Record<string, unknown>
    expect(typeof payload.narrative_md).toBe('string')
    expect(payload.model).toBe('demo:offline')
  })
})

describe('POST /queries uses the bonded provider for the query result', () => {
  it('answers from the provider JSON verdict with source "ai"', async () => {
    chatOnce(
      '{"generated_sql":"SELECT 1","chart_type":"bar","series":[{"label":"r1","value":5}],"rows":[{"col":"region","values":["r1"]}],"insight":"r1 leads."}',
    )
    const ask = handlerOf(queriesRouter, '/', 'post')
    const res = makeRes()
    await ask({ body: { prompt: 'revenue by region over time' } } as unknown as Request, res)
    const body = (res.json as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as {
      source: string
      generated_sql: string
    }
    expect(body.source).toBe('ai')
    expect(body.generated_sql).toBe('SELECT 1')
    expect(provider.chat).toHaveBeenCalledTimes(1)
  })

  it('answers from the synthesizer when nothing is bonded', async () => {
    provider.chat.mockReturnValueOnce(
      (async function* () {
        yield { type: 'error', message: 'offline' }
      })(),
    )
    const ask = handlerOf(queriesRouter, '/', 'post')
    const res = makeRes()
    await ask({ body: { prompt: 'revenue by region' } } as unknown as Request, res)
    const body = (res.json as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as { source: string }
    expect(body.source).toBe('synth')
  })
})
