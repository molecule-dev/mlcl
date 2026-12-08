import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface OpenShift {
  id: string
  role: string
  date: string
  start_time: string
  end_time: string
  time_label: string
  duration_hours: number
  published: boolean
  notes: string
}

interface StaffOption {
  id: string
  name: string
  avatar_initial: string
  role: string
}

interface ClaimRow {
  id: string
  shift_id: string
  staff_name: string
  status: 'pending' | 'approved' | 'denied'
}

const DAY_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

export function OpenShifts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [shifts, setShifts] = useState<OpenShift[]>([])
  const [staff, setStaff] = useState<StaffOption[]>([])
  const [claims, setClaims] = useState<ClaimRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actingId, setActingId] = useState<string | null>(null)
  const [claimFor, setClaimFor] = useState<OpenShift | null>(null)
  const [claimStaffId, setClaimStaffId] = useState('')
  const [claimError, setClaimError] = useState<string | null>(null)

  function refresh(): Promise<void> {
    return Promise.all([
      http.get('/api/open-shifts'),
      http.get('/api/staff'),
      http.get('/api/claims'),
    ])
      .then(([oRes, sRes, cRes]) => {
        setShifts(unwrapList<OpenShift>(oRes))
        setStaff(unwrapList<StaffOption>(sRes))
        setClaims(unwrapList<ClaimRow>(cRes))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/open-shifts').catch(() => null),
      http.get('/api/staff').catch(() => null),
      http.get('/api/claims').catch(() => null),
    ])
      .then(([oRes, sRes, cRes]) => {
        if (cancelled) return
        setShifts(unwrapList<OpenShift>(oRes))
        setStaff(unwrapList<StaffOption>(sRes))
        setClaims(unwrapList<ClaimRow>(cRes))
      })
      .catch(() => {
        if (!cancelled) setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  function myClaim(shiftId: string): ClaimRow | undefined {
    return claims.find((c) => c.shift_id === shiftId && c.status === 'pending')
  }

  async function submitClaim(): Promise<void> {
    if (!claimFor) return
    setClaimError(null)
    if (!claimStaffId) {
      setClaimError(t('openShifts.pickStaff', {}, { defaultValue: 'Pick who is claiming.' }))
      return
    }
    setActingId(claimFor.id)
    try {
      const created = await http.post('/api/claims', {
        shift_id: claimFor.id,
        staff_id: claimStaffId,
      })
      const claim = unwrapSingle<{ id: string }>(created)
      void track({
        name: 'claim.submitted',
        properties: { claim_id: claim?.id, shift_id: claimFor.id, staff_id: claimStaffId },
      })
      setClaimFor(null)
      setClaimStaffId('')
      await refresh()
    } catch (err) {
      const msg =
        (err && typeof err === 'object' && 'message' in err ? String(err.message) : '') ||
        t('openShifts.claimFailed', {}, { defaultValue: 'Claim failed.' })
      setClaimError(msg)
    } finally {
      setActingId(null)
    }
  }

  const sorted = [...shifts].sort(
    (a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time),
  )

  // Date-grouped claim board (design: "Saturday, Oct 25 (Weekend Volume
  // Peak)") — one header per day with an open-count chip, and a weekend
  // volume annotation so rush days surface before scheduling.
  const dateGroups = useMemo(() => {
    const groups: { date: string; label: string; weekend: boolean; shifts: OpenShift[] }[] = []
    for (const s of sorted) {
      const last = groups[groups.length - 1]
      if (last && last.date === s.date) {
        last.shifts.push(s)
        continue
      }
      const asUtc = new Date(`${s.date}T00:00:00Z`)
      const weekday = asUtc.getUTCDay()
      groups.push({
        date: s.date,
        label: Number.isNaN(asUtc.getTime()) ? s.date : DAY_FORMATTER.format(asUtc),
        weekend: weekday === 0 || weekday === 6,
        shifts: [s],
      })
    }
    return groups
  }, [sorted])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.when({ from: 'sm' }).sp('py', 8),
        cm.stack(6),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-dark'),
          )}
        >
          {t('openShifts.eyebrow', {}, { defaultValue: 'Claim board' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('openShifts.heading', {}, { defaultValue: 'Open shifts' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'openShifts.subheading',
            {},
            {
              defaultValue:
                'Published shifts without an assignee — claim one and the manager approves.',
            },
          )}
        </p>
      </header>

      {loading ? (
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : error ? (
        <LoadErrorBanner message={error} onRetry={refresh} />
      ) : sorted.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t(
            'openShifts.empty',
            {},
            { defaultValue: 'No open shifts — the week is fully staffed.' },
          )}
        </p>
      ) : (
        <div className={cm.stack(8)}>
          {dateGroups.map((group) => (
            <section key={group.date} data-mol-id={`open-shifts-day-${group.date}`}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'sm', wrap: 'wrap' }),
                  cm.sp('mb', 3),
                )}
              >
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {group.label}{' '}
                  {group.weekend ? (
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      (
                      {t(
                        'openShifts.weekendVolumePeak',
                        {},
                        { defaultValue: 'Weekend volume peak' },
                      )}
                      )
                    </span>
                  ) : null}
                </h2>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('md'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {t(
                    'openShifts.dayShiftCount',
                    { count: group.shifts.length },
                    { defaultValue: '{{count}} open shifts' },
                  )}
                </span>
              </div>
              <ul className={cm.grid({ cols: 3, gap: 'md' })}>
                {group.shifts.map((s) => {
                  const mine = myClaim(s.id)
                  return (
                    <li
                      key={s.id}
                      data-mol-id={`open-shift-${s.id}`}
                      className={cm.cn(
                        cm.sp('p', 5),
                        cm.cornerRadius('2xl'),
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(),
                        cm.borderStyle('dashed'),
                        cm.borderColor('outline-variant', undefined, 50),
                        cm.shadow('sm'),
                        cm.stack(3),
                      )}
                    >
                      <div className={cm.flex({ align: 'center', justify: 'between' })}>
                        <span
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('full'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('wider'),
                            cm.bgColor('primary', 10),
                            cm.textColor('primary-dark'),
                          )}
                        >
                          {s.role}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                          )}
                        >
                          {s.duration_hours}
                          {t(
                            'shiftDetail.hours',
                            { count: s.duration_hours },
                            { defaultValue: 'h' },
                          )}
                        </span>
                      </div>
                      <div>
                        <p
                          className={cm.cn(
                            cm.textSize('lg'),
                            cm.fontWeight('extrabold'),
                            cm.tabularNumbers,
                            cm.textColor('on-surface'),
                          )}
                        >
                          {s.time_label}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {group.label}
                        </p>
                      </div>
                      {s.notes ? (
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.lineHeight('relaxed'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {s.notes}
                        </p>
                      ) : null}
                      {mine ? (
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.textColor({ var: '--color-req-pending' }),
                          )}
                        >
                          {t(
                            'openShifts.youClaimed',
                            { name: mine.staff_name },
                            { defaultValue: '{{name}} — awaiting approval' },
                          )}
                        </p>
                      ) : (
                        <button
                          type="button"
                          data-mol-id={`open-shift-claim-${s.id}`}
                          onClick={() => {
                            setClaimFor(s)
                            setClaimError(null)
                          }}
                          className={cm.cn(
                            cm.sp('px', 4),
                            cm.sp('py', 2),
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('xl'),
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.when({ on: 'hover' }).opacity(90),
                            cm.transition('opacity'),
                            cm.w('full'),
                          )}
                        >
                          {t('openShifts.claim', {}, { defaultValue: 'Claim shift' })}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {claimFor ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('openShifts.dialogLabel', {}, { defaultValue: 'Claim this shift' })}
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('grid'),
            cm.placeItems('center'),
            cm.bgColor('black', 40),
            cm.sp('p', 4),
          )}
        >
          <div
            data-mol-id="open-shift-claim-dialog"
            className={cm.cn(
              cm.sp('p', 6),
              cm.w('full'),
              cm.maxW('md'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.shadow('lg'),
              cm.stack(4),
            )}
          >
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('openShifts.dialogHeading', {}, { defaultValue: 'Claim shift' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {claimFor.role} · {claimFor.date} · {claimFor.time_label}
              </p>
            </div>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('openShifts.claimingAs', {}, { defaultValue: 'Claiming as' })}
              </span>
              <select
                value={claimStaffId}
                onChange={(e) => setClaimStaffId(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              >
                <option value="">
                  {t('openShifts.pickStaff', {}, { defaultValue: 'Pick who is claiming.' })}
                </option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.role}
                  </option>
                ))}
              </select>
            </label>
            {claimError ? (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('error'),
                  cm.fontWeight('semibold'),
                )}
              >
                {claimError}
              </p>
            ) : null}
            <div className={cm.flex({ align: 'center', justify: 'end', gap: 'sm' })}>
              <button
                type="button"
                onClick={() => setClaimFor(null)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="button"
                data-mol-id="open-shift-claim-submit"
                onClick={submitClaim}
                disabled={actingId === claimFor.id}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {actingId === claimFor.id
                  ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
                  : t('openShifts.submitClaim', {}, { defaultValue: 'Submit claim' })}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
        {t(
          'openShifts.manageHint',
          {},
          {
            defaultValue: 'Managers approve claims from the shift detail page — ',
          },
        )}{' '}
        <Link
          to="/swap-requests"
          className={cm.cn(
            cm.sp('px', 1),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.cornerRadius('default'),
            cm.textColor('primary-dark'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('openShifts.reviewLink', {}, { defaultValue: 'review pending approvals →' })}
        </Link>
      </p>
    </div>
  )
}
