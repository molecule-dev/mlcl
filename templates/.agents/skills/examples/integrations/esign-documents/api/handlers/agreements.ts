/**
 * Agreements — send a document for e-signature, track it, download the signed PDF.
 *
 * Mount at `/api/agreements`:
 *
 *   GET    /                    the caller's agreements (newest first)
 *   POST   /                    send a document for signature → 201 { agreement }
 *   GET    /:id                 one agreement (owner only)
 *   POST   /:id/refresh         poll the provider and store what it reports
 *   POST   /:id/cancel          cancel a request that is still awaiting signatures
 *   GET    /:id/document.pdf    the signed PDF — only once status is `signed`
 *
 * Every call goes through the bonded `@molecule/api-esign` provider (HelloSign /
 * Dropbox Sign here), so swapping vendors is a bond change, not a handler change.
 * The provider's API key stays server-side; the browser never talks to the vendor.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { getLogger } from '@molecule/api-bond'
import {
  cancelSignatureRequest,
  createSignatureRequest,
  getSignatureRequest,
  getSignedDocument,
  type SignatureRequest,
} from '@molecule/api-esign'
import { t } from '@molecule/api-i18n'
import { consume } from '@molecule/api-rate-limit'

import {
  findOwnedAgreement,
  insertAgreement,
  isTerminal,
  listOwnedAgreements,
  markTerminal,
  syncFromSignatureRequest,
  toAgreement,
} from '../lib/agreements.js'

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

const signerSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.email().max(320),
  role: z.string().trim().min(1).max(100).optional(),
})

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  message: z.string().trim().max(2000).optional(),
  signers: z.array(signerSchema).min(1).max(10),
  // A publicly reachable https URL the PROVIDER downloads (our server never
  // fetches it). For a fixed contract, drop this field and build the document
  // server-side instead: `{ templateId: process.env.ESIGN_TEMPLATE_ID, prefill }`
  // or a generated PDF `Buffer` — never let the client pick a template id.
  documentUrl: z.url({ protocol: /^https$/ }).max(2048),
})

const notFound = (res: Response): void => {
  res
    .status(404)
    .json({ error: t('esign.notFound', undefined, { defaultValue: 'Agreement not found' }) })
}

const router = Router()
router.use(requireAuth)

router.get('/', async (_req, res) => {
  const ownerId = res.locals.session.userId as string
  const rows = await listOwnedAgreements(ownerId)
  res.json({ agreements: rows.map(toAgreement) })
})

router.post('/', async (req, res) => {
  const ownerId = res.locals.session.userId as string

  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('esign.invalidRequest', undefined, {
        defaultValue:
          'Add a title, at least one signer with a valid email, and an https document URL.',
      }),
    })
    return
  }

  // Every send is a BILLABLE request that emails real people. Throttle per user
  // before calling the provider (needs a rate-limit bond — see the README).
  const limit = await consume(`esign-send:${ownerId}`, 1, { windowMs: 60 * 60 * 1000, max: 20 })
  if (!limit.allowed) {
    res.status(429).json({
      error: t('esign.rateLimited', undefined, {
        defaultValue: 'Too many signature requests. Try again later.',
      }),
      retryAfter: limit.retryAfter,
    })
    return
  }

  const { title, message, signers, documentUrl } = parsed.data

  let request: SignatureRequest
  try {
    request = await createSignatureRequest({
      title,
      message,
      signers,
      document: { url: documentUrl },
    })
  } catch (error) {
    logger.error('esign: createSignatureRequest failed', error)
    res.status(502).json({
      error: t('esign.sendFailed', undefined, {
        defaultValue:
          'The signature service rejected the request. Check the document URL and try again.',
      }),
    })
    return
  }

  try {
    const row = await insertAgreement({
      ownerId,
      title,
      request,
      fallbackSigners: signers.map((s) => ({ ...s, status: 'pending' as const })),
    })
    res.status(201).json({ agreement: toAgreement(row) })
  } catch (error) {
    // The vendor request exists but we could not record it: cancel it so no
    // signer is asked to sign a document the app has no record of.
    logger.error('esign: storing the agreement failed — cancelling the request', error)
    await cancelSignatureRequest(request.id).catch((cancelError: unknown) => {
      logger.error('esign: cancelling the orphaned request failed', cancelError)
    })
    res.status(500).json({
      error: t('esign.saveFailed', undefined, {
        defaultValue: 'The agreement could not be saved. Nothing was sent.',
      }),
    })
  }
})

router.get('/:id', async (req, res) => {
  const row = await findOwnedAgreement(req.params.id, res.locals.session.userId as string)
  if (!row) return notFound(res)
  res.json({ agreement: toAgreement(row) })
})

router.post('/:id/refresh', async (req, res) => {
  const row = await findOwnedAgreement(req.params.id, res.locals.session.userId as string)
  if (!row) return notFound(res)
  // Nothing new can happen after a terminal status — skip the vendor call.
  if (isTerminal(row.status)) {
    res.json({ agreement: toAgreement(row) })
    return
  }
  try {
    const request = await getSignatureRequest(row.signature_request_id)
    const updated = await syncFromSignatureRequest(row, request)
    res.json({ agreement: toAgreement(updated) })
  } catch (error) {
    logger.error('esign: getSignatureRequest failed', error)
    res.status(502).json({
      error: t('esign.refreshFailed', undefined, {
        defaultValue: 'Could not reach the signature service. Try again shortly.',
      }),
    })
  }
})

router.post('/:id/cancel', async (req, res) => {
  const row = await findOwnedAgreement(req.params.id, res.locals.session.userId as string)
  if (!row) return notFound(res)
  if (row.status !== 'awaiting_signatures') {
    res.status(409).json({
      error: t('esign.notCancellable', undefined, {
        defaultValue: 'Only a request that is still awaiting signatures can be cancelled.',
      }),
    })
    return
  }
  try {
    await cancelSignatureRequest(row.signature_request_id)
  } catch (error) {
    logger.error('esign: cancelSignatureRequest failed', error)
    res.status(502).json({
      error: t('esign.cancelFailed', undefined, {
        defaultValue: 'The signature service could not cancel this request.',
      }),
    })
    return
  }
  const updated = await markTerminal(row, 'cancelled')
  res.json({ agreement: toAgreement(updated) })
})

router.get('/:id/document.pdf', async (req, res) => {
  const row = await findOwnedAgreement(req.params.id, res.locals.session.userId as string)
  if (!row) return notFound(res)
  // The provider only has a signed document once EVERY signer has signed.
  if (row.status !== 'signed') {
    res.status(409).json({
      error: t('esign.notSignedYet', undefined, {
        defaultValue: 'The signed document is available once every signer has signed.',
      }),
    })
    return
  }
  let pdf: Buffer
  try {
    pdf = await getSignedDocument(row.signature_request_id)
  } catch (error) {
    logger.error('esign: getSignedDocument failed', error)
    res.status(502).json({
      error: t('esign.downloadFailed', undefined, {
        defaultValue: 'Could not download the signed document. Try again shortly.',
      }),
    })
    return
  }
  // The title is user input: keep the download name to safe characters.
  const filename = `${row.title.replace(/[^\w.-]+/g, '-').slice(0, 80) || 'agreement'}-signed.pdf`
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.setHeader('Cache-Control', 'private, no-store')
  res.send(pdf)
})

export default router
