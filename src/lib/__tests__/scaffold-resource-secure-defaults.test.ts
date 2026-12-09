// @vitest-environment node
/**
 * A resource package scaffolded by `mlcl init --type resource` is private to its owner by default.
 *
 * The scaffold is what an app's first resource is copied from, so its handlers are the pattern
 * every later handler is written against. They used to have no session check, no owner scope and
 * no body validation (`findMany(table)`, `findById(table, req.params.id)`,
 * `updateById(table, req.params.id, req.body)`), so a project that mounted one had a CRUD API
 * over the whole table that answered anyone — and the package did not compile, so the first thing
 * a developer did with it was rewrite it from handlers that were insecure to begin with.
 *
 * The assertions drive the REAL generated handlers against the REAL `@molecule/api-database`
 * facade and `@molecule/api-resource` helpers, over an in-memory DataStore, the way an app
 * mounts them: a request with no session answers 401 without touching the store; one user's row
 * is invisible to another (404 on read, update and delete); the request body can choose neither
 * the owner nor any column the validation schema does not declare; and the package's own build
 * passes.
 *
 * @module
 */

import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  type DataStore,
  type FindManyOptions,
  type MutationResult,
  setStore,
  type WhereCondition,
} from '@molecule/api-database'
import {
  DEFAULT_MAX_LIST_LIMIT,
  type MoleculeRequest,
  type MoleculeResponse,
} from '@molecule/api-resource'

import type { InferredMetadata } from '../infer.js'
import { scaffoldPackage } from '../scaffold.js'
import { extractHandlerMapKeys, scanForRoutes, scanForTables } from '../scanner.js'

const require = createRequire(import.meta.url)
/** The `node_modules` that holds `zod`, wherever this checkout installed it. */
const modules = dirname(dirname(require.resolve('zod/package.json')))

/** The metadata `mlcl init --type resource --category widget` builds. */
const WIDGET: InferredMetadata = {
  name: 'api-resource-widget',
  type: 'resource',
  stack: 'api',
  category: 'widget',
  label: 'Widget',
  description: 'Widgets',
  implements: undefined,
  secrets: [],
  tables: ['widgets'],
}

const MOLLY = { userId: 'user-molly' }
const VICTOR = { userId: 'user-victor' }

type Handler = (req: MoleculeRequest, res: MoleculeResponse) => Promise<void>

interface Answer {
  /** The status the handler set (200 when it set none). */
  status: number
  /** The body the handler wrote. */
  body: unknown
  /** Whether the handler ended the response without a body. */
  ended: boolean
}

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a) < String(b) ? -1 : 1
}

/**
 * An in-memory DataStore with the scaffold's own table semantics: `id`, `createdAt` and
 * `updatedAt` default as `__setup__/<table>.sql` declares them, and a condition filters by `=`
 * — the only operator the scaffolded handlers write. Any other operator throws, so a handler
 * that changes what it asks for cannot pass here by accident.
 */
class MemoryStore implements DataStore {
  private readonly tables = new Map<string, Record<string, unknown>[]>()

  /** The name of every store method the handlers called, in order. */
  readonly calls: string[] = []

  /** Every row of `table`, as stored. */
  rows(table: string): Record<string, unknown>[] {
    return this.tables.get(table) ?? []
  }

  private writable(table: string): Record<string, unknown>[] {
    const existing = this.tables.get(table)
    if (existing) return existing
    const created: Record<string, unknown>[] = []
    this.tables.set(table, created)
    return created
  }

  private matching(
    table: string,
    where: readonly WhereCondition[] = [],
  ): Record<string, unknown>[] {
    for (const condition of where) {
      if (condition.operator !== '=') {
        throw new Error(`MemoryStore filters by '=' only; got '${String(condition.operator)}'`)
      }
    }
    return this.rows(table).filter((row) => where.every((c) => row[c.field] === c.value))
  }

  async findById<T>(table: string, id: string | number): Promise<T | null> {
    this.calls.push('findById')
    return (this.rows(table).find((row) => row.id === id) as T | undefined) ?? null
  }

  async findOne<T>(table: string, where: WhereCondition[]): Promise<T | null> {
    this.calls.push('findOne')
    return (this.matching(table, where)[0] as T | undefined) ?? null
  }

  async findMany<T>(table: string, options?: FindManyOptions): Promise<T[]> {
    this.calls.push('findMany')
    const matched = this.matching(table, options?.where)
    // Stable for several keys: apply them last to first.
    for (const order of [...(options?.orderBy ?? [])].reverse()) {
      const sign = order.direction === 'desc' ? -1 : 1
      matched.sort((a, b) => compare(a[order.field], b[order.field]) * sign)
    }
    const offset = options?.offset ?? 0
    const page = matched.slice(offset, offset + (options?.limit ?? matched.length))
    const columns = options?.select
    return (
      columns ? page.map((row) => Object.fromEntries(columns.map((c) => [c, row[c]]))) : page
    ) as T[]
  }

  async count(table: string, where?: WhereCondition[]): Promise<number> {
    this.calls.push('count')
    return this.matching(table, where).length
  }

  async create<T>(table: string, data: Record<string, unknown>): Promise<MutationResult<T>> {
    this.calls.push('create')
    const now = new Date().toISOString()
    const row = { id: randomUUID(), createdAt: now, updatedAt: now, ...data }
    this.writable(table).push(row)
    return { data: row as T, affected: 1 }
  }

  async updateById<T>(
    table: string,
    id: string | number,
    data: Record<string, unknown>,
  ): Promise<MutationResult<T>> {
    this.calls.push('updateById')
    const row = this.rows(table).find((candidate) => candidate.id === id)
    if (!row) return { data: null, affected: 0 }
    Object.assign(row, data)
    return { data: row as T, affected: 1 }
  }

  async updateMany(
    table: string,
    where: WhereCondition[],
    data: Record<string, unknown>,
  ): Promise<MutationResult> {
    this.calls.push('updateMany')
    const matched = this.matching(table, where)
    for (const row of matched) Object.assign(row, data)
    return { data: null, affected: matched.length }
  }

  async deleteById(table: string, id: string | number): Promise<MutationResult> {
    this.calls.push('deleteById')
    const remaining = this.rows(table).filter((row) => row.id !== id)
    const affected = this.rows(table).length - remaining.length
    this.tables.set(table, remaining)
    return { data: null, affected }
  }

  async deleteMany(table: string, where: WhereCondition[]): Promise<MutationResult> {
    this.calls.push('deleteMany')
    const remaining = this.rows(table).filter((row) => !this.matching(table, where).includes(row))
    const affected = this.rows(table).length - remaining.length
    this.tables.set(table, remaining)
    return { data: null, affected }
  }
}

/** A request as the auth middleware leaves it for a handler. */
function request(
  body: unknown = {},
  params: Record<string, string> = {},
  query: Record<string, unknown> = {},
): MoleculeRequest {
  return { body, params, query, headers: {} }
}

/** A `MoleculeResponse` carrying `session` (none when omitted), recording what the handler answers. */
function response(session?: { userId: string }): { res: MoleculeResponse; answer: Answer } {
  const answer: Answer = { status: 200, body: undefined, ended: false }
  const res: MoleculeResponse = {
    locals: session ? { session } : {},
    status: (code) => {
      answer.status = code
      return res
    },
    json: (body) => {
      answer.body = body
    },
    send: (body) => {
      answer.body = body
    },
    end: () => {
      answer.ended = true
    },
    set: () => undefined,
    setHeader: () => undefined,
    cookie: () => undefined,
    write: () => true,
  }
  return { res, answer }
}

describe('scaffoldPackage — a resource is private to its owner by default', () => {
  let dir: string
  let store: MemoryStore
  let handlers: Record<'create' | 'list' | 'read' | 'update' | 'del', Handler>

  /** A row `owner` created directly, as a previous request would have. A copy, so it stays the row as it was seeded. */
  async function seed(owner: string): Promise<Record<string, unknown>> {
    const result = await store.create<Record<string, unknown>>('widgets', { userId: owner })
    return { ...result.data }
  }

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'mlcl-resource-scaffold-'))
    store = new MemoryStore()
    setStore(store)
    await scaffoldPackage(dir, WIDGET)

    // What a developer does next: the schema's own instruction, followed.
    const validation = join(dir, 'src', 'validation.ts')
    const schema = await readFile(validation, 'utf8')
    const instruction = /^\s*\/\/ TODO: Add fields.*$/m
    expect(schema, 'validation.ts must say where its fields go').toMatch(instruction)
    await writeFile(validation, schema.replace(instruction, '  name: z.string().min(1).max(255),'))

    // The generated code imports `zod`; everything else resolves through the test config.
    await symlink(modules, join(dir, 'node_modules'), 'dir')

    handlers = {} as typeof handlers
    for (const name of ['create', 'list', 'read', 'update', 'del'] as const) {
      const mod = (await import(
        pathToFileURL(join(dir, 'src', 'handlers', `${name}.ts`)).href
      )) as Record<string, Handler>
      handlers[name] = mod[name]
    }
  })

  afterEach(async () => {
    // The link first, on its own: without `recursive` it removes the link, never what it points at.
    await rm(join(dir, 'node_modules'), { force: true })
    await rm(dir, { recursive: true, force: true })
  })

  it('answers 401 to a request with no session, on every route, before touching the store', async () => {
    const anonymous: Array<[Handler, MoleculeRequest]> = [
      [handlers.create, request({ name: 'Widge' })],
      [handlers.list, request()],
      [handlers.read, request({}, { id: 'some-id' })],
      [handlers.update, request({ name: 'Renamed' }, { id: 'some-id' })],
      [handlers.del, request({}, { id: 'some-id' })],
    ]
    for (const [handler, req] of anonymous) {
      const { res, answer } = response()
      await handler(req, res)
      expect(answer.status, `no session on ${handler.name}`).toBe(401)
    }
    expect(store.calls).toEqual([])
    expect(store.rows('widgets')).toEqual([])
  })

  it('makes the signed-in user the owner; the body chooses neither the owner nor an undeclared column', async () => {
    const created = response(MOLLY)
    await handlers.create(request({ name: 'Widge' }), created.res)
    expect(created.answer.status).toBe(201)
    expect(store.rows('widgets')).toEqual([
      expect.objectContaining({ userId: MOLLY.userId, name: 'Widge' }),
    ])

    const forged: unknown[] = [
      { name: 'Widge', userId: VICTOR.userId },
      { name: 'Widge', id: 'chosen-id' },
      { name: 'Widge', createdAt: '1970-01-01T00:00:00.000Z' },
      { name: 'Widge', isAdmin: true },
    ]
    for (const body of forged) {
      const attempt = response(MOLLY)
      await handlers.create(request(body), attempt.res)
      expect(attempt.answer.status, JSON.stringify(body)).toBe(400)
    }
    expect(store.rows('widgets')).toHaveLength(1)
  })

  it('rejects a body that is not an object at all', async () => {
    for (const body of [undefined, null, 'name=Widge', ['name']]) {
      const attempt = response(MOLLY)
      await handlers.create(request(body), attempt.res)
      expect(attempt.answer.status, String(body)).toBe(400)
    }
    expect(store.rows('widgets')).toEqual([])
  })

  it('lists only the caller’s rows', async () => {
    for (let i = 0; i < 3; i++) await seed(MOLLY.userId)
    await seed(VICTOR.userId)
    await seed(VICTOR.userId)

    const page = response(MOLLY)
    await handlers.list(request(), page.res)
    expect(page.answer.status).toBe(200)
    const rows = page.answer.body as Record<string, unknown>[]
    expect(rows).toHaveLength(3)
    expect(rows.every((row) => row.userId === MOLLY.userId)).toBe(true)
  })

  it('caps the page size however large a `limit` asks for', async () => {
    for (let i = 0; i < DEFAULT_MAX_LIST_LIMIT + 5; i++) await seed(MOLLY.userId)

    const page = response(MOLLY)
    await handlers.list(request({}, {}, { limit: '1000000' }), page.res)
    expect(page.answer.body).toHaveLength(DEFAULT_MAX_LIST_LIMIT)
  })

  it('answers 404 for another user’s row on read, and returns nothing of it', async () => {
    const victors = await seed(VICTOR.userId)

    const own = response(VICTOR)
    await handlers.read(request({}, { id: String(victors.id) }), own.res)
    expect(own.answer.status).toBe(200)
    expect(own.answer.body).toMatchObject({ id: victors.id, userId: VICTOR.userId })

    const intruder = response(MOLLY)
    await handlers.read(request({}, { id: String(victors.id) }), intruder.res)
    expect(intruder.answer.status).toBe(404)
    expect(JSON.stringify(intruder.answer.body)).not.toContain(victors.id)
  })

  it('answers 404 for another user’s row on update, and leaves the row unchanged', async () => {
    const victors = await seed(VICTOR.userId)

    const intruder = response(MOLLY)
    await handlers.update(request({ name: 'Hijacked' }, { id: String(victors.id) }), intruder.res)
    expect(intruder.answer.status).toBe(404)
    expect(store.rows('widgets')).toEqual([victors])
  })

  it('updates the caller’s own row with the fields it declares, and no other', async () => {
    const mollys = await seed(MOLLY.userId)

    // Anchor the update to the timestamp that the seed actually persisted.
    const updateTime = Date.parse(String(mollys.updatedAt)) + 60_000
    const changed = response(MOLLY)
    vi.useFakeTimers({ toFake: ['Date'], now: updateTime })
    try {
      await handlers.update(request({ name: 'Renamed' }, { id: String(mollys.id) }), changed.res)
    } finally {
      vi.useRealTimers()
    }
    expect(changed.answer.status).toBe(200)
    expect(changed.answer.body).toMatchObject({
      id: mollys.id,
      userId: MOLLY.userId,
      name: 'Renamed',
    })
    const stored = store.rows('widgets')[0]
    expect(stored).toMatchObject({
      userId: MOLLY.userId,
      name: 'Renamed',
      createdAt: mollys.createdAt,
    })
    expect(Date.parse(String(stored.updatedAt))).toBe(updateTime)

    for (const body of [
      { userId: VICTOR.userId },
      { id: 'chosen-id' },
      { createdAt: '1970-01-01' },
    ]) {
      const attempt = response(MOLLY)
      await handlers.update(request(body, { id: String(mollys.id) }), attempt.res)
      expect(attempt.answer.status, JSON.stringify(body)).toBe(400)
    }
    expect(store.rows('widgets')[0]).toMatchObject({ id: mollys.id, userId: MOLLY.userId })
  })

  it('answers 404 for another user’s row on delete, and keeps the row', async () => {
    const victors = await seed(VICTOR.userId)

    const intruder = response(MOLLY)
    await handlers.del(request({}, { id: String(victors.id) }), intruder.res)
    expect(intruder.answer.status).toBe(404)
    expect(store.rows('widgets')).toEqual([victors])
  })

  it('deletes the caller’s own row', async () => {
    const mollys = await seed(MOLLY.userId)
    await seed(VICTOR.userId)

    const removed = response(MOLLY)
    await handlers.del(request({}, { id: String(mollys.id) }), removed.res)
    expect(removed.answer.status).toBe(204)
    expect(store.rows('widgets').map((row) => row.userId)).toEqual([VICTOR.userId])
  })

  it('marks every route as needing a session', async () => {
    const routes = await readFile(join(dir, 'src', 'routes.ts'), 'utf8')
    // One object per route, found the way the injector's scanner finds them.
    const declarations = routes.match(/\{[^{}]*method:\s*'[a-z]+'[^{}]*\}/g) ?? []
    expect(declarations.map((route) => route.match(/handler: '(\w+)'/)![1])).toEqual([
      'create',
      'list',
      'read',
      'update',
      'del',
    ])
    for (const route of declarations) {
      expect(route, route).toMatch(/middlewares: \['authenticate'\]/)
    }
  })

  it('declares what it imports: zod as a peer and an exact dev pin, never the frontend i18n', async () => {
    const manifest = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8')) as {
      peerDependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
    expect(Object.keys(manifest.peerDependencies).sort()).toEqual([
      '@molecule/api-database',
      '@molecule/api-resource',
      'zod',
    ])
    expect(manifest.peerDependencies.zod).toMatch(/^\^\d+\.0\.0$/)
    expect(manifest.devDependencies.zod).toMatch(/^\d+\.\d+\.\d+$/)

    const sources = await Promise.all(
      ['create', 'del', 'list', 'read', 'update'].map((name) =>
        readFile(join(dir, 'src', 'handlers', `${name}.ts`), 'utf8'),
      ),
    )
    expect(sources.join('\n')).not.toContain('@molecule/app-i18n')
  })

  it('exports only files it wrote', async () => {
    const index = await readFile(join(dir, 'src', 'index.ts'), 'utf8')
    const exported = [...index.matchAll(/from '\.\/(.+)\.js'/g)].map((match) => match[1])
    expect(exported).toEqual(
      expect.arrayContaining([
        'handlers/index',
        'owner',
        'requestHandlerMap',
        'routes',
        'types',
        'validation',
      ]),
    )
    for (const name of exported) {
      await expect(
        readFile(join(dir, 'src', `${name}.ts`), 'utf8'),
        `src/${name}.ts`,
      ).resolves.toBeTruthy()
    }
  })

  it('reads to the injector the way a published resource does', async () => {
    // Five routes, each resolved to a handler the package exports; `authenticate` is the global
    // marker the scanner drops on purpose, and nothing else is declared to be dropped.
    const routes = await scanForRoutes(join(dir, 'src'))
    expect(
      routes.map((route) => [
        route.method,
        route.path.replace('widgets', '<table>'),
        route.handler,
      ]),
    ).toEqual([
      ['post', '/<table>', 'create'],
      ['get', '/<table>', 'list'],
      ['get', '/<table>/:id', 'read'],
      ['patch', '/<table>/:id', 'update'],
      ['delete', '/<table>/:id', 'del'],
    ])
    expect(routes.every((route) => route.middlewares.length === 0)).toBe(true)
    expect([...(await extractHandlerMapKeys(join(dir, 'src')))]).toEqual([
      'create',
      'list',
      'read',
      'update',
      'del',
    ])
    // The migration's CREATE INDEX must not read as a second table.
    expect((await scanForTables(dir)).map((table) => table.name)).toEqual(['widgets'])
  })

  it('compiles with its own tsconfig', async () => {
    const run = promisify(execFile)
    const tsc = require.resolve('typescript/lib/tsc.js')
    await expect(
      run(process.execPath, [tsc, '--noEmit', '-p', dir], { cwd: dir }),
      'the package’s own build',
    ).resolves.toBeDefined()
  })
})
