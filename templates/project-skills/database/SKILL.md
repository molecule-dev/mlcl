---
name: database
description: Database operations using the DataStore abstraction. CRUD methods, query filters, schema migrations, when raw SQL is acceptable.
---

# Database

Use `@molecule/api-database` DataStore methods (`findById`, `findOne`, `findMany`, `count`, `create`, `updateById`, `updateMany`, `deleteById`, `deleteMany`, `withTransaction`, `query`).

## Schema & Migrations

Add a new timestamped SQL file in `api/migrations/` using `node -p 'Date.now()'` (always quote `Date.now()` in bash) so it sorts after the scaffold's `*_create_users_table.sql`. Do not copy `*_create_users_table.sql` as a template — put `REFERENCES`, `CHECK`, and partial unique indexes in the schema so every writer enforces them (the SQLite bond enables `PRAGMA foreign_keys = ON`).

```sql
-- api/migrations/<node -p 'Date.now()'>_create_todos.sql (portable SQL — SQLite & Postgres)
CREATE TABLE IF NOT EXISTS "todos" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "completed" BOOLEAN NOT NULL DEFAULT false CHECK ("completed" IN (0, 1)),
  "priority" TEXT NOT NULL DEFAULT 'normal' CHECK ("priority" IN ('low', 'normal', 'high')),
  "createdAt" TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "todos_userId_index" ON "todos" ("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "todos_one_open_title"
  ON "todos" ("userId", "title") WHERE "completed" = 0;
```

Generate `"id"` in app code via `crypto.randomUUID()` (and avoid SQLite-only `randomblob()`, `strftime()`, `json_each()`, or `instr()` so migrations and queries stay portable across SQLite and PostgreSQL). Catch unique-constraint violations (`SQLITE_CONSTRAINT_UNIQUE` / code `23505`) and return `409 Conflict` instead of `500`. When enforcing a single active state with a partial unique index (e.g. an approved loan/booking), always include a release/completion transition (e.g. `returned` / `completed`) so items can be reused cleanly.

## Change state once

Put ID, owner, and current state in one `updateMany(table, where, data)` call so concurrent callers cannot both pass:

```typescript
import type { Response } from 'express'

import { updateMany } from '@molecule/api-database'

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

## DataStore API & Operators

| Method            | Signature                              | Notes                                                      |
| ----------------- | -------------------------------------- | ---------------------------------------------------------- |
| `findById`        | `findById<T>(table, id)`               | Returns row or `null`                                      |
| `findOne`         | `findOne<T>(table, where)`             | Bare `where` array                                         |
| `findMany`        | `findMany<T>(table, options?)`         | `{ where?, orderBy?, limit?, offset? }`                    |
| `count`           | `count(table, where?)`                 | Bare `where` array                                         |
| `create`          | `create<T>(table, data)`               | Returns `{ data, affected }` — use `.data`                 |
| `updateById`      | `updateById<T>(table, id, data)`       | Returns `{ data, affected }`                               |
| `updateMany`      | `updateMany(table, where, data)`       | Returns `{ data: null, affected }`                         |
| `deleteById`      | `deleteById(table, id)`                | Returns `{ affected }`                                     |
| `deleteMany`      | `deleteMany(table, where)`             | Bare `where` array                                         |
| `withTransaction` | `withTransaction(async () => { ... })` | Atomic multi-step check + write across all DataStore calls |
| `query`           | `query<T>(sql, params?)`               | Raw SQL with `$1, $2`; returns `{ rows: T[], rowCount }`   |

Operators: `=`, `!=`, `>`, `<`, `>=`, `<=`, `in`, `not_in`, `like` (raw pattern), `ilike` (case-insensitive literal contains, wildcards auto-escaped — prefer for user search), `is_null`, `is_not_null`.

```typescript
const { data: created } = await create<Todo>('todos', {
  title: 'Buy milk',
  userId,
  completed: false,
  createdAt: new Date().toISOString(),
})
```

For JOINs, OR-across-columns search, or aggregations, use `query<T>(sql, params)` from `@molecule/api-database` with parameterized `$1, $2` placeholders.

## Dialect & Package Setup SQL

- Portable timestamps: use `DEFAULT CURRENT_TIMESTAMP` in SQL migrations (or pass `new Date().toISOString()` from app code) so migrations run cleanly on both SQLite and PostgreSQL without SQLite-only `strftime()` calls.
- **Never `ALTER` or write directly to a `@molecule/api-resource-*` package-owned table** (`users`, `articles`, `comments`, etc. — ESLint rejects writes to package tables). Use the package's exported functions (`@molecule/api-resource-article` already supports `status: 'draft' | 'published'`, `publishedAt`, and `q` search); only for extra app-specific fields not on the resource, create a sidecar table keyed by `<entity>Id`.
- Packages selected at scaffold time already have their migrations in `api/migrations/`. Only for packages added _after_ scaffold whose docs list `__setup__/*.sql`, copy that file into a new timestamped `api/migrations/<ts>_<name>.sql` verbatim (bonds translate Postgres DDL automatically).
