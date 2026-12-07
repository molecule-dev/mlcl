import { once } from 'node:events'
import type { AddressInfo } from 'node:net'

import type { Request, Response } from 'express'
import express from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The create-bot schema used to default the stored model column to a hard-coded
// vendor id ('claude-sonnet-4-6'). A template's request path must never name a
// vendor — a bot created without an explicit model stores no model, and the
// chat call falls through to the bonded provider's default. A model the user
// actually picked is still stored verbatim. The request goes through the FULL
// middleware chain (auth → entitlement → validateBody) so the zod default
// under test actually runs.

const db = { create: vi.fn() }
vi.mock('@molecule/api-database', () => ({
  count: vi.fn(async () => 0),
  create: (...a: unknown[]) => db.create(...a),
  deleteById: vi.fn(),
  findMany: vi.fn(async () => []),
  updateById: vi.fn(),
}))
vi.mock('@molecule/api-search', () => ({ index: vi.fn(), search: vi.fn() }))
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
  // Mirror the real middleware: replace req.body with the schema's parsed
  // output, so the zod default under test actually runs.
  validateBody:
    (schema: { parse: (b: unknown) => unknown }) =>
    (req: Request, _res: Response, next: () => void) => {
      req.body = schema.parse(req.body)
      next()
    },
}))
vi.mock('@molecule/api-resource-user', () => ({
  authorizers: new Proxy(
    {},
    { get: () => () => (_req: Request, _res: Response, next: () => void) => next() },
  ),
}))
vi.mock('../lib/authz.js', () => ({
  requireBotOwnership: vi.fn(async () => ({ ok: true, status: 200, row: {} })),
}))

import router from '../handlers/bots.js'

/** POST one JSON body through the whole middleware chain, as the UI does. */
async function post(body: Record<string, unknown>): Promise<{ status: number; row: unknown }> {
  const app = express()
  app.use(express.json())
  app.use((_req: Request, res: Response, next: () => void) => {
    res.locals.session = { userId: 'u1' }
    next()
  })
  app.use('/', router)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const { port } = server.address() as AddressInfo
    const res = await fetch(`http://127.0.0.1:${port}/`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { status: res.status, row: await res.json() }
  } finally {
    server.close()
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  db.create.mockImplementation(async (_table: unknown, row: Record<string, unknown>) => ({
    data: { id: 'b1', ...row },
  }))
})

describe('the create-bot model default is vendor-neutral', () => {
  it('stores no model when the request omits one (the bond default applies at chat time)', async () => {
    const res = await post({ name: 'Support bot', temperature: 0.7, max_tokens: 1024 })
    expect(res.status).toBe(201)
    const payload = db.create.mock.calls[0]?.[1] as Record<string, unknown>
    expect(payload.model).toBeUndefined()
    expect(JSON.stringify(payload)).not.toMatch(/claude/i)
  })

  it('stores a user-chosen model verbatim', async () => {
    const res = await post({ name: 'Support bot', model: 'user-picked-model' })
    expect(res.status).toBe(201)
    const payload = db.create.mock.calls[0]?.[1] as Record<string, unknown>
    expect(payload.model).toBe('user-picked-model')
  })
})
