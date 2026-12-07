import type { Request, Response } from 'express'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A bot's `model` is the engine tier the picker stores (standard, advanced,
// fast), not a model id. The chat call used to hand that tier to the provider
// AS a model id, which no provider accepts. The tier now names a model only
// when the operator mapped it to one (AI_MODEL_STANDARD, …); otherwise the
// bonded provider answers on its own default model.

const chat = vi.fn()
vi.mock('@molecule/api-ai', () => ({ requireProvider: () => ({ chat }) }))

const db = {
  findById: vi.fn(),
  findMany: vi.fn(async (..._a: unknown[]) => [] as unknown[]),
  create: vi.fn(),
  count: vi.fn(async (..._a: unknown[]) => 0),
}
vi.mock('@molecule/api-database', () => ({
  findById: (...a: unknown[]) => db.findById(...a),
  findMany: (...a: unknown[]) => db.findMany(...a),
  create: (...a: unknown[]) => db.create(...a),
  count: (...a: unknown[]) => db.count(...a),
}))
vi.mock('../lib/authz.js', () => ({
  requireBotChildOwnership: vi.fn(async () => ({ ok: true, status: 200, row: { bot_id: 'b1' } })),
  requireBotOwnership: vi.fn(async () => ({ ok: true, status: 200, row: {} })),
}))
vi.mock('@molecule/api-entitlements', () => ({
  enforceLimit: () => (_req: Request, _res: Response, next: () => void) => next(),
}))
vi.mock('@molecule/api-i18n', () => ({
  t: (_k: string, _v?: unknown, o?: { defaultValue?: string }) => o?.defaultValue ?? _k,
}))
vi.mock('@molecule/api-logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), trace: vi.fn() },
}))
vi.mock('@molecule/api-middleware-validation', () => ({
  validateBody: () => (_req: Request, _res: Response, next: () => void) => next(),
}))
vi.mock('@molecule/api-resource-user', () => ({
  authorizers: new Proxy(
    {},
    { get: () => () => (_req: Request, _res: Response, next: () => void) => next() },
  ),
}))

import router from '../handlers/conversations.js'

function sendHandler(): (req: Request, res: Response) => Promise<void> {
  const layer = (
    router.stack as Array<{
      route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown }> }
    }>
  ).find((l) => l.route?.path === '/:id/messages' && l.route.methods.post)
  if (!layer?.route) throw new Error('POST /:id/messages not found')
  const s = layer.route.stack
  return s[s.length - 1].handle as (req: Request, res: Response) => Promise<void>
}
const makeRes = () =>
  ({
    locals: { session: { userId: 'u1' } },
    json: vi.fn(),
    status: vi.fn().mockReturnThis(),
  }) as unknown as Response

const botWith = (overrides: Record<string, unknown>) =>
  db.findById.mockImplementation((table: unknown) =>
    Promise.resolve(table === 'bots' ? { id: 'b1', system_prompt: 'x', ...overrides } : null),
  )

beforeEach(() => {
  vi.clearAllMocks()
  botWith({ model: 'standard', max_tokens: 1024, temperature: 0.7 })
  db.findMany.mockResolvedValue([])
  db.create.mockResolvedValue({ data: { id: 'm1' } })
  chat.mockReturnValue(
    (async function* () {
      yield { type: 'text', content: 'hi' }
      yield { type: 'done', usage: { inputTokens: 1, outputTokens: 2 } }
    })(),
  )
})

afterEach(() => {
  for (const name of ['AI_MODEL_STANDARD', 'AI_MODEL_ADVANCED', 'AI_MODEL_FAST']) {
    delete process.env[name]
  }
})

const chatParams = () => chat.mock.calls[0]?.[0] as Record<string, unknown>

describe('chat follows the bot’s engine tier', () => {
  it('names no model when the tier has none configured, so the bonded provider’s default answers', async () => {
    const req = { params: { id: 'c1' }, body: { content: 'hello' } } as unknown as Request
    await sendHandler()(req, makeRes())
    expect(chat).toHaveBeenCalledTimes(1)
    expect(chatParams()).not.toHaveProperty('model')
    expect(chatParams()).toMatchObject({ maxTokens: 1024, temperature: 0.7 })
  })

  it('sends the model the operator mapped the tier to', async () => {
    process.env.AI_MODEL_STANDARD = 'a-model-of-the-bonded-vendor'
    const req = { params: { id: 'c1' }, body: { content: 'hello' } } as unknown as Request
    await sendHandler()(req, makeRes())
    expect(chatParams()).toMatchObject({ model: 'a-model-of-the-bonded-vendor' })
  })

  it('names no model for a stored value that is not a tier', async () => {
    botWith({ model: 'whatever-a-user-once-typed', max_tokens: 1024, temperature: 0.7 })
    const req = { params: { id: 'c1' }, body: { content: 'hello' } } as unknown as Request
    await sendHandler()(req, makeRes())
    expect(chatParams()).not.toHaveProperty('model')
  })
})

describe('chat honors the bot temperature (including 0)', () => {
  const withTemperature = (temperature: unknown) =>
    botWith({ model: 'standard', max_tokens: 1024, temperature })
  const run = async () => {
    const req = { params: { id: 'c1' }, body: { content: 'hello' } } as unknown as Request
    await sendHandler()(req, makeRes())
    return chatParams()?.temperature
  }

  it('honors a stored temperature of 0 (deterministic "Precision"), not 0.7', async () => {
    withTemperature(0)
    expect(await run()).toBe(0)
  })

  it('honors a stringified numeric temperature "0.0000" (pg numeric) as 0', async () => {
    withTemperature('0.0000')
    expect(await run()).toBe(0)
  })

  it('falls back to 0.7 when temperature is unset/invalid', async () => {
    withTemperature(null)
    expect(await run()).toBe(0.7)
  })
})
