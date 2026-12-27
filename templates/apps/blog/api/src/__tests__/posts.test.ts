import type { Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// --- Mocks for all @molecule/* deps the posts handler imports -------------

let currentUserId: string | null = 'author-1'
const paramId = 'post-1'
let summarizationProvider: { summarize: ReturnType<typeof vi.fn> } | null = null

vi.mock('@molecule/api-ai-summarization', () => ({
  getProvider: () => summarizationProvider,
}))

vi.mock('@molecule/api-bonds-default-express', () => ({
  getUserId: () => currentUserId,
  getParamId: () => paramId,
}))

const db = {
  findById: vi.fn(),
  updateById: vi.fn(),
  deleteById: vi.fn(),
  create: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
}
vi.mock('@molecule/api-database', () => ({
  findById: (...args: unknown[]) => db.findById(...args),
  updateById: (...args: unknown[]) => db.updateById(...args),
  deleteById: (...args: unknown[]) => db.deleteById(...args),
  create: (...args: unknown[]) => db.create(...args),
  findMany: (...args: unknown[]) => db.findMany(...args),
  count: (...args: unknown[]) => db.count(...args),
}))

vi.mock('@molecule/api-entitlements', () => ({
  enforceLimit: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))

vi.mock('@molecule/api-i18n', () => ({
  t: (_key: string, _values: unknown, opts?: { defaultValue?: string }) =>
    opts?.defaultValue ?? _key,
}))

vi.mock('@molecule/api-image', () => ({
  convert: vi.fn(),
  resize: vi.fn(),
}))

vi.mock('@molecule/api-logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), trace: vi.fn() },
}))

vi.mock('@molecule/api-middleware-validation', () => ({
  validateBody: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  validateQuery: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}))

vi.mock('@molecule/api-search', () => ({
  index: vi.fn(),
  search: vi.fn(),
}))

// --- Test helpers ---------------------------------------------------------

interface MockRes {
  statusCode: number
  body: unknown
  ended: boolean
  status: (code: number) => MockRes
  json: (payload: unknown) => MockRes
  end: () => MockRes
}

function makeRes(): MockRes {
  const res: MockRes = {
    statusCode: 200,
    body: undefined,
    ended: false,
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(payload: unknown) {
      this.body = payload
      return this
    },
    end() {
      this.ended = true
      return this
    },
  }
  return res
}

async function dispatch(
  router: (req: Request, res: Response, next: (err?: unknown) => void) => void,
  method: string,
  url: string,
): Promise<MockRes> {
  const res = makeRes()
  await new Promise<void>((resolve, reject) => {
    const req = { method, url, body: {}, query: {}, params: {} } as unknown as Request
    router(req, res as unknown as Response, (err?: unknown) => {
      if (err) reject(err)
      else resolve()
    })
    const start = Date.now()
    const check = (): void => {
      if (res.ended || res.body !== undefined) resolve()
      else if (Date.now() - start > 2000) reject(new Error('handler timeout'))
      else setTimeout(check, 5)
    }
    check()
  })
  return res
}

describe('posts GET /:id visibility scoping', () => {
  let router: (req: Request, res: Response, next: (err?: unknown) => void) => void

  beforeEach(async () => {
    vi.resetAllMocks()
    currentUserId = 'author-1'
    summarizationProvider = null
    const mod = await import('../handlers/posts.js')
    router = mod.default as unknown as typeof router
  })

  it('returns a published post to any caller (including anonymous)', async () => {
    currentUserId = null
    db.findById.mockResolvedValue({ id: paramId, status: 'published', author_id: 'author-1' })
    const res = await dispatch(router, 'GET', `/${paramId}`)
    expect(res.statusCode).toBe(200)
    expect((res.body as { id: string }).id).toBe(paramId)
  })

  it('returns 404 for a draft when the caller is a different user', async () => {
    currentUserId = 'someone-else'
    db.findById.mockResolvedValue({ id: paramId, status: 'draft', author_id: 'author-1' })
    const res = await dispatch(router, 'GET', `/${paramId}`)
    expect(res.statusCode).toBe(404)
    expect((res.body as { id?: string }).id).toBeUndefined()
  })

  it('returns 404 for a draft to an anonymous caller', async () => {
    currentUserId = null
    db.findById.mockResolvedValue({ id: paramId, status: 'scheduled', author_id: 'author-1' })
    const res = await dispatch(router, 'GET', `/${paramId}`)
    expect(res.statusCode).toBe(404)
  })

  it("lets the author fetch their own non-published post (editor's by-id fetch)", async () => {
    currentUserId = 'author-1'
    db.findById.mockResolvedValue({ id: paramId, status: 'draft', author_id: 'author-1' })
    const res = await dispatch(router, 'GET', `/${paramId}`)
    expect(res.statusCode).toBe(200)
    expect((res.body as { id: string }).id).toBe(paramId)
  })

  it('POST /:id/summarize uses the bonded @molecule/api-ai-summarization provider when available', async () => {
    const summarize = vi.fn().mockResolvedValue({ summary: 'Concise AI summary.' })
    summarizationProvider = { summarize }
    db.findById.mockResolvedValue({
      id: paramId,
      author_id: 'author-1',
      content: 'Long post body explaining how modular architecture works across teams.',
    })
    db.updateById.mockResolvedValue({ data: { id: paramId, excerpt: 'Concise AI summary.' } })
    const res = await dispatch(router, 'POST', `/${paramId}/summarize`)
    expect(res.statusCode).toBe(200)
    expect(summarize).toHaveBeenCalledWith({
      text: 'Long post body explaining how modular architecture works across teams.',
      maxWords: 35,
      format: 'tldr',
    })
    expect(db.updateById).toHaveBeenCalledWith(
      'posts',
      paramId,
      expect.objectContaining({ excerpt: 'Concise AI summary.' }),
    )
  })

  it('POST /:id/summarize falls back to deterministic sentence truncation when no provider is bonded', async () => {
    summarizationProvider = null
    const content = `${'First sentence with detailed context about software architecture and testing. '.repeat(2)}Second trailing sentence that pushes the post past two hundred characters easily.`
    db.findById.mockResolvedValue({ id: paramId, author_id: 'author-1', content })
    db.updateById.mockImplementation((_table: string, _id: string, data: { excerpt: string }) =>
      Promise.resolve({ data: { id: paramId, excerpt: data.excerpt } }),
    )
    const res = await dispatch(router, 'POST', `/${paramId}/summarize`)
    expect(res.statusCode).toBe(200)
    const excerpt = (res.body as { excerpt: string }).excerpt
    expect(excerpt.length).toBeLessThanOrEqual(203)
    expect(excerpt.startsWith('First sentence')).toBe(true)
  })
})
