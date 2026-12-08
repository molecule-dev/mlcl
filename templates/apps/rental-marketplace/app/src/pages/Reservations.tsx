import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList } from '../lib/unwrap.js'

interface Reservation {
  id: string
  listing_id: string
  listing_title: string
  thumbnail_url?: string | null
  guest_name: string | null
  guest_photo: string | null
  guest_country: string | null
  guest_trips_completed: number
  check_in_iso: string
  check_out_iso: string
  nights: number
  guests: number
  total_cents: number
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
  instant_book: boolean
  expires_at?: string | null
}

const TABS = ['pending', 'confirmed', 'history'] as const
type Tab = (typeof TABS)[number]

const STATUS_THEME: Record<Reservation['status'], { className: string; label: string }> = {
  pending: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
    label: 'Awaiting reply',
  },
  confirmed: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
    label: 'Confirmed',
  },
  cancelled: {
    get className() {
      return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
    },
    label: 'Cancelled',
  },
  completed: {
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-secondary'),
        getClassMap().textColor('foreground-secondary'),
      )
    },
    label: 'Completed',
  },
}

function fmtPrice(cents: number) {
  return `$${Math.round(cents / 100).toLocaleString()}`
}
function fmtRange(checkIn: string, checkOut: string) {
  const a = new Date(checkIn).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const b = new Date(checkOut).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  return `${a} – ${b}`
}

export function Reservations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('pending')
  const [acting, setActing] = useState<string | null>(null)

  const refresh = async (): Promise<void> => {
    const res = await http.get('/api/reservations')
    setReservations(unwrapList<Reservation>(res.data))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/reservations')
      .then((res) => {
        if (!cancelled) setReservations(unwrapList<Reservation>(res.data))
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('reservations.loadError', {}, { defaultValue: 'Failed to load reservations.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const visible = useMemo(() => {
    if (tab === 'pending') return reservations.filter((r) => r.status === 'pending')
    if (tab === 'confirmed') return reservations.filter((r) => r.status === 'confirmed')
    return reservations.filter((r) => r.status === 'cancelled' || r.status === 'completed')
  }, [reservations, tab])

  const counts = {
    pending: reservations.filter((r) => r.status === 'pending').length,
    confirmed: reservations.filter((r) => r.status === 'confirmed').length,
    history: reservations.filter((r) => r.status === 'cancelled' || r.status === 'completed')
      .length,
  }

  const approve = async (id: string): Promise<void> => {
    setActing(id)
    setActionError(null)
    try {
      await http.put(`/api/bookings/${id}/confirm`)
      track({ name: 'booking.confirmed', properties: { booking_id: id } })
      await refresh()
    } catch (_error) {
      setActionError(
        t('reservations.approveFailed', {}, { defaultValue: 'Could not approve — try again.' }),
      )
    } finally {
      setActing(null)
    }
  }

  const decline = async (id: string): Promise<void> => {
    setActing(id)
    setActionError(null)
    try {
      await http.put(`/api/bookings/${id}/cancel`, { reason: 'host_declined' })
      track({ name: 'booking.declined', properties: { booking_id: id } })
      await refresh()
    } catch (_error) {
      setActionError(
        t('reservations.declineFailed', {}, { defaultValue: 'Could not decline — try again.' }),
      )
    } finally {
      setActing(null)
    }
  }

  return (
    <div className={cm.cn(cm.maxW('6xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <header className={cm.cn(cm.sp('mb', 6))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('primary-dark'),
          )}
        >
          {t('reservations.eyebrow', {}, { defaultValue: 'Hosting · Reservations' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.sp('mt', 2),
            cm.lineHeight('tight'),
            cm.letterSpacing('tight'),
          )}
          style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
        >
          {t('reservations.heading', {}, { defaultValue: 'Reservation queue' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {t(
            'reservations.subheading',
            { request: counts.pending },
            {
              defaultValue:
                '{{request}} pending requests · respond within 24h to keep your acceptance rate high',
            },
          )}
        </p>
      </header>

      <div
        className={cm.cn(cm.sp('mb', 6), cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}
        role="tablist"
      >
        {TABS.map((tk) => (
          <button
            key={tk}
            type="button"
            role="tab"
            aria-selected={tab === tk}
            onClick={() => setTab(tk)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              tab === tk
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
            {t(`reservations.tabs.${tk}`, {}, { defaultValue: tk[0].toUpperCase() + tk.slice(1) })}
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                tab === tk ? '' : cm.bgColor('surface-container'),
              )}
            >
              {counts[tk]}
            </span>
          </button>
        ))}
      </div>

      {actionError ? (
        <p
          className={cm.cn(
            cm.sp('mb', 4),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('error'),
          )}
          role="alert"
        >
          {actionError}
        </p>
      ) : null}
      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 5),
            cm.sp('mb', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-low'),
            cm.accentCard({ tone: 'error' }),
          )}
          role="alert"
        >
          <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('error'))}>{error}</p>
        </div>
      ) : loading ? (
        Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className={cm.cn(
              cm.h(32),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container'),
              cm.animation('pulse'),
              cm.sp('mb', 3),
            )}
          />
        ))
      ) : visible.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('reservations.empty', {}, { defaultValue: 'Nothing in this queue.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {visible.map((r) => {
            const theme = STATUS_THEME[r.status]
            return (
              <li key={r.id}>
                <article
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.bgColor('surface'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.accentCard({ tone: 'custom' }),
                  )}
                  style={{ ['--mol-accent' as string]: 'var(--color-accent)' }}
                >
                  {r.guest_photo ? (
                    <img
                      src={r.guest_photo}
                      alt=""
                      className={cm.cn(cm.roundedFull, cm.w(14), cm.h(14), cm.objectFit('cover'))}
                    />
                  ) : (
                    <div
                      className={cm.cn(
                        cm.roundedFull,
                        cm.w(14),
                        cm.h(14),
                        cm.bgColor('surface-container'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        person
                      </span>
                    </div>
                  )}
                  <div
                    className={cm.cn(cm.flexFactor(1), cm.minW(0), cm.spaceBetween(1, 'vertical'))}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
                      <p
                        className={cm.cn(cm.fontWeight('bold'))}
                        style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
                      >
                        {r.guest_name ??
                          t(
                            'reservations.unnamedGuest',
                            { appName: APP_NAME },
                            { defaultValue: '{{appName}} guest' },
                          )}
                      </p>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.cornerRadius('full'),
                          theme.className,
                        )}
                      >
                        {t(`reservations.status.${r.status}`, {}, { defaultValue: theme.label })}
                      </span>
                      {r.instant_book ? (
                        <span
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 1),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.flex({ align: 'center', gap: 'xs' }),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.cornerRadius('full'),
                            cm.bgColor('violet-100'),
                            cm.textColor('violet-700'),
                            cm.when({ dark: true }).bgColor('violet-900', 40),
                            cm.when({ dark: true }).textColor('violet-200'),
                          )}
                        >
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                            aria-hidden="true"
                          >
                            bolt
                          </span>
                          {t('reservations.instantBook', {}, { defaultValue: 'Instant book' })}
                        </span>
                      ) : null}
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {r.listing_title} · {fmtRange(r.check_in_iso, r.check_out_iso)} · {r.nights}n
                      · {r.guests} guests
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'reservations.guestMeta',
                        { country: r.guest_country ?? '—', trips: r.guest_trips_completed },
                        { defaultValue: 'From {{country}} · {{trips}} prior trips' },
                      )}
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.textAlign('right'),
                      cm.flexShrink(0),
                      cm.spaceBetween(2, 'vertical'),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtPrice(r.total_cents)}
                    </p>
                    {r.status === 'pending' ? (
                      <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                        <button
                          type="button"
                          disabled={acting === r.id}
                          onClick={() => decline(r.id)}
                          className={cm.cn(
                            cm.sp('px', 4),
                            cm.sp('py', 2),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('full'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).borderColor('rose-400'),
                            cm.when({ on: 'hover' }).textColor('error'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.when({ on: 'disabled' }).opacity(60),
                          )}
                        >
                          {acting === r.id
                            ? t('reservations.working', {}, { defaultValue: 'Working…' })
                            : t('reservations.decline', {}, { defaultValue: 'Decline' })}
                        </button>
                        <button
                          type="button"
                          disabled={acting === r.id}
                          onClick={() => approve(r.id)}
                          className={cm.cn(
                            cm.sp('px', 4),
                            cm.sp('py', 2),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.when({ on: 'hover' }).bgColor('primary-container'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.when({ on: 'disabled' }).opacity(60),
                          )}
                        >
                          {acting === r.id
                            ? t('reservations.working', {}, { defaultValue: 'Working…' })
                            : t('reservations.approve', {}, { defaultValue: 'Approve' })}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
