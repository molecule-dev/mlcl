import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Shipment {
  id: string
  tracking_number: string
  carrier: string
  status: 'pending' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'exception'
  origin_city: string
  origin_state: string
  destination_city: string
  destination_state: string
  customer: string
  service_level: string
  eta: string
  shipped_at: string
}

interface OrdersFeedProps {
  shipments: Shipment[]
}

const STATUS_TINT: Record<Shipment['status'], { dot: string; pill: string; verb: string }> = {
  pending: {
    get dot() {
      return getClassMap().bgColor('indigo-500')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('indigo-500', 10),
        getClassMap().textColor('indigo-600'),
      )
    },
    verb: 'queued for pickup',
  },
  in_transit: {
    get dot() {
      return getClassMap().bgColor('cyan-500')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('cyan-500', 10),
        getClassMap().textColor('cyan-600'),
      )
    },
    verb: 'en route to',
  },
  out_for_delivery: {
    get dot() {
      return getClassMap().bgColor('cyan-400')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('cyan-400', 10),
        getClassMap().textColor('cyan-500'),
      )
    },
    verb: 'out for delivery to',
  },
  delivered: {
    get dot() {
      return getClassMap().bgColor('emerald-500')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('emerald-500', 10),
        getClassMap().textColor('success'),
      )
    },
    verb: 'delivered to',
  },
  exception: {
    get dot() {
      return getClassMap().bgColor('red-500')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('red-500', 10),
        getClassMap().textColor('error'),
      )
    },
    verb: 'exception held at',
  },
}

function fmtEta(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay)
    return `Today, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (d.toDateString() === tomorrow.toDateString())
    return `Tomorrow, ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/**
 * Editorial shipment activity feed translated from crm/fleet's
 * VehicleActivityFeed pattern. Avatar disk shows carrier initial,
 * editorial 2-line entry: bold customer + colored verb + bold destination,
 * meta strip with mono tracking number, service level, ETA.
 */
export function OrdersFeed({ shipments }: OrdersFeedProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (shipments.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('ordersFeed.empty', {}, { defaultValue: 'No active shipments right now.' })}
      </p>
    )
  }

  return (
    <ul className={cm.spaceBetween(1, 'vertical')}>
      {shipments.map((s) => {
        const tint = STATUS_TINT[s.status]
        const initial = (s.carrier ?? s.customer).charAt(0).toUpperCase()
        return (
          <li key={s.id}>
            <Link
              to={`/shipments/${s.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('white'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.flexShrink(0),
                  tint.dot,
                )}
                aria-hidden="true"
              >
                {initial}
              </div>
              <div className={cm.cn(cm.flex1, cm.minW(0))}>
                <p
                  className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'), cm.lineClamp(1))}
                >
                  <span className={cm.fontWeight('bold')}>{s.customer}</span>{' '}
                  <span
                    className={cm.cn(
                      cm.fontWeight('medium'),
                      s.status === 'exception'
                        ? cm.textColor('error')
                        : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {tint.verb}
                  </span>{' '}
                  <span className={cm.fontWeight('bold')}>
                    {s.destination_city}, {s.destination_state}
                  </span>
                </p>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('mt', 1),
                    cm.flexWrap('wrap'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textColor('primary'),
                      cm.tabularNumbers,
                    )}
                  >
                    {s.tracking_number}
                  </span>
                  <span
                    className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}
                  >
                    ·
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {s.carrier}
                  </span>
                  <span
                    className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}
                  >
                    ·
                  </span>
                  <span
                    className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}
                  >
                    {s.service_level}
                  </span>
                  {s.status !== 'delivered' && s.status !== 'exception' && (
                    <>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        ·
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor('on-surface-variant'),
                          cm.tabularNumbers,
                        )}
                      >
                        {t(
                          'ordersFeed.etaLabel',
                          { eta: fmtEta(s.eta) },
                          { defaultValue: 'ETA {{eta}}' },
                        )}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 9 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.flexShrink(0),
                  tint.pill,
                )}
              >
                {s.status.replace(/_/g, ' ')}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
