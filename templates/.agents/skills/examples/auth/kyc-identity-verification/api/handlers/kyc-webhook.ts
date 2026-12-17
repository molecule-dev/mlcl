/**
 * Stripe Identity webhook. Mount at `/api/webhooks/stripe-identity` with NO session or
 * auth middleware in front (Stripe has no session), then set that URL in the Stripe
 * dashboard, subscribed to exactly these three events:
 *
 *   identity.verification_session.verified
 *   identity.verification_session.requires_input
 *   identity.verification_session.canceled
 *
 * `processWebhook()` THROWS for any other event type, so an extra subscription (for
 * example `identity.verification_session.processing`) is answered 400 and Stripe retries
 * it for days. Subscribe to these three only.
 *
 * Stripe signs the RAW body bytes. The generated server's JSON body parser saves them to
 * `req.rawBody` (a string) before parsing. Pass THAT, never `req.body` (already parsed,
 * the signature check fails every time), and do not add a route-level `express.raw()`:
 * the global parser has consumed the stream by the time this router runs.
 */
import type { Request } from 'express'
import { Router } from 'express'

import { getLogger } from '@molecule/api-bond'
import { findOne } from '@molecule/api-database'
import {
  type KycStatus,
  type KycWebhookEvent,
  type KycWebhookEventType,
  processWebhook,
} from '@molecule/api-kyc'

import { applyStatus, type KycVerificationRow } from '../lib/kyc-state.js'

const logger = getLogger()

const STATUS_FOR_EVENT: Record<KycWebhookEventType, KycStatus> = {
  'verification.verified': 'verified',
  'verification.requires_input': 'requires_input',
  'verification.canceled': 'canceled',
}

const router = Router()

router.post('/', async (req, res) => {
  const rawBody = (req as Request & { rawBody?: string }).rawBody
  if (!rawBody) {
    res.status(400).json({ error: 'Missing raw body for webhook verification' })
    return
  }

  let event: KycWebhookEvent
  try {
    // Verifies the `stripe-signature` header against STRIPE_IDENTITY_WEBHOOK_SECRET,
    // rejects stale timestamps, then parses. Pass the headers verbatim.
    event = await processWebhook(req.headers, rawBody)
  } catch (error) {
    // Forged, stale, unsigned or unsupported: 400 and NO state change. The bond's error
    // messages are sanitized (no secret, no body), so logging them is safe.
    logger.warn('stripe identity webhook rejected', {
      reason: error instanceof Error ? error.message : 'unknown',
    })
    res.status(400).json({ error: 'Invalid webhook' })
    return
  }

  const row = await findOne<KycVerificationRow>('kyc_verifications', [
    { field: 'session_id', operator: '=', value: event.sessionId },
  ])
  if (!row) {
    // A session this database never created: a dashboard test event, or another
    // environment sharing the endpoint. Acknowledge it so Stripe stops retrying.
    logger.warn('stripe identity webhook for an unknown session', { sessionId: event.sessionId })
    res.json({ received: true })
    return
  }
  if (event.userId && event.userId !== row.user_id) {
    // The bond stores our user id in the session metadata. A mismatch means the row and
    // the session disagree about whose identity this is: never apply it to either user.
    logger.error('stripe identity webhook user mismatch', {
      sessionId: event.sessionId,
      rowUserId: row.user_id,
    })
    res.json({ received: true })
    return
  }

  // Idempotent: Stripe delivers at least once and out of order. applyStatus() never moves a
  // session out of `verified` or `canceled`, so a replay or a late event changes nothing.
  await applyStatus(event.sessionId, STATUS_FOR_EVENT[event.type], {
    lastErrorCode: event.lastErrorCode,
    lastErrorReason: event.lastErrorReason,
  })
  res.json({ received: true })
})

export default router
