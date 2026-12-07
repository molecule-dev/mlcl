import type { Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The AI-review endpoint goes through the bonded provider and names no vendor,
// so swapping the bond to another vendor changes nothing else.
//
// The provider here is the real `@molecule/api-ai` registry with a provider
// bonded by name, which is how a bond setup registers one. A mocked accessor
// that answers "bonded" whatever was registered hides a guard that cannot see
// that bond, and every review answers 503 in a real deployment while the suite
// stays green.
const chat = vi.fn()
const provider = { name: 'bonded-by-name', chat }

const db = {
  create: vi.fn(async (..._a: unknown[]) => ({ data: { id: 'r1' } })),
  findMany: vi.fn(async (..._a: unknown[]) => [] as unknown[]),
  updateById: vi.fn(async (..._a: unknown[]) => ({ data: {} })),
}
vi.mock('@molecule/api-database', () => ({
  count: vi.fn(async () => 0),
  create: (...a: unknown[]) => db.create(...a),
  findMany: (...a: unknown[]) => db.findMany(...a),
  updateById: (...a: unknown[]) => db.updateById(...a),
}))
vi.mock('@molecule/api-bonds-default-express', () => ({
  requireOwnership: vi.fn(async () => ({
    ok: true,
    status: 200,
    row: { id: 'f1', content_preview: 'borderline post' },
  })),
}))
vi.mock('@molecule/api-i18n', () => ({
  t: (_k: string, _v?: unknown, o?: { defaultValue?: string }) => o?.defaultValue ?? _k,
}))
vi.mock('@molecule/api-logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), trace: vi.fn() },
}))
vi.mock('@molecule/api-middleware-validation', () => ({
  validateBody: () => (_req: Request, _res: Response, next: () => void) => next(),
  validateQuery: () => (_req: Request, _res: Response, next: () => void) => next(),
}))
vi.mock('@molecule/api-resource-user', () => ({
  authorizers: new Proxy(
    {},
    { get: () => () => (_req: Request, _res: Response, next: () => void) => next() },
  ),
}))

import { bond, reset } from '@molecule/api-bond'

import router from '../handlers/moderation.js'

function aiReviewHandler(): (req: Request, res: Response) => Promise<void> {
  const layer = (
    router.stack as Array<{
      route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown }> }
    }>
  ).find((l) => l.route?.path === '/:id/ai-review' && l.route.methods.post)
  if (!layer?.route) throw new Error('POST /:id/ai-review not found')
  const s = layer.route.stack
  return s[s.length - 1].handle as (req: Request, res: Response) => Promise<void>
}

const makeRes = () =>
  ({
    locals: { session: { userId: 'u1' } },
    json: vi.fn(),
    status: vi.fn().mockReturnThis(),
  }) as unknown as Response

const makeReq = () => ({ params: { id: 'f1' } }) as unknown as Request

beforeEach(() => {
  vi.clearAllMocks()
  // One named bond and no default provider.
  reset()
  bond('ai', 'bonded-by-name', provider)
  chat.mockReturnValue(
    (async function* () {
      yield {
        type: 'text',
        content:
          '{"decision":"reject","confidence":0.9,"categories":["hate"],"policy_violations":["slur"],"reasoning":"Clear violation."}',
      }
      yield { type: 'done', usage: { inputTokens: 10, outputTokens: 5 } }
    })(),
  )
})

describe('POST /:id/ai-review goes through the bonded provider only', () => {
  it('classifies with a provider bonded by name, the way a bond setup registers one', async () => {
    const res = makeRes()
    await aiReviewHandler()(makeReq(), res)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'in_review' }))
    const body = (res.json as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as {
      ai_review: { decision: string; model: string; tokens_used: number }
    }
    expect(body.ai_review.decision).toBe('reject')
    expect(body.ai_review.tokens_used).toBe(15)
    expect(chat).toHaveBeenCalledTimes(1)
  })

  it('returns 503 without calling the model when no provider is bonded', async () => {
    reset()
    const res = makeRes()
    await aiReviewHandler()(makeReq(), res)
    expect(res.status).toHaveBeenCalledWith(503)
    expect(chat).not.toHaveBeenCalled()
  })
})
