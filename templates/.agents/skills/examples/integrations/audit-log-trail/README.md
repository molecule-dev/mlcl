---
name: audit-log-trail
intent: |
  - "Add an audit log"
  - "Track who changed what and when"
  - "Activity history for admins"
  - "Export audit logs for compliance (SOC 2)"
  - "Record every delete and permission change"
keywords: [audit, audit-log, audit-trail, activity-log, history, compliance, soc2, export, csv, admin]
---

# Audit log trail (record → filter → export, append-only)

**When to copy this example:** the user wants a record of who did what to which
record, and when: an admin screen that filters the history and exports it for a
compliance review. Entries are written only on the server, by the handler that
performs the action, in the same transaction as the change. No route edits or
deletes them. A per-user activity feed or notification list is a different
feature: use `notifications/in-app-notifications/` for that.

## What you'll install

```bash
npx mlcl add @molecule/api-audit @molecule/api-audit-database --inject
```

Run this from the project root. mlcl wires the provider in `api/src/bonds/` with
`setProvider(provider)` from `@molecule/api-audit`. The code calls only the core
functions (`log`, `query`, `auditExport`), so a different audit bond needs no
handler change. The database provider stores entries through the project's
existing database bond, so wire that first (every scaffold already has one).

## Files in this example

| Path                         | What it does                                                                                                                                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/lib/audit-trail.ts`     | `recordAudit()` (throws if the entry cannot be stored) and `recordAuditBestEffort()`. Takes the actor from the session (`user:<id>`), never the body; masks secret-looking keys in `details` and caps their size; adds IP and user agent. |
| `api/lib/audit-csv.ts`       | Builds the CSV export from the provider's JSON and prefixes cells that start with `=`, `+`, `-`, `@` with `'`, so the file cannot run formulas in Excel or Sheets.                                                                    |
| `api/handlers/audit-log.ts`  | Admin-only. `GET /audit-log` (filter by actor, action, resource, resource id, date range; paged, newest first) and `GET /audit-log/export?format=csv\|json` (at most one year; records an `audit.export` entry first).               |
| `api/handlers/projects.ts`   | The pattern to copy into your own handlers: `PATCH /projects/:id` and `DELETE /projects/:id` change the row and record `project.rename` / `project.delete` inside one `withTransaction()`.                                        |
| `app/pages/AuditLogPage.tsx` | Filter form, results table with paging, "Export CSV" / "Export JSON" (downloaded through the authenticated client), and an "admins only" message on 403.                                                                            |
| `app/locales/en/audit.ts`    | English strings for every `audit.*` key the page uses.                                                                                                                                                                                 |

## Wiring the routes (api/src/App/router.ts)

```ts
import auditLogRouter from '../handlers/audit-log.js'
import projectsRouter from '../handlers/projects.js'

router.use('/audit-log', auditLogRouter)
router.use('/projects', projectsRouter)
```

Mount both after the user resource's `authorization.verifyMiddleware()` so
`res.locals.session` is set. The audit routes check `session.role === 'admin'`;
add the `role` column and an admin user as in `auth/role-based-access/`.
`handlers/projects.ts` expects a `projects (id, owner_id, name, updated_at)`
table. Point it at your own resource, or copy its `withTransaction()` +
`recordAudit()` block into the handlers you already have. Behind a proxy or load
balancer, set `app.set('trust proxy', 1)` in the server so `req.ip` records the
client, not the proxy.

## Database migration

The audit table is not created for you. Save the bond's own schema as a new
migration in `api/migrations/` (e.g. `1766000000000_create_audit_log_table.sql`)
and run `npm run db:setup` in `api/`. It is written for PostgreSQL; the SQLite
migrator translates it.

```sql
CREATE TABLE IF NOT EXISTS "audit_log" (
  "id" uuid UNIQUE PRIMARY KEY NOT NULL,
  "actor" text NOT NULL,
  "action" text NOT NULL,
  "resource" text NOT NULL,
  "resource_id" text,
  "details" text,
  "ip" text,
  "user_agent" text,
  "timestamp" timestamptz DEFAULT current_timestamp NOT NULL
);
CREATE INDEX IF NOT EXISTS "audit_log_actor_index" ON "audit_log" ("actor");
CREATE INDEX IF NOT EXISTS "audit_log_action_index" ON "audit_log" ("action");
CREATE INDEX IF NOT EXISTS "audit_log_resource_index" ON "audit_log" ("resource");
CREATE INDEX IF NOT EXISTS "audit_log_timestamp_index" ON "audit_log" ("timestamp");
```

There is deliberately no foreign key to `users`: an entry must outlive the user
or record it names. On PostgreSQL you can also make the table append-only for the
database role itself. Save this as a second migration (PostgreSQL only; skip it
on SQLite):

```sql
CREATE OR REPLACE FUNCTION audit_log_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_append_only();
```

On Cloudflare D1, mlcl writes the table migration itself, and
`withTransaction()` throws (D1 has no interactive transactions). Call
`recordAudit()` right after the change there instead.

## Required env

None beyond the database the project already uses.

## Anti-patterns

- Do not log from the browser or take the actor from the request. A
  `POST /api/audit` route, or an `actor` field in the body, lets anyone write or
  forge history. Record entries on the server, in the handler that performs the
  action, with the actor from `res.locals.session`.
- Do not fire and forget the entry for an action that matters
  (`void log(...)`, a `try/catch` that swallows the error, or a write after the
  response). Call `recordAudit()` inside the same `withTransaction()` as the
  change, so a delete without its entry cannot happen. Keep
  `recordAuditBestEffort()` for low-stakes events.
- Do not add update or delete routes for entries, or show the trail to every
  signed-in user. History is never edited, and it holds everyone's activity:
  gate both routes to admins on the server, and record each export itself.
- Do not put request bodies, passwords, tokens or full records in `details`, and
  do not hand the provider's own CSV to users. `details` is readable by every
  admin, so store ids and outcomes (`redact()` masks secret-looking keys). The
  provider's CSV only escapes commas, quotes and line breaks, so a user agent
  like `=HYPERLINK(...)` runs as a formula in Excel. Build the CSV with
  `lib/audit-csv.ts`.
- Do not invent `@molecule/api-audit-log`, `@molecule/api-activity-log` or
  `@molecule/app-audit`, and do not skip the migration. The packages are
  `@molecule/api-audit` (core) and `@molecule/api-audit-database` (provider),
  both API-only, and the provider fails on the first `log()` until the
  `audit_log` table exists.

## Verify

Sign in as an admin and open the audit log page: it loads with "Matching
entries: 0" or your earlier entries. Rename a project (`PATCH
/api/projects/<id>`), then delete it. Both `project.rename` and
`project.delete` appear at the top with your `user:<id>` and the old name in
Details. Filter Action = `project.delete`: only that row remains. "Export CSV"
downloads a file with those rows, and a new `audit.export` entry appears. A
rename sent with the header `User-Agent: =1+1` exports that cell as `'=1+1`.
Sign in as a non-admin: the
page shows "Only admins can view the audit log", and `GET /api/audit-log`
returns 403.
