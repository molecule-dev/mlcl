import type { Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// A share password used to be stored as the client sent it and compared with `!==`. The name of
// the column said hash; the value was the password, and a database dump opened every share.
// The server hashes the password itself now, and compares in constant time.

const db = {
  findMany: vi.fn(),
  create: vi.fn(),
  deleteById: vi.fn(),
  updateById: vi.fn(),
  findById: vi.fn(),
}
vi.mock('@molecule/api-database', () => ({
  findMany: (...a: unknown[]) => db.findMany(...a),
  create: (...a: unknown[]) => db.create(...a),
  deleteById: (...a: unknown[]) => db.deleteById(...a),
  updateById: (...a: unknown[]) => db.updateById(...a),
  findById: (...a: unknown[]) => db.findById(...a),
}))
vi.mock('@molecule/api-emails', () => ({ sendMail: vi.fn(async () => ({ messageId: 'x' })) }))
vi.mock('@molecule/api-i18n', () => ({
  t: (_k: string, _v?: unknown, o?: { defaultValue?: string }) => o?.defaultValue ?? _k,
}))
vi.mock('@molecule/api-logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), trace: vi.fn() },
}))
vi.mock('@molecule/api-bonds-default-express', () => ({
  requireAuth: (_req: Request, _res: Response, next: () => void) => next(),
}))
vi.mock('../lib/authz.js', () => ({
  requireRecordingAccess: vi.fn(),
  requireRecordingOwner: vi.fn(async () => ({ ok: true })),
}))

import recordingsRouter from '../handlers/recordings.js'
import shareLinksRouter from '../handlers/share-links.js'
import {
  hashSharePassword,
  providedSharePassword,
  verifySharePassword,
} from '../lib/share-password.js'

type Route = {
  route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: unknown }> }
}

/** The handler of one route of a router, as Express would call it. Express's
 *  types do not describe the route stack a router keeps, so it is read as the
 *  shape it has at run time. */
function handler(
  router: { stack: unknown },
  path: string,
  method: 'get' | 'post' | 'put',
): (req: Request, res: Response) => Promise<void> {
  const layer = (router.stack as Route[]).find(
    (l) => l.route?.path === path && l.route.methods[method],
  )
  if (!layer?.route) throw new Error(`${method.toUpperCase()} ${path} not found`)
  const stack = layer.route.stack
  return stack[stack.length - 1].handle as (req: Request, res: Response) => Promise<void>
}

/** What a handler answered. */
function makeRes() {
  return {
    statusCode: 200,
    body: undefined as unknown,
    locals: {} as Record<string, unknown>,
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(body: unknown) {
      this.body = body
      return this
    },
  }
}

/** Calls `route` with `req`, as a signed-in user when `userId` is given, and answers. */
async function call(
  route: (req: Request, res: Response) => Promise<void>,
  req: Record<string, unknown>,
  userId?: string,
): Promise<{ status: number; body: unknown }> {
  const res = makeRes()
  if (userId) res.locals.session = { userId }
  await route({ params: {}, query: {}, headers: {}, ...req } as Request, res as unknown as Response)
  return { status: res.statusCode, body: res.body }
}

const PASSWORD = 'hunter2'
/** A share protected before passwords were hashed: the password itself is what was stored. */
const LEGACY = PASSWORD

beforeEach(() => {
  vi.clearAllMocks()
  db.updateById.mockResolvedValue({ data: {} })
  db.create.mockResolvedValue({ data: {} })
})

describe('a share password', () => {
  it('is stored as a hash that does not contain it, and opens for it', () => {
    const stored = hashSharePassword(PASSWORD)
    expect(stored).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{64}$/)
    expect(stored).not.toContain(PASSWORD)
    expect(verifySharePassword(PASSWORD, stored)).toBe(true)
  })

  it('is salted, so two shares with one password do not store the same value', () => {
    expect(hashSharePassword(PASSWORD)).not.toBe(hashSharePassword(PASSWORD))
  })

  it('stays shut for another password, for none, and when none is stored', () => {
    const stored = hashSharePassword(PASSWORD)
    expect(verifySharePassword('hunter3', stored)).toBe(false)
    expect(verifySharePassword('', stored)).toBe(false)
    expect(verifySharePassword(PASSWORD, '')).toBe(false)
    expect(verifySharePassword(PASSWORD, 'scrypt:not-a-hash')).toBe(false)
  })

  it('still opens a share protected before passwords were hashed', () => {
    expect(verifySharePassword(PASSWORD, LEGACY)).toBe(true)
    expect(verifySharePassword('hunter3', LEGACY)).toBe(false)
  })

  it('is read from the header before the link', () => {
    expect(
      providedSharePassword({
        query: { password: 'in-the-link' },
        headers: { 'x-share-password': 'in-the-header' },
      }),
    ).toBe('in-the-header')
    expect(providedSharePassword({ query: { password: 'in-the-link' }, headers: {} })).toBe(
      'in-the-link',
    )
    expect(providedSharePassword({ query: {}, headers: {} })).toBe('')
  })
})

describe('PUT /recordings/:id', () => {
  const put = handler(recordingsRouter, '/:id', 'put')

  it('EXPLOIT BLOCKED: stores a hash of the share password, never the password', async () => {
    await call(put, { params: { id: 'r1' }, body: { share_password: PASSWORD } }, 'u1')
    const stored = db.updateById.mock.calls[0]?.[2] as Record<string, unknown>
    expect(stored.share_password_hash).toMatch(/^scrypt:/)
    expect(JSON.stringify(stored)).not.toContain(PASSWORD)
  })

  it('removes the password when asked, and leaves it alone when not mentioned', async () => {
    await call(put, { params: { id: 'r1' }, body: { share_password: null } }, 'u1')
    expect(
      (db.updateById.mock.calls[0]?.[2] as Record<string, unknown>).share_password_hash,
    ).toBeNull()

    await call(put, { params: { id: 'r1' }, body: { title: 'New title' } }, 'u1')
    expect(db.updateById.mock.calls[1]?.[2]).not.toHaveProperty('share_password_hash')
  })

  it('EXPLOIT BLOCKED: refuses a password a client hashed itself, instead of storing it as sent', async () => {
    const answer = await call(
      put,
      { params: { id: 'r1' }, body: { share_password_hash: PASSWORD } },
      'u1',
    )
    expect(answer.status).toBe(400)
    expect(db.updateById).not.toHaveBeenCalled()
  })
})

describe('POST /share-links', () => {
  const post = handler(shareLinksRouter, '/', 'post')

  it('EXPLOIT BLOCKED: stores a hash of the password, never the password', async () => {
    await call(post, { body: { recording_id: 'r1', password: PASSWORD } }, 'u1')
    const stored = db.create.mock.calls[0]?.[1] as Record<string, unknown>
    expect(stored.password_hash).toMatch(/^scrypt:/)
    expect(JSON.stringify(stored)).not.toContain(PASSWORD)
  })

  it('EXPLOIT BLOCKED: refuses a password a client hashed itself, instead of storing it as sent', async () => {
    const answer = await call(post, { body: { recording_id: 'r1', password_hash: PASSWORD } }, 'u1')
    expect(answer.status).toBe(400)
    expect(db.create).not.toHaveBeenCalled()
  })
})

describe('GET /recordings/shared/:token', () => {
  const shared = handler(recordingsRouter, '/shared/:token', 'get')
  const open = (stored: string, password: string | undefined, inLink = false) => {
    db.findMany.mockResolvedValue([
      { id: 'r1', share_token: 'tok', share_password_hash: stored, title: 'A recording' },
    ])
    return call(shared, {
      params: { token: 'tok' },
      ...(password === undefined
        ? {}
        : inLink
          ? { query: { password } }
          : { headers: { 'x-share-password': password } }),
    })
  }

  it('opens for the right password and stays shut for another, for none, and in the link alone', async () => {
    const stored = hashSharePassword(PASSWORD)
    const opened = await open(stored, PASSWORD)
    expect(opened.status).toBe(200)
    expect(opened.body).toMatchObject({ id: 'r1', title: 'A recording' })
    expect((await open(stored, 'hunter3')).status).toBe(401)
    expect((await open(stored, undefined)).status).toBe(401)
  })

  it('reads the password from the link too', async () => {
    expect((await open(hashSharePassword(PASSWORD), PASSWORD, true)).status).toBe(200)
  })

  it('EXPLOIT BLOCKED: does not hand a visitor what the password is stored as', async () => {
    // The old route answered with the whole row, and a row protected before passwords were
    // hashed holds the password itself.
    const opened = await open(LEGACY, PASSWORD)
    expect(opened.status).toBe(200)
    expect(opened.body).not.toHaveProperty('share_password_hash')
  })

  it('still opens a share protected before passwords were hashed', async () => {
    expect((await open(LEGACY, PASSWORD)).status).toBe(200)
    expect((await open(LEGACY, 'hunter3')).status).toBe(401)
  })
})

describe('GET /share-links/resolve/:token', () => {
  const resolve = handler(shareLinksRouter, '/resolve/:token', 'get')
  const open = (stored: string, password: string) => {
    db.findMany.mockResolvedValue([
      { recording_id: 'r1', token: 'tok', password_hash: stored, view_count: 0 },
    ])
    return call(resolve, { params: { token: 'tok' }, headers: { 'x-share-password': password } })
  }

  it('opens for the right password and stays shut for another', async () => {
    const stored = hashSharePassword(PASSWORD)
    expect((await open(stored, PASSWORD)).status).toBe(200)
    expect((await open(stored, 'hunter3')).status).toBe(401)
  })

  it('still opens a share protected before passwords were hashed', async () => {
    expect((await open(LEGACY, PASSWORD)).status).toBe(200)
    expect((await open(LEGACY, 'hunter3')).status).toBe(401)
  })
})
