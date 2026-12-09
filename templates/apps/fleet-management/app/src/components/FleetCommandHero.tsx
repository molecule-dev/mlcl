import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FleetCommandHeroProps {
  inTransit: number
  idle: number
  alerts: number
  milesToday: number
}

/**
 * Dark navy command-bar hero with map background, status dots, and live overlay.
 *
 * Per DESIGN.md: "Map-dominant layouts on Dashboard/Routes with min 55%
 * viewport width", "Realtime LIVE indicator uses pulsing accent green;
 * vehicle status colors are reserved (green=operational, cyan=in-transit,
 * amber=idle, red=alert)", "Map Overlay: rgba(12, 25, 41, 0.85)",
 * "Command Bar: #0c1929".
 */
export function FleetCommandHero({ inTransit, idle, alerts, milesToday }: FleetCommandHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  // Faked-map status pins, colored by fleet semantics
  const pins = [
    { x: 12, y: 38, status: 'in_transit' },
    { x: 24, y: 52, status: 'operational' },
    { x: 32, y: 28, status: 'in_transit' },
    { x: 44, y: 64, status: 'idle' },
    { x: 52, y: 38, status: 'in_transit' },
    { x: 60, y: 22, status: 'alert' },
    { x: 68, y: 56, status: 'in_transit' },
    { x: 78, y: 72, status: 'operational' },
    { x: 84, y: 36, status: 'in_transit' },
    { x: 90, y: 58, status: 'alert' },
  ] as const

  const statusColor: Record<string, string> = {
    operational: '#10b981',
    in_transit: '#0891b2',
    idle: '#f59e0b',
    alert: '#dc2626',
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
      style={{ backgroundColor: 'var(--color-map-bg)', minHeight: '380px' }}
    >
      {/* Map gradient layer */}
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 50%, rgba(8, 145, 178, 0.45) 0%, transparent 35%),' +
            'radial-gradient(circle at 60% 30%, rgba(16, 185, 129, 0.35) 0%, transparent 30%),' +
            'radial-gradient(circle at 85% 70%, rgba(220, 38, 38, 0.30) 0%, transparent 30%),' +
            'linear-gradient(135deg, var(--color-map-bg) 0%, #162a44 100%)',
        }}
        aria-hidden="true"
      />

      {/* Status pins */}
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
            boxShadow: `0 0 0 6px ${statusColor[pin.status]}33, 0 0 0 12px ${statusColor[pin.status]}1a`,
          }}
          aria-hidden="true"
        />
      ))}

      {/* Decorative blur orbs */}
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

      {/* Content overlay */}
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
        {/* Top: Live indicator */}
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
              {t('fleetCommandHero.liveLabel', {}, { defaultValue: 'Live · auto-refresh 5s' })}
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
            {t('fleetCommandHero.commandLabel', {}, { defaultValue: 'Fleet Command' })}
          </span>
        </div>

        {/* Headline */}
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
            {t('fleetCommandHero.realtimeLabel', {}, { defaultValue: 'Realtime fleet status' })}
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
              'fleetCommandHero.headline',
              { count: inTransit },
              { defaultValue: '{{count}} vehicles in motion' },
            )}
          </h2>
        </div>

        {/* Stat overlay row */}
        <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }), cm.sp('mt', 8))}>
          {[
            {
              label: t('fleetCommandHero.inTransit', {}, { defaultValue: 'In transit' }),
              value: inTransit,
              color: cm.textColor('cyan-300'),
            },
            {
              label: t('fleetCommandHero.idle', {}, { defaultValue: 'Idle' }),
              value: idle,
              color: cm.textColor('amber-300'),
            },
            {
              label: t('nav.alerts', {}, { defaultValue: 'Alerts' }),
              value: alerts,
              color: alerts > 0 ? cm.textColor('red-400') : cm.textColor('white', 70),
            },
            {
              label: t('fleetCommandHero.miles', {}, { defaultValue: 'Miles today' }),
              value: milesToday.toLocaleString(),
              color: cm.textColor('white'),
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
