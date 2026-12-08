import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { EnergyMeterCard } from '../components/EnergyMeterCard.js'

interface EnergyStats {
  today_kwh?: number
  today_cost?: number
  month_kwh?: number
  month_cost?: number
}

interface EnergyCurrent {
  total_watts?: number
  devices?: ReadonlyArray<{
    device_id: string
    device_name: string
    device_type?: string
    room?: string | null
    watts?: number
  }>
}

function unwrapSingle<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== 'object') return null
  return payload as T
}

export function Energy() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [stats, setStats] = useState<EnergyStats>({})
  const [current, setCurrent] = useState<EnergyCurrent>({ total_watts: 0, devices: [] })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/energy/stats').catch(() => null),
      http.get('/api/energy/current').catch(() => null),
    ])
      .then(([s, c]) => {
        if (cancelled) return
        setStats(unwrapSingle<EnergyStats>(s) || {})
        setCurrent(unwrapSingle<EnergyCurrent>(c) || { total_watts: 0, devices: [] })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const totalWatts = Number(current.total_watts || 0)
  const todayKwh = Number(stats.today_kwh || 0)
  const todayCost = Number(stats.today_cost || 0)
  const monthKwh = Number(stats.month_kwh || 0)
  const monthCost = Number(stats.month_cost || 0)

  const sortedDevices = [...(current.devices || [])]
    .sort((a, b) => Number(b.watts || 0) - Number(a.watts || 0))
    .slice(0, 8)
  const peakDeviceWatts = sortedDevices[0]?.watts || 1

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('energy.eyebrow', {}, { defaultValue: 'Power' })}
        </p>
        <h1 className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('energy.heading', {}, { defaultValue: 'Energy' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'energy.subheading',
            {},
            { defaultValue: 'Live wattage, daily kWh, and monthly cost — color-coded.' },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.alignItems('stretch'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 10),
            cm.minH({ px: 320 }),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.gradientDirection('br'),
            cm.gradientFrom('success'),
            cm.gradientTo('success', 40),
            cm.cornerRadius({ rem: 2 }),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.textColor({ var: '--mol-color-on-success' }),
          )}
        >
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.sp('mb', 2),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(80),
              )}
            >
              {t('energy.heroLabel', {}, { defaultValue: 'Whole-home draw' })}
            </h2>
            <div className={cm.flex({ align: 'baseline', gap: 'md' })}>
              <span
                className={cm.cn(
                  cm.textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                )}
              >
                {totalWatts.toLocaleString()}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                  cm.opacity(80),
                )}
              >
                W
              </span>
            </div>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.opacity(90),
              )}
            >
              {t(
                'energy.heroSummary',
                { kwh: todayKwh.toFixed(1), cost: todayCost.toFixed(2) },
                { defaultValue: '{{kwh}} kWh today · ${{cost}} estimated' },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.sp('mt', 12),
              cm.h(24),
              cm.w('full'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <svg
              className={cm.cn(cm.w('full'), cm.h('full'))}
              viewBox="0 0 400 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,80 Q40,55 80,60 T160,30 T240,55 T320,20 T400,40 L400,100 L0,100 Z"
                fill="white"
                opacity="0.3"
              />
              <path
                d="M0,80 Q40,55 80,60 T160,30 T240,55 T320,20 T400,40"
                fill="none"
                stroke="white"
                strokeWidth="3"
              />
            </svg>
          </div>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('bottom', -20),
              cm.w(80),
              cm.h(80),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
        </div>

        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
          )}
        >
          <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.sp('mb', 6))}>
            {t('energy.monthHeading', {}, { defaultValue: 'This month' })}
          </h3>
          <div className={cm.stack(5)}>
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('energy.monthKwh', {}, { defaultValue: 'kWh used' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.sp('mt', 1),
                  cm.fontWeight('extrabold'),
                  cm.textColor('success'),
                  cm.tabularNumbers,
                )}
              >
                {monthKwh.toFixed(1)}
              </p>
            </div>
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('energy.monthCost', {}, { defaultValue: 'Estimated cost' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.sp('mt', 1),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                )}
              >
                ${monthCost.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.alignItems('stretch'),
        )}
      >
        <EnergyMeterCard currentWatts={totalWatts} todayKwh={todayKwh} todayCost={todayCost} />
      </section>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('energy.topConsumersHeading', {}, { defaultValue: 'Top consumers right now' })}
        </h2>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {sortedDevices.length === 0 && !loading ? (
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'energy.noConsumers',
                {},
                { defaultValue: 'No active devices reporting power right now.' },
              )}
            </div>
          ) : null}
          {sortedDevices.map((d) => {
            const pct =
              peakDeviceWatts > 0 ? Math.round(((d.watts || 0) / peakDeviceWatts) * 100) : 0
            const tone =
              pct >= 80
                ? cm.bgColor('error')
                : pct >= 40
                  ? cm.bgColor('warning')
                  : cm.bgColor('success')
            return (
              <div
                key={d.device_id}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.sp('p', 4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                )}
              >
                <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
                  <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>{d.device_name}</p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {d.room || t('status.unassigned', {}, { defaultValue: 'Unassigned' })}
                  </p>
                </div>
                <div
                  className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW({ px: 140 }))}
                >
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.w(20),
                      cm.bgColor('surface-container'),
                      cm.cornerRadius('full'),
                      cm.overflow('hidden'),
                    )}
                    aria-hidden="true"
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.cornerRadius('full'),
                        cm.transition('all'),
                        tone,
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span
                    className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers, cm.textSize('sm'))}
                  >
                    {t('energy.watts', { watts: d.watts || 0 }, { defaultValue: '{{watts}} W' })}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
        {loading ? null : null}
      </section>
    </div>
  )
}
