---
name: ai-workflow-automation
intent: |
  - "Workflow automation"
  - "Zapier-style automations inside my app"
  - "If this then that rules with AI steps"
  - "Multi-step workflows with HTTP calls"
  - "Let users build and run automations"
  - "Track workflow run status"
keywords: [workflow, automation, zapier, ifttt, rules, pipeline, ai, ai-prompt, http, webhook, state-machine, run-status]
---

# AI workflow automation (user-defined steps + persistent run status)

**When to copy this example:** the user wants people to define automations
that run steps in order (check a condition, ask the AI, call a web API,
transform text) and see each run's status and history. Steps execute through
`@molecule/api-ai-workflow-engine`; each run's lifecycle (queued → running →
succeeded / skipped / failed) is a `@molecule/api-workflow` state machine
stored by `@molecule/api-workflow-database`, so status survives reloads and
restarts.

For an approval process with human steps (draft → review → approved), use
`@molecule/api-workflow` directly without the engine. For sending events to
customer URLs, use `integrations/outbound-webhooks/`.

## What you'll install

```bash
npx mlcl add @molecule/api-workflow-database --inject
npx mlcl add @molecule/api-ai-workflow-engine
npx mlcl add @molecule/api-webhook-http
npx mlcl add @molecule/api-rate-limit-memory --inject
npx mlcl add @molecule/api-ai-anthropic --inject
npx mlcl add @molecule/app-status-timeline-react
```

Run these from the project root; skip any line your app already has.

- `@molecule/api-workflow-database` brings its core `@molecule/api-workflow`,
  writes `setupWorkflowDatabase()` into `api/src/bonds/`, and copies its
  `workflow.sql` migration into `api/__setup__/`.
- The engine and `@molecule/api-webhook-http` need no bond. The slice imports
  only `safeFetch`, the SSRF-safe fetch, from `@molecule/api-webhook-http`.
- The rate-limit provider backs `consume()` from `@molecule/api-rate-limit`.
- An AI provider is needed only for `ai_prompt` steps. They use the default
  `@molecule/api-ai` provider; `@molecule/api-ai-openai` works the same way.

## Files in this example

| Path                                | What it does                                                                                                                                                                                                                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/workflow-database.ts`    | `setupWorkflowDatabase()`: `setProvider(provider)` from `@molecule/api-workflow`.                                                                                                                                                                                                       |
| `api/lib/automation-engine.ts`      | `stepsSchema` (the steps users may write: `condition`, `action`, `delay`, `ai_prompt`; limits on count, AI steps and delays; no reserved keys), the `http.request` action (`safeFetch`, 10 s timeout, 64 KB response cap), and `createAutomationEngine()`.                              |
| `api/lib/run-lifecycle.ts`          | The `automation-run-v1` state machine, `queueRun()`, `executeRun()` (runs the engine, records trace + output + error with one legal transition), and `reconcileStaleRun()` (fails a run stuck past 15 min, e.g. after a restart).                                                       |
| `api/handlers/automations.ts`       | `POST /automations`, `GET /automations`, `DELETE /automations/:id`, `POST /automations/:id/runs` (202, 30 runs/hour per user, executes after the answer), `GET /automations/:id/runs`, `GET /automations/runs/:runId` (state, trace, output, transition history). All owner-checked. |
| `app/pages/AutomationsPage.tsx`     | Create an automation from a JSON step list (prefilled with a working example), list automations with Run / History / Delete, a run-input box, and recent runs.                                                                                                                          |
| `app/components/RunStatus.tsx`      | Polls one run until it is final and shows a `StatusTimeline` (queued → running → result), the per-step trace, the error, and the run data.                                                                                                                                              |

Mount the router in `api/src/handlers/index.ts` (served under `/api`):

```ts
import automations from './automations.js'

router.use('/automations', automations)
```

## Database migration

Two sets of tables, both applied by `npm run db:setup` in `api/`:

1. The workflow bond's own tables (`workflows`, `workflow_instances`,
   `workflow_events`): `mlcl add --inject` copies its `__setup__/workflow.sql`
   into `api/__setup__/`. Its DDL is PostgreSQL.
2. This slice's ownership tables. Add them as
   `api/migrations/<timestamp>_automations.sql`. There is no foreign key to
   `workflow_instances` on purpose: `migrations/` runs before `__setup__/`.

```sql
CREATE TABLE automations (
  id         UUID        PRIMARY KEY NOT NULL,
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT        NOT NULL,
  steps      TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX automations_user_created ON automations (user_id, created_at DESC);

CREATE TABLE automation_runs (
  id            UUID        PRIMARY KEY NOT NULL,
  automation_id UUID        NOT NULL REFERENCES automations(id) ON DELETE CASCADE,
  user_id       UUID        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL
);
CREATE INDEX automation_runs_automation_created ON automation_runs (automation_id, created_at DESC);
```

`automation_runs.id` is the workflow instance id, so one id addresses both.

## Required env

```
ANTHROPIC_API_KEY=...   # only for ai_prompt steps (or OPENAI_API_KEY with @molecule/api-ai-openai)
DATABASE_URL=postgres://...
```

## Step format (what users write)

```json
[
  { "type": "condition", "expression": "$.input.amount >= 100" },
  { "type": "ai_prompt", "prompt": "Thank ${$.input.customer} in one sentence.", "output": "note" },
  { "type": "action", "action": "http.request", "output": "webhook",
    "params": { "url": "https://example.com/hooks", "method": "POST", "body": { "note": "${$.note}" } } },
  { "type": "delay", "ms": 2000 }
]
```

`${$.path}` reads the run context; `$.input` is the JSON object the run was
started with. A false condition stops the run as **skipped**; a step error
stops it as **failed**.

## Anti-patterns

- Do not accept the engine's native `http` step in user-authored automations.
  It sends through `@molecule/api-http` with no SSRF guard and no timeout, so a
  user could reach `http://169.254.169.254/` (cloud credentials) or your
  private network. Route user HTTP calls through an action that uses
  `safeFetch` from `@molecule/api-webhook-http`, as `http.request` does.
- Do not set `allowUnsafeConditionEval: true` for user-written conditions. It
  evaluates them as JavaScript on your server. The default safe interpreter
  already supports `$.a.b`, comparisons and `&&` / `||` / `!`.
- Do not store `output` paths unchecked. The engine writes results with
  `ctx[a][b] = value`, so an `output` of `__proto__.polluted` changes every
  object in the process. Validate paths (identifiers only, no `__proto__` /
  `constructor` / `prototype`), as `stepsSchema` and `hasReservedKey()` do.
- Do not track run status in a hand-rolled `status` column or in memory.
  `@molecule/api-workflow` rejects illegal moves (a finished run can never be
  re-opened) and records every transition with its time. Its rows are not
  user-scoped: keep ownership in `automation_runs` and check it on every
  route. Forgetting the `workflow.sql` migration fails the first run on a
  missing table.
- Do not confuse the two `WorkflowDefinition` types.
  `@molecule/api-ai-workflow-engine` exports `{ trigger, steps }` and
  `@molecule/api-workflow` exports `{ name, initialState, states }`. Import
  one under an alias, as `run-lifecycle.ts` does. There is no
  `@molecule/api-zapier` or `@molecule/api-automation`.
- Do not run a workflow inside the request and wait for it. Delays, AI and
  HTTP steps take seconds. Answer 202 with the queued run and let the client
  poll; move `executeRun()` into a `@molecule/api-queue` job when runs must
  survive restarts.

## Verify

Save the prefilled example as "Big orders" → it appears in the list. Click
**Run** with input `{"amount": 250, "customer": "Ada"}` → the timeline moves
Queued → Running → Succeeded (or Failed with "HTTP 404 from example.com": the
sample URL is a placeholder; point it at a real endpoint). Run data shows
`note` with the AI's sentence. Run with `{"amount": 5}` → **Skipped**. Reload
the page and open **History** → both runs show the same states. Save a step
with `"url": "http://169.254.169.254/latest"` and run it → the run fails with
a private-address error. A second user gets 404 for the first user's run URL.
