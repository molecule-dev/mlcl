import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FleetTelemetryHeroProps {
  online: number
  warning: number
  critical: number
  messagesPerMin: number
}

/**
 * Dark navy command-bar hero with constellation backdrop, live LIVE indicator,
 * and KPI overlay row.
 *
 * Per DESIGN.md: console-navy `#0c1222` shell, telemetry cyan `#06b6d4`,
 * online green `#10b981`, warning amber `#f59e0b`, critical red `#ef4444`.
 *
 * Translated from fleet-management/FleetCommandHero.tsx — pin grid
 * recoloured for IoT device statuses, mph→messagesPerMin meta.
 */
export function FleetTelemetryHero({
  online,
  warning,
  critical,
  messagesPerMin,
}: FleetTelemetryHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const pins = [
    { x: 12, y: 38, status: 'online' },
    { x: 24, y: 52, status: 'online' },
    { x: 32, y: 28, status: 'online' },
    { x: 44, y: 64, status: 'warning' },
    { x: 52, y: 38, status: 'online' },
    { x: 60, y: 22, status: 'online' },
    { x: 68, y: 56, status: 'online' },
    { x: 78, y: 72, status: 'critical' },
    { x: 84, y: 36, status: 'online' },
    { x: 90, y: 58, status: 'warning' },
  ] as const

  const statusColor: Record<string, string> = {
    online: '#10b981',
    warning: '#f59e0b',
    critical: '#ef4444',
    offline: '#6b7280',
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
      style={{ backgroundColor: '#0c1222', minHeight: '380px' }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 50%, rgba(6, 182, 212, 0.45) 0%, transparent 35%),' +
            'radial-gradient(circle at 60% 30%, rgba(99, 102, 241, 0.35) 0%, transparent 30%),' +
            'radial-gradient(circle at 85% 70%, rgba(239, 68, 68, 0.25) 0%, transparent 30%),' +
            // Console-navy per DESIGN.md — fixed (NOT var(--color-text), which
            // flips light in dark mode and would put white text on white).
            'linear-gradient(135deg, #0c1222 0%, #1a2332 100%)',
        }}
        aria-hidden="true"
      />

      {pins.map((pin, i) => (
        <span
          key={i}
          className={cm.cn(cm.position('absolute'))}
          style={{
            left: `${pin.x}%`,
            top: `${pin.y}%`,
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            backgroundColor: statusColor[pin.status],
            boxShadow: `0 0 0 6px ${statusColor[pin.status]}33, 0 0 0 12px ${statusColor[pin.status]}1a`,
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
          cm.pointerEvents('none'),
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
              {t('fleetTelemetryHero.liveLabel', {}, { defaultValue: 'Live · streaming MQTT' })}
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
            {t('fleetTelemetryHero.commandLabel', {}, { defaultValue: 'Fleet telemetry' })}
          </span>
        </div>

        <div className={cm.cn(cm.sp('mt', 6))}>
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
            {t('fleetTelemetryHero.realtimeLabel', {}, { defaultValue: 'Realtime device fleet' })}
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
              'fleetTelemetryHero.headline',
              { count: online },
              // No plural forms in the i18n default — pick the English shape
              // so "1 devices online" never renders.
              {
                defaultValue: online === 1 ? '1 device online' : '{{count}} devices online',
              },
            )}
          </h2>
        </div>

        <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }), cm.sp('mt', 8))}>
          {[
            {
              label: t('settings.online', {}, { defaultValue: 'Online' }),
              value: online,
              color: cm.textColor('emerald-300'),
            },
            {
              label: t('fleetTelemetryHero.warning', {}, { defaultValue: 'Warnings' }),
              value: warning,
              color: warning > 0 ? cm.textColor('amber-300') : cm.textColor('white', 70),
            },
            {
              label: t('fleetTelemetryHero.critical', {}, { defaultValue: 'Critical' }),
              value: critical,
              color: critical > 0 ? cm.textColor('red-400') : cm.textColor('white', 70),
            },
            {
              label: t('fleetTelemetryHero.msgPerMin', {}, { defaultValue: 'msgs / min' }),
              value: messagesPerMin.toLocaleString(),
              color: cm.textColor('cyan-300'),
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
                  cm.fontFamily('mono'),
                  stat.color,
                )}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
