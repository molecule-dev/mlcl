import type { WorkflowRun, WorkflowStep } from '@molecule/api-ai-workflow-engine'
import { getLogger } from '@molecule/api-bond'
import {
  createWorkflow,
  getInstance,
  listWorkflows,
  startInstance,
  transition,
  type WorkflowDefinition as StateMachineDefinition,
  type WorkflowInstance,
} from '@molecule/api-workflow'

import { createAutomationEngine } from './automation-engine.js'

const logger = getLogger()

/** A run still `queued`/`running` this long after its last transition is failed on next read. */
const RUN_TIMEOUT_MS = 15 * 60 * 1000
/** The largest run context stored with a finished run. */
const MAX_OUTPUT_CHARS = 32 * 1024

/** Run states, in the order the UI timeline shows them. */
export const RUN_STATES = ['queued', 'running', 'succeeded', 'skipped', 'failed'] as const
export type RunState = (typeof RUN_STATES)[number]
export const FINAL_STATES: ReadonlySet<string> = new Set(['succeeded', 'skipped', 'failed'])

/**
 * The run lifecycle as a `@molecule/api-workflow` state machine. Only the transitions listed per
 * state are legal: `transition()` throws on anything else, so a finished run can never be
 * re-opened and a skipped one can never be marked succeeded. Change the states → bump the version
 * in `name`, so a stored copy of the old definition is never reused.
 */
const RUN_LIFECYCLE: StateMachineDefinition = {
  name: 'automation-run-v1',
  initialState: 'queued',
  states: {
    queued: { transitions: { start: { target: 'running' }, fail: { target: 'failed' } } },
    running: {
      transitions: {
        succeed: { target: 'succeeded' },
        skip: { target: 'skipped' },
        fail: { target: 'failed' },
      },
    },
    succeeded: { final: true, transitions: {} },
    skipped: { final: true, transitions: {} },
    failed: { final: true, transitions: {} },
  },
}

/** What a run instance's `data` holds. Ownership also lives in `automation_runs`. */
export interface RunData {
  automationId: string
  userId: string
  startedAt?: string
  finishedAt?: string
  trace?: WorkflowRun['trace']
  output?: unknown
  error?: string
}

let lifecycleId: Promise<string> | null = null

/**
 * The stored id of the run state machine, created once on first use and memoized. A failure is
 * not memoized, so the next request retries.
 *
 * @returns The `workflows.id` of the run lifecycle.
 */
export function runLifecycleId(): Promise<string> {
  lifecycleId ??= (async () => {
    const existing = (await listWorkflows()).find((w) => w.name === RUN_LIFECYCLE.name)
    return (existing ?? (await createWorkflow(RUN_LIFECYCLE))).id
  })().catch((error: unknown) => {
    lifecycleId = null
    throw error
  })
  return lifecycleId
}

/**
 * Create a run in `queued`.
 *
 * @param data - The automation and user the run belongs to.
 * @returns The new run instance.
 */
export async function queueRun(data: RunData): Promise<WorkflowInstance> {
  return startInstance(await runLifecycleId(), { ...data })
}

/** Keep the stored context bounded: an HTTP step can return a large body. */
function boundedOutput(context: Record<string, unknown>): unknown {
  const json = JSON.stringify(context)
  return json.length <= MAX_OUTPUT_CHARS
    ? context
    : { truncated: true, preview: json.slice(0, MAX_OUTPUT_CHARS) }
}

/**
 * Execute a queued run and record the outcome: `running`, then `succeeded`, `skipped` (a
 * condition was false) or `failed` (a step errored), with the per-step trace and the context.
 * Never throws: every failure lands in the run's state.
 *
 * Runs in this process after the request answers. A restart mid-run leaves it `running`;
 * {@link reconcileStaleRun} fails it on the next read. For runs that must survive restarts, call
 * this from a `@molecule/api-queue` job instead.
 *
 * @param runId - The queued run.
 * @param steps - The automation's validated steps.
 * @param input - The JSON object the user ran it with (available as `$.input`).
 */
export async function executeRun(
  runId: string,
  steps: WorkflowStep[],
  input: Record<string, unknown>,
): Promise<void> {
  try {
    await transition(runId, 'start', { startedAt: new Date().toISOString() })
  } catch (error) {
    logger.warn('automations: run could not start', { runId, error })
    return
  }

  let action: 'succeed' | 'skip' | 'fail'
  let result: Partial<RunData>
  try {
    const run = await createAutomationEngine().execute({
      trigger: 'manual',
      // Under `input`, so user data can never overwrite other context keys.
      triggerInput: { input },
      steps,
    })
    const errored = run.trace.find((entry) => entry.outcome === 'errored')
    action = !run.ok ? 'fail' : run.trace.some((e) => e.outcome === 'skipped') ? 'skip' : 'succeed'
    result = {
      trace: run.trace,
      output: boundedOutput(run.context),
      ...(errored?.error ? { error: errored.error } : {}),
    }
  } catch (error) {
    action = 'fail'
    result = { error: error instanceof Error ? error.message : String(error) }
  }

  try {
    await transition(runId, action, { ...result, finishedAt: new Date().toISOString() })
  } catch (error) {
    // Only possible when the run was already failed as stale; that state stands.
    logger.error('automations: recording the run result failed', { runId, action, error })
  }
}

/**
 * Fail a run that has sat in `queued`/`running` past {@link RUN_TIMEOUT_MS}, so a server restart
 * never leaves a run spinning forever with no available action.
 *
 * @param instance - The run as just read.
 * @returns The run, failed when it was stale.
 */
export async function reconcileStaleRun(instance: WorkflowInstance): Promise<WorkflowInstance> {
  if (FINAL_STATES.has(instance.state)) return instance
  // `new Date()` reads both an ISO string and the Date a PostgreSQL driver may return.
  if (Date.now() - new Date(instance.updatedAt).getTime() < RUN_TIMEOUT_MS) return instance
  try {
    return await transition(instance.id, 'fail', {
      error: 'The run did not finish: the server restarted or a step hung.',
      finishedAt: new Date().toISOString(),
    })
  } catch (_error) {
    // The executor finished it meanwhile; read the state it recorded.
    return (await getInstance(instance.id)) ?? instance
  }
}
