import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type Reservation, ReservationRow } from '../components/ReservationRow.js'
import { unwrapList } from '../lib/unwrap.js'

const STATUS_TABS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Past' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

export function Reservations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<(typeof STATUS_TABS)[number]['value']>('upcoming')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/reservations')
      .then((res) => {
        if (cancelled) return
        setReservations(unwrapList<Reservation>(res))
      })
      .catch(() => {
        if (cancelled) return
        setError(t('reservations.loadError', {}, { defaultValue: 'Failed to load reservations.' }))
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const grouped = useMemo(() => {
    const upcoming = reservations.filter(
      (r) => r.status === 'upcoming' || r.status === 'in_progress',
    )
    const completed = reservations.filter((r) => r.status === 'completed')
    const cancelled = reservations.filter((r) => r.status === 'cancelled')
    return { upcoming, completed, cancelled }
  }, [reservations])

  const visible =
    tab === 'upcoming'
      ? grouped.upcoming
      : tab === 'completed'
        ? grouped.completed
        : grouped.cancelled

  return (
    <div className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <div className={cm.sp('mb', 6)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('primary'),
          )}
        >
          {t('reservations.eyebrow', {}, { defaultValue: 'Your bookings' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.sp('mt', 2),
            cm.lineHeight('tight'),
          )}
          style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
        >
          {t('reservations.heading', {}, { defaultValue: 'Reservations' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {t(
            'reservations.summary',
            {
              upcoming: grouped.upcoming.length,
              past: grouped.completed.length,
              cancelled: grouped.cancelled.length,
            },
            { defaultValue: '{{upcoming}} upcoming · {{past}} past · {{cancelled}} cancelled' },
          )}
        </p>
      </div>

      <div className={cm.cn(cm.sp('mb', 6), cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
        {STATUS_TABS.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => setTab(s.value)}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              tab === s.value
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  ),
            )}
          >
            {t(`reservations.tab.${s.value}`, {}, { defaultValue: s.label })}
          </button>
        ))}
      </div>

      {error ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className={cm.cn(
                cm.h(32),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container'),
                cm.animation('pulse'),
              )}
            />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('6xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            event_busy
          </span>
          <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
            {t(`reservations.empty.${tab}`, {}, { defaultValue: 'Nothing here yet.' })}
          </p>
          <Link
            to="/search"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.transition('colors'),
            )}
          >
            {t('reservations.browseCta', {}, { defaultValue: 'Browse spaces' })}
          </Link>
        </div>
      ) : (
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {visible.map((r) => (
            <ReservationRow key={r.id} reservation={r} />
          ))}
        </div>
      )}
    </div>
  )
}
