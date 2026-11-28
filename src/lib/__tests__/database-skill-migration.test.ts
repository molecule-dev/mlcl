/**
 * The database project skill's migration example is the table a coding agent copies. It named
 * the file `0010_create_todos.sql`, which sorts before the scaffold's own `<scaffold time>_…`
 * migrations (so on Postgres a reference to `users` fails), created `user_id`/`created_at` while
 * the skill's CRUD example writes `userId`/`createdAt`, and declared no foreign key or CHECK: in
 * harness smoke runs 3 and 4 (2026-11-27/28) claude-molecule's tables had neither, copied from
 * that shape, and a blind review ranked the schema its top problem. This applies the example as
 * the skill says to (named with the current time, after a scaffold's `users` migration) through
 * the SQLite bond, and writes rows the way the CRUD example does. Run 5 read only the top of
 * the skill and missed the example altogether. Check the rendered skill under that read budget
 * and execute its conditional write with a real SQLite DataStore.
 *
 * @module
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { DatabasePool } from '@molecule/api-database'

import { loadProjectSkills, PROJECT_SKILLS_DIR } from '../agent-skills.js'

const MLCL = join(import.meta.dirname, '..', '..', '..')
const templates = join(MLCL, 'templates')
const skill = readFileSync(join(templates, PROJECT_SKILLS_DIR, 'database', 'SKILL.md'), 'utf8')
// The users table as a scaffold creates it: the user resource's own setup SQL, which its
// published package ships (`files` names src/__setup__). Its exports map leaves out
// `./package.json`, so the package root is found from its entry.
let userPackage = dirname(fileURLToPath(import.meta.resolve('@molecule/api-resource-user')))
while (!existsSync(join(userPackage, 'package.json'))) userPackage = dirname(userPackage)
const usersSql = readFileSync(join(userPackage, 'src', '__setup__', 'users.sql'), 'utf8')
const userId = '00000000-0000-4000-8000-000000000001'
const otherUserId = '00000000-0000-4000-8000-000000000002'

let root: string | null = null
afterEach(() => {
  vi.unstubAllEnvs()
  if (root) rmSync(root, { recursive: true, force: true })
  root = null
})

/**
 * The example migration: the file name its first line gives (a `<…>` placeholder filled the way
 * it says, with the current time in milliseconds) and the SQL.
 *
 * @param markdown - The skill text to search for a complete example.
 * @returns The file name and the SQL.
 */
function exampleMigration(markdown = skill): { name: string; sql: string } {
  const block =
    /```sql\n(-- (?:api\/)?migrations\/((?:<[^>]*>|[^\s<])+?\.sql)[^\n]*\n[\s\S]*?)```/.exec(
      markdown,
    )
  expect(block, 'the skill has a migration example').not.toBeNull()
  const name = block![2]!.replace(/<[^>]+>/, String(Date.now()))
  return { name, sql: block![1]! }
}

/**
 * The columns the CRUD example's `create('todos', { … })` writes.
 *
 * @returns The column names.
 */
function crudColumns(): string[] {
  const create = /create<\w+>\('todos', \{([\s\S]*?)\}\)/.exec(skill)
  expect(create, 'the skill has a create example').not.toBeNull()
  return create![1]!
    .split('\n')
    .map((line) => /^\s*(\w+)[,:]/.exec(line)?.[1])
    .filter((name): name is string => Boolean(name))
}

function conditionalUpdateExample(markdown: string): string {
  const block = [...markdown.matchAll(/^```typescript\n([\s\S]*?)^```/gm)].find((match) =>
    match[1]?.includes('function completeTodo('),
  )
  expect(block, 'the skill has a complete one-time state change example').toBeDefined()
  return block![1]!
}

async function migratedPool(): Promise<DatabasePool> {
  root = mkdtempSync(join(tmpdir(), 'mlcl-skill-migration-'))
  const migrations = join(root, 'migrations')
  mkdirSync(migrations)
  writeFileSync(join(migrations, `${Date.now() - 60_000}_create_users_table.sql`), usersSql)
  const example = exampleMigration()
  writeFileSync(join(migrations, example.name), example.sql)
  vi.stubEnv('SQLITE_PATH', join(root, 'app.db'))

  const sqlite = await import('@molecule/api-database-sqlite')
  await sqlite.createMigrator(migrations)()
  return sqlite.createPool()
}

describe('the database skill migration example', () => {
  it.each(['full-stack', 'api'])(
    'puts both complete examples in the first 120 lines for %s',
    (projectType) => {
      const rendered = loadProjectSkills(templates, { projectType })['database/SKILL.md']!
      const visible = rendered
        .split('\n')
        .slice(0, 120)
        .map((line) => line.slice(0, 260))
        .join('\n')

      const { sql } = exampleMigration(visible)
      expect(sql).toMatch(/\bREFERENCES\s+"users"/)
      expect(sql).toMatch(/\bCHECK\s*\(/)
      expect(sql).toMatch(/\bCREATE UNIQUE INDEX\b[^;]*\bWHERE\b/)
      expect(conditionalUpdateExample(visible)).toMatch(/\bupdateMany\(/)
      expect(visible).toContain('`*_create_users_table.sql`')
    },
  )

  it('sorts after the migrations a scaffold already has', () => {
    // The scaffold names its own migrations with the time it ran (mlcl's injector, Date.now()).
    // One name, read once: each read stamps the current time, and two reads a millisecond apart
    // differ.
    const scaffolded = `${Date.now() - 60_000}_create_users_table.sql`
    const example = exampleMigration().name
    expect([example, scaffolded].sort()).toEqual([scaffolded, example])
  })

  it('creates the CRUD columns and enforces the foreign key, CHECK, and partial unique index', async () => {
    const pool = await migratedPool()
    try {
      await pool.query(
        `INSERT INTO "users" ("id", "email") VALUES ($1, 'a@example.com'), ($2, 'b@example.com')`,
        [userId, otherUserId],
      )
      const values: Record<string, unknown> = {
        title: 'Buy milk',
        userId,
        completed: false,
        createdAt: new Date().toISOString(),
      }
      const columns = crudColumns()
      expect(columns.sort()).toEqual(Object.keys(values).sort())
      const insert = (row: Record<string, unknown>): Promise<unknown> =>
        pool.query(
          `INSERT INTO "todos" (${Object.keys(row)
            .map((column) => `"${column}"`)
            .join(', ')}) VALUES (${Object.keys(row)
            .map((_column, index) => `$${index + 1}`)
            .join(', ')})`,
          Object.values(row).map((value) => (typeof value === 'boolean' ? Number(value) : value)),
        )

      await insert(values)
      await expect(
        insert({ ...values, userId: '00000000-0000-4000-8000-0000000000ff' }),
      ).rejects.toThrow(/FOREIGN KEY constraint failed/)
      await expect(insert({ ...values, priority: 'urgent' })).rejects.toThrow(
        /CHECK constraint failed/,
      )
      await expect(insert(values)).rejects.toThrow(/UNIQUE constraint failed/)
      await insert({ ...values, userId: otherUserId })
      await insert({ ...values, completed: true })
      await insert({ ...values, completed: true })
    } finally {
      await pool.end()
    }
  })
})

describe('the database skill one-time state change example', () => {
  it('updates once and returns 409 on a repeated or out-of-scope transition', async () => {
    const source = conditionalUpdateExample(skill)
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    })
    const pool = await migratedPool()
    try {
      const { createStore } = await import('@molecule/api-database-sqlite')
      const store = createStore(pool)
      const updateMany = vi.spyOn(store, 'updateMany')
      const res = { status: vi.fn().mockReturnThis(), end: vi.fn() }
      const exports: {
        completeTodo?: (id: string, userId: string, response: typeof res) => Promise<void>
      } = {}
      new Function('require', 'exports', outputText)((name: string) => {
        expect(name).toBe('@molecule/api-database')
        return { updateMany }
      }, exports)
      expect(exports.completeTodo).toBeTypeOf('function')

      await pool.query(`INSERT INTO "users" ("id", "email") VALUES ($1, 'a@example.com')`, [userId])
      const { data: todo } = await store.create<{ id: string }>('todos', {
        userId,
        title: 'Buy milk',
      })
      const { data: other } = await store.create<{ id: string }>('todos', {
        userId,
        title: 'Feed cat',
      })
      const completeTodo = exports.completeTodo!
      await completeTodo(todo!.id, userId, res)
      await completeTodo(todo!.id, userId, res)
      await completeTodo(other!.id, otherUserId, res)

      expect(await Promise.all(updateMany.mock.results.map(({ value }) => value))).toEqual([
        { data: null, affected: 1 },
        { data: null, affected: 0 },
        { data: null, affected: 0 },
      ])
      expect(res.status.mock.calls).toEqual([[204], [409], [409]])
      expect(res.end).toHaveBeenCalledTimes(3)
      expect(await store.findById('todos', todo!.id)).toMatchObject({ completed: true })
      expect(await store.findById('todos', other!.id)).toMatchObject({ completed: false })
    } finally {
      await pool.end()
    }
  })
})
