import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { RequestStatusPill } from '../components/RequestStatusPill.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Shift {
  id: string
  staff_id: string | null
  staff_name: string
  staff_initial: string
  is_open: boolean
  role: string
  date: string
  start_time: string
  end_time: string
  time_label: string
  duration_hours: number
  published: boolean
  notes: string
  assigned_via: string
  availability_warning: string | null
}

interface SwapRequestRow {
  id: string
  kind: 'swap' | 'drop'
  shift_id: string
  requester_name: string
  requester_initial: string
  target_name: string
  status: 'pending' | 'approved' | 'denied'
  note: string
  submitted_at: string
}

interface ClaimRow {
  id: string
  staff_name: string
  staff_initial: string
  status: 'pending' | 'approved' | 'denied'
  submitted_at: string
}

interface StaffOption {
  id: string
  name: string
  role: string
}

const ASSIGNED_VIA_LABEL: Record<string, string> = {
  assigned: 'Scheduled by manager',
  claim: 'Claimed via open shift',
  swap: 'Arrived via swap',
}

export function ShiftDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [shift, setShift] = useState<Shift | null>(null)
  const [swaps, setSwaps] = useState<SwapRequestRow[]>([])
  const [claims, setClaims] = useState<ClaimRow[]>([])
  const [staff, setStaff] = useState<StaffOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [acting, setActing] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [requesting, setRequesting] = useState(false)
  const [requestError, setRequestError] = useState<string | null>(null)
  const [requestDraft, setRequestDraft] = useState<{
    kind: 'swap' | 'drop'
    target_staff_id: string
    note: string
  }>({
    kind: 'drop',
    target_staff_id: '',
    note: '',
  })
  const [proposing, setProposing] = useState<string | null>(null)
  const [proposeError, setProposeError] = useState<string | null>(null)

  function refresh(): Promise<void> {
    if (!id) return Promise.resolve()
    return Promise.all([
      http.get(`/api/shifts/${id}`),
      http.get(`/api/swap-requests?staff_id=${shift?.staff_id ?? ''}`),
      http.get(`/api/claims?shift_id=${id}`),
      http.get('/api/staff'),
    ])
      .then(([sRes, wRes, cRes, stRes]) => {
        const loaded = unwrapSingle<Shift>(sRes)
        setShift(loaded)
        setSwaps(unwrapList<SwapRequestRow>(wRes).filter((w) => w.shift_id === id))
        setClaims(unwrapList<ClaimRow>(cRes))
        setStaff(unwrapList<StaffOption>(stRes))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
  }

  useEffect(() => {
    let cancelled = false
    if (!id) return
    setLoading(true)
    Promise.all([
      http.get(`/api/shifts/${id}`).catch(() => null),
      http.get('/api/staff').catch(() => null),
      http.get(`/api/claims?shift_id=${id}`).catch(() => null),
    ])
      .then(async ([sRes, stRes, cRes]) => {
        if (cancelled || !sRes) return
        const loaded = unwrapSingle<Shift>(sRes)
        setShift(loaded)
        setStaff(unwrapList<StaffOption>(stRes))
        setClaims(unwrapList<ClaimRow>(cRes))
        if (loaded?.staff_id) {
          const wRes = await http
            .get(`/api/swap-requests?staff_id=${loaded.staff_id}`)
            .catch(() => null)
          if (wRes && !cancelled) {
            setSwaps(unwrapList<SwapRequestRow>(wRes).filter((w) => w.shift_id === id))
          }
        }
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
  }, [http, id, t])

  const activeSwaps = useMemo(() => swaps.filter((w) => w.status === 'pending'), [swaps])

  async function reviewSwap(swapId: string, status: 'approved' | 'denied'): Promise<void> {
    setActing(swapId)
    setError(null)
    try {
      await http.patch(`/api/swap-requests/${swapId}`, { status })
      void track({
        name: status === 'approved' ? 'swap.approved' : 'swap.denied',
        properties: { request_id: swapId, shift_id: shift?.id },
      })
      await refresh()
    } catch (_err) {
      setError(t('swaps.actionFailed', {}, { defaultValue: 'Action failed.' }))
    } finally {
      setActing(null)
    }
  }

  async function reviewClaim(claimId: string, status: 'approved' | 'denied'): Promise<void> {
    setActing(claimId)
    setError(null)
    try {
      await http.patch(`/api/claims/${claimId}`, { status })
      void track({
        name: status === 'approved' ? 'claim.approved' : 'claim.denied',
        properties: { claim_id: claimId, shift_id: shift?.id },
      })
      await refresh()
    } catch (_err) {
      setError(t('claims.actionFailed', {}, { defaultValue: 'Action failed.' }))
    } finally {
      setActing(null)
    }
  }

  async function submitRequest(): Promise<void> {
    if (!shift) return
    setRequestError(null)
    if (!shift.staff_id) return
    if (requestDraft.kind === 'swap' && !requestDraft.target_staff_id) {
      setRequestError(
        t(
          'shiftDetail.targetRequired',
          {},
          { defaultValue: 'Pick a teammate to hand the shift to.' },
        ),
      )
      return
    }
    setRequesting(true)
    try {
      const created = await http.post('/api/swap-requests', {
        kind: requestDraft.kind,
        from_shift: shift.id,
        requester_staff_id: shift.staff_id,
        target_staff_id: requestDraft.kind === 'swap' ? requestDraft.target_staff_id : null,
        note: requestDraft.note || '',
      })
      const request = unwrapSingle<{ id: string }>(created)
      void track({
        name: 'swap.requested',
        properties: {
          request_id: request?.id,
          shift_id: shift.id,
          kind: requestDraft.kind,
          target_staff_id:
            requestDraft.kind === 'swap' ? requestDraft.target_staff_id || undefined : undefined,
        },
      })
      setRequestDraft({ kind: 'drop', target_staff_id: '', note: '' })
      await refresh()
    } catch (err) {
      const msg =
        (err && typeof err === 'object' && 'message' in err ? String(err.message) : '') ||
        t('shiftDetail.requestFailed', {}, { defaultValue: 'Failed to submit the request.' })
      setRequestError(msg)
    } finally {
      setRequesting(false)
    }
  }

  async function removeShift(): Promise<void> {
    if (!shift) return
    setActing('delete')
    try {
      await http.delete(`/api/shifts/${shift.id}`)
      void track({ name: 'shift.deleted', properties: { shift_id: shift.id, role: shift.role } })
      navigate('/schedule')
    } catch (_err) {
      setError(t('shiftDetail.deleteFailed', {}, { defaultValue: 'Delete failed.' }))
      setConfirmingDelete(false)
    } finally {
      setActing(null)
    }
  }

  // Eligible backup workers (design: "Eligible Replacement Pool") — every
  // teammate except the current assignee. Proposing a backup posts a real
  // swap request targeting them; broadcast posts one per eligible worker.
  const eligibleBackups = useMemo(
    () => (shift ? staff.filter((s) => s.id !== shift.staff_id) : []),
    [staff, shift],
  )

  async function proposeBackup(targetStaffId: string): Promise<void> {
    if (!shift || !shift.staff_id) return
    setProposing(targetStaffId)
    setProposeError(null)
    try {
      const created = await http.post('/api/swap-requests', {
        kind: 'swap',
        from_shift: shift.id,
        requester_staff_id: shift.staff_id,
        target_staff_id: targetStaffId,
        note: t('shiftDetail.backupNote', {}, { defaultValue: 'Backup reassignment request' }),
      })
      const request = unwrapSingle<{ id: string }>(created)
      void track({
        name: 'swap.requested',
        properties: {
          request_id: request?.id,
          shift_id: shift.id,
          kind: 'swap',
          target_staff_id: targetStaffId,
          broadcast: false,
        },
      })
      await refresh()
    } catch (_err) {
      setProposeError(
        t('shiftDetail.requestFailed', {}, { defaultValue: 'Failed to submit the request.' }),
      )
    } finally {
      setProposing(null)
    }
  }

  async function broadcastBackups(): Promise<void> {
    if (!shift || !shift.staff_id) return
    setProposing('all')
    setProposeError(null)
    let failures = 0
    try {
      for (const worker of eligibleBackups) {
        try {
          await http.post('/api/swap-requests', {
            kind: 'swap',
            from_shift: shift.id,
            requester_staff_id: shift.staff_id,
            target_staff_id: worker.id,
            note: t('shiftDetail.backupNote', {}, { defaultValue: 'Backup reassignment request' }),
          })
        } catch (_error) {
          // Intentional per-worker noop: a failed broadcast is counted and
          // surfaced once below as shiftDetail.broadcastPartial.
          failures += 1
        }
      }
      void track({
        name: 'swap.broadcast',
        properties: { shift_id: shift.id, recipients: eligibleBackups.length, failures },
      })
      await refresh()
    } finally {
      setProposing(null)
      if (failures > 0) {
        setProposeError(
          t(
            'shiftDetail.broadcastPartial',
            { count: failures },
            { defaultValue: '{{count}} broadcast(s) failed — retry the ones still missing.' },
          ),
        )
      }
    }
  }

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  if (error || !shift)
    return (
      <div className={cm.cn(cm.sp('p', 8))}>
        <LoadErrorBanner
          message={error ?? t('shiftDetail.notFound', {}, { defaultValue: 'Shift not found.' })}
        >
          <Link
            to="/schedule"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary-dark'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('shiftDetail.backToSchedule', {}, { defaultValue: '← Back to schedule' })}
          </Link>
        </LoadErrorBanner>
      </div>
    )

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
      <Link
        to="/schedule"
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textColor('primary-dark'),
          cm.when({ on: 'hover' }).textColor('primary-container'),
          cm.transition('colors'),
        )}
      >
        {t('shiftDetail.backToSchedule', {}, { defaultValue: '← Back to schedule' })}
      </Link>

      <header className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {shift.date} · {shift.time_label}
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
            {shift.role} {t('common.shiftNoun', {}, { defaultValue: 'shift' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {shift.duration_hours}{' '}
            {t('shiftDetail.hours', { count: shift.duration_hours }, { defaultValue: 'h' })} ·{' '}
            {ASSIGNED_VIA_LABEL[shift.assigned_via] ?? shift.assigned_via}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              shift.published
                ? cm.cn(
                    cm.bgColor({ var: '--color-published-bg' }),
                    cm.textColor({ var: '--color-published' }),
                  )
                : cm.cn(
                    cm.bgColor({ var: '--color-draft-bg' }),
                    cm.textColor({ var: '--color-draft' }),
                  ),
            )}
            data-mol-id="shift-detail-publish-state"
          >
            {shift.published
              ? t('schedule.state.published', {}, { defaultValue: 'Published' })
              : t('common.draft', {}, { defaultValue: 'Draft' })}
          </span>
          {confirmingDelete ? (
            <span
              data-mol-id="shift-detail-delete-confirm"
              className={cm.flex({ align: 'center', gap: 'sm' })}
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('error'),
                )}
              >
                {t('shiftDetail.deletePrompt', {}, { defaultValue: 'Delete this shift?' })}
              </span>
              <button
                type="button"
                data-mol-id="shift-detail-delete-confirm-yes"
                onClick={removeShift}
                disabled={acting === 'delete'}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('error'),
                  cm.textColor('on-error'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {acting === 'delete'
                  ? t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })
                  : t('shiftDetail.deleteYes', {}, { defaultValue: 'Yes, delete' })}
              </button>
              <button
                type="button"
                data-mol-id="shift-detail-delete-confirm-no"
                onClick={() => setConfirmingDelete(false)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
            </span>
          ) : (
            <button
              type="button"
              data-mol-id="shift-detail-delete"
              onClick={() => setConfirmingDelete(true)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('lg'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
                cm.when({ on: 'hover' }).bgColor('error', 15),
                cm.transition('colors'),
              )}
            >
              {t('common.delete', {}, { defaultValue: 'Delete' })}
            </button>
          )}
        </div>
      </header>

      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.stack(5),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('shiftDetail.assignmentHeading', {}, { defaultValue: 'Assignment' })}
          </h2>
          {shift.is_open ? (
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 50),
                cm.bgColor('surface-container-low'),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary-dark'),
                )}
              >
                {t('shiftDetail.openShift', {}, { defaultValue: 'Open shift — awaiting a claim' })}
              </p>
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'shiftDetail.openHint',
                  {},
                  { defaultValue: 'Staff can claim it from Open shifts; approve a claim below.' },
                )}
              </p>
            </div>
          ) : (
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
              <span
                className={cm.cn(
                  cm.display('grid'),
                  cm.h(12),
                  cm.w(12),
                  cm.placeItems('center'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary-dark'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                )}
              >
                {shift.staff_initial}
              </span>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {shift.staff_name}
                </p>
                {shift.availability_warning ? (
                  <p
                    data-mol-id="shift-detail-availability-warning"
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('xs'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.cornerRadius('full'),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.fontWeight('bold'),
                      cm.bgColor({ var: '--color-warn-flag-bg' }),
                      cm.textColor({ var: '--color-warn-flag' }),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                      aria-hidden="true"
                    >
                      warning
                    </span>
                    {shift.availability_warning === 'blackout_date'
                      ? t(
                          'shiftDetail.blackoutWarning',
                          {},
                          { defaultValue: 'Black-out date for this person' },
                        )
                      : t(
                          'shiftDetail.availabilityWarning',
                          {},
                          { defaultValue: 'Outside declared availability' },
                        )}
                  </p>
                ) : null}
              </div>
            </div>
          )}
          {shift.notes ? (
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('shiftDetail.notes', {}, { defaultValue: 'Notes' })}
              </p>
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {shift.notes}
              </p>
            </div>
          ) : null}

          {!shift.is_open ? (
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.stack(3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('shiftDetail.requestHeading', {}, { defaultValue: 'Request a swap or drop' })}
              </p>
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                {(['drop', 'swap'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setRequestDraft({ ...requestDraft, kind })}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.transition('colors'),
                      requestDraft.kind === kind
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                        : cm.cn(
                            cm.bgColor('surface-container-lowest'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                          ),
                    )}
                  >
                    {kind === 'drop'
                      ? t('shiftDetail.drop', {}, { defaultValue: 'Drop' })
                      : t('shiftDetail.swap', {}, { defaultValue: 'Swap' })}
                  </button>
                ))}
              </div>
              {requestDraft.kind === 'swap' ? (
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
                    {t('shiftDetail.handTo', {}, { defaultValue: 'Hand to' })}
                  </span>
                  <select
                    value={requestDraft.target_staff_id}
                    onChange={(e) =>
                      setRequestDraft({ ...requestDraft, target_staff_id: e.target.value })
                    }
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 30),
                      cm.bgColor('surface-container-lowest'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    <option value="">
                      {t('shiftDetail.pickTeammate', {}, { defaultValue: 'Pick a teammate…' })}
                    </option>
                    {staff
                      .filter((s) => s.id !== shift.staff_id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {s.role}
                        </option>
                      ))}
                  </select>
                </label>
              ) : null}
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
                  {t('shiftDetail.noteLabel', {}, { defaultValue: 'Note' })}
                </span>
                <input
                  type="text"
                  value={requestDraft.note}
                  onChange={(e) => setRequestDraft({ ...requestDraft, note: e.target.value })}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.outline('none'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                />
              </label>
              {requestError ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('error'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {requestError}
                </p>
              ) : null}
              <button
                type="button"
                data-mol-id="shift-detail-submit-request"
                onClick={submitRequest}
                disabled={requesting}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {requesting
                  ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
                  : t('shiftDetail.submitRequest', {}, { defaultValue: 'Submit request' })}
              </button>
            </div>
          ) : null}
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('shiftDetail.requestsHeading', {}, { defaultValue: 'Swap & drop requests' })}
          </h2>
          {activeSwaps.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('shiftDetail.noRequests', {}, { defaultValue: 'No open requests on this shift.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
              {activeSwaps.map((w) => (
                <li
                  key={w.id}
                  data-mol-id={`shift-detail-swap-${w.id}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                  )}
                >
                  <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {w.requester_name}{' '}
                        {w.kind === 'drop'
                          ? t('dashboard.wantsToDrop', {}, { defaultValue: 'wants to drop' })
                          : t('dashboard.wantsToSwap', {}, { defaultValue: 'wants to swap' })}
                        {w.target_name ? ` → ${w.target_name}` : ''}
                      </p>
                      {w.note ? (
                        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                          {w.note}
                        </p>
                      ) : null}
                    </div>
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <button
                        type="button"
                        onClick={() => reviewSwap(w.id, 'approved')}
                        disabled={acting === w.id}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.when({ on: 'hover' }).opacity(90),
                          cm.transition('opacity'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {t('common.approve', {}, { defaultValue: 'Approve' })}
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewSwap(w.id, 'denied')}
                        disabled={acting === w.id}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('error', 10),
                          cm.textColor('error'),
                          cm.when({ on: 'hover' }).bgColor('error', 15),
                          cm.transition('colors'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {t('common.deny', {}, { defaultValue: 'Deny' })}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h2
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('shiftDetail.claimsHeading', {}, { defaultValue: 'Claims' })}
          </h2>
          {claims.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'shiftDetail.noClaims',
                {},
                { defaultValue: 'Nobody has claimed this shift yet.' },
              )}
            </p>
          ) : (
            <ul className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
              {claims.map((c) => (
                <li
                  key={c.id}
                  data-mol-id={`shift-detail-claim-${c.id}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                  )}
                >
                  <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.display('grid'),
                        cm.h(9),
                        cm.w(9),
                        cm.placeItems('center'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary-dark'),
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                      )}
                    >
                      {c.staff_initial}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {c.staff_name}
                    </span>
                  </span>
                  {c.status === 'pending' ? (
                    <span className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <button
                        type="button"
                        onClick={() => reviewClaim(c.id, 'approved')}
                        disabled={acting === c.id}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.when({ on: 'hover' }).opacity(90),
                          cm.transition('opacity'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {t('common.approve', {}, { defaultValue: 'Approve' })}
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewClaim(c.id, 'denied')}
                        disabled={acting === c.id}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('error', 10),
                          cm.textColor('error'),
                          cm.when({ on: 'hover' }).bgColor('error', 15),
                          cm.transition('colors'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {t('common.deny', {}, { defaultValue: 'Deny' })}
                      </button>
                    </span>
                  ) : (
                    <RequestStatusPill status={c.status} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Eligible backup workers (design: Eligible Replacement Pool) */}
        <section
          data-mol-id="shift-detail-backup-workers"
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(12),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' }),
              cm.sp('mb', 4),
            )}
          >
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('shiftDetail.backupHeading', {}, { defaultValue: 'Eligible backup workers' })}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'shiftDetail.backupSubheading',
                  { count: eligibleBackups.length },
                  {
                    defaultValue:
                      '{{count}} teammates available for instant reassignment on this shift.',
                  },
                )}
              </p>
            </div>
            <button
              type="button"
              data-mol-id="shift-detail-backup-broadcast"
              onClick={() => void broadcastBackups()}
              disabled={
                !shift || !shift.staff_id || eligibleBackups.length === 0 || proposing !== null
              }
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary', 10),
                cm.textColor('primary-dark'),
                cm.when({ on: 'hover' }).bgColor('primary', 15),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {proposing === 'all'
                ? t('shiftDetail.broadcastingEllipsis', {}, { defaultValue: 'Broadcasting…' })
                : t('shiftDetail.broadcastAll', {}, { defaultValue: 'Broadcast to all' })}
            </button>
          </div>
          {proposeError ? (
            <p
              data-mol-id="shift-detail-backup-error"
              role="alert"
              className={cm.cn(
                cm.sp('mb', 3),
                cm.textSize('xs'),
                cm.textColor('error'),
                cm.fontWeight('semibold'),
              )}
            >
              {proposeError}
            </p>
          ) : null}
          {!shift || !shift.staff_id ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'shiftDetail.backupNeedsAssignee',
                {},
                {
                  defaultValue:
                    'Assign the shift to a requester first — a backup proposal moves their assignment.',
                },
              )}
            </p>
          ) : eligibleBackups.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'shiftDetail.backupEmpty',
                {},
                { defaultValue: 'No other teammates are on the roster yet.' },
              )}
            </p>
          ) : (
            <ul
              className={cm.cn(
                cm.display('grid'),
                cm.gap(3),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'xl' }).gridColumns(3),
              )}
            >
              {eligibleBackups.map((worker) => (
                <li
                  key={worker.id}
                  data-mol-id={`shift-detail-backup-${worker.id}`}
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.bgColor('surface-container-low'),
                    cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.display('grid'),
                        cm.h(9),
                        cm.w(9),
                        cm.flexShrink(0),
                        cm.placeItems('center'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary-dark'),
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                      )}
                    >
                      {worker.name
                        .split(' ')
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </span>
                    <span className={cm.cn(cm.minW(0))}>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.display('block'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                        )}
                      >
                        {worker.name}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.display('block'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {worker.role}
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    data-mol-id={`shift-detail-backup-propose-${worker.id}`}
                    onClick={() => void proposeBackup(worker.id)}
                    disabled={proposing !== null}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.flexShrink(0),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.transition('opacity'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {proposing === worker.id
                      ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
                      : t('shiftDetail.proposeSwap', {}, { defaultValue: 'Propose swap' })}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
