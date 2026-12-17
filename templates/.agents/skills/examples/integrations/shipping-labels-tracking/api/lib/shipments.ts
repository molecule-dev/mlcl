/**
 * The app's own `shipments` table and the helpers the handlers share.
 *
 * Quote → purchase is TWO requests, so the row keeps everything the purchase
 * needs from the quote: the provider's shipment id and the rate objects EXACTLY as
 * `createShipment()` returned them (each carries the `rateId` the provider buys
 * with — a rate rebuilt from carrier/service/price is rejected).
 *
 * After purchase the row also keeps a COPY of the label file. The provider's
 * `labelUrl` is an expiring vendor link: the client always downloads the label
 * through `GET /shipments/:id/label`, never from that URL.
 */
import { findMany, findOne, updateById } from '@molecule/api-database'
import type {
  Parcel,
  ShippingAddress,
  ShippingRate,
  TrackingEvent,
  TrackingStatusCode,
} from '@molecule/api-shipping'

export const SHIPMENTS_TABLE = 'shipments'

export type ShipmentStatus = 'quoted' | 'purchasing' | 'purchased' | 'voided'

export interface ShipmentRow {
  id: string
  owner_id: string
  status: ShipmentStatus
  provider_shipment_id: string
  to_address: string // JSON ShippingAddress
  parcel: string // JSON Parcel
  rates: string // JSON ShippingRate[] as quoted
  quoted_at: string
  label_id: string | null
  carrier: string | null
  service: string | null
  tracking_number: string | null
  label_cost: string | null
  label_currency: string | null
  label_url: string | null
  label_content_type: string | null
  label_data: string | null // base64
  tracking_status: TrackingStatusCode | null
  tracking_events: string | null // JSON TrackingEvent[]
  tracking_eta: string | null
  tracked_at: string | null
  created_at: string
  updated_at: string
}

/** Rate quotes go stale; this app re-quotes anything older than 20 minutes. */
export const QUOTE_TTL_MS = 20 * 60 * 1000

export async function findOwnedShipment(id: string, ownerId: string): Promise<ShipmentRow | null> {
  return findOne<ShipmentRow>(SHIPMENTS_TABLE, [
    { field: 'id', operator: '=', value: id },
    { field: 'owner_id', operator: '=', value: ownerId },
  ])
}

export async function listOwnedShipments(ownerId: string): Promise<ShipmentRow[]> {
  return findMany<ShipmentRow>(SHIPMENTS_TABLE, {
    where: [{ field: 'owner_id', operator: '=', value: ownerId }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 50,
  })
}

const toDate = (value: unknown): Date | undefined => {
  if (typeof value !== 'string' && !(value instanceof Date)) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

/**
 * Reads the stored quote back into `ShippingRate` objects. JSON turned the
 * delivery-estimate `Date`s into strings; everything else — above all `rateId` —
 * comes back untouched.
 */
export function storedRates(row: ShipmentRow): ShippingRate[] {
  let value: unknown
  try {
    value = JSON.parse(row.rates)
  } catch (_error) {
    return []
  }
  if (!Array.isArray(value)) return []
  const rates: ShippingRate[] = []
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue
    const r = entry as Record<string, unknown>
    const amount = r.amount as Record<string, unknown> | undefined
    if (typeof r.carrier !== 'string' || typeof r.service !== 'string') continue
    if (typeof amount?.amount !== 'string' || typeof amount.currency !== 'string') continue
    const rate: ShippingRate = {
      carrier: r.carrier,
      service: r.service,
      amount: { amount: amount.amount, currency: amount.currency },
    }
    if (typeof r.rateId === 'string') rate.rateId = r.rateId
    const estimate = r.deliveryEstimate as Record<string, unknown> | undefined
    if (estimate) {
      rate.deliveryEstimate = {
        earliest: toDate(estimate.earliest),
        latest: toDate(estimate.latest),
        businessDays: typeof estimate.businessDays === 'number' ? estimate.businessDays : undefined,
      }
    }
    rates.push(rate)
  }
  return rates
}

/**
 * A decimal money string in minor units, as an exact integer — `MonetaryAmount.amount`
 * is a STRING precisely so nobody does float math on it.
 */
function toMinorUnits(amount: string): bigint {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(amount.trim())
  if (!match) return 0n
  const [, sign, whole, fraction = ''] = match
  const minor = BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0').slice(0, 3))
  return sign === '-' ? -minor : minor
}

/** Cheapest first (grouped by currency), compared exactly. */
export function sortByPrice(rates: ShippingRate[]): ShippingRate[] {
  return [...rates].sort((a, b) => {
    if (a.amount.currency !== b.amount.currency)
      return a.amount.currency < b.amount.currency ? -1 : 1
    const diff = toMinorUnits(a.amount.amount) - toMinorUnits(b.amount.amount)
    return diff < 0n ? -1 : diff > 0n ? 1 : 0
  })
}

/** What the client sees of a rate: no provider internals beyond the `rateId` handle. */
export function rateForClient(rate: ShippingRate) {
  return {
    rateId: rate.rateId ?? null,
    carrier: rate.carrier,
    service: rate.service,
    amount: rate.amount,
    businessDays: rate.deliveryEstimate?.businessDays ?? null,
    estimatedDelivery: rate.deliveryEstimate?.latest?.toISOString() ?? null,
  }
}

export function shipmentForClient(row: ShipmentRow) {
  let to: Partial<ShippingAddress> = {}
  try {
    to = JSON.parse(row.to_address) as Partial<ShippingAddress>
  } catch (_error) {
    to = {}
  }
  return {
    id: row.id,
    status: row.status,
    to: { name: to.name ?? null, city: to.city ?? null, country: to.country ?? null },
    carrier: row.carrier,
    service: row.service,
    trackingNumber: row.tracking_number,
    labelCost: row.label_cost
      ? { amount: row.label_cost, currency: row.label_currency ?? '' }
      : null,
    trackingStatus: row.tracking_status,
    createdAt: row.created_at,
  }
}

export function serializeParcel(parcel: Parcel): string {
  return JSON.stringify(parcel)
}

const LABEL_TYPES = new Set(['image/png', 'application/pdf', 'application/zpl', 'text/plain'])
const MAX_LABEL_BYTES = 5 * 1024 * 1024

/**
 * Downloads the label file from the provider's (expiring) URL and stores a copy on
 * the row. Run right after purchase; `GET /shipments/:id/label` retries it if
 * that first attempt failed.
 */
export async function storeLabelCopy(row: ShipmentRow): Promise<ShipmentRow> {
  if (!row.label_url) throw new Error('This shipment has no label URL.')
  const url = new URL(row.label_url)
  if (url.protocol !== 'https:') throw new Error('Refusing a non-https label URL.')
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`Label download failed (${res.status}).`)
  const contentType = (res.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase()
  if (!LABEL_TYPES.has(contentType)) throw new Error(`Unexpected label type ${contentType}.`)
  const bytes = Buffer.from(await res.arrayBuffer())
  if (bytes.byteLength > MAX_LABEL_BYTES) throw new Error('Label file is too large.')
  const patch = {
    label_content_type: contentType,
    label_data: bytes.toString('base64'),
    updated_at: new Date().toISOString(),
  }
  await updateById(SHIPMENTS_TABLE, row.id, patch)
  return { ...row, ...patch }
}

export function storedTrackingEvents(row: ShipmentRow): TrackingEvent[] {
  if (!row.tracking_events) return []
  try {
    const value: unknown = JSON.parse(row.tracking_events)
    if (!Array.isArray(value)) return []
    return value.flatMap((entry): TrackingEvent[] => {
      const e = entry as Record<string, unknown>
      const timestamp = toDate(e.timestamp)
      if (!timestamp || typeof e.status !== 'string' || typeof e.description !== 'string') return []
      return [
        {
          timestamp,
          status: e.status as TrackingStatusCode,
          description: e.description,
          location: typeof e.location === 'string' ? e.location : undefined,
        },
      ]
    })
  } catch (_error) {
    return []
  }
}
