import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import type { HttpClient } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { type ApiBox, type ApiShipment, formatDate, unwrapList, unwrapSingle } from '../lib/api.js'

interface BoxWithShipment extends ApiBox {
  shipment?: ApiShipment | null
}

const statusStyle = (status: string) => {
  const cm = getClassMap()
  switch (status) {
    case 'delivered':
      return cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
    case 'shipped':
    case 'in_transit':
    case 'out_for_delivery':
      return cm.cn(cm.bgColor('info-light'), cm.textColor('info'))
    case 'pending':
    case 'customizing':
    case 'ready':
      return cm.cn(cm.bgColor('warning-light'), cm.textColor('warning'))
    default:
      return cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant'))
  }
}

const statusIcon = (status: string) => {
  switch (status) {
    case 'delivered':
      return 'check_circle'
    case 'shipped':
    case 'in_transit':
    case 'out_for_delivery':
      return 'local_shipping'
    case 'pending':
    case 'customizing':
    case 'ready':
      return 'hourglass_top'
    default:
      return 'inventory_2'
  }
}

export function Shipments() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [upcoming, setUpcoming] = useState<BoxWithShipment | null>(null)
  const [history, setHistory] = useState<BoxWithShipment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let cancelled = false
    let failed = false
    Promise.all([
      http
        .get('/api/boxes/mine/upcoming')
        .then(unwrapSingle<ApiBox>)
        .catch(() => {
          failed = true
          return null
        }),
      http
        .get('/api/boxes/mine/history')
        .then(unwrapList<ApiBox>)
        .catch(() => {
          failed = true
          return []
        }),
    ])
      .then(async ([up, hist]) => {
        if (cancelled) return
        const upWithShip = up
          ? await fetchShipment(http, up).catch(() => ({ ...up, shipment: null }))
          : null
        const histWithShip = await Promise.all(
          hist.map((b) => fetchShipment(http, b).catch(() => ({ ...b, shipment: null }))),
        )
        if (cancelled) return
        setUpcoming(upWithShip)
        setHistory(histWithShip)
        setLoadError(failed)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('py', 8))}
      data-testid="shipments-page"
    >
      <div>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('shipments.eyebrow', {}, { defaultValue: 'Tracking' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t(
            'shipments.heading',
            { appName: APP_NAME },
            { defaultValue: 'Where every {{appName}} has been' },
          )}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'shipments.subtitle',
            {},
            {
              defaultValue:
                'Track the box on its way to you, then revisit every edition you have unboxed before.',
            },
          )}
        </p>
      </div>

      {loading ? (
        <div
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}
          data-testid="shipments-loading"
        >
          {t('shipments.loading', {}, { defaultValue: 'Loading shipments…' })}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          data-testid="shipments-error"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
          )}
        >
          <span className={cm.cn(cm.fontWeight('medium'))}>
            {t(
              'shipments.loadError',
              {},
              {
                defaultValue: 'We could not load your shipments. Check your connection and retry.',
              },
            )}
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={cm.cn(
              cm.sp('px', 4),
              cm.minH({ px: 40 }),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.borderWidth(2),
              cm.borderColor('error'),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error'),
              cm.when({ on: 'hover' }).textColor('surface'),
              cm.transition('colors'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : (
        <>
          <section
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
            data-testid="shipments-active"
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
              )}
            >
              <div>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('shipments.live.eyebrow', {}, { defaultValue: 'Active shipment' })}
                </span>
                <h2
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {upcoming
                    ? upcoming.theme ||
                      t('shipments.live.unnamed', {}, { defaultValue: 'Your next box' })
                    : t('shipments.live.empty', {}, { defaultValue: 'No active shipment yet' })}
                </h2>
              </div>
              <Link
                to="/customize"
                data-testid="shipments-customize"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.borderWidth(2),
                  cm.borderColor('on-surface'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('surface'),
                  cm.transition('all'),
                )}
              >
                {t('shipments.live.cta', {}, { defaultValue: 'Customize next box' })}
              </Link>
            </div>
            {upcoming ? (
              <ShipmentTimelineActive box={upcoming} />
            ) : (
              <p className={cm.textMuted}>
                {t(
                  'shipments.live.bodyEmpty',
                  {},
                  {
                    defaultValue:
                      'Subscribe to a tier and your first edition will appear here with live tracking once it ships.',
                  },
                )}
              </p>
            )}
          </section>

          <section
            className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
            data-testid="shipments-history"
          >
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('shipments.history.heading', {}, { defaultValue: 'Past shipments' })}
            </h2>
            {history.length === 0 ? (
              <p className={cm.textMuted}>
                {t(
                  'shipments.history.empty',
                  {},
                  { defaultValue: 'No past shipments yet — your first delivery will land here.' },
                )}
              </p>
            ) : (
              <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                {history.map((box) => (
                  <li
                    key={box.id}
                    data-testid={`shipments-row-${box.id}`}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                      cm.sp('p', 5),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 30),
                      cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                      cm.transition('colors'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(12),
                        cm.h(12),
                        cm.cornerRadius('2xl'),
                        cm.bgColor('primary-fixed', 30),
                        cm.textColor('primary'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        inventory_2
                      </span>
                    </span>
                    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0))}>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {formatDate(box.shipment?.shipped_at ?? box.created_at)}
                      </span>
                      <h3
                        className={cm.cn(
                          cm.textSize('base'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tight'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {box.theme ||
                          t('shipments.history.unnamed', {}, { defaultValue: 'Edition' })}
                      </h3>
                    </div>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        statusStyle(box.shipment?.status ?? box.status),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                        {statusIcon(box.shipment?.status ?? box.status)}
                      </span>
                      {box.shipment?.status ?? box.status}
                    </span>
                    {box.shipment?.tracking_number && (
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {box.shipment.tracking_number}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function ShipmentTimelineActive({ box }: { box: BoxWithShipment }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const ship = box.shipment
  const steps = [
    {
      id: 'ordered',
      title: t('shipments.step.ordered', {}, { defaultValue: 'Order placed' }),
      description: t(
        'shipments.step.orderedBody',
        {},
        { defaultValue: 'Your subscription queued this edition for the next ship cycle.' },
      ),
      date: formatDate(box.created_at),
      status: 'completed' as const,
    },
    {
      id: 'packed',
      title: t('shipments.step.packed', {}, { defaultValue: 'Hand-packed' }),
      description: t(
        'shipments.step.packedBody',
        {},
        { defaultValue: 'Each piece wrapped and tucked into the box with a hand-written note.' },
      ),
      date: formatDate(ship?.shipped_at) || '—',
      status: (ship ? 'completed' : 'upcoming') as 'completed' | 'current' | 'upcoming',
    },
    {
      id: 'in-transit',
      title: t('shipments.step.transit', {}, { defaultValue: 'On the way' }),
      description: ship?.tracking_number
        ? t(
            'shipments.step.transitBody',
            { carrier: ship.carrier ?? 'Carrier', tracking: ship.tracking_number },
            { defaultValue: 'Picked up — tracking is now live ({{carrier}} #{{tracking}}).' },
          )
        : t(
            'shipments.step.transitNot',
            {},
            { defaultValue: 'Tracking will appear here once your box is in transit.' },
          ),
      date: ship?.estimated_delivery ? formatDate(ship.estimated_delivery) : '—',
      status: (ship?.status === 'in_transit' || ship?.status === 'shipped'
        ? 'current'
        : ship?.status === 'delivered'
          ? 'completed'
          : 'upcoming') as 'completed' | 'current' | 'upcoming',
    },
    {
      id: 'delivered',
      title: t('shipments.step.delivered', {}, { defaultValue: 'Delivered' }),
      description: t(
        'shipments.step.deliveredBody',
        { appName: APP_NAME },
        { defaultValue: 'Tag #{{appName}}unbox to share what you discover.' },
      ),
      date: ship?.delivered_at ? formatDate(ship.delivered_at) : '—',
      status: (ship?.status === 'delivered' ? 'completed' : 'upcoming') as
        'completed' | 'current' | 'upcoming',
    },
  ]
  return (
    <ol
      className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
      data-testid="shipments-timeline"
    >
      {steps.map((step) => (
        <li
          key={step.id}
          className={cm.cn(
            cm.flex({ align: 'start', gap: 'md' }),
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            step.status === 'completed'
              ? cm.cn(cm.borderColor('success', undefined, 40), cm.bgColor('success-light', 50))
              : step.status === 'current'
                ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary', 5))
                : cm.cn(
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-low', 50),
                  ),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(10),
              cm.h(10),
              cm.cornerRadius('full'),
              step.status === 'completed'
                ? cm.cn(cm.bgColor('success'), cm.textColor('on-success'))
                : step.status === 'current'
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant')),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
              {step.status === 'completed'
                ? 'check'
                : step.status === 'current'
                  ? 'radio_button_checked'
                  : 'radio_button_unchecked'}
            </span>
          </span>
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1)}>
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
              <h3
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {step.title}
              </h3>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {step.date}
              </span>
            </div>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {step.description}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}

async function fetchShipment(http: HttpClient, box: ApiBox): Promise<BoxWithShipment> {
  const ship = await http
    .get(`/api/shipments/box/${box.id}`)
    .then(unwrapSingle<ApiShipment>)
    .catch(() => null)
  return { ...box, shipment: ship }
}

export default Shipments
