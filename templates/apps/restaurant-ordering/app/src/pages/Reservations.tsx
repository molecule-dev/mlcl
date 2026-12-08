import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Alert, PromptDialog } from '@molecule/app-ui-react'

import { unwrapList } from '../lib/unwrap.js'

type ReservationStatus = 'confirmed' | 'seated' | 'waitlist' | 'cancelled' | 'no_show'

interface ApiReservation {
  id: string
  scheduled_for: string
  party_size: number
  status: ReservationStatus
  notes?: string | null
  table_id?: string | null
}

const STATUS_TONE: Record<ReservationStatus, string> = {
  get confirmed() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get seated() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get waitlist() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get cancelled() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get no_show() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
}

const STATUS_OPTIONS: ReservationStatus[] = [
  'confirmed',
  'seated',
  'waitlist',
  'cancelled',
  'no_show',
]

function fmtTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  } catch (_error) {
    // invalid ISO string — return raw value as fallback
    return iso
  }
}

function partyNameFromNotes(notes?: string | null): string {
  if (!notes) return ''
  const dash = notes.indexOf(' — ')
  return dash >= 0 ? notes.slice(0, dash) : notes
}

function detailsFromNotes(notes?: string | null): string {
  if (!notes) return ''
  const dash = notes.indexOf(' — ')
  return dash >= 0 ? notes.slice(dash + 3) : ''
}

export function Reservations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<'all' | ReservationStatus>('all')
  const [reservations, setReservations] = useState<ReadonlyArray<ApiReservation>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [addStage, setAddStage] = useState<'idle' | 'name' | 'size' | 'when'>('idle')
  const [pendingParty, setPendingParty] = useState({ name: '', size: 2 })
  const [promptError, setPromptError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const url = filter === 'all' ? '/api/reservations' : `/api/reservations?status=${filter}`
      const res = await http.get(url)
      setReservations(unwrapList<ApiReservation>(res))
    } catch (error) {
      logError('reservations.load', error)
      setError(t('reservations.loadError', {}, { defaultValue: 'Could not load reservations.' }))
    } finally {
      setLoading(false)
    }
  }, [filter, http, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const handleAdd = useCallback(() => {
    setPendingParty({ name: '', size: 2 })
    setPromptError(null)
    setAddStage('name')
  }, [])

  const closeNameDialog = useCallback(() => {
    // PromptDialog fires onClose after EVERY fulfilled submit — when the
    // submit already advanced us to the next step, this must not undo it.
    setAddStage((cur) => (cur === 'name' ? 'idle' : cur))
  }, [])

  const closeSizeDialog = useCallback(() => {
    setAddStage((cur) => (cur === 'size' ? 'idle' : cur))
  }, [])

  const closeAdd = useCallback(() => {
    setPromptError(null)
    setAddStage('idle')
  }, [])

  const submitName = useCallback(
    (value: string): void | Promise<void> => {
      const name = value.trim()
      if (!name) {
        setPromptError(
          t('reservations.nameRequired', {}, { defaultValue: 'Party name is required.' }),
        )
        return Promise.reject(new Error('party name is required'))
      }
      setPromptError(null)
      setPendingParty({ name, size: 2 })
      setAddStage('size')
      return undefined
    },
    [t],
  )

  const submitSize = useCallback(
    (value: string): void | Promise<void> => {
      const size = Number(value.trim() || '2')
      if (!Number.isFinite(size) || size <= 0) {
        setPromptError(
          t(
            'reservations.partySizeInvalid',
            {},
            { defaultValue: 'Enter a party size of 1 or more.' },
          ),
        )
        return Promise.reject(new Error('invalid party size'))
      }
      setPromptError(null)
      setPendingParty((prev) => ({ ...prev, size }))
      setAddStage('when')
      return undefined
    },
    [t],
  )

  const submitWhen = useCallback(
    (value: string): void | Promise<void> => {
      const when = value.trim()
      const scheduled = when ? new Date(when) : new Date()
      if (Number.isNaN(scheduled.getTime())) {
        setPromptError(
          t('reservations.whenInvalid', {}, { defaultValue: 'Enter a valid date and time.' }),
        )
        return Promise.reject(new Error('invalid date'))
      }
      setPromptError(null)
      setAddStage('idle')
      setBusy(true)
      setError(null)
      return (async () => {
        try {
          await http.post('/api/reservations', {
            party_name: pendingParty.name,
            party_size: pendingParty.size,
            scheduled_for: scheduled.toISOString(),
          })
          void track({ name: 'reservation.created', properties: { partySize: pendingParty.size } })
          await reload()
        } catch (error) {
          logError('reservations.add', error)
          setError(
            t('reservations.addError', {}, { defaultValue: 'Could not create reservation.' }),
          )
        } finally {
          setBusy(false)
        }
      })()
    },
    [http, pendingParty, reload, t],
  )

  const handleStatus = useCallback(
    async (id: string, status: ReservationStatus) => {
      setBusy(true)
      setError(null)
      try {
        await http.put(`/api/reservations/${id}/status`, { status })
        void track({
          name: 'reservation.status_updated',
          properties: { reservationId: id, status },
        })
        await reload()
      } catch (error) {
        logError('reservations.updateStatus', error)
        setError(t('reservations.statusError', {}, { defaultValue: 'Could not update status.' }))
      } finally {
        setBusy(false)
      }
    },
    [http, reload, t],
  )

  const counts = useMemo(
    () => ({
      confirmed: reservations.filter((r) => r.status === 'confirmed').length,
      seated: reservations.filter((r) => r.status === 'seated').length,
      waitlist: reservations.filter((r) => r.status === 'waitlist').length,
    }),
    [reservations],
  )

  const sorted = [...reservations].sort((a, b) =>
    (a.scheduled_for ?? '').localeCompare(b.scheduled_for ?? ''),
  )

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header
        className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('reservations.eyebrow', {}, { defaultValue: 'Bookings' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('display'),
            )}
          >
            {t('reservations.heading', {}, { defaultValue: 'Reservations' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'reservations.subheading',
              {},
              {
                defaultValue:
                  'Track confirmed and waitlisted bookings — change status as guests arrive.',
              },
            )}
          </p>
        </div>
        <button
          onClick={handleAdd}
          disabled={busy}
          type="button"
          data-testid="reservations-add"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.transition('colors'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('reservations.addBooking', {}, { defaultValue: 'New booking' })}
        </button>
      </header>

      {error ? (
        <p
          data-testid="reservations-error"
          className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}
        >
          {error}
        </p>
      ) : null}

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(3),
        )}
      >
        <Stat
          tint="success"
          icon="check_circle"
          label={t('reservations.confirmedLabel', {}, { defaultValue: 'Confirmed' })}
          value={String(counts.confirmed)}
        />
        <Stat
          tint="primary"
          icon="event_seat"
          label={t('reservations.seatedLabel', {}, { defaultValue: 'Seated' })}
          value={String(counts.seated)}
        />
        <Stat
          tint="warning"
          icon="hourglass_empty"
          label={t('reservations.waitlistLabel', {}, { defaultValue: 'Waitlist' })}
          value={String(counts.waitlist)}
        />
      </section>

      <nav className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
        {(['all', ...STATUS_OPTIONS] as const).map((s) => {
          const active = filter === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => setFilter(s)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.roundedFull,
                cm.transition('colors'),
                active
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              {t(
                `reservations.filter.${s}`,
                {},
                { defaultValue: s.replace(/^./, (c) => c.toUpperCase()) },
              )}
            </button>
          )
        })}
      </nav>

      {loading && reservations.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('reservations.loading', {}, { defaultValue: 'Loading reservations…' })}
        </p>
      ) : reservations.length === 0 ? (
        <p
          data-testid="reservations-empty"
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
        >
          {t('reservations.empty', {}, { defaultValue: 'No reservations match this filter.' })}
        </p>
      ) : (
        <div
          className={cm.cn(
            cm.stack(2),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          {sorted.map((r) => (
            <article
              key={r.id}
              data-testid={`reservations-row-${r.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.when({ last: true }).borderWidth(0),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(20),
                  cm.flex({ direction: 'col', align: 'center' }),
                  cm.textColor('primary'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.fontFamily('display'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {fmtTime(r.scheduled_for)}
                </span>
              </div>
              <div className={cm.flex1}>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.fontFamily('display'),
                  )}
                >
                  {partyNameFromNotes(r.notes)} · {r.party_size}
                </p>
                {detailsFromNotes(r.notes) && (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.italic,
                    )}
                  >
                    {detailsFromNotes(r.notes)}
                  </p>
                )}
              </div>
              <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                {STATUS_OPTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleStatus(r.id, s)}
                    disabled={busy || r.status === s}
                    data-testid={`reservations-${r.id}-${s}`}
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(50),
                      cm.when({ on: 'disabled' }).cursor('not-allowed'),
                      r.status === s
                        ? STATUS_TONE[s]
                        : cm.cn(
                            cm.bgColor('surface-container'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                          ),
                    )}
                  >
                    {t(`reservations.status.${s}`, {}, { defaultValue: s.replace(/_/g, ' ') })}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      <PromptDialog
        open={addStage === 'name'}
        onClose={closeNameDialog}
        title={t('reservations.addBooking', {}, { defaultValue: 'New booking' })}
        description={t('reservations.namePrompt', {}, { defaultValue: 'Party name' })}
        placeholder={t('reservations.namePrompt', {}, { defaultValue: 'Party name' })}
        confirmLabel={t('common.confirm', {}, { defaultValue: 'Confirm' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="reservations-add-name-input"
        confirmMolId="reservations-add-name-confirm"
        cancelMolId="reservations-add-name-cancel"
        onSubmit={submitName}
      >
        {promptError ? <Alert status="error">{promptError}</Alert> : null}
      </PromptDialog>

      <PromptDialog
        open={addStage === 'size'}
        onClose={closeSizeDialog}
        title={t('reservations.addBooking', {}, { defaultValue: 'New booking' })}
        description={t('reservations.partyPrompt', {}, { defaultValue: 'Party size' })}
        placeholder={t('reservations.partyPrompt', {}, { defaultValue: 'Party size' })}
        confirmLabel={t('common.confirm', {}, { defaultValue: 'Confirm' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="reservations-add-size-input"
        confirmMolId="reservations-add-size-confirm"
        cancelMolId="reservations-add-size-cancel"
        onSubmit={submitSize}
      >
        {promptError ? <Alert status="error">{promptError}</Alert> : null}
      </PromptDialog>

      <PromptDialog
        open={addStage === 'when'}
        onClose={closeAdd}
        title={t('reservations.addBooking', {}, { defaultValue: 'New booking' })}
        description={t(
          'reservations.whenPrompt',
          {},
          { defaultValue: 'When? (e.g. 2026-05-10 19:00)' },
        )}
        placeholder={t(
          'reservations.whenPrompt',
          {},
          { defaultValue: 'When? (e.g. 2026-05-10 19:00)' },
        )}
        confirmLabel={t('common.confirm', {}, { defaultValue: 'Confirm' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="reservations-add-when-input"
        confirmMolId="reservations-add-when-confirm"
        cancelMolId="reservations-add-when-cancel"
        onSubmit={submitWhen}
      >
        {promptError ? <Alert status="error">{promptError}</Alert> : null}
      </PromptDialog>
    </div>
  )
}

function Stat({
  tint,
  icon,
  label,
  value,
}: {
  tint: 'success' | 'primary' | 'warning'
  icon: string
  label: string
  value: string
}) {
  const cm = getClassMap()
  const tintClass =
    tint === 'success'
      ? cm.textColor('success')
      : tint === 'primary'
        ? cm.textColor('primary')
        : cm.textColor('warning')
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
      )}
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.bgColor('surface'),
            cm.cornerRadius('xl'),
            cm.shadow('sm'),
            tintClass,
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
            {icon}
          </span>
        </div>
      </div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.sp('mt', 4),
          cm.sp('mb', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.fontFamily('display'),
        )}
      >
        {value}
      </p>
    </div>
  )
}
