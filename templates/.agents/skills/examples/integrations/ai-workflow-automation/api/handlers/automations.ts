/**
 * Automations: users define multi-step workflows (conditions, actions, HTTP calls, AI prompts),
 * run them, and watch each run's persistent status. Mount at `/automations` in
 * `api/src/handlers/index.ts` so the app reaches `/api/automations`.
 *
 *   POST   /automations               create  { name, steps }
 *   GET    /automations               list the caller's automations
 *   DELETE /automations/:id           delete one (and its runs)
 *   POST   /automations/:id/runs      start a run { input? } → 202 { run } (executes in background)
 *   GET    /automations/:id/runs      the automation's latest runs
 *   GET    /automations/runs/:runId   one run: state, trace, output, transition history
 *
 * Steps execute through `@molecule/api-ai-workflow-engine`; each run's lifecycle is a
 * `@molecule/api-workflow` instance persisted by `@molecule/api-workflow-database`. Nothing in
 * those packages is user-scoped, so ownership lives in `automations` / `automation_runs` and is
 * checked on every route.
 */
import { type Request, type RequestHandler, type Response, Router } from 'express'
import { z } from 'zod'

import type { WorkflowStep } from '@molecule/api-ai-workflow-engine'
import { getLogger } from '@molecule/api-bond'
import { create, deleteById, deleteMany, findById, findMany } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import { consume } from '@molecule/api-rate-limit'
import {
  getHistory,
  getInstance,
  getProvider as getWorkflowProvider,
  transition,
  type WorkflowInstance,
} from '@molecule/api-workflow'

import { hasReservedKey, stepsSchema } from '../lib/automation-engine.js'
import { executeRun, queueRun, reconcileStaleRun, type RunData } from '../lib/run-lifecycle.js'

const logger = getLogger()

const HOUR_MS = 60 * 60 * 1000
/** Runs one user may start per hour (each may call AI and external APIs). */
const RUNS_PER_HOUR = 30
const MAX_DEFINITION_CHARS = 32 * 1024
const MAX_INPUT_CHARS = 8 * 1024

const automationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  steps: stepsSchema,
})
const runSchema = z.object({
  input: z.record(z.string().max(64), z.unknown()).default({}),
})

/** A row of `automations`. `steps` is stored as JSON text (portable across databases). */
interface AutomationRow {
  id: string
  user_id: string
  name: string
  /** JSON text; a JSONB column would come back already parsed, so read it with `readJson`. */
  steps: unknown
  created_at: string
  updated_at: string
}

/** A row of `automation_runs`: who owns which workflow instance. `id` = the instance id. */
interface RunRow {
  id: string
  automation_id: string
  user_id: string
  created_at: string
}

const requireUser: RequestHandler = (_req, res, next) => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

const notFound = (res: Response): void => {
  res
    .status(404)
    .json({ error: t('automations.notFound', undefined, { defaultValue: 'Not found' }) })
}

const readJson = (value: unknown): unknown =>
  typeof value === 'string' ? (JSON.parse(value) as unknown) : value

/** Parse stored steps and validate them again: a row edited out of band must not reach the engine. */
function storedSteps(row: AutomationRow): WorkflowStep[] {
  const parsed = stepsSchema.safeParse(readJson(row.steps))
  if (!parsed.success) throw new Error(`Automation ${row.id} has invalid stored steps`)
  return parsed.data
}

const toAutomation = (row: AutomationRow) => ({
  id: row.id,
  name: row.name,
  steps: readJson(row.steps),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

/** The client's view of a run. `data` is what `executeRun` recorded. */
function toRun(instance: WorkflowInstance) {
  const data = instance.data as Partial<RunData>
  return {
    id: instance.id,
    automationId: data.automationId ?? null,
    state: instance.state,
    startedAt: data.startedAt ?? null,
    finishedAt: data.finishedAt ?? null,
    trace: data.trace ?? [],
    output: data.output ?? null,
    error: data.error ?? null,
    createdAt: instance.createdAt,
  }
}

async function ownedAutomation(req: Request, res: Response): Promise<AutomationRow | null> {
  const row = await findById<AutomationRow>('automations', String(req.params.id))
  return row && row.user_id === res.locals.session.userId ? row : null
}

const router = Router()

router.post('/', requireUser, async (req, res) => {
  if (hasReservedKey(req.body) || JSON.stringify(req.body ?? {}).length > MAX_DEFINITION_CHARS) {
    res.status(400).json({
      error: t('automations.invalidDefinition', undefined, {
        defaultValue: 'This automation is too large or uses a reserved name.',
      }),
    })
    return
  }
  const parsed = automationSchema.safeParse(req.body)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }))
    res.status(400).json({
      error: t(
        'automations.invalidSteps',
        { detail: issues[0] ? `${issues[0].path}: ${issues[0].message}` : '' },
        { defaultValue: 'The steps are not valid. {{detail}}' },
      ),
      issues,
    })
    return
  }
  const now = new Date().toISOString()
  const created = await create<AutomationRow>('automations', {
    user_id: res.locals.session.userId,
    name: parsed.data.name,
    steps: JSON.stringify(parsed.data.steps),
    created_at: now,
    updated_at: now,
  })
  if (!created.data) throw new Error('The automations insert returned no row')
  res.status(201).json({ automation: toAutomation(created.data) })
})

router.get('/', requireUser, async (_req, res) => {
  const rows = await findMany<AutomationRow>('automations', {
    where: [{ field: 'user_id', operator: '=', value: res.locals.session.userId }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 100,
  })
  res.json({ automations: rows.map(toAutomation) })
})

router.get('/runs/:runId', requireUser, async (req, res) => {
  const row = await findById<RunRow>('automation_runs', String(req.params.runId))
  if (!row || row.user_id !== res.locals.session.userId) {
    notFound(res)
    return
  }
  const instance = await getInstance(row.id)
  if (!instance) {
    notFound(res)
    return
  }
  const current = await reconcileStaleRun(instance)
  const history = await getHistory(current.id)
  res.json({
    run: toRun(current),
    history: history.map((event) => ({
      action: event.action,
      fromState: event.fromState,
      toState: event.toState,
      at: event.createdAt,
    })),
  })
})

router.post('/:id/runs', requireUser, async (req, res) => {
  const automation = await ownedAutomation(req, res)
  if (!automation) {
    notFound(res)
    return
  }
  if (hasReservedKey(req.body) || JSON.stringify(req.body ?? {}).length > MAX_INPUT_CHARS) {
    res.status(400).json({
      error: t('automations.invalidInput', undefined, {
        defaultValue: 'The run input must be a JSON object under 8 KB.',
      }),
    })
    return
  }
  const parsed = runSchema.safeParse(req.body ?? {})
  if (!parsed.success) {
    res.status(400).json({
      error: t('automations.invalidInput', undefined, {
        defaultValue: 'The run input must be a JSON object under 8 KB.',
      }),
    })
    return
  }

  const steps = storedSteps(automation)
  const userId = res.locals.session.userId as string
  const limit = await consume(`automation-run:${userId}`, 1, {
    windowMs: HOUR_MS,
    max: RUNS_PER_HOUR,
  })
  if (!limit.allowed) {
    res.status(429).json({
      error: t('automations.rateLimited', undefined, {
        defaultValue: 'You have started too many runs. Try again later.',
      }),
      errorKey: 'automations.rateLimited',
      retryAfter: limit.retryAfter,
    })
    return
  }

  const instance = await queueRun({ automationId: automation.id, userId })
  try {
    await create('automation_runs', {
      id: instance.id,
      automation_id: automation.id,
      user_id: userId,
      created_at: new Date().toISOString(),
    })
  } catch (error) {
    // Without its ownership row the run could never be read: close it instead of leaving it queued.
    await transition(instance.id, 'fail', { error: 'The run could not be recorded.' }).catch(
      (failError: unknown) =>
        logger.warn('automations: closing an unrecorded run failed', { failError }),
    )
    throw error
  }

  res.status(202).json({ run: toRun(instance) })
  // After the answer: the client polls GET /automations/runs/:runId for the outcome.
  void executeRun(instance.id, steps, parsed.data.input)
})

router.get('/:id/runs', requireUser, async (req, res) => {
  const automation = await ownedAutomation(req, res)
  if (!automation) {
    notFound(res)
    return
  }
  const rows = await findMany<RunRow>('automation_runs', {
    where: [{ field: 'automation_id', operator: '=', value: automation.id }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 20,
  })
  const runs = []
  for (const row of rows) {
    const instance = await getInstance(row.id)
    if (instance) runs.push(toRun(await reconcileStaleRun(instance)))
  }
  res.json({ runs })
})

router.delete('/:id', requireUser, async (req, res) => {
  const automation = await ownedAutomation(req, res)
  if (!automation) {
    notFound(res)
    return
  }
  const runs = await findMany<RunRow>('automation_runs', {
    where: [{ field: 'automation_id', operator: '=', value: automation.id }],
    select: ['id'],
    limit: 10_000,
  })
  await deleteMany('automation_runs', [
    { field: 'automation_id', operator: '=', value: automation.id },
  ])
  await deleteById('automations', automation.id)
  // The workflow core has no delete; with the database bond the instances (and their events, by
  // foreign key) live in `workflow_instances`. Best effort: a leftover instance is unreachable.
  if (runs.length > 0 && getWorkflowProvider().name === 'database') {
    await deleteMany('workflow_instances', [
      { field: 'id', operator: 'in', value: runs.map((run) => run.id) },
    ]).catch((error: unknown) =>
      logger.warn('automations: removing run instances failed', { error }),
    )
  }
  res.status(204).end()
})

export default router
