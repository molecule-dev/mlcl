/**
 * One place that turns "this handler just did X" into an audit entry.
 *
 * - The ACTOR always comes from the server session (`user:<id>`), never from the
 *   request body — a client-supplied actor lets anyone forge the trail.
 * - `details` is stored verbatim and readable by every admin, so it is REDACTED
 *   here: secret-looking keys are masked, long strings are cut, deep nesting is
 *   flattened. Log ids and outcomes, not payloads.
 * - Call `recordAudit()` from the handler that performs the action, inside the
 *   same `withTransaction()` as the change, so the change and its entry commit or
 *   roll back together (see `handlers/projects.ts`).
 */
import type { Request, Response } from 'express'

import { type AuditEntry, log } from '@molecule/api-audit'
import { getLogger } from '@molecule/api-bond'

const logger = getLogger()

const SENSITIVE_KEY =
  /pass(word|code)?|secret|token|authorization|cookie|api[-_]?key|session|ssn|card/i
const MAX_STRING = 500
const MAX_DEPTH = 4
const MAX_KEYS = 50

/** Masks secrets and bounds size so `details` stays an outcome, not a payload dump. */
export function redact(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value
  }
  if (value === null || typeof value !== 'object') return value
  if (depth >= MAX_DEPTH) return '[truncated]'
  if (Array.isArray(value)) return value.slice(0, MAX_KEYS).map((item) => redact(item, depth + 1))
  const out: Record<string, unknown> = {}
  for (const [key, inner] of Object.entries(value).slice(0, MAX_KEYS)) {
    out[key] = SENSITIVE_KEY.test(key) ? '[redacted]' : redact(inner, depth + 1)
  }
  return out
}

/** `user:<id>` for a signed-in caller, `anonymous` otherwise. */
export function actorOf(res: Response): string {
  const userId: unknown = res.locals.session?.userId
  return typeof userId === 'string' && userId ? `user:${userId}` : 'anonymous'
}

export interface AuditInput {
  /** Dotted verb, e.g. `project.delete`, `member.role_change`, `audit.export`. */
  action: string
  /** The resource type, e.g. `project`. */
  resource: string
  resourceId?: string
  details?: Record<string, unknown>
}

export function auditEntry(req: Request, res: Response, input: AuditInput): AuditEntry {
  const entry: AuditEntry = {
    actor: actorOf(res),
    action: input.action,
    resource: input.resource,
  }
  if (input.resourceId) entry.resourceId = input.resourceId
  if (input.details) entry.details = redact(input.details) as Record<string, unknown>
  if (req.ip) entry.ip = req.ip
  const userAgent = req.get('user-agent')
  if (userAgent) entry.userAgent = userAgent.slice(0, MAX_STRING)
  return entry
}

/**
 * Writes the entry and THROWS if it cannot be stored. Use for actions that must
 * never happen unrecorded (deletes, permission changes, exports).
 */
export async function recordAudit(req: Request, res: Response, input: AuditInput): Promise<void> {
  await log(auditEntry(req, res, input))
}

/**
 * Writes the entry without ever failing the caller (a failure is logged). Use
 * only for low-stakes telemetry-style entries.
 */
export async function recordAuditBestEffort(
  req: Request,
  res: Response,
  input: AuditInput,
): Promise<void> {
  try {
    await log(auditEntry(req, res, input))
  } catch (error) {
    logger.error('audit: could not record entry', { action: input.action, error })
  }
}
