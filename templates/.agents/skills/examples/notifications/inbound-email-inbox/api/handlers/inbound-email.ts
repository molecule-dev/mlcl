import type { Request, Response } from 'express'
import { Router } from 'express'

import { getLogger } from '@molecule/api-bond'
import { parseWebhookPayload, verifySignature } from '@molecule/api-emails-inbound'
import { t } from '@molecule/api-i18n'

import { saveInboundEmail } from '../lib/inbound-store.js'

const logger = getLogger()
const router = Router()

/** Express's header map, narrowed to the shape the inbound-email core accepts. */
function headersOf(req: Request): Record<string, string | string[] | undefined> {
  return req.headers
}

/**
 * `POST /webhook` — the URL you register with the mail provider
 * (`https://<your-api>/api/inbound-email/webhook`). PUBLIC: no auth middleware,
 * because the provider signs the request instead.
 *
 * Order matters:
 * 1. Verify the signature against the EXACT bytes received. The generated
 *    server's `express.json({ verify })` saves them to `req.rawBody` (a string)
 *    before parsing; `req.body` here is the PARSED object, and a re-serialized
 *    body never matches the HMAC. Do NOT add `express.raw()` on this route — the
 *    global JSON parser has already consumed the stream.
 * 2. Only then parse and store. A forged request must create nothing.
 *
 * Failure classes stay distinct:
 * - `verifySignature()` resolves `false` for a forged/stale/unsigned request → 401.
 * - It THROWS a tagged `config.notConfigured` error when the signing secret is
 *   unset → left to propagate, so the error middleware answers 503 instead of
 *   hiding a misconfigured server behind the same 401 an attacker gets.
 * - `parseWebhookPayload()` may call the provider API (attachment bytes, bodies
 *   over the 1 MB webhook cap); a 429/5xx there also propagates → 5xx, so the
 *   provider redelivers later instead of the mail being lost behind a 200.
 */
router.post('/webhook', async (req: Request, res: Response) => {
  const rawBody = (req as Request & { rawBody?: string }).rawBody
  if (typeof rawBody !== 'string' || rawBody.length === 0) {
    res.status(400).json({
      error: t('inboundEmail.missingRawBody', undefined, {
        defaultValue: 'Missing raw request body for signature verification.',
      }),
    })
    return
  }
  const body = Buffer.from(rawBody, 'utf8')

  const valid = await verifySignature(headersOf(req), body)
  if (!valid) {
    res.status(401).json({
      error: t('inboundEmail.badSignature', undefined, { defaultValue: 'Invalid signature.' }),
    })
    return
  }

  const email = await parseWebhookPayload(headersOf(req), body)
  const { row, created } = await saveInboundEmail(email)
  if (created) {
    logger.info('inbound email stored', { id: row.id, thread: row.thread_id })
  }

  // Answer fast. Anything slow (AI triage, notifying staff) belongs in a
  // background job keyed off the stored row, never before this response —
  // providers retry webhooks that take too long, which multiplies the work.
  res.status(200).json({ ok: true, deduped: !created })
})

export default router
