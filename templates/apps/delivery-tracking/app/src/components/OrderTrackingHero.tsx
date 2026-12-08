import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface OrderTrackingHeroProps {
  inTransit: number
  inTransitChangePct: number
  deliveredToday: number
  deliveredTodayChangePct: number
  exceptionRate: number
  onTimeRate: number
  activeCarriers: number
}

/**
 * Map-dominant command-bar hero for Parcel — deep-navy panel with
 * route polyline overlay, live indicator, and four stat overlay tiles
 * (in-transit, delivered today, on-time rate, exceptions).
 *
 * Translated from fleet-management's FleetCommandHero, recoloured to
 * Parcel's cyan-on-navy palette and adapted to surface logistics ops
 * KPIs.
 */
export function OrderTrackingHero({
  inTransit,
  inTransitChangePct,
  deliveredToday,
  deliveredTodayChangePct,
  exceptionRate,
  onTimeRate,
  activeCarriers,
}: OrderTrackingHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  // Faked route polyline + status pins
  const pins = [
    { x: 14, y: 58, status: 'in_transit' },
    { x: 28, y: 38, status: 'delivered' },
    { x: 42, y: 70, status: 'in_transit' },
    { x: 56, y: 28, status: 'out_for_delivery' },
    { x: 68, y: 56, status: 'exception' },
    { x: 78, y: 32, status: 'in_transit' },
    { x: 88, y: 68, status: 'delivered' },
  ] as const
  const statusColor: Record<string, string> = {
    in_transit: 'var(--color-status-in-transit)',
    delivered: 'var(--color-status-delivered)',
    out_for_delivery: 'var(--color-status-out-delivery)',
    exception: 'var(--color-status-exception)',
  }

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('on-surface', 10),
      )}
      style={{ backgroundColor: 'var(--color-navy)', minHeight: '380px' }}
    >
      {/* Map gradient + route polyline */}
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 50%, color-mix(in srgb, var(--mol-color-info) 50%, transparent) 0%, transparent 35%),' +
            'radial-gradient(circle at 65% 35%, color-mix(in srgb, var(--mol-color-info) 40%, transparent) 0%, transparent 30%),' +
            'radial-gradient(circle at 85% 70%, color-mix(in srgb, var(--color-error) 30%, transparent) 0%, transparent 30%),' +
            'linear-gradient(135deg, var(--color-navy) 0%, var(--color-map-bg) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Route polyline SVG */}
      <svg
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.w('full'),
          cm.h('full'),
          cm.opacity(40),
        )}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M14,58 Q21,48 28,38 T42,70 Q49,49 56,28 Q62,42 68,56 Q73,44 78,32 Q83,50 88,68"
          fill="none"
          stroke="white"
          strokeWidth="0.4"
          strokeDasharray="1.5,1.5"
        />
      </svg>

      {/* Pins */}
      {pins.map((pin, i) => (
        <span
          key={i}
          className={cm.position('absolute')}
          style={{
            left: `${pin.x}%`,
            top: `${pin.y}%`,
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            backgroundColor: statusColor[pin.status],
            boxShadow: `0 0 0 6px color-mix(in srgb, ${statusColor[pin.status]} 33%, transparent), 0 0 0 12px color-mix(in srgb, ${statusColor[pin.status]} 10%, transparent)`,
          }}
          aria-hidden="true"
        />
      ))}

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('cyan-500', 20),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('emerald-400', 30),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.justifyContent('between'),
          cm.minH({ px: 380 }),
        )}
      >
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(3), cm.w(3))}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.display('inline-flex'),
                  cm.h('full'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-400'),
                  cm.opacity(75),
                  cm.animation('ping'),
                )}
              />
              <span
                className={cm.cn(
                  cm.position('relative'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.h(3),
                  cm.w(3),
                  cm.bgColor('emerald-400'),
                )}
              />
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('emerald-300'),
              )}
            >
              {t('orderTrackingHero.liveLabel', {}, { defaultValue: 'Live · auto-refresh 30s' })}
            </span>
          </div>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.textColor('white', 80),
            )}
          >
            {t(
              'orderTrackingHero.commandLabel',
              { appName: APP_NAME, count: activeCarriers },
              { defaultValue: '{{appName}} · {{count}} carriers connected' },
            )}
          </span>
        </div>

        <div className={cm.sp('mt', 6)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('cyan-300', 80),
              cm.sp('mb', 2),
            )}
          >
            {t('orderTrackingHero.eyebrow', {}, { defaultValue: 'Realtime shipment status' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
            )}
          >
            {t(
              'orderTrackingHero.headline',
              { count: inTransit.toLocaleString() },
              { defaultValue: '{{count}} packages on the move' },
            )}
          </h2>
        </div>

        <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }), cm.sp('mt', 8))}>
          {[
            {
              label: t('orderTrackingHero.inTransit', {}, { defaultValue: 'In transit' }),
              value: inTransit.toLocaleString(),
              meta: `${inTransitChangePct >= 0 ? '+' : ''}${inTransitChangePct.toFixed(1)}%`,
              tone: cm.textColor('cyan-300'),
            },
            {
              label: t('orderTrackingHero.delivered', {}, { defaultValue: 'Delivered today' }),
              value: deliveredToday.toLocaleString(),
              meta: `${deliveredTodayChangePct >= 0 ? '+' : ''}${deliveredTodayChangePct.toFixed(1)}%`,
              tone: cm.textColor('emerald-300'),
            },
            {
              label: t('orderTrackingHero.onTime', {}, { defaultValue: 'On-time rate' }),
              value: `${(onTimeRate * 100).toFixed(1)}%`,
              meta: t('orderTrackingHero.onTimeMeta', {}, { defaultValue: 'last 30 days' }),
              tone: cm.textColor('emerald-300'),
            },
            {
              label: t('orderTrackingHero.exceptions', {}, { defaultValue: 'Exceptions' }),
              value: `${exceptionRate.toFixed(1)}%`,
              meta: t('orderTrackingHero.exceptionsMeta', {}, { defaultValue: 'needs attention' }),
              tone: exceptionRate > 2 ? cm.textColor('red-400') : cm.textColor('amber-300'),
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={cm.cn(
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('xl'),
                cm.sp('p', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                )}
              >
                {stat.label}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                  stat.tone,
                )}
              >
                {stat.value}
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 9 }),
                  cm.textColor('white', 60),
                  cm.sp('mt', 0.5),
                  cm.tabularNumbers,
                )}
              >
                {stat.meta}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
