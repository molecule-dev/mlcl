import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { NoshTopBar } from '../components/NoshTopBar.js'
import { StreakCard } from '../components/StreakCard.js'

const PERIODS = [
  { key: 'week' as const, days: 7 },
  { key: 'month' as const, days: 30 },
  { key: 'year' as const, days: 365 },
]
type PeriodKey = (typeof PERIODS)[number]['key']

interface DailyAveragesResponse {
  days: {
    date: string
    calories: number | string
    protein: number | string
    carbs: number | string
    fat: number | string
  }[]
  averages: { calories: number; protein: number; carbs: number; fat: number }
}

interface StreakResponse {
  current_streak: number
}

interface GoalResponse {
  calories: number | string
}

const num = (v: number | string | null | undefined): number => {
  const n = typeof v === 'string' ? Number.parseFloat(v) : (v ?? 0)
  return Number.isFinite(n) ? Number(n) : 0
}

const toIso = (d: Date): string => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const dayLabel = (iso: string, period: PeriodKey): string => {
  // Year view aggregates to 'YYYY-MM' month keys.
  const d = new Date(`${iso}${iso.length === 7 ? '-01' : ''}T00:00:00`)
  if (period === 'year') return d.toLocaleDateString(undefined, { month: 'short' })
  if (period === 'month') return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return d.toLocaleDateString(undefined, { weekday: 'short' })
}

export function Progress() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [period, setPeriod] = useState<PeriodKey>('week')
  const [data, setData] = useState<DailyAveragesResponse | null>(null)
  const [streak, setStreak] = useState<number | null>(null)
  const [goal, setGoal] = useState<number>(2000)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const range = useMemo(() => {
    const def = PERIODS.find((p) => p.key === period) ?? PERIODS[0]
    const end = new Date()
    const start = new Date()
    start.setDate(end.getDate() - def.days + 1)
    return { start: toIso(start), end: toIso(end) }
  }, [period])

  useEffect(() => {
    let cancelled = false
    setError(null)
    setLoading(true)
    Promise.all([
      http
        .get<DailyAveragesResponse>(
          `/api/nutrition/daily-averages?start_date=${range.start}&end_date=${range.end}`,
        )
        .then((r) => (r.data ?? null) as DailyAveragesResponse | null),
      http
        .get<StreakResponse>('/api/nutrition/streak')
        .then((r) => (r.data ?? null) as StreakResponse | null),
      http.get<GoalResponse>('/api/goals').then((r) => (r.data ?? null) as GoalResponse | null),
    ])
      .then(([d, s, g]) => {
        if (cancelled) return
        setData(d ?? { days: [], averages: { calories: 0, protein: 0, carbs: 0, fat: 0 } })
        setStreak(s?.current_streak ?? 0)
        if (g) setGoal(num(g.calories) || 2000)
        setLoading(false)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('nosh.progress.loadError', {}, { defaultValue: 'Could not load progress.' }),
        )
        setData({ days: [], averages: { calories: 0, protein: 0, carbs: 0, fat: 0 } })
        setStreak(0)
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, range, refreshKey])

  // eslint-disable-next-line react-hooks/exhaustive-deps -- avg is a ?? fallback; macroSplit deps intentionally omit the inline object reference
  const avg = data?.averages ?? { calories: 0, protein: 0, carbs: 0, fat: 0 }
  const days = useMemo(() => data?.days ?? [], [data])
  const max = Math.max(goal || 1, ...days.map((d) => num(d.calories))) * 1.1
  const goalDays = days.filter((d) => Math.abs(num(d.calories) - goal) <= goal * 0.1).length

  // Year view: 365 daily bars cannot render readably in any viewport —
  // aggregate to monthly averages so the chart stays a 12-bar trend.
  const chartDays = useMemo(() => {
    if (period !== 'year') return days
    const byMonth = new Map<string, { total: number; count: number }>()
    for (const d of days) {
      const key = String(d.date).slice(0, 7)
      const cur = byMonth.get(key) ?? { total: 0, count: 0 }
      cur.total += num(d.calories)
      cur.count += 1
      byMonth.set(key, cur)
    }
    return [...byMonth.entries()].map(([month, { total, count }]) => ({
      date: month,
      calories: count > 0 ? total / count : 0,
    }))
  }, [period, days])

  const macroSplit = useMemo(() => {
    const totalP = avg.protein
    const totalC = avg.carbs
    const totalF = avg.fat
    const cal = totalP * 4 + totalC * 4 + totalF * 9
    if (cal <= 0) return { protein: 0, carbs: 0, fat: 0 }
    return {
      protein: Math.round(((totalP * 4) / cal) * 100),
      carbs: Math.round(((totalC * 4) / cal) * 100),
      fat: Math.round(((totalF * 9) / cal) * 100),
    }
  }, [avg])

  return (
    <>
      <NoshTopBar
        title={t('nosh.progress.heading', {}, { defaultValue: 'Your progress' })}
        eyebrow={t(
          `nosh.progress.eyebrow.${period}`,
          {},
          {
            defaultValue:
              period === 'week'
                ? '7-day overview'
                : period === 'month'
                  ? '30-day overview'
                  : 'Full-year view',
          },
        )}
        actions={
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('p', 1),
              cm.cornerRadius('full'),
              cm.bgColor('surface-variant'),
              cm.gap(1),
            )}
          >
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setPeriod(p.key)
                  setRefreshKey((n) => n + 1)
                }}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 1),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.transition('colors'),
                  period === p.key
                    ? cm.cn(
                        cm.bgColor('surface'),
                        cm.textColor('primary'),
                        cm.fontWeight('semibold'),
                        cm.shadow('sm'),
                      )
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.fontWeight('medium'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {t(
                  `nosh.progress.period.${p.key}`,
                  {},
                  { defaultValue: p.key[0].toUpperCase() + p.key.slice(1) },
                )}
              </button>
            ))}
          </div>
        }
      />

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        {[
          {
            key: 'avg',
            value: avg.calories.toLocaleString(),
            tone: cm.textColor('primary'),
            label: t('nosh.progress.stat.avg', {}, { defaultValue: 'Avg daily kcal' }),
          },
          {
            key: 'streak',
            value: String(streak ?? 0),
            tone: cm.textColor('accent'),
            label: t('nosh.progress.stat.streak', {}, { defaultValue: 'Day streak' }),
          },
          {
            key: 'goalDays',
            value: `${goalDays}/${days.length || PERIODS.find((p) => p.key === period)?.days || 7}`,
            tone: cm.textColor('success'),
            label: t('nosh.progress.stat.goalDays', {}, { defaultValue: 'Days at goal' }),
          },
        ].map((s) => (
          <div
            key={s.key}
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline', undefined, 20),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {s.label}
            </p>
            <p
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.sp('mt', 2),
                s.tone,
              )}
            >
              {s.value}
            </p>
          </div>
        ))}
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h3
          className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4), cm.textColor('on-surface'))}
        >
          {t('nosh.progress.calorieChart.title', {}, { defaultValue: 'Calories by day' })}
        </h3>
        {loading ? (
          <div
            className={cm.cn(
              cm.h({ px: 260 }),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-variant', 60),
              cm.animation('pulse'),
            )}
            aria-hidden="true"
          />
        ) : days.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'nosh.progress.empty',
              {},
              { defaultValue: 'No data yet — log a meal to start your trend.' },
            )}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.h({ px: 260 }),
              cm.display('flex'),
              cm.alignItems('end'),
              cm.gap(3),
              cm.overflow('auto', 'x'),
              cm.sp('pb', 1),
            )}
            role="img"
            aria-label={t(
              'nosh.progress.calorieChart.label',
              {},
              { defaultValue: 'Bar chart of calories per day' },
            )}
          >
            {chartDays.map((d) => {
              const cal = num(d.calories)
              const heightPct = (cal / max) * 100
              const goalPct = (goal / max) * 100
              const tone =
                cal > goal
                  ? cm.bgColor('over-goal')
                  : cal > goal * 0.85
                    ? cm.bgColor('near-goal')
                    : cm.bgColor('primary')
              return (
                <div
                  key={d.date}
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.minW({ px: 28 }),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    'group',
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.flexFactor(1),
                      cm.w('full'),
                      cm.display('flex'),
                      cm.alignItems('end'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w('full'),
                        cm.cornerRadius('lg', 'top'),
                        cm.transition('all'),
                        cm.duration(300),
                        cm.when({ group: 'hover' }).opacity(80),
                        tone,
                      )}
                      style={{ height: `${heightPct}%` }}
                      aria-label={`${d.date}: ${Math.round(cal)} kcal`}
                    />
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('left', 0),
                        cm.offset('right', 0),
                        cm.borderWidth(2, 'top'),
                        cm.borderStyle('dashed'),
                        cm.borderColor('accent', undefined, 70),
                      )}
                      style={{ bottom: `${goalPct}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {dayLabel(d.date, period)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                    )}
                  >
                    {Math.round(cal).toLocaleString()}
                  </span>
                </div>
              )
            })}
          </div>
        )}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.textSize('xs'),
            cm.sp('mt', 4),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.flex({ align: 'center', gap: 'xs' })}>
            <span
              className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('sm'), cm.bgColor('primary'))}
              aria-hidden="true"
            />
            {t('nosh.progress.legend.under', {}, { defaultValue: 'Under goal' })}
          </span>
          <span className={cm.flex({ align: 'center', gap: 'xs' })}>
            <span
              className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('sm'), cm.bgColor('near-goal'))}
              aria-hidden="true"
            />
            {t('nosh.progress.legend.near', {}, { defaultValue: 'Near goal' })}
          </span>
          <span className={cm.flex({ align: 'center', gap: 'xs' })}>
            <span
              className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('sm'), cm.bgColor('over-goal'))}
              aria-hidden="true"
            />
            {t('nosh.progress.legend.over', {}, { defaultValue: 'Over goal' })}
          </span>
        </div>
      </section>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.gap(6),
        )}
      >
        <StreakCard
          days={streak ?? 0}
          headline={t(
            'nosh.progress.streak.headline',
            { count: streak ?? 0 },
            { defaultValue: '{{count}}-day streak' },
          )}
          subtitle={t(
            'nosh.progress.streak.subtitle',
            {},
            { defaultValue: 'Track another day to keep going.' },
          )}
        />
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline', undefined, 20),
          )}
        >
          <h3
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('semibold'),
              cm.sp('mb', 4),
              cm.textColor('on-surface'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>
              spa
            </span>
            {t('nosh.progress.macros.title', {}, { defaultValue: 'Macro split' })}
          </h3>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {[
              {
                key: 'protein',
                label: t('nosh.progress.macro.protein', {}, { defaultValue: 'Protein' }),
                value: macroSplit.protein,
                tone: cm.bgColor('protein'),
              },
              {
                key: 'carbs',
                label: t('nosh.progress.macro.carbs', {}, { defaultValue: 'Carbs' }),
                value: macroSplit.carbs,
                tone: cm.bgColor('carbs'),
              },
              {
                key: 'fat',
                label: t('nosh.progress.macro.fat', {}, { defaultValue: 'Fat' }),
                value: macroSplit.fat,
                tone: cm.bgColor('fat'),
              },
            ].map((m) => (
              <div key={m.key}>
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between' }),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.sp('mb', 1),
                  )}
                >
                  <span className={cm.cn(cm.textColor('on-surface'))}>{m.label}</span>
                  <span className={cm.cn(cm.textColor('on-surface-variant'), cm.tabularNumbers)}>
                    {m.value}%
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.bgColor('outline', 20),
                    cm.cornerRadius('full'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={[m.tone, cm.h(2), cm.cornerRadius('full')].join(' ')}
                    style={{ width: `${m.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
