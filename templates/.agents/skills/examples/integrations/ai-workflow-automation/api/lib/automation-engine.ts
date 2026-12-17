import { z } from 'zod'

import { createWorkflowEngine, type WorkflowEngine } from '@molecule/api-ai-workflow-engine'
import { safeFetch } from '@molecule/api-webhook-http'

/** Limits on a user-authored automation. Every step runs on your server and your AI bill. */
export const LIMITS = {
  maxSteps: 20,
  maxAiSteps: 3,
  maxDelayMs: 30_000,
  maxTotalDelayMs: 60_000,
  httpTimeoutMs: 10_000,
  maxResponseBytes: 64 * 1024,
} as const

/** Keys that would reach `Object.prototype` through the engine's context writes. */
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Whether a parsed JSON body carries a reserved key anywhere. The engine writes step results
 * with `ctx[a][b] = value`; an `output` of `__proto__.x` would set a property on EVERY object in
 * the process. Refuse such bodies before they are stored.
 *
 * @param value - A parsed request body.
 * @returns True when a reserved key appears at any depth.
 */
export function hasReservedKey(value: unknown, depth = 0): boolean {
  if (depth > 20) return true
  if (Array.isArray(value)) return value.some((item) => hasReservedKey(item, depth + 1))
  if (value && typeof value === 'object') {
    return Object.entries(value).some(
      ([key, item]) => RESERVED_KEYS.has(key) || hasReservedKey(item, depth + 1),
    )
  }
  return false
}

/** Where a step writes its result in the run context: `summary`, `webhook.response`, ... */
const outputPath = z
  .string()
  .max(100)
  .regex(/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/)
  .refine((path) => path.split('.').every((part) => !RESERVED_KEYS.has(part)), {
    message: 'Reserved key in output path',
  })

/** The actions a user may reference by key. Each is server code; users only pick and configure. */
export const ACTION_KEYS = ['http.request', 'text.compose'] as const

/**
 * One user-authored step. Deliberately NOT accepted: the engine's native `http` step. It sends
 * through `@molecule/api-http` with no SSRF guard and no timeout, which is fine for a developer's
 * fixed URL and never for a URL a user typed. User HTTP calls go through the `http.request`
 * action below (SSRF-safe `safeFetch`, timeout, response cap).
 */
const stepSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('condition'), expression: z.string().min(1).max(500) }),
  z.object({
    type: z.literal('action'),
    action: z.enum(ACTION_KEYS),
    params: z.record(z.string().max(64), z.unknown()).optional(),
    output: outputPath.optional(),
  }),
  z.object({ type: z.literal('delay'), ms: z.number().int().min(0).max(LIMITS.maxDelayMs) }),
  z.object({
    type: z.literal('ai_prompt'),
    prompt: z.string().min(1).max(4000),
    output: outputPath,
  }),
])

/** A validated step list, assignable to the engine's `WorkflowStep[]`. */
export const stepsSchema = z
  .array(stepSchema)
  .min(1)
  .max(LIMITS.maxSteps)
  .superRefine((steps, ctx) => {
    if (steps.filter((step) => step.type === 'ai_prompt').length > LIMITS.maxAiSteps) {
      ctx.addIssue({ code: 'custom', message: `At most ${LIMITS.maxAiSteps} AI steps` })
    }
    const totalDelay = steps.reduce((sum, step) => sum + (step.type === 'delay' ? step.ms : 0), 0)
    if (totalDelay > LIMITS.maxTotalDelayMs) {
      ctx.addIssue({ code: 'custom', message: `Delays may total ${LIMITS.maxTotalDelayMs} ms` })
    }
    for (const step of steps) {
      if (step.type === 'action' && step.action === 'http.request') {
        if (typeof step.params?.url !== 'string') {
          ctx.addIssue({ code: 'custom', message: 'http.request needs params.url' })
        }
      }
    }
  })

export type AutomationSteps = z.infer<typeof stepsSchema>

const httpParamsSchema = z.object({
  url: z.string().url().max(2000),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
  headers: z.record(z.string().regex(/^[A-Za-z0-9-]{1,64}$/), z.string().max(2000)).optional(),
  body: z.unknown().optional(),
})

/** Read at most `limit` bytes of a response body, so a huge reply cannot fill the run's memory. */
async function readCapped(res: Response, limit: number): Promise<string> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw new Error(`The response is larger than ${limit} bytes`)
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * `http.request` action: `{ url, method?, headers?, body? }` → `{ status, data }`. The URL may be
 * built from run data (`https://api.example.com/orders/${$.input.id}`), so the guard must hold
 * for ANY host: `safeFetch` refuses private, loopback and cloud-metadata addresses at connect
 * time and never follows redirects. A non-2xx reply fails the step (the run lands in `failed`).
 */
async function httpRequest(
  params: Record<string, unknown>,
): Promise<{ status: number; data: unknown }> {
  const parsed = httpParamsSchema.safeParse(params)
  if (!parsed.success) throw new Error('http.request needs { url, method?, headers?, body? }')
  const { url, method, headers, body } = parsed.data
  const sendsBody = body !== undefined && method !== 'GET'
  const res = await safeFetch(url, {
    method,
    headers: { ...(sendsBody ? { 'content-type': 'application/json' } : {}), ...headers },
    ...(sendsBody ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(LIMITS.httpTimeoutMs),
  })
  const text = await readCapped(res, LIMITS.maxResponseBytes)
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`)
  let data: unknown = text
  try {
    data = JSON.parse(text)
  } catch (_error) {
    // Not JSON: keep the text body as the step's data.
  }
  return { status: res.status, data }
}

/**
 * The engine every run uses. `manual` is the only trigger (a user clicks Run); add `cron` or
 * `webhook` triggers here when you schedule runs or receive events. Register new actions here:
 * an action that touches app data must take the run's user id from server state (build the engine
 * per run and close over it), never from step params the user wrote.
 *
 * Conditions run through the engine's SAFE interpreter (member access, comparisons, boolean logic,
 * no function calls). Never pass `allowUnsafeConditionEval: true` for user-authored automations:
 * it evaluates the expression as JavaScript on your server.
 *
 * @returns A workflow engine with this app's triggers and actions.
 */
export function createAutomationEngine(): WorkflowEngine {
  return createWorkflowEngine({
    triggers: {
      manual: () => ({ triggeredAt: new Date().toISOString() }),
    },
    actions: {
      'http.request': httpRequest,
      'text.compose': (params) => String(params.text ?? ''),
    },
  })
}
