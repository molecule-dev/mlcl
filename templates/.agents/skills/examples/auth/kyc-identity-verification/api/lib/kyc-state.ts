/**
 * The app's OWN record of identity verification: one `kyc_verifications` row per session,
 * keyed to the user who started it. Features are gated on THIS table, never on anything the
 * browser says, and never on the user having landed on the return URL.
 *
 * Only two writers may move a row's status: the signature-verified webhook
 * (handlers/kyc-webhook.ts) and a server-side `getVerificationStatus()` refresh
 * (handlers/kyc.ts). No endpoint accepts a status from the client.
 */
import type { NextFunction, Request, Response } from 'express'

import { findMany, findOne, updateMany } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import type { KycStatus } from '@molecule/api-kyc'

export type KycVerificationRow = {
  id: string
  user_id: string
  session_id: string
  type: string
  status: KycStatus
  last_error_code: string | null
  last_error_reason: string | null
  created_at: string
  updated_at: string
}

/** Statuses a session never leaves. A late or replayed event must not overwrite them. */
export const TERMINAL_STATUSES: readonly KycStatus[] = ['verified', 'canceled']

export const isTerminal = (status: KycStatus): boolean => TERMINAL_STATUSES.includes(status)

/** The user's most recent verification session, or null if they never started one. */
export async function latestVerification(userId: string): Promise<KycVerificationRow | null> {
  const [row] = await findMany<KycVerificationRow>('kyc_verifications', {
    where: [{ field: 'user_id', operator: '=', value: userId }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 1,
  })
  return row ?? null
}

/** Whether ANY of the user's sessions reached `verified`. */
export async function isIdentityVerified(userId: string): Promise<boolean> {
  const row = await findOne<KycVerificationRow>('kyc_verifications', [
    { field: 'user_id', operator: '=', value: userId },
    { field: 'status', operator: '=', value: 'verified' },
  ])
  return row !== null
}

/**
 * Moves one session to `status`, unless it already reached a terminal status. The
 * terminal guard is part of the WHERE clause, so it holds even when the webhook and a
 * status refresh race: a `verified` row can never be pushed back to `requires_input`.
 *
 * @returns How many rows changed (0 when the session is unknown or already terminal).
 */
export async function applyStatus(
  sessionId: string,
  status: KycStatus,
  details: { lastErrorCode?: string; lastErrorReason?: string } = {},
): Promise<number> {
  const result = await updateMany(
    'kyc_verifications',
    [
      { field: 'session_id', operator: '=', value: sessionId },
      { field: 'status', operator: 'not_in', value: [...TERMINAL_STATUSES] },
    ],
    {
      status,
      last_error_code: details.lastErrorCode ?? null,
      last_error_reason: details.lastErrorReason ?? null,
      updated_at: new Date().toISOString(),
    },
  )
  return result.affected
}

/**
 * Express middleware for features that need a verified identity (payouts, higher limits,
 * selling). Mount it AFTER the session middleware: it answers 401 without a session and
 * 403 `identity_verification_required` until the stored status is `verified`. Hiding a
 * button is not enforcement. This check is.
 */
export async function requireVerifiedIdentity(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = res.locals.session?.userId as string | undefined
  if (!userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  if (!(await isIdentityVerified(userId))) {
    res.status(403).json({
      error: t('kyc.required', undefined, {
        defaultValue: 'Verify your identity to use this feature.',
      }),
      code: 'identity_verification_required',
    })
    return
  }
  next()
}
