---
name: database
description: Database operations using the DataStore abstraction. CRUD methods, query filters, schema migrations, when raw SQL is acceptable.
---

# Database

All database operations use the abstract DataStore from `@molecule/api-database`. Never write raw SQL in handlers.

## Schema & Migrations

Use the dialect of the `@molecule/api-database-*` bond wired in `api/src/bonds/`
(`database-sqlite.ts` for SQLite, `database-postgresql.ts` for PostgreSQL).
See `bond-system` when switching databases. Do not use the scaffold's
`*_create_users_table.sql` as a template for a new table. It has no foreign keys
or domain `CHECK` constraints to copy, and starter SQL can be translated at boot.

Add a new timestamped SQL file in `api/migrations/`. Use `node -p Date.now()` for
the timestamp. The existing `api/src/scripts/migrate.ts` uses `createMigrator` to
apply every `*.sql` file in filename order and picks up the file automatically.
A name starting with `0010_` sorts before the scaffold's users migration, so a
foreign key to `users` would fail on PostgreSQL. Put schema in migrations so it
reaches every database. Preserve applied migration files.

```sql
-- api/migrations/<node -p Date.now()>_create_todos.sql (SQLite)
CREATE TABLE IF NOT EXISTS "todos" (
  "id" TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  "userId" TEXT NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "completed" BOOLEAN NOT NULL DEFAULT false CHECK ("completed" IN (0, 1)),
  "priority" TEXT NOT NULL DEFAULT 'normal' CHECK ("priority" IN ('low', 'normal', 'high')),
  "createdAt" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS "todos_userId_index" ON "todos" ("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "todos_one_open_title"
  ON "todos" ("userId", "title") WHERE "completed" = 0;
```

For PostgreSQL and PGlite with the scaffold's UUID users, use
`"id" UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `"userId" UUID` with the same
reference, `"completed" BOOLEAN NOT NULL DEFAULT false`, and
`"createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()`. Use `WHERE "completed" = false`
in the unique index. Quote the column names the code uses to preserve their case.
The ID default lets `create()` omit the ID.

Enforce these rules in the table so every writer follows them.

- Put `REFERENCES` on each column holding another row's ID. The SQLite bond enables foreign keys.
- Use a `CHECK` for a fixed set of values.
- Use a unique index for "at most one", with a predicate when it applies only in
  one state. The example allows one open todo per user and title. For one pending
  request per item and user, the equivalent is
  `CREATE UNIQUE INDEX IF NOT EXISTS "requests_one_pending" ON "requests" ("itemId", "userId") WHERE "status" = 'pending';`
  Let the index enforce this on insert. Return 409 when that index rejects a
  duplicate. A separate read before inserting leaves a race.
- MySQL has no partial unique indexes. Use a bounded title column and a nullable
  generated column that contains the title for open rows and `NULL` otherwise.
  A unique index over the user ID and generated column enforces the same rule.
  Use a table-level foreign key and match the referenced column's type and collation.

## Change state once

Put the ID, owner, and current state in `updateMany(table, where, data)` so one
statement checks the precondition and writes the new state. For approval, match
`status = 'pending'` in the same way. With a separate `findById` and `updateById`,
two callers can both pass the state check.

```typescript
import type { Response } from 'express'

import { updateMany } from '@molecule/api-database'

// Pass the authenticated user ID from the route.
export async function completeTodo(id: string, userId: string, res: Response): Promise<void> {
  const { affected } = await updateMany(
    'todos',
    [
      { field: 'id', operator: '=', value: id },
      { field: 'userId', operator: '=', value: userId },
      { field: 'completed', operator: '=', value: false },
    ],
    { completed: true },
  )

  if (affected === 0) {
    res.status(409).end()
    return
  }
  res.status(204).end()
}
```

SQLite, PostgreSQL, PGlite, and MySQL all return `{ data: null, affected }` for
`updateMany`. Here `affected` is 1 on success and 0 when no row matches, including
when the transition already happened.

## DataStore Methods

```typescript
import {
  findById,
  findOne,
  findMany,
  count,
  create,
  updateById,
  updateMany,
  deleteById,
  deleteMany,
} from '@molecule/api-database'
```

| Method       | Signature                        | Purpose                              |
| ------------ | -------------------------------- | ------------------------------------ |
| `findById`   | `findById<T>(table, id)`         | Get one record by primary key        |
| `findOne`    | `findOne<T>(table, where)`       | Get first matching record            |
| `findMany`   | `findMany<T>(table, options?)`   | Query with filters, sort, pagination |
| `count`      | `count(table, where?)`           | Count matching records               |
| `create`     | `create<T>(table, data)`         | Insert new record (returns created)  |
| `updateById` | `updateById<T>(table, id, data)` | Update by primary key                |
| `updateMany` | `updateMany(table, where, data)` | Update all matching records          |
| `deleteById` | `deleteById(table, id)`          | Delete by primary key                |
| `deleteMany` | `deleteMany(table, where)`       | Delete all matching records          |

## Query Filters (WhereCondition)

```typescript
const todos = await findMany<Todo>('todos', {
  where: [
    { field: 'userId', operator: '=', value: userId },
    { field: 'completed', operator: '=', value: false },
  ],
  orderBy: [{ field: 'createdAt', direction: 'desc' }],
  limit: 50,
  offset: 0,
})
```

### Available Operators

| Operator             | Description                                                                                                                  | Example                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `=`                  | Equals                                                                                                                       | `{ field: 'status', operator: '=', value: 'active' }`               |
| `!=`                 | Not equals                                                                                                                   | `{ field: 'status', operator: '!=', value: 'deleted' }`             |
| `>`, `<`, `>=`, `<=` | Comparison                                                                                                                   | `{ field: 'age', operator: '>=', value: 18 }`                       |
| `in`                 | In array                                                                                                                     | `{ field: 'status', operator: 'in', value: ['active', 'pending'] }` |
| `not_in`             | Not in array                                                                                                                 | `{ field: 'role', operator: 'not_in', value: ['admin'] }`           |
| `like`               | Raw pattern match (caller controls `%`/`_` wildcards)                                                                        | `{ field: 'slug', operator: 'like', value: 'admin_%' }`             |
| `ilike`              | Case-insensitive contains on a LITERAL substring (wildcards auto-escaped) — **prefer this for any human-typed search input** | `{ field: 'name', operator: 'ilike', value: searchInput }`          |
| `is_null`            | Is null                                                                                                                      | `{ field: 'deletedAt', operator: 'is_null', value: true }`          |
| `is_not_null`        | Not null                                                                                                                     | `{ field: 'email', operator: 'is_not_null', value: true }`          |

## CRUD Examples

```typescript
// Create — returns { data, affected }; read .data for the new row
const { data: created } = await create<Todo>('todos', {
  title: 'Buy milk',
  userId,
  completed: false,
  createdAt: new Date().toISOString(),
})

// Read by ID — returns the row or null
const todo = await findById<Todo>('todos', id)

// Read with filters
const myTodos = await findMany<Todo>('todos', {
  where: [{ field: 'userId', operator: '=', value: userId }],
  orderBy: [{ field: 'createdAt', direction: 'desc' }],
  limit: 20,
})

// Find one
const user = await findOne<User>('users', [{ field: 'email', operator: '=', value: email }])

// Count
const total = await count('todos', [{ field: 'userId', operator: '=', value: userId }])

// Update
await updateById('todos', id, { completed: true })

// Bulk update
await updateMany('todos', [{ field: 'userId', operator: '=', value: userId }], { completed: true })

// Delete
await deleteById('todos', id)

// Bulk delete
await deleteMany('todos', [{ field: 'completed', operator: '=', value: true }])
```

## Database dialect reference

| Need              | SQLite (default)                                                                                                                         | PostgreSQL / PGlite                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| id column         | `"id" TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16))))`                                                                             | `"id" UUID PRIMARY KEY DEFAULT gen_random_uuid()` |
| timestamp default | `TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))` — or just `DEFAULT now()`, which the SQLite bond rewrites to exactly that | `TIMESTAMPTZ NOT NULL DEFAULT now()`              |
| boolean           | `INTEGER NOT NULL DEFAULT 0` (use 0/1)                                                                                                   | `BOOLEAN NOT NULL DEFAULT false`                  |
| make the DB       | not needed — the connection is ready                                                                                                     | provisioned for you; never `CREATE DATABASE`      |

Raw SQLite SQL fails on `gen_random_uuid()`, `now()`, `CREATE DATABASE`, and
`public.` schema prefixes. A dialect mismatch can crash the app on boot. For
exact types and APIs, read the wired `@molecule/api-database-*` package's docs
(`read_molecule_doc` or `npx mlcl docs <package>`).

**A timestamp column is the one place this bites silently.** SQLite's own
`datetime('now')` and `CURRENT_TIMESTAMP` store `2026-10-16 12:36:00` —
space-separated, no `Z`, whole seconds. `new Date(value)` parses that as LOCAL time
(so the value reads back hours off), it is not ISO-8601 so nothing that validates the
format accepts it, and two rows written in the same second are byte-identical strings,
so `ORDER BY "createdAt" DESC` is a tie and "newest first" comes back in any order. Use
the `strftime` form above, or a plain `DEFAULT now()` and let the bond rewrite it —
those yield `2026-10-16T12:36:00.123Z`, which round-trips through `new Date()` and
compares as a string in time order.

Each `@molecule/api-resource-*` package publishes one PostgreSQL setup file per
table. Scaffold starter migrations also use PostgreSQL constructs such as
`uuid`, `timestamptz`, `DEFAULT now()`, and `gen_random_uuid()`. The SQLite and
MySQL bonds translate supported constructs at migration time
(`translateDdlToSqlite` and `translateDdlToMysql`). Preserve those constructs
in packaged migrations and use the wired dialect for migrations you author.

## Adding a @molecule package that ships its own tables

**A package that was in the scaffold's package list already has its tables.** Its
`__setup__/*.sql` is copied into the app at create time (`api/__setup__/`, replayed by the
migration runner on every boot) and the scaffold's own `api/migrations/*.sql` create the same
tables — `ls api/migrations` shows them. **Copy a `__setup__` file only for a package you add
AFTER the scaffold.** For a package you add later, its docs (`read_molecule_doc`, or `npx mlcl docs <package>`) show a "Tables:" note
pointing at a `__setup__/*.sql` file, and that DDL is applied automatically
ONLY for a table the project's own `api/migrations/*.sql` does not already create. Its table does
NOT exist yet — every call through it fails at runtime with "relation/table ... does not exist",
even though your code is correct. Do NOT assume the runtime creates it — nothing does.
Materialize it:
**copy the package's own `__setup__/*.sql` file (e.g.
`node_modules/@molecule/<pkg>/src/__setup__/*.sql`, or `<pkg>/setup/*.sql` in the older
layout) into a new timestamped `api/migrations/<timestamp>_<name>.sql`, as it is** — the bond
rewrites supported Postgres constructs as the migration is applied on SQLite and MySQL. Never hand-transcribe a package's schema into your own
dialect: a typed-out copy drifts from the schema the package's own queries expect (miss
a column and every query naming it fails, on a table that otherwise looks right). Only on
D1 — which applies migrations out of band and translates nothing — write the file's
columns as SQLite DDL. Then the table is there and the integration works. This is the #1
reason a freshly-added resource "returns 500 on the first request".

That same rule runs the OTHER way, and it is silent. For a table the app's own
migrations already create (the auth `users` table, `projects`), the package's
`CREATE TABLE IF NOT EXISTS` is a no-op: its `__setup__/*.sql` lists columns the
project table MAY NOT HAVE. So a column you took from a package's schema — its Zod
schema or that file — is a schema the package EXPECTS, not the one you have. Before
selecting such a column, read the real table: the project's own
`api/migrations/*.sql`, or `psql "$DATABASE_URL" -c '\d users'`. If the column is
missing, add it with an idempotent `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS
"avatar" text;` in a NEW migration file — never by editing an applied
`CREATE TABLE`. Otherwise the query dies `42703 column ... does not exist` on a
table that predates the column, and copying the exact field list the package documents
cannot save it.

## When Raw SQL Is OK

1. **Migration scripts** — schema definitions are database-specific
2. **Complex queries** — JOINs, CTEs, aggregations, full-text search
3. **Performance-critical paths** — when the DataStore abstraction adds overhead

For complex queries, use the `query` function:

```typescript
import { query } from '@molecule/api-database'

const result = await query<{ id: string; count: number }>(
  `SELECT "userId" as id, COUNT(*) as count FROM "todos" GROUP BY "userId"`,
)
```

## Type Safety

Pass a type parameter to DataStore methods that return typed rows.

```typescript
interface Todo {
  id: string
  userId: string
  title: string
  completed: boolean
  createdAt: string
}

const todo = await findById<Todo>('todos', id)
// todo is Todo | null
```
