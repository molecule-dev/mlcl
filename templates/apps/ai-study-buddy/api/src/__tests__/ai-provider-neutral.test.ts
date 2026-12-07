import type { Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The chat provider is a one-line bond swap, so the request path must never
// name a vendor: both AI handlers resolve the provider through getProvider()
// (whatever is bonded), pass no hard-coded model id (the bond's default model
// applies), and their unbonded 503 copy names no vendor's key.

const db = {
  findById: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
  updateById: vi.fn(),
  deleteMany: vi.fn(),
  count: vi.fn(),
}
vi.mock('@molecule/api-database', () => ({
  findById: (...a: unknown[]) => db.findById(...a),
  findMany: (...a: unknown[]) => db.findMany(...a),
  create: (...a: unknown[]) => db.create(...a),
  updateById: (...a: unknown[]) => db.updateById(...a),
  deleteMany: (...a: unknown[]) => db.deleteMany(...a),
  count: (...a: unknown[]) => db.count(...a),
}))
vi.mock('@molecule/api-bonds-default-express', () => ({
  getUserId: () => 'user-1',
  idParamSchema: {},
}))
vi.mock('@molecule/api-i18n', () => ({
  t: (_k: string, _v?: unknown, o?: { defaultValue?: string }) => o?.defaultValue ?? _k,
}))
vi.mock('@molecule/api-middleware-validation', () => ({
  validateBody: () => (_req: Request, _res: Response, next: () => void) => next(),
  validateParams: () => (_req: Request, _res: Response, next: () => void) => next(),
  validateQuery: () => (_req: Request, _res: Response, next: () => void) => next(),
}))
vi.mock('@molecule/api-entitlements', () => ({
  enforceLimit: () => (_req: Request, _res: Response, next: () => void) => next(),
}))

const chatCalls: Array<Record<string, unknown>> = []
let chatReply = ''
const providerMock = { chat: vi.fn() }
const aiState: { provider: typeof providerMock | null } = { provider: null }
vi.mock('@molecule/api-ai', () => ({
  getProvider: () => aiState.provider,
}))

import { default as quizzesRouter } from '../handlers/quizzes.js'
import { default as topicsRouter } from '../handlers/topics.js'

function postHandler(
  router: unknown,
  path: string,
): (req: Request, res: Response) => Promise<void> {
  const layers = (
    router as {
      stack: Array<{
        route?: {
          path: string
          methods: Record<string, boolean>
          stack: Array<{ handle: unknown }>
        }
      }>
    }
  ).stack
  const layer = layers.find((l) => l.route?.path === path && l.route.methods.post)
  if (!layer?.route) throw new Error(`POST ${path} not found`)
  const stack = layer.route.stack
  return stack[stack.length - 1].handle as (req: Request, res: Response) => Promise<void>
}

function makeRes() {
  const json: { body?: unknown } = {}
  const res = {
    statusCode: 200,
    status(c: number) {
      this.statusCode = c
      return this
    },
    json(body: unknown) {
      json.body = body
      return this
    },
    end() {
      return this
    },
  }
  return { res, json }
}

const QUIZ_JSON = JSON.stringify({
  questions: [
    {
      question: 'What gas do plants absorb for photosynthesis?',
      options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'],
      correct_index: 1,
      explanation: 'Photosynthesis absorbs carbon dioxide.',
    },
  ],
})

beforeEach(() => {
  vi.clearAllMocks()
  chatCalls.length = 0
  chatReply = ''
  aiState.provider = providerMock
  providerMock.chat.mockImplementation((params: Record<string, unknown>) => {
    chatCalls.push(params ?? {})
    return (async function* () {
      yield { type: 'text', content: chatReply }
      yield { type: 'done' }
    })()
  })
  db.findById.mockResolvedValue({ id: 't1', user_id: 'user-1', title: 'Photosynthesis' })
  db.findMany.mockResolvedValue([])
  db.create.mockResolvedValue({ data: { id: 'q1' } })
  db.updateById.mockResolvedValue({ data: {} })
})

describe('quiz generation rides the bonded AI provider', () => {
  it('sends no model id — the bond default applies', async () => {
    chatReply = QUIZ_JSON
    const { res } = makeRes()
    await postHandler(quizzesRouter, '/generate')(
      { body: { topicId: 't1' } } as unknown as Request,
      res as unknown as Response,
    )
    expect(res.statusCode).toBe(201)
    expect(providerMock.chat).toHaveBeenCalledTimes(1)
    expect(chatCalls[0]).not.toHaveProperty('model')
  })

  it('unbonded 503 copy names no vendor key', async () => {
    aiState.provider = null
    const { res, json } = makeRes()
    await postHandler(quizzesRouter, '/generate')(
      { body: { topicId: 't1' } } as unknown as Request,
      res as unknown as Response,
    )
    expect(res.statusCode).toBe(503)
    expect(String((json.body as { error?: string }).error)).not.toMatch(/anthropic/i)
  })
})

describe('topic ask rides the bonded AI provider', () => {
  it('sends no model id — the bond default applies', async () => {
    chatReply = 'Air scatters blue light more strongly than red.'
    const { res, json } = makeRes()
    await postHandler(topicsRouter, '/:id/ask')(
      { params: { id: 't1' }, body: { question: 'Why is the sky blue?' } } as unknown as Request,
      res as unknown as Response,
    )
    expect(res.statusCode).toBe(200)
    expect(providerMock.chat).toHaveBeenCalledTimes(1)
    expect(chatCalls[0]).not.toHaveProperty('model')
    expect((json.body as { answer?: string }).answer).toContain('blue light')
  })

  it('unbonded 503 copy names no vendor key', async () => {
    aiState.provider = null
    const { res, json } = makeRes()
    await postHandler(topicsRouter, '/:id/ask')(
      { params: { id: 't1' }, body: { question: 'Why is the sky blue?' } } as unknown as Request,
      res as unknown as Response,
    )
    expect(res.statusCode).toBe(503)
    expect(String((json.body as { error?: string }).error)).not.toMatch(/anthropic/i)
  })
})
