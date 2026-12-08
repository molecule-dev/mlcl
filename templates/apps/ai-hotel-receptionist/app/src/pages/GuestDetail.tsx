import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatCents, formatDate, languageLabel } from '../lib/format.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface GuestDetailPayload {
  id: string
  name: string
  email: string | null
  phone: string | null
  preferred_language: string
  notes: string | null
  stay_count: number
  stays?: StayRow[]
}

interface StayRow {
  id: string
  check_in: string
  check_out: string
  guests: number
  total_cents: number
  status: string
  source: string
  confirmation_code: string
}

/** Chip tone for a stay's status — same grammar as the ledger. */
function stayChipClass(status: string): string {
  const cm = getClassMap()
  if (status === 'confirmed') {
    return cm.cn(
      cm.bgColor('tertiary-fixed', 40),
      cm.borderWidth(),
      cm.borderColor('tertiary-fixed'),
      cm.textColor('on-tertiary-fixed-variant'),
    )
  }
  if (status === 'checked_in' || status === 'held') {
    return cm.cn(
      cm.bgColor('secondary', 10),
      cm.borderWidth(),
      cm.borderColor('secondary', undefined, 30),
      cm.textColor('secondary'),
    )
  }
  if (status === 'cancelled' || status === 'no_show') {
    return cm.cn(
      cm.bgColor('error', 10),
      cm.borderWidth(),
      cm.borderColor('error', undefined, 30),
      cm.textColor('error'),
    )
  }
  return cm.cn(
    cm.bgColor('surface-container'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.textColor('on-surface'),
  )
}

/** Up-to-two-letter initials for the guest avatar tile. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

export function GuestDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [guest, setGuest] = useState<GuestDetailPayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!id) return
    ;(async () => {
      try {
        const res = await http.get('/api/guests/' + id)
        if (cancelled) return
        setGuest(unwrapSingle<GuestDetailPayload>(res))
      } catch (_e) {
        if (!cancelled) {
          setError(t('guests.loadError', {}, { defaultValue: 'Failed to load guest.' }))
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (error) {
    return (
      <div className={cm.cn(cm.maxW('4xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
        <p
          data-mol-id="guest-detail-error"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.display('inline-block'),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </p>
      </div>
    )
  }

  if (!guest) {
    return (
      <div className={cm.cn(cm.maxW('4xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
        <p
          data-mol-id="guest-detail-loading"
          className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }

  const rows: Array<{ label: string; value: string; icon?: string; mono?: boolean }> = [
    {
      label: t('guestDetail.email', {}, { defaultValue: 'Email' }),
      value: guest.email ?? '—',
      icon: 'mail',
      mono: true,
    },
    {
      label: t('guestDetail.phone', {}, { defaultValue: 'Phone' }),
      value: guest.phone ?? '—',
      icon: 'call',
      mono: true,
    },
    {
      label: t('guestDetail.preferredLanguage', {}, { defaultValue: 'Preferred language' }),
      value: languageLabel(guest.preferred_language),
      icon: 'translate',
    },
    {
      label: t('guestDetail.stayCount', {}, { defaultValue: 'Completed stays' }),
      value: String(guest.stay_count),
      icon: 'hotel_class',
    },
  ]

  return (
    <div className={cm.cn(cm.maxW('4xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Breadcrumb + dossier headline */}
      <div
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.sp('pb', 6),
        )}
      >
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to="/guests"
            data-mol-id="guest-detail-back"
            className={cm.cn(
              cm.sp('my', -2),
              cm.display('inline-block'),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('guests.heading', {}, { defaultValue: 'Guests' })}
          </Link>
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(3),
              cm.w(3),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </span>
          <span className={cm.textColor('secondary')}>
            {t('guestDetail.eyebrow', {}, { defaultValue: 'Guest dossier' })}
          </span>
        </p>
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 2))}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(12),
              cm.w(12),
              cm.flexShrink(0),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              'sb-serif',
              cm.textSize('lg'),
            )}
          >
            {initials(guest.name)}
          </span>
          <div>
            <h1
              className={cm.cn(
                'sb-serif',
                cm.textSize('3xl'),
                cm.fontWeight('normal'),
                cm.letterSpacing('tight'),
                cm.textColor('primary'),
              )}
              data-mol-id="guest-detail-heading"
            >
              {guest.name}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 0.5),
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {guest.email ?? guest.phone ?? '—'}
            </p>
          </div>
        </div>
      </div>

      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridColumns(5),
        )}
      >
        {/* LEFT: dossier + notes */}
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(6),
            cm.when({ from: 'lg' }).columnSpan(3),
          )}
        >
          <section
            className={cm.cn(
              'sb-card-shadow',
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 50),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 5),
            )}
            aria-label={t('guestDetail.profileLabel', {}, { defaultValue: 'Guest profile' })}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('mb', 3),
                cm.sp('pb', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <h2
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  'sb-serif',
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.textColor('primary'),
                )}
              >
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(5),
                    cm.w(5),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('secondary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">person</span>
                </span>
                {t('guestDetail.profile', {}, { defaultValue: 'Guest profile & contact' })}
              </h2>
            </div>
            <dl className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              {rows.map((row) => (
                <div
                  key={row.label}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.gap(4),
                  )}
                >
                  <dt
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        'sb-icon',
                        cm.display('flex'),
                        cm.h(4),
                        cm.w(4),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.textColor('secondary'),
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined">{row.icon ?? 'info'}</span>
                    </span>
                    {row.label}
                  </dt>
                  <dd
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textAlign('right'),
                      cm.textColor('primary'),
                      row.mono && cm.fontFamily('mono'),
                    )}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {guest.notes ? (
            <section
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 50),
                cm.bgColor('surface-container-low'),
                cm.sp('p', 5),
              )}
              aria-label={t('guestDetail.notesLabel', {}, { defaultValue: 'Guest notes' })}
            >
              <h2
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  'sb-serif',
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.textColor('primary'),
                )}
              >
                <span
                  className={cm.cn(
                    'sb-icon',
                    cm.display('flex'),
                    cm.h(5),
                    cm.w(5),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('secondary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">sticky_note_2</span>
                </span>
                {t('guestDetail.notes', {}, { defaultValue: 'Directives & preferences' })}
              </h2>
              <p
                data-mol-id="guest-detail-notes"
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface'),
                )}
              >
                {guest.notes}
              </p>
            </section>
          ) : null}
        </div>

        {/* RIGHT: stay ledger */}
        <section
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(3),
            cm.when({ from: 'lg' }).columnSpan(2),
          )}
          aria-label={t('guestDetail.stayHistoryLabel', {}, { defaultValue: 'Stay history' })}
        >
          <h2
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              'sb-serif',
              cm.textSize('lg'),
              cm.fontWeight('medium'),
              cm.textColor('primary'),
            )}
          >
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(5),
                cm.w(5),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('secondary'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">history</span>
            </span>
            {t('guestDetail.stayHistory', {}, { defaultValue: 'Stay history' })}
          </h2>
          <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {(guest.stays ?? []).length === 0 ? (
              <li
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 50),
                  cm.bgColor('surface-container-lowest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'guestDetail.noStays',
                  {},
                  { defaultValue: 'No reservations linked to this guest yet.' },
                )}
              </li>
            ) : (
              (guest.stays ?? []).map((stay) => (
                <li
                  key={stay.id}
                  className={cm.cn(
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 50),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('p', 4),
                  )}
                >
                  <div
                    className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}
                  >
                    <Link
                      to={'/reservations/' + stay.id}
                      data-mol-id={'guest-stay-' + stay.confirmation_code}
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.sp('my', -2),
                        cm.display('inline-block'),
                        cm.sp('py', 2),
                        cm.textColor('primary'),
                        cm.when({ on: 'hover' }).textColor('secondary'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {formatDate(stay.check_in)} → {formatDate(stay.check_out)}
                    </Link>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.whiteSpace('nowrap'),
                        cm.cornerRadius('default'),
                        cm.borderWidth(),
                        stayChipClass(stay.status),
                      )}
                    >
                      {t(
                        'reservationStatus.' + stay.status,
                        {},
                        { defaultValue: stay.status.replace(/_/g, ' ') },
                      )}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.sp('pt', 2),
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.textSize('xs'),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant', undefined, 30),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.fontFamily('mono')}>{stay.confirmation_code}</span>
                    <span className={cm.fontWeight('semibold') + ' ' + cm.textColor('primary')}>
                      {formatCents(stay.total_cents)}
                    </span>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}
