import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Vehicle {
  id: string
  plate: string
  driver: string | null
  status: 'operational' | 'in_transit' | 'idle' | 'alert' | 'offline'
  location: string
  speed_mph: number
  fuel_pct?: number
}

interface VehicleActivityFeedProps {
  vehicles: Vehicle[]
}

const STATUS_TINT: Record<Vehicle['status'], { dot: string; pill: string; verb: string }> = {
  operational: {
    get dot() {
      return getClassMap().bgColor('success')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 10),
        getClassMap().textColor('success'),
      )
    },
    verb: 'operational',
  },
  in_transit: {
    get dot() {
      return getClassMap().bgColor('info')
    },
    get pill() {
      return getClassMap().cn(getClassMap().bgColor('info', 10), getClassMap().textColor('info'))
    },
    verb: 'en route to',
  },
  idle: {
    get dot() {
      return getClassMap().bgColor('warning')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('warning', 10),
        getClassMap().textColor('warning'),
      )
    },
    verb: 'idling at',
  },
  alert: {
    get dot() {
      return getClassMap().bgColor('error')
    },
    get pill() {
      return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
    },
    verb: 'flagged near',
  },
  offline: {
    get dot() {
      return getClassMap().bgColor('on-surface-variant')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('on-surface-variant', 10),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    verb: 'offline',
  },
}

/**
 * Editorial activity feed translated from crm's Recent Activities pattern:
 * - Avatar (driver initial) on a colored disk matching status tint
 * - Two-line entry: bold driver name + colored verb + bold location, then meta
 * - Subtle hover row tint, no card wrapper between rows (just row dividers)
 */
export function VehicleActivityFeed({ vehicles }: VehicleActivityFeedProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (vehicles.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('vehicleActivityFeed.empty', {}, { defaultValue: 'No active vehicles right now.' })}
      </p>
    )
  }

  return (
    <ul className={cm.spaceBetween(1, 'vertical')}>
      {vehicles.map((v) => {
        const tint = STATUS_TINT[v.status]
        const initial = (v.driver ?? v.plate).charAt(0).toUpperCase()
        return (
          <li key={v.id}>
            <Link
              to={`/vehicles/${v.id}`}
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
                  <span className={cm.fontWeight('bold')}>
                    {v.driver ??
                      t('vehicleActivityFeed.noDriver', {}, { defaultValue: 'No driver' })}
                  </span>{' '}
                  <span
                    className={cm.cn(
                      cm.fontWeight('medium'),
                      tint.pill === STATUS_TINT.alert.pill
                        ? cm.textColor('error')
                        : tint.pill === STATUS_TINT.idle.pill
                          ? cm.textColor('warning')
                          : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`vehicleActivityFeed.verb.${v.status}`, {}, { defaultValue: tint.verb })}
                  </span>{' '}
                  <span className={cm.fontWeight('bold')}>{v.location}</span>
                </p>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('mt', 1),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {v.plate}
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
                      cm.tabularNumbers,
                    )}
                  >
                    {v.speed_mph} mph
                  </span>
                  {typeof v.fuel_pct === 'number' && (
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
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                          v.fuel_pct < 25
                            ? cm.cn(cm.textColor('error'), cm.fontWeight('bold'))
                            : cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          'vehicleActivityFeed.fuelPct',
                          { pct: v.fuel_pct },
                          { defaultValue: '{{pct}}% fuel' },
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
                {t(`vehicles.status.${v.status}`, {}, { defaultValue: v.status.replace('_', ' ') })}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
