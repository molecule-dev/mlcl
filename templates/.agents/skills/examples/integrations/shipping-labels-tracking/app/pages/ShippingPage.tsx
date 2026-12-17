import { type FormEvent, useCallback, useEffect, useState } from 'react'

import { HttpError } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { TrackingTimeline, type TrackingStatusCode } from '../components/TrackingTimeline.js'

const cm = getClassMap()

type Money = { amount: string; currency: string }
type Rate = {
  rateId: string | null
  carrier: string
  service: string
  amount: Money
  businessDays: number | null
  estimatedDelivery: string | null
}
type Shipment = {
  id: string
  status: 'quoted' | 'purchasing' | 'purchased' | 'voided'
  to: { name: string | null; city: string | null; country: string | null }
  carrier: string | null
  service: string | null
  trackingNumber: string | null
  labelCost: Money | null
  trackingStatus: TrackingStatusCode | null
  createdAt: string
}

const isShipment = (v: unknown): v is Shipment =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Shipment).id === 'string' &&
  typeof (v as Shipment).status === 'string'

const isRate = (v: unknown): v is Rate =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Rate).carrier === 'string' &&
  typeof (v as Rate).amount?.amount === 'string'

function errorBody(error: unknown): { message: string | null; code: string | null } {
  if (!(error instanceof HttpError)) return { message: null, code: null }
  const data = error.response?.data as { error?: unknown; code?: unknown } | undefined
  return {
    message: typeof data?.error === 'string' ? data.error : null,
    code: typeof data?.code === 'string' ? data.code : null,
  }
}

/** Display-only formatting; the amount stays a decimal STRING everywhere else. */
function formatMoney(money: Money): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: money.currency }).format(
      Number(money.amount),
    )
  } catch (_error) {
    return `${money.amount} ${money.currency}`
  }
}

const emptyAddress = {
  name: '',
  street1: '',
  street2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'US',
  phone: '',
}
type AddressDraft = typeof emptyAddress
const ADDRESS_FIELDS = [
  'name',
  'street1',
  'street2',
  'city',
  'state',
  'postalCode',
  'country',
  'phone',
] as const
const REQUIRED: ReadonlySet<keyof AddressDraft> = new Set([
  'name',
  'street1',
  'city',
  'postalCode',
  'country',
])

/**
 * Ship a parcel: enter the destination and the parcel, compare live rates from
 * every carrier the provider supports, buy the label for the chosen rate,
 * download the label, and follow tracking. The ship-from address is the server's
 * (env), never a client field.
 */
export function ShippingPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [address, setAddress] = useState<AddressDraft>(emptyAddress)
  const [parcel, setParcel] = useState({ length: '10', width: '8', height: '4', weight: '2' })
  const [distanceUnit, setDistanceUnit] = useState<'in' | 'cm'>('in')
  const [massUnit, setMassUnit] = useState<'lb' | 'oz' | 'kg' | 'g'>('lb')
  const [quote, setQuote] = useState<{ shipmentId: string; rates: Rate[] } | null>(null)
  const [chosenRateId, setChosenRateId] = useState<string | null>(null)
  const [shipments, setShipments] = useState<Shipment[]>([])
  const [trackingId, setTrackingId] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const addressLabel = (field: (typeof ADDRESS_FIELDS)[number]): string =>
    ({
      name: t('shipping.address.name', undefined, { defaultValue: 'Recipient name' }),
      street1: t('shipping.address.street1', undefined, { defaultValue: 'Street address' }),
      street2: t('shipping.address.street2', undefined, {
        defaultValue: 'Apartment, suite (optional)',
      }),
      city: t('shipping.address.city', undefined, { defaultValue: 'City' }),
      state: t('shipping.address.state', undefined, { defaultValue: 'State / region' }),
      postalCode: t('shipping.address.postalCode', undefined, { defaultValue: 'Postal code' }),
      country: t('shipping.address.country', undefined, {
        defaultValue: 'Country (2-letter code)',
      }),
      phone: t('shipping.address.phone', undefined, { defaultValue: 'Phone (optional)' }),
    })[field]

  const loadShipments = useCallback(async () => {
    try {
      const res = await http.get<{ shipments?: unknown }>('/api/shipments')
      setShipments(Array.isArray(res.data.shipments) ? res.data.shipments.filter(isShipment) : [])
    } catch (_error) {
      setMessage({
        tone: 'error',
        text: t('shipping.list.loadFailed', undefined, {
          defaultValue: 'Could not load your shipments.',
        }),
      })
    }
  }, [http, t])

  useEffect(() => {
    void loadShipments()
  }, [loadShipments])

  async function getRates(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setBusy('quote')
    setMessage(null)
    setQuote(null)
    setChosenRateId(null)
    const optional = (value: string): string | undefined => value.trim() || undefined
    try {
      const res = await http.post<{ shipment?: unknown; rates?: unknown }>('/api/shipments/quote', {
        to: {
          name: address.name.trim(),
          street1: address.street1.trim(),
          street2: optional(address.street2),
          city: address.city.trim(),
          state: optional(address.state),
          postalCode: address.postalCode.trim(),
          country: address.country.trim(),
          phone: optional(address.phone),
        },
        parcel: {
          length: Number(parcel.length),
          width: Number(parcel.width),
          height: Number(parcel.height),
          weight: Number(parcel.weight),
          distanceUnit,
          massUnit,
        },
      })
      const rates = Array.isArray(res.data.rates) ? res.data.rates.filter(isRate) : []
      if (!isShipment(res.data.shipment) || rates.length === 0)
        throw new Error('unexpected quote body')
      setQuote({ shipmentId: res.data.shipment.id, rates })
      setChosenRateId(rates[0]?.rateId ?? null)
    } catch (error) {
      setMessage({
        tone: 'error',
        text:
          errorBody(error).message ??
          t('shipping.quote.failed', undefined, { defaultValue: 'Could not get rates.' }),
      })
    } finally {
      setBusy(null)
    }
  }

  async function buyLabel(): Promise<void> {
    if (!quote || !chosenRateId || busy) return
    setBusy('purchase')
    setMessage(null)
    try {
      await http.post(`/api/shipments/${quote.shipmentId}/purchase`, { rateId: chosenRateId })
      setQuote(null)
      setMessage({
        tone: 'success',
        text: t('shipping.quote.purchased', undefined, {
          defaultValue: 'Label bought. Download it below.',
        }),
      })
      await loadShipments()
    } catch (error) {
      const body = errorBody(error)
      if (body.code === 'quote_expired') setQuote(null)
      setMessage({
        tone: 'error',
        text:
          body.message ??
          t('shipping.quote.purchaseFailed', undefined, {
            defaultValue: 'Could not buy the label.',
          }),
      })
    } finally {
      setBusy(null)
    }
  }

  async function downloadLabel(shipment: Shipment): Promise<void> {
    setBusy(shipment.id)
    setMessage(null)
    try {
      const res = await http.get(`/api/shipments/${shipment.id}/label`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `label-${shipment.trackingNumber ?? shipment.id}`
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setMessage({
        tone: 'error',
        text:
          errorBody(error).message ??
          t('shipping.list.labelFailed', undefined, {
            defaultValue: 'Could not download the label.',
          }),
      })
    } finally {
      setBusy(null)
    }
  }

  async function voidShipment(shipment: Shipment): Promise<void> {
    setBusy(shipment.id)
    setMessage(null)
    try {
      await http.post(`/api/shipments/${shipment.id}/void`)
      await loadShipments()
    } catch (error) {
      setMessage({
        tone: 'error',
        text:
          errorBody(error).message ??
          t('shipping.list.voidFailed', undefined, { defaultValue: 'Could not void the label.' }),
      })
    } finally {
      setBusy(null)
    }
  }

  const statusLabel = (status: Shipment['status']): string =>
    ({
      quoted: t('shipping.status.quoted', undefined, { defaultValue: 'Quoted' }),
      purchasing: t('shipping.status.purchasing', undefined, { defaultValue: 'Buying label…' }),
      purchased: t('shipping.status.purchased', undefined, { defaultValue: 'Label bought' }),
      voided: t('shipping.status.voided', undefined, { defaultValue: 'Voided' }),
    })[status]

  return (
    <div className={cm.cn(cm.page, cm.maxW('4xl'), cm.mxAuto, cm.sp('p', 6), cm.stack(6))}>
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('shipping.page.title', undefined, { defaultValue: 'Shipping' })}
        </h1>
        <p className={cm.pageHeaderDescription}>
          {t('shipping.page.description', undefined, {
            defaultValue: 'Compare carrier rates, buy a label and track the parcel.',
          })}
        </p>
      </header>

      {message ? (
        <div
          className={cm.alert({ variant: message.tone })}
          role={message.tone === 'error' ? 'alert' : 'status'}
        >
          {message.text}
        </div>
      ) : null}

      <form className={cm.cn(cm.card(), cm.sp('p', 6), cm.stack(4))} onSubmit={getRates}>
        <h2 className={cm.cardTitle}>
          {t('shipping.quote.heading', undefined, { defaultValue: 'Where is it going?' })}
        </h2>
        <div className={cm.grid({ cols: 2, gap: 'md', responsive: true })}>
          {ADDRESS_FIELDS.map((field) => (
            <div key={field} className={cm.formField}>
              <label
                className={cm.label({ required: REQUIRED.has(field) })}
                htmlFor={`ship-to-${field}`}
              >
                {addressLabel(field)}
              </label>
              <input
                id={`ship-to-${field}`}
                className={cm.input()}
                value={address[field]}
                maxLength={field === 'country' ? 2 : 200}
                required={REQUIRED.has(field)}
                onChange={(e) => setAddress((current) => ({ ...current, [field]: e.target.value }))}
              />
            </div>
          ))}
        </div>

        <h2 className={cm.cardTitle}>
          {t('shipping.quote.parcel', undefined, { defaultValue: 'Parcel' })}
        </h2>
        <div className={cm.grid({ cols: 4, gap: 'md', responsive: true })}>
          {(['length', 'width', 'height'] as const).map((dim) => (
            <div key={dim} className={cm.formField}>
              <label className={cm.label({ required: true })} htmlFor={`parcel-${dim}`}>
                {
                  {
                    length: t('shipping.parcel.length', undefined, { defaultValue: 'Length' }),
                    width: t('shipping.parcel.width', undefined, { defaultValue: 'Width' }),
                    height: t('shipping.parcel.height', undefined, { defaultValue: 'Height' }),
                  }[dim]
                }
              </label>
              <input
                id={`parcel-${dim}`}
                type="number"
                min="0.1"
                step="0.1"
                className={cm.input()}
                value={parcel[dim]}
                required
                onChange={(e) => setParcel((current) => ({ ...current, [dim]: e.target.value }))}
              />
            </div>
          ))}
          <div className={cm.formField}>
            <label className={cm.label()} htmlFor="parcel-distance-unit">
              {t('shipping.parcel.distanceUnit', undefined, { defaultValue: 'Size unit' })}
            </label>
            <select
              id="parcel-distance-unit"
              className={cm.select()}
              value={distanceUnit}
              onChange={(e) => setDistanceUnit(e.target.value === 'cm' ? 'cm' : 'in')}
            >
              <option value="in">
                {t('shipping.units.in', undefined, { defaultValue: 'inches' })}
              </option>
              <option value="cm">
                {t('shipping.units.cm', undefined, { defaultValue: 'centimeters' })}
              </option>
            </select>
          </div>
          <div className={cm.formField}>
            <label className={cm.label({ required: true })} htmlFor="parcel-weight">
              {t('shipping.parcel.weight', undefined, { defaultValue: 'Weight' })}
            </label>
            <input
              id="parcel-weight"
              type="number"
              min="0.01"
              step="0.01"
              className={cm.input()}
              value={parcel.weight}
              required
              onChange={(e) => setParcel((current) => ({ ...current, weight: e.target.value }))}
            />
          </div>
          <div className={cm.formField}>
            <label className={cm.label()} htmlFor="parcel-mass-unit">
              {t('shipping.parcel.massUnit', undefined, { defaultValue: 'Weight unit' })}
            </label>
            <select
              id="parcel-mass-unit"
              className={cm.select()}
              value={massUnit}
              onChange={(e) => {
                const unit = e.target.value
                setMassUnit(unit === 'oz' || unit === 'kg' || unit === 'g' ? unit : 'lb')
              }}
            >
              <option value="lb">
                {t('shipping.units.lb', undefined, { defaultValue: 'pounds' })}
              </option>
              <option value="oz">
                {t('shipping.units.oz', undefined, { defaultValue: 'ounces' })}
              </option>
              <option value="kg">
                {t('shipping.units.kg', undefined, { defaultValue: 'kilograms' })}
              </option>
              <option value="g">
                {t('shipping.units.g', undefined, { defaultValue: 'grams' })}
              </option>
            </select>
          </div>
        </div>

        <div className={cm.flex({ direction: 'row', justify: 'end' })}>
          <button
            type="submit"
            className={cm.button({ variant: 'solid' })}
            disabled={busy === 'quote'}
          >
            {busy === 'quote'
              ? t('shipping.quote.loading', undefined, { defaultValue: 'Getting rates…' })
              : t('shipping.quote.submit', undefined, { defaultValue: 'Get rates' })}
          </button>
        </div>
      </form>

      {quote ? (
        <section className={cm.cn(cm.card(), cm.sp('p', 6), cm.stack(4))}>
          <h2 className={cm.cardTitle}>
            {t('shipping.rates.heading', undefined, { defaultValue: 'Choose a rate' })}
          </h2>
          <fieldset className={cm.cn(cm.formFieldset, cm.stack(2))}>
            <legend className={cm.srOnly}>
              {t('shipping.rates.heading', undefined, { defaultValue: 'Choose a rate' })}
            </legend>
            {quote.rates.map((rate) => (
              <label
                key={rate.rateId ?? `${rate.carrier}-${rate.service}`}
                className={cm.controlLabel}
              >
                <input
                  type="radio"
                  name="rate"
                  className={cm.radio()}
                  checked={chosenRateId === rate.rateId}
                  disabled={!rate.rateId}
                  onChange={() => setChosenRateId(rate.rateId)}
                />
                <span className={cm.controlText}>
                  <span className={cm.fontWeight('semibold')}>{formatMoney(rate.amount)}</span>{' '}
                  {rate.carrier.toUpperCase()} {rate.service}
                  {rate.businessDays !== null ? (
                    <span className={cm.textMuted}>
                      {' '}
                      {t(
                        'shipping.rates.days',
                        { count: rate.businessDays },
                        { defaultValue: '{{count}} business days' },
                      )}
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
          </fieldset>
          <div className={cm.flex({ direction: 'row', justify: 'end' })}>
            <button
              type="button"
              className={cm.button({ variant: 'solid' })}
              onClick={() => void buyLabel()}
              disabled={!chosenRateId || busy === 'purchase'}
            >
              {busy === 'purchase'
                ? t('shipping.rates.buying', undefined, { defaultValue: 'Buying…' })
                : t('shipping.rates.buy', undefined, { defaultValue: 'Buy label' })}
            </button>
          </div>
        </section>
      ) : null}

      <section className={cm.stack(3)}>
        <h2 className={cm.sectionHeading}>
          {t('shipping.list.heading', undefined, { defaultValue: 'Your shipments' })}
        </h2>
        {shipments.filter((s) => s.status !== 'quoted').length === 0 ? (
          <p className={cm.textMuted}>
            {t('shipping.list.empty', undefined, { defaultValue: 'No labels bought yet.' })}
          </p>
        ) : (
          <ul className={cm.stack(3)}>
            {shipments
              .filter((s) => s.status !== 'quoted')
              .map((shipment) => (
                <li key={shipment.id} className={cm.cn(cm.card(), cm.sp('p', 4), cm.stack(3))}>
                  <div
                    className={cm.flex({
                      direction: 'row',
                      justify: 'between',
                      align: 'center',
                      gap: 'sm',
                      wrap: 'wrap',
                    })}
                  >
                    <div>
                      <p className={cm.fontWeight('semibold')}>
                        {[shipment.to.name, shipment.to.city, shipment.to.country]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                      <p className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
                        {shipment.carrier?.toUpperCase()} {shipment.service}
                        {shipment.trackingNumber ? ` · ${shipment.trackingNumber}` : ''}
                        {shipment.labelCost ? ` · ${formatMoney(shipment.labelCost)}` : ''}
                      </p>
                    </div>
                    <span
                      className={cm.badge({
                        variant: shipment.status === 'voided' ? 'secondary' : 'success',
                      })}
                    >
                      {statusLabel(shipment.status)}
                    </span>
                  </div>
                  {shipment.status === 'purchased' ? (
                    <div className={cm.flex({ direction: 'row', gap: 'sm', wrap: 'wrap' })}>
                      <button
                        type="button"
                        className={cm.button({ variant: 'outline', size: 'sm' })}
                        onClick={() => void downloadLabel(shipment)}
                        disabled={busy === shipment.id}
                      >
                        {t('shipping.list.downloadLabel', undefined, {
                          defaultValue: 'Download label',
                        })}
                      </button>
                      <button
                        type="button"
                        className={cm.button({ variant: 'outline', size: 'sm' })}
                        aria-expanded={trackingId === shipment.id}
                        onClick={() =>
                          setTrackingId((current) => (current === shipment.id ? null : shipment.id))
                        }
                      >
                        {t('shipping.list.track', undefined, { defaultValue: 'Track' })}
                      </button>
                      {!shipment.trackingStatus ||
                      shipment.trackingStatus === 'pre_transit' ||
                      shipment.trackingStatus === 'unknown' ? (
                        <button
                          type="button"
                          className={cm.button({ variant: 'ghost', size: 'sm', color: 'error' })}
                          onClick={() => void voidShipment(shipment)}
                          disabled={busy === shipment.id}
                        >
                          {t('shipping.list.void', undefined, { defaultValue: 'Void label' })}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {trackingId === shipment.id ? (
                    <TrackingTimeline shipmentId={shipment.id} />
                  ) : null}
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  )
}
