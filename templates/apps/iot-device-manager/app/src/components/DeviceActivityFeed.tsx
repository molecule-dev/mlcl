import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SignalStrength } from './DeviceKpiCard.js'

export interface FleetDevice {
  id: string
  name: string
  device_type: string
  serial_number?: string
  firmware_version?: string
  status: 'online' | 'warning' | 'critical' | 'offline'
  last_seen?: string | null
  signal?: 0 | 1 | 2 | 3 | 4
  metric_value?: number
  metric_unit?: string
}

interface DeviceActivityFeedProps {
  devices: FleetDevice[]
}

const STATUS_TINT: Record<FleetDevice['status'], { dot: string; pill: string; verb: string }> = {
  online: {
    get dot() {
      return getClassMap().bgColor('success')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 10),
        getClassMap().textColor('success'),
      )
    },
    verb: 'streaming from',
  },
  warning: {
    get dot() {
      return getClassMap().bgColor('warning')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('warning', 10),
        getClassMap().textColor('warning'),
      )
    },
    verb: 'flapping at',
  },
  critical: {
    get dot() {
      return getClassMap().bgColor('error')
    },
    get pill() {
      return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
    },
    verb: 'critical at',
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
    verb: 'last seen',
  },
}

/**
 * Editorial activity feed translated from fleet-management's
 * VehicleActivityFeed.tsx — colored device-type avatar, two-line entry
 * with bold device name + colored verb + bold serial/site, mono meta
 * line with firmware, signal bars, last metric.
 */
export function DeviceActivityFeed({ devices }: DeviceActivityFeedProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (devices.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('deviceActivityFeed.empty', {}, { defaultValue: 'No active devices right now.' })}
      </p>
    )
  }

  return (
    <ul className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
      {devices.map((d) => {
        const tint = STATUS_TINT[d.status]
        const initial = d.name.charAt(0).toUpperCase()
        return (
          <li key={d.id}>
            <Link
              to={`/devices/${d.id}`}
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
                  <span className={cm.cn(cm.fontWeight('bold'))}>{d.name}</span>{' '}
                  <span
                    className={cm.cn(
                      cm.fontWeight('medium'),
                      d.status === 'critical'
                        ? cm.textColor('error')
                        : d.status === 'warning'
                          ? cm.textColor('warning')
                          : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`deviceActivityFeed.verb.${d.status}`, {}, { defaultValue: tint.verb })}
                  </span>{' '}
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.fontFamily('mono'),
                      cm.textColor('primary'),
                    )}
                  >
                    {d.serial_number ?? d.id.slice(0, 8)}
                  </span>
                </p>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('mt', 1),
                  )}
                >
                  {d.firmware_version && (
                    <>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        v{d.firmware_version}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        ·
                      </span>
                    </>
                  )}
                  {typeof d.metric_value === 'number' && (
                    <>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                          cm.tabularNumbers,
                        )}
                      >
                        {d.metric_value}
                        {d.metric_unit ? ` ${d.metric_unit}` : ''}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        ·
                      </span>
                    </>
                  )}
                  <SignalStrength bars={d.signal ?? 3} color="#0891b2" dim="#cbd5e1" />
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
                {t(`devices.status.${d.status}`, {}, { defaultValue: d.status })}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
