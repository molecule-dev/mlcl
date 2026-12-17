/**
 * E-signature webhook — the provider tells us a request moved forward.
 *
 * Mount at `/api/webhooks/esign` and register `${SITE_ORIGIN}/api/webhooks/esign`
 * as the callback URL in the provider dashboard (Dropbox Sign: Settings → API →
 * Account callback). The bond does not register it for you.
 *
 * This route is PUBLIC — anyone can POST to it. `processWebhook()` verifies the
 * provider's signature (HelloSign: HMAC-SHA256 keyed by `HELLOSIGN_API_KEY`) and
 * THROWS on a forgery, so nothing in the body is trusted before it returns. A
 * rejected callback answers 401 and changes nothing.
 *
 * The event is only a trigger: for signed / declined events the handler re-reads
 * the request from the provider (`getSignatureRequest`) and stores THAT, so a
 * duplicated or out-of-order delivery can never move an agreement backwards.
 */
import express, { type Request as ExpressRequest, Router } from 'express'

import { getLogger } from '@molecule/api-bond'
import { type EsignWebhookEvent, getSignatureRequest, processWebhook } from '@molecule/api-esign'

import {
  findAgreementBySignatureRequestId,
  markTerminal,
  syncFromSignatureRequest,
} from '../lib/agreements.js'

const logger = getLogger()

/**
 * Dropbox Sign counts a delivery as received only when the response body is this
 * exact text (any other body is retried, then the callback is disabled). Other
 * providers accept any 2xx, so the same body works for every bond.
 */
const PROVIDER_ACK = 'Hello API Event Received'

/**
 * Dropbox Sign posts a form (`application/x-www-form-urlencoded` or
 * `multipart/form-data`) with one `json` field. The server's global
 * `express.json()` ignores both encodings, so this route takes the raw bytes and
 * decodes them with the platform's own form parser (`Request.formData()`), which
 * reads both encodings — no extra dependency.
 */
const formBody = express.raw({
  type: ['application/x-www-form-urlencoded', 'multipart/form-data'],
  limit: '1mb',
})

async function callbackBody(req: ExpressRequest): Promise<unknown> {
  // A JSON callback was already parsed by the global express.json().
  if (!Buffer.isBuffer(req.body)) return req.body
  const contentType = req.headers['content-type'] ?? ''
  const form = await new Request('http://callback.local/', {
    method: 'POST',
    headers: { 'content-type': contentType },
    body: new Uint8Array(req.body),
  }).formData()
  const fields: Record<string, string> = {}
  form.forEach((value, key) => {
    if (typeof value === 'string') fields[key] = value
  })
  return fields
}

async function applyEvent(event: EsignWebhookEvent): Promise<void> {
  const row = await findAgreementBySignatureRequestId(event.signatureRequestId)
  // The account callback also reports requests this app did not create — ignore them.
  if (!row) return

  if (event.type === 'signature_request_cancelled') {
    await markTerminal(row, 'cancelled')
    return
  }
  if (event.type === 'signature_request_expired') {
    await markTerminal(row, 'expired')
    return
  }
  // signature_request_signed (one signer) / _all_signed / _declined: read the
  // authoritative state — it carries every signer's status and the signed time.
  const request = await getSignatureRequest(event.signatureRequestId)
  await syncFromSignatureRequest(row, request)
}

const router = Router()

router.post('/', formBody, async (req, res) => {
  let body: unknown
  try {
    body = await callbackBody(req)
  } catch (_error) {
    res.status(400).type('text/plain').send('Unreadable callback body')
    return
  }

  let event: EsignWebhookEvent
  try {
    event = await processWebhook(req.headers, body)
  } catch (error) {
    // Forged, tampered or malformed: refuse before touching any state.
    logger.warn('esign webhook rejected', error)
    res.status(401).type('text/plain').send('Invalid signature')
    return
  }

  // `unknown` covers the provider's test ping and events this app does not track.
  if (event.type !== 'unknown' && event.signatureRequestId) {
    try {
      await applyEvent(event)
    } catch (error) {
      // A non-2xx makes the provider retry later — right for a transient failure.
      logger.error('esign webhook processing failed', error)
      res.status(500).type('text/plain').send('Retry later')
      return
    }
  }

  res.status(200).type('text/plain').send(PROVIDER_ACK)
})

export default router
