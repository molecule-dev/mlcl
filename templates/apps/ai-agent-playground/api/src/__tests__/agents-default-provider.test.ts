// The playground bonds two chat vendors (its product is comparing them), so
// agents carry a per-agent provider. The DEFAULT vendor is the one every new
// project has a key for — openai — and an agent with no stored model runs on
// that provider's own default model, never a hard-coded vendor id.
//
// These tests drive the real router through its real validation middleware
// (only the bonds, database and cross-cutting @molecule deps are mocked) so
// the zod schema defaults themselves are what is asserted.
import type { Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AIProvider, ChatParams } from '@molecule/api-ai'

const USER_ID = 'u1'
const NO_PROVIDER_MESSAGE = 'AI provider not configured. Bond an AI provider first.'
// The template bonds TWO vendors, so a bare requireProvider() fallback throws
// (ambiguous singleton) in production. The mock reproduces exactly that, so a
// run path that ever falls through to it fails loudly instead of silently
// picking a vendor.
const AMBIGUOUS_MESSAGE =
  'Multiple named AI providers are bonded and no default was set. Use getProviderByName(name) to select one.'

/** Providers the project currently has keys for — each test shapes the project. */
let bonded: Record<string, AIProvider>

const openaiChat = vi.fn()
const anthropicChat = vi.fn()

vi.mock('@molecule/api-ai', () => ({
  getProviderByName: (name: string): AIProvider | null => bonded[name] ?? null,
  requireProvider: (): AIProvider => {
    throw new Error(AMBIGUOUS_MESSAGE)
  },
}))

const db = {
  findById: vi.fn(),
  findMany: vi.fn(async (..._a: unknown[]) => [] as unknown[]),
  create: vi.fn(),
  updateById: vi.fn(),
  deleteById: vi.fn(async (..._a: unknown[]) => undefined),
  count: vi.fn(async (..._a: unknown[]) => 0),
}
vi.mock('@molecule/api-database', () => ({
  findById: (...a: unknown[]) => db.findById(...a),
  findMany: (...a: unknown[]) => db.findMany(...a),
  create: (...a: unknown[]) => db.create(...a),
  updateById: (...a: unknown[]) => db.updateById(...a),
  deleteById: (...a: unknown[]) => db.deleteById(...a),
  count: (...a: unknown[]) => db.count(...a),
}))

vi.mock('@molecule/api-bonds-default-express', async () => {
  const { z } = await import('zod')
  return {
    // Faithful mirrors of the real accessors (handlers.js): the session lives
    // on res.locals, the id comes from req.params.
    getUserId: (res: Response): string | null =>
      (res.locals as { session?: { userId?: string } } | undefined)?.session?.userId ?? null,
    getParamId: (req: Request, name = 'id'): string => {
      const v = (req.params as Record<string, string | string[]> | undefined)?.[name]
      return Array.isArray(v) ? v[0] : (v ?? '')
    },
    idParamSchema: z.object({ id: z.string().min(1) }),
  }
})

vi.mock('@molecule/api-entitlements', () => ({
  enforceLimit: () => (_req: Request, _res: Response, next: () => void) => next(),
}))

vi.mock('@molecule/api-i18n', () => ({
  t: (_key: string, _values?: unknown, opts?: { defaultValue?: string }) =>
    opts?.defaultValue ?? _key,
}))

vi.mock('@molecule/api-logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), trace: vi.fn() },
}))

// NOTE: `@molecule/api-middleware-validation` is deliberately NOT mocked — the
// real validateBody/validateParams run the handler's real zod schemas, which
// is where the create-defaults live.

import router from '../handlers/agents.js'

interface ProviderFixture {
  name: string
  chat: typeof openaiChat
}

function provider(name: 'openai' | 'anthropic', chat: typeof openaiChat): ProviderFixture {
  return { name, chat }
}

function chatYielding(events: Array<Record<string, unknown>>): typeof openaiChat {
  return vi.fn(() =>
    (async function* () {
      for (const event of events) yield event
    })(),
  )
}

interface InvokeResult {
  status: number
  body: unknown
}

interface FakeRes {
  locals: { session: { userId: string } }
  statusCode: number
  body?: unknown
  status(code: number): FakeRes
  json(payload: unknown): void
  end(): void
}

/** Drive the router with its full middleware chain (validation included). */
async function invoke(method: 'POST', url: string, body?: unknown): Promise<InvokeResult> {
  // Express discards the async handler's promise, so "router returned" is not
  // "handler finished". Resolve when the response is actually written — every
  // handler path ends in json() or end().
  let finished!: () => void
  const written = new Promise<void>((resolve) => {
    finished = resolve
  })
  const res: FakeRes = {
    locals: { session: { userId: USER_ID } },
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      finished()
    },
    end() {
      this.body ??= null
      finished()
    },
  }
  await router({ method, url, body } as unknown as Request, res as unknown as Response, () => {})
  await written
  return { status: res.statusCode, body: res.body }
}

/** A plain agent row as the database hands it back (pg: no schema defaults). */
function agentRow(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    id: 'a1',
    user_id: USER_ID,
    name: 'Agent',
    provider: null,
    model: null,
    temperature: 0.7,
    max_tokens: 1024,
    system_prompt: '',
    run_count: 0,
    ...overrides,
  }
}

const OK_COMPLETION = [
  { type: 'text', content: 'hello' },
  { type: 'done', usage: { inputTokens: 1, outputTokens: 2 } },
]

beforeEach(() => {
  vi.clearAllMocks()
  bonded = {}
  openaiChat.mockReset()
  anthropicChat.mockReset()
  db.create.mockResolvedValue({ data: { id: 'row-1' } })
  db.updateById.mockResolvedValue({ data: {} })
})

describe('a new agent defaults to the provider every project has a key for', () => {
  it('POST /agents with no provider stores provider=openai and no model id', async () => {
    bonded = { openai: provider('openai', openaiChat) }
    const { status } = await invoke('POST', '/', { name: 'Researcher' })
    expect(status).toBe(201)
    expect(db.create).toHaveBeenCalledTimes(1)
    const [table, row] = db.create.mock.calls[0] as [string, Record<string, unknown>]
    expect(table).toBe('agents')
    expect(row.provider).toBe('openai')
    // No vendor model id may ride along with the default request — the agent
    // runs on the provider's own default until the user picks one.
    expect(row.model).toBeUndefined()
  })
})

describe('the run path resolves the agent provider by name', () => {
  it('an agent with no stored provider runs on the bonded OpenAI provider', async () => {
    openaiChat.mockImplementation(chatYielding(OK_COMPLETION))
    bonded = { openai: provider('openai', openaiChat) }
    db.findById.mockResolvedValue(agentRow({}))
    const { status, body } = await invoke('POST', '/a1/run', { message: 'hi' })
    expect(status).toBe(200)
    expect(openaiChat).toHaveBeenCalledTimes(1)
    expect(anthropicChat).not.toHaveBeenCalled()
    expect((body as { output: string }).output).toBe('hello')
  })

  it('the default request carries no hard-coded vendor model id', async () => {
    openaiChat.mockImplementation(chatYielding(OK_COMPLETION))
    bonded = { openai: provider('openai', openaiChat) }
    db.findById.mockResolvedValue(agentRow({}))
    await invoke('POST', '/a1/run', { message: 'hi' })
    const params = openaiChat.mock.calls[0]?.[0] as ChatParams | undefined
    expect(params).toBeDefined()
    // No model stored on the agent → the provider's own default applies.
    expect(params!.model).toBeUndefined()
    // The execution row still records which vendor served the run.
    const execCall = (db.create.mock.calls as Array<[string, Record<string, unknown>]>).find(
      ([table]) => table === 'agent_executions',
    )
    expect(execCall?.[1]).toMatchObject({ provider: 'openai' })
  })

  it('an agent that explicitly names anthropic resolves the bonded anthropic provider', async () => {
    anthropicChat.mockImplementation(chatYielding(OK_COMPLETION))
    bonded = {
      openai: provider('openai', openaiChat),
      anthropic: provider('anthropic', anthropicChat),
    }
    db.findById.mockResolvedValue(agentRow({ provider: 'anthropic' }))
    const { status } = await invoke('POST', '/a1/run', { message: 'hi' })
    expect(status).toBe(200)
    expect(anthropicChat).toHaveBeenCalledTimes(1)
    expect(openaiChat).not.toHaveBeenCalled()
    const params = anthropicChat.mock.calls[0]?.[0] as ChatParams | undefined
    expect(params).toBeDefined()
    expect(params!.model).toBeUndefined()
  })
})

describe('a row naming a vendor the project has no key for', () => {
  it('fails the run with the clear provider error, not a 500', async () => {
    openaiChat.mockImplementation(chatYielding(OK_COMPLETION))
    bonded = { openai: provider('openai', openaiChat) } // anthropic not bonded
    db.findById.mockResolvedValue(agentRow({ provider: 'anthropic' }))
    const { status, body } = await invoke('POST', '/a1/run', { message: 'hi' })
    expect(status).toBe(502)
    expect((body as { error: string }).error).toBe(NO_PROVIDER_MESSAGE)
    // The failed run is recorded like any other failed run…
    const execCall = (db.create.mock.calls as Array<[string, Record<string, unknown>]>).find(
      ([table]) => table === 'agent_executions',
    )
    expect(execCall?.[1]).toMatchObject({ status: 'failed', error_message: NO_PROVIDER_MESSAGE })
    // …and the run never silently falls back to a different vendor.
    expect(openaiChat).not.toHaveBeenCalled()
  })

  it('a bonded provider that errors mid-chat still records the failed execution (502)', async () => {
    const failing = chatYielding([{ type: 'error', message: 'invalid api key' }])
    bonded = { anthropic: provider('anthropic', failing) }
    db.findById.mockResolvedValue(agentRow({ provider: 'anthropic' }))
    const { status, body } = await invoke('POST', '/a1/run', { message: 'hi' })
    expect(status).toBe(502)
    expect((body as { error: string }).error).toBe('invalid api key')
    const execCall = (db.create.mock.calls as Array<[string, Record<string, unknown>]>).find(
      ([table]) => table === 'agent_executions',
    )
    expect(execCall?.[1]).toMatchObject({ status: 'failed', error_message: 'invalid api key' })
  })
})
