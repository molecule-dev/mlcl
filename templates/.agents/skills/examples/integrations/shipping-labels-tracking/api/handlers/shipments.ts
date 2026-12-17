/**
 * Shipping — live rates, label purchase, label download and package tracking.
 *
 * Mount at `/api/shipments`:
 *
 *   GET  /                 the caller's shipments (newest first)
 *   POST /quote            create a shipment → { shipment, rates } cheapest first
 *   POST /:id/purchase     buy the label for one QUOTED rate { rateId }
 *   GET  /:id/label        the stored label file (PNG / PDF / ZPL)
 *   GET  /:id/tracking     current status + event history (?refresh=1 forces a re-check)
 *   POST /:id/void         refund a label that has not shipped yet
 *
 * Every carrier call goes through the bonded `@molecule/api-shipping` provider
 * (EasyPost here); swap to `@molecule/api-shipping-shippo` with a bond change.
 * Use the provider's TEST API key while developing — test labels are free, and
 * production label purchases are real charges.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { getLogger } from '@molecule/api-bond'
import { create, updateById, updateMany } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import {
  createLabel,
  createShipment,
  type ShipmentQuote,
  type ShippingLabel,
  trackPackage,
  voidLabel,
} from '@molecule/api-shipping'

import { shipFromAddress } from '../lib/ship-from.js'
import {
  findOwnedShipment,
  listOwnedShipments,
  QUOTE_TTL_MS,
  rateForClient,
  serializeParcel,
  SHIPMENTS_TABLE,
  type ShipmentRow,
  shipmentForClient,
  sortByPrice,
  storedRates,
  storedTrackingEvents,
  storeLabelCopy,
} from '../lib/shipments.js'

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

/** Carrier tracking data changes slowly; re-ask the carrier at most this often. */
const TRACKING_TTL_MS = 5 * 60 * 1000

const addressSchema = z.object({
  name: z.string().trim().min(1).max(100),
  company: z.string().trim().max(100).optional(),
  street1: z.string().trim().min(1).max(200),
  street2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().max(50).optional(),
  postalCode: z.string().trim().min(1).max(20),
  country: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/)
    .transform((c) => c.toUpperCase()), // ISO 3166-1 alpha-2
  phone: z.string().trim().max(30).optional(),
  email: z.email().max(320).optional(),
})

// Units are REQUIRED here: a "10" without a unit silently prices as inches/pounds.
const parcelSchema = z.object({
  length: z.number().positive().max(300),
  width: z.number().positive().max(300),
  height: z.number().positive().max(300),
  distanceUnit: z.enum(['in', 'cm']),
  weight: z.number().positive().max(2000),
  massUnit: z.enum(['lb', 'oz', 'kg', 'g']),
})

const quoteSchema = z.object({ to: addressSchema, parcel: parcelSchema })
const purchaseSchema = z.object({ rateId: z.string().min(1).max(200) })

const notFound = (res: Response): void => {
  res
    .status(404)
    .json({ error: t('shipping.notFound', undefined, { defaultValue: 'Shipment not found' }) })
}

const router = Router()
router.use(requireAuth)

router.get('/', async (_req, res) => {
  const rows = await listOwnedShipments(res.locals.session.userId as string)
  res.json({ shipments: rows.map(shipmentForClient) })
})

router.post('/quote', async (req, res) => {
  const ownerId = res.locals.session.userId as string
  const parsed = quoteSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('shipping.invalidQuote', undefined, {
        defaultValue: 'Check the address and the parcel size, weight and units.',
      }),
    })
    return
  }
  const { to, parcel } = parsed.data

  let quote: ShipmentQuote
  try {
    quote = await createShipment({ from: shipFromAddress(), to, parcels: [parcel] })
  } catch (error) {
    logger.error('shipping: createShipment failed', error)
    res.status(502).json({
      error: t('shipping.quoteFailed', undefined, {
        defaultValue: 'Could not get rates for that address. Check it and try again.',
      }),
    })
    return
  }
  if (quote.rates.length === 0) {
    res.status(422).json({
      error: t('shipping.noRates', undefined, {
        defaultValue: 'No carrier can ship to that address with this parcel.',
      }),
    })
    return
  }

  const rates = sortByPrice(quote.rates)
  const now = new Date().toISOString()
  const result = await create<ShipmentRow>(SHIPMENTS_TABLE, {
    owner_id: ownerId,
    status: 'quoted',
    provider_shipment_id: quote.shipmentId,
    to_address: JSON.stringify(to),
    parcel: serializeParcel(parcel),
    // The rates EXACTLY as quoted — the purchase step must hand one back intact.
    rates: JSON.stringify(rates),
    quoted_at: now,
    created_at: now,
    updated_at: now,
  })
  if (!result.data) throw new Error('Shipment insert returned no row.')
  res.status(201).json({
    shipment: shipmentForClient(result.data),
    rates: rates.map(rateForClient),
  })
})

router.post('/:id/purchase', async (req, res) => {
  const ownerId = res.locals.session.userId as string
  const parsed = purchaseSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('shipping.pickRate', undefined, { defaultValue: 'Pick one of the quoted rates.' }),
    })
    return
  }
  const row = await findOwnedShipment(req.params.id, ownerId)
  if (!row) return notFound(res)
  if (row.status !== 'quoted') {
    res.status(409).json({
      error: t('shipping.alreadyPurchased', undefined, {
        defaultValue: 'A label was already bought for this shipment.',
      }),
    })
    return
  }
  if (Date.now() - Date.parse(row.quoted_at) > QUOTE_TTL_MS) {
    res.status(409).json({
      error: t('shipping.quoteExpired', undefined, {
        defaultValue: 'These rates have expired. Get new rates and try again.',
      }),
      code: 'quote_expired',
    })
    return
  }
  // Only a rate WE quoted — never one rebuilt from client-sent carrier/price.
  const rate = storedRates(row).find((r) => r.rateId === parsed.data.rateId)
  if (!rate) {
    res.status(400).json({
      error: t('shipping.pickRate', undefined, { defaultValue: 'Pick one of the quoted rates.' }),
    })
    return
  }

  // Claim the row before paying: of two concurrent clicks only one flips
  // quoted → purchasing, so the label is bought exactly once.
  const claim = await updateMany(
    SHIPMENTS_TABLE,
    [
      { field: 'id', operator: '=', value: row.id },
      { field: 'status', operator: '=', value: 'quoted' },
    ],
    { status: 'purchasing', updated_at: new Date().toISOString() },
  )
  if (claim.affected !== 1) {
    res.status(409).json({
      error: t('shipping.alreadyPurchased', undefined, {
        defaultValue: 'A label was already bought for this shipment.',
      }),
    })
    return
  }

  let label: ShippingLabel
  try {
    label = await createLabel(row.provider_shipment_id, rate)
  } catch (error) {
    logger.error('shipping: createLabel failed', error)
    await updateById(SHIPMENTS_TABLE, row.id, {
      status: 'quoted',
      updated_at: new Date().toISOString(),
    })
    res.status(502).json({
      error: t('shipping.purchaseFailed', undefined, {
        defaultValue: 'The carrier did not sell the label. Get new rates and try again.',
      }),
    })
    return
  }

  const patch = {
    status: 'purchased' as const,
    label_id: label.id,
    carrier: label.carrier,
    service: label.service,
    tracking_number: label.trackingNumber,
    label_cost: label.amount?.amount ?? rate.amount.amount,
    label_currency: label.amount?.currency ?? rate.amount.currency,
    label_url: label.labelUrl,
    updated_at: new Date().toISOString(),
  }
  await updateById(SHIPMENTS_TABLE, row.id, patch)
  const purchased: ShipmentRow = { ...row, ...patch }

  // Copy the label now, while its URL is fresh. A failure here is retried by
  // GET /:id/label, so it must not fail the purchase that already succeeded.
  await storeLabelCopy(purchased).catch((error: unknown) => {
    logger.warn('shipping: storing the label copy failed; will retry on download', error)
  })

  res.json({ shipment: shipmentForClient(purchased) })
})

router.get('/:id/label', async (req, res) => {
  let row = await findOwnedShipment(req.params.id, res.locals.session.userId as string)
  if (!row) return notFound(res)
  if (row.status !== 'purchased') {
    res.status(409).json({
      error: t('shipping.noLabel', undefined, { defaultValue: 'This shipment has no label.' }),
    })
    return
  }
  if (!row.label_data) {
    try {
      row = await storeLabelCopy(row)
    } catch (error) {
      logger.error('shipping: label download failed', error)
      res.status(502).json({
        error: t('shipping.labelUnavailable', undefined, {
          defaultValue: 'The label file is not available yet. Try again in a minute.',
        }),
      })
      return
    }
  }
  const contentType = row.label_content_type ?? 'application/octet-stream'
  const extension =
    contentType === 'application/pdf' ? 'pdf' : contentType === 'image/png' ? 'png' : 'zpl'
  res.setHeader('Content-Type', contentType)
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="label-${(row.tracking_number ?? row.id).replace(/[^\w-]/g, '')}.${extension}"`,
  )
  res.setHeader('Cache-Control', 'private, no-store')
  res.send(Buffer.from(row.label_data ?? '', 'base64'))
})

router.get('/:id/tracking', async (req, res) => {
  const row = await findOwnedShipment(req.params.id, res.locals.session.userId as string)
  if (!row) return notFound(res)
  if (!row.carrier || !row.tracking_number) {
    res.status(409).json({
      error: t('shipping.notShipped', undefined, {
        defaultValue: 'Buy a label first — tracking starts with the label.',
      }),
    })
    return
  }

  const fresh = row.tracked_at && Date.now() - Date.parse(row.tracked_at) < TRACKING_TTL_MS
  if (fresh && req.query.refresh !== '1') {
    res.json({
      tracking: {
        status: row.tracking_status ?? 'unknown',
        events: storedTrackingEvents(row),
        estimatedDelivery: row.tracking_eta,
        trackedAt: row.tracked_at,
      },
    })
    return
  }

  try {
    const status = await trackPackage(row.carrier, row.tracking_number)
    // Oldest → newest, as the core contract promises; sort defensively anyway.
    const events = [...status.events].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
    const estimatedDelivery = status.estimatedDelivery?.latest?.toISOString() ?? null
    const trackedAt = new Date().toISOString()
    await updateById(SHIPMENTS_TABLE, row.id, {
      tracking_status: status.status,
      tracking_events: JSON.stringify(events),
      tracking_eta: estimatedDelivery,
      tracked_at: trackedAt,
      updated_at: trackedAt,
    })
    res.json({ tracking: { status: status.status, events, estimatedDelivery, trackedAt } })
  } catch (error) {
    logger.error('shipping: trackPackage failed', error)
    res.status(502).json({
      error: t('shipping.trackingFailed', undefined, {
        defaultValue: 'The carrier did not return tracking information. Try again later.',
      }),
    })
  }
})

router.post('/:id/void', async (req, res) => {
  const row = await findOwnedShipment(req.params.id, res.locals.session.userId as string)
  if (!row) return notFound(res)
  const unshipped = !row.tracking_status || ['unknown', 'pre_transit'].includes(row.tracking_status)
  if (row.status !== 'purchased' || !row.label_id || !unshipped) {
    res.status(409).json({
      error: t('shipping.notVoidable', undefined, {
        defaultValue: 'Only a label that has not shipped yet can be voided.',
      }),
    })
    return
  }
  try {
    await voidLabel(row.label_id)
  } catch (error) {
    logger.error('shipping: voidLabel failed', error)
    res.status(502).json({
      error: t('shipping.voidFailed', undefined, {
        defaultValue: 'The carrier refused to void this label.',
      }),
    })
    return
  }
  const patch = { status: 'voided' as const, updated_at: new Date().toISOString() }
  await updateById(SHIPMENTS_TABLE, row.id, patch)
  res.json({ shipment: shipmentForClient({ ...row, ...patch }) })
})

export default router
