---
name: multi-tenant-workspaces
intent: |
  - "Multi-tenant app with workspaces / organizations"
  - "Teams: each company only sees its own data"
  - "Let users create a workspace and invite members"
  - "Tenant isolation for a B2B SaaS"
  - "Switch between organizations like Slack workspaces"
keywords: [multi-tenant, tenancy, workspace, organization, team, tenant-isolation, b2b, saas, members]
---

# Multi-tenant workspaces (tenant context + per-workspace data)

**When to copy this example:** the app serves several organizations (workspaces, teams,
companies) whose data must never mix. Users create workspaces, add members, switch
between them, and every list, detail page and delete only ever touches the current
workspace's rows. For roles inside ONE account system without tenants, see
`auth/role-based-access/`.

## What you'll install

```bash
npx mlcl add @molecule/api-multi-tenancy-schema --inject
```

Run it from the project root. mlcl adds the core `@molecule/api-multi-tenancy` and writes
`api/src/bonds/multi-tenancy-schema.ts` (same as this example's
`api/bonds/multi-tenancy-schema.ts`).

**What the package does, and what it does not.** It gives each request a tenant context
(AsyncLocalStorage): inside a scope, `getTenant()` returns that request's workspace across
every `await`, and concurrent requests never bleed into each other. Despite its name it
creates **no Postgres schema and scopes no query**. Isolation comes from the
`workspace_id` column that every tenant table carries and every query filters by
(`inWorkspace()` in `api/lib/tenant-scope.ts`). Its own tenant registry and
`getTenantMiddleware()` keep tenants in process memory, which a restart empties, so this
example keeps workspaces in the database, checks membership there, and opens the scope
with the bond's `runWithTenant()`.

## Database migration (required)

Run this migration before the first request (PostgreSQL shown). Add a `workspace_id`
column, with an index, to every other tenant-owned table the same way as `projects`.

```sql
CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
  id UUID PRIMARY KEY NOT NULL,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'member')),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (workspace_id, user_id)
);
CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON workspace_members (user_id);

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY NOT NULL,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS projects_workspace_created_idx ON projects (workspace_id, created_at);
```

## Wiring

1. Make sure `setupMultiTenancySchema()` runs at startup. `getTenant()` throws until a
   provider is bonded.
2. Mount `api/handlers/workspaces.ts` at `/api/workspaces` and `api/handlers/projects.ts`
   at `/api/projects`, both after the session middleware. Put `requireWorkspace` in front
   of every other tenant-owned router the same way `projects.ts` does.
3. In the app, keep the selected workspace in state and pass it down:

```tsx
const [workspace, setWorkspace] = useState<Workspace | null>(null)

<WorkspaceSwitcher value={workspace?.id ?? null} onChange={setWorkspace} />
{workspace ? (
  <ProjectList key={workspace.id} workspaceId={workspace.id} role={workspace.role} />
) : null}
```

## Files in this example

| Path                                  | What it does                                                                                                                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/multi-tenancy-schema.ts`   | `setupMultiTenancySchema()`: `setProvider(provider)` from `@molecule/api-multi-tenancy`. The provider supplies the request-scoped tenant context.                                                             |
| `api/lib/tenant-scope.ts`             | `requireWorkspace` (reads `x-workspace-id`, checks the caller's `workspace_members` row on every request, 404 otherwise, then `runWithTenant()`), `currentWorkspaceId()`, `currentRole()`, `inWorkspace(...)`. |
| `api/handlers/workspaces.ts`          | `GET /workspaces` (mine, with role), `POST /workspaces` (creates it plus the owner row in one transaction), `POST /workspaces/:id/members` (owner adds by email), `DELETE /workspaces/:id/members/:userId` (owner removes, or leave; never the last owner). |
| `api/handlers/projects.ts`            | Tenant-owned CRUD behind `requireWorkspace`: list, create, get by id, delete (owners). Writes take `workspace_id` from `currentWorkspaceId()`, reads filter with `inWorkspace()`, so a foreign id is a 404.  |
| `app/components/WorkspaceSwitcher.tsx` | Lists the caller's workspaces, creates one, and reports the selection to the parent.                                                                                                                         |
| `app/components/ProjectList.tsx`      | Lists and adds projects for one workspace, sending `x-workspace-id` on every call. Ignores answers for a workspace the user already switched away from.                                                      |

## Anti-patterns

- Do not trust the tenant header (or a `workspaceId` in the body or query). Anyone can
  send another workspace's id. Check membership server-side on every request, as
  `requireWorkspace` does, and take `workspace_id` for writes from
  `currentWorkspaceId()` only.
- Do not assume `@molecule/api-multi-tenancy-schema` isolates data or switches Postgres
  schemas. It only tracks the tenant. A query without `inWorkspace()` returns every
  tenant's rows, including a lookup by id (`findById('projects', id)` is a cross-tenant
  IDOR; use `findOne('projects', inWorkspace({ field: 'id', ... }))`).
- Do not keep workspaces in `createTenant()` / `listTenants()` or mount
  `getTenantMiddleware()` on top of them: that registry lives in memory, so after a
  restart every tenant answers 404. Workspaces belong in a database table.
- Do not store the current tenant in a module variable or call `setTenant()` at module
  level. Concurrent requests would read each other's tenant (and `setTenant()` throws
  outside a request scope). Use the request scope; for jobs and scripts, wrap the work in
  `runWithTenant(workspaceId, fn)`.
- Do not invent `@molecule/api-tenancy`, `@molecule/api-organizations` or
  `@molecule/api-workspaces`. The packages are `@molecule/api-multi-tenancy` (core) +
  `@molecule/api-multi-tenancy-schema` (provider).

## Verify

Sign in as user A, create workspace "Acme" and a project in it. Sign in as user B, create
"Globex": the Acme project is not listed, and `GET /api/projects/<acme project id>` with
`x-workspace-id: <globex id>` answers 404. With `x-workspace-id: <acme id>`, user B gets
404 too (not a member). A adds B by email: B now sees Acme's projects. A removes B: B's
next request to Acme answers 404. Restart the API: both workspaces still work.
