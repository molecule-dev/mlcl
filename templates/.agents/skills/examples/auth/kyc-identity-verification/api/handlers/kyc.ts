/**
 * Identity verification for the signed-in user. Mount at `/api/kyc`, after the session
 * middleware:
 *
 *   POST /api/kyc/sessions → starts a Stripe Identity session, returns `{ url }` to redirect to
 *   GET  /api/kyc/status   → the user's stored status (refreshed from Stripe while undecided)
 *
 * The user completes the document + selfie check on Stripe's hosted page (`session.url`).
 * The app never sees or stores the ID images. The decision arrives on the webhook
 * (handlers/kyc-webhook.ts). `GET /status` also asks Stripe directly while the stored
 * status is undecided, so a delayed webhook does not leave the user stuck on "pending".
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'

import { getLogger } from '@molecule/api-bond'
import { create } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import {
  cancelVerificationSession,
  createVerificationSession,
  getVerificationStatus,
} from '@molecule/api-kyc'
import { consume } from '@molecule/api-rate-limit'

import {
  applyStatus,
  isIdentityVerified,
  isTerminal,
  type KycVerificationRow,
  latestVerification,
} from '../lib/kyc-state.js'

const logger = getLogger()

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

/** What the page may show. Stripe's error reason is the user's own, safe to display. */
const toStatusBody = (row: KycVerificationRow | null, verified: boolean) => ({
  status: verified ? 'verified' : (row?.status ?? 'none'),
  lastErrorReason: !verified && row?.status === 'requires_input' ? row.last_error_reason : null,
})

const router = Router()

router.post('/sessions', requireAuth, async (_req, res) => {
  const userId = res.locals.session.userId as string

  // Each session is a Stripe API call; cap how many one user can start.
  const rl = await consume(`kyc:sessions:${userId}`, 1, { windowMs: 60 * 60 * 1000, max: 5 })
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfter ?? 3600))
    res.status(429).json({
      error: t('kyc.tooManySessions', undefined, {
        defaultValue: 'Too many verification attempts. Try again later.',
      }),
    })
    return
  }

  if (await isIdentityVerified(userId)) {
    res.status(409).json({
      error: t('kyc.alreadyVerified', undefined, { defaultValue: 'Your identity is verified.' }),
      status: 'verified',
    })
    return
  }

  const previous = await latestVerification(userId)
  if (previous?.status === 'processing') {
    res.status(409).json({
      error: t('kyc.processing', undefined, {
        defaultValue: 'Your documents are being reviewed. This usually takes a few minutes.',
      }),
      status: 'processing',
    })
    return
  }
  // One live session per user: cancel an abandoned pending/requires_input session before
  // starting a new one, so a stale link cannot be completed later. Best effort: a session
  // Stripe already expired cannot be canceled, and that must not block a fresh start.
  if (previous && !isTerminal(previous.status)) {
    try {
      await cancelVerificationSession(previous.session_id)
      await applyStatus(previous.session_id, 'canceled')
    } catch (error) {
      logger.warn('kyc: could not cancel the previous session', {
        sessionId: previous.session_id,
        reason: error instanceof Error ? error.message : 'unknown',
      })
    }
  }

  // SITE_ORIGIN is the frontend's public origin. The return URL must be absolute, and
  // landing on it proves nothing: the page reads GET /status, which reads the server state.
  const origin = process.env.SITE_ORIGIN || 'http://localhost:3000'
  const session = await createVerificationSession({
    userId,
    type: 'document',
    returnUrl: `${origin}/identity/verify?returned=1`,
  })
  if (!session.url) {
    // Stripe Identity always returns a hosted URL. A provider that uses a client SDK
    // instead returns null, and this page cannot drive that flow.
    logger.error('kyc: provider returned no hosted URL', { sessionId: session.sessionId })
    res.status(502).json({
      error: t('kyc.startFailed', undefined, {
        defaultValue: 'Could not start identity verification. Try again.',
      }),
    })
    return
  }

  const now = new Date().toISOString()
  // Store the session BEFORE handing out the URL: the webhook finds the user by
  // `session_id`, so a decision for a session the table does not know is dropped.
  await create('kyc_verifications', {
    user_id: userId,
    session_id: session.sessionId,
    type: 'document',
    status: 'pending',
    last_error_code: null,
    last_error_reason: null,
    created_at: now,
    updated_at: now,
  })

  // Hosted sessions expire: never cache or reuse this URL. Start a new session instead.
  res.status(201).json({ url: session.url, status: 'pending' })
})

router.get('/status', requireAuth, async (_req, res) => {
  const userId = res.locals.session.userId as string
  let row = await latestVerification(userId)

  if (row && !isTerminal(row.status)) {
    const sessionId = row.session_id
    try {
      const fresh = await getVerificationStatus(sessionId)
      if (fresh.status !== row.status) {
        await applyStatus(sessionId, fresh.status, {
          lastErrorCode: fresh.lastErrorCode,
          lastErrorReason: fresh.lastErrorReason,
        })
        row = await latestVerification(userId)
      }
    } catch (error) {
      // Stripe unreachable: answer with what is stored. The webhook still lands later.
      logger.warn('kyc: status refresh failed', {
        sessionId,
        reason: error instanceof Error ? error.message : 'unknown',
      })
    }
  }

  res.json(toStatusBody(row, await isIdentityVerified(userId)))
})

export default router
