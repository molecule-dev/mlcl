import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { RequestStatusPill } from '../components/RequestStatusPill.js'
import { unwrapList } from '../lib/unwrap.js'

interface SwapRequestRow {
  id: string
  kind: 'swap' | 'drop'
  shift_id: string
  shift_role: string
  shift_date: string
  shift_time_label: string
  requester_id: string
  requester_name: string
  requester_initial: string
  target_id: string | null
  target_name: string
  status: 'pending' | 'approved' | 'denied'
  note: string
  submitted_at: string
}

interface StaffOption {
  id: string
  name: string
}

type FilterKey = 'pending' | 'all' | 'approved' | 'denied'

const FILTERS: { key: FilterKey; defaultLabel: string }[] = [
  { key: 'pending', defaultLabel: 'Pending' },
  { key: 'all', defaultLabel: 'All' },
  { key: 'approved', defaultLabel: 'Approved' },
  { key: 'denied', defaultLabel: 'Denied' },
]

export function SwapRequests() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [requests, setRequests] = useState<SwapRequestRow[]>([])
  const [staff, setStaff] = useState<StaffOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterKey>('pending')
  const [actingId, setActingId] = useState<string | null>(null)
  const [mineStaffId, setMineStaffId] = useState('')

  function refresh(): Promise<void> {
    return Promise.all([http.get('/api/swap-requests'), http.get('/api/staff')])
      .then(([wRes, sRes]) => {
        setRequests(unwrapList<SwapRequestRow>(wRes))
        setStaff(unwrapList<StaffOption>(sRes))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/swap-requests').catch(() => null),
      http.get('/api/staff').catch(() => null),
    ])
      .then(([wRes, sRes]) => {
        if (cancelled) return
        setRequests(unwrapList<SwapRequestRow>(wRes))
        setStaff(unwrapList<StaffOption>(sRes))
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

  async function review(id: string, status: 'approved' | 'denied'): Promise<void> {
    setActingId(id)
    setError(null)
    try {
      await http.patch(`/api/swap-requests/${id}`, { status })
      void track({
        name: status === 'approved' ? 'swap.approved' : 'swap.denied',
        properties: { request_id: id },
      })
      await refresh()
    } catch (_err) {
      setError(t('swaps.actionFailed', {}, { defaultValue: 'Action failed.' }))
    } finally {
      setActingId(null)
    }
  }

  const filtered = filter === 'all' ? requests : requests.filter((r) => r.status === filter)
  const mine = mineStaffId ? filtered.filter((r) => r.requester_id === mineStaffId) : []
  const incoming = mineStaffId
    ? filtered.filter(
        (r) => r.requester_id !== mineStaffId && (!r.target_id || r.target_id === mineStaffId),
      )
    : filtered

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
            {t('swapRequests.eyebrow', {}, { defaultValue: 'Approvals' })}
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
            {t('swapRequests.heading', {}, { defaultValue: 'Swap requests' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'swapRequests.subheading',
              {},
              {
                defaultValue:
                  'Offer a shift to a teammate or ask to drop it — approval moves the assignment atomically.',
              },
            )}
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
            {t('swapRequests.viewAs', {}, { defaultValue: 'View as' })}
          </span>
          <select
            value={mineStaffId}
            onChange={(e) => setMineStaffId(e.target.value)}
            data-mol-id="swap-requests-view-as"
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
              {t('swapRequests.managerView', {}, { defaultValue: 'Manager (everything)' })}
            </option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'xl' }).gridColumns(3))}>
        <div className={cm.cn(cm.when({ from: 'xl' }).columnSpan(2), cm.stack(6))}>
          <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  filter === f.key
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {t(`swapRequests.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
              </button>
            ))}
          </div>

          {loading ? (
            <p className={cm.cn(cm.textColor('on-surface-variant'))}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : error ? (
            <LoadErrorBanner message={error} onRetry={refresh} />
          ) : (
            <div className={cm.cn(cm.stack(8))}>
              {mineStaffId ? (
                <section
                  className={cm.cn(
                    cm.sp('p', 6),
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
                    {t('swapRequests.mineHeading', {}, { defaultValue: 'My requests' })}
                  </h2>
                  {mine.length === 0 ? (
                    <p
                      className={cm.cn(
                        cm.sp('mt', 4),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('swapRequests.mineEmpty', {}, { defaultValue: 'Nothing requested yet.' })}
                    </p>
                  ) : (
                    <ul className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
                      {mine.map((r) => (
                        <RequestRow
                          key={r.id}
                          r={r}
                          t={t}
                          cm={cm}
                          actingId={actingId}
                          onReview={review}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              ) : null}

              <section
                className={cm.cn(
                  cm.sp('p', 6),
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
                  {mineStaffId
                    ? t('swapRequests.incomingHeading', {}, { defaultValue: 'Incoming & team' })
                    : t('swapRequests.allHeading', {}, { defaultValue: 'All requests' })}
                </h2>
                {incoming.length === 0 ? (
                  <p
                    className={cm.cn(
                      cm.sp('mt', 4),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('swapRequests.empty', {}, { defaultValue: 'Nothing here.' })}
                  </p>
                ) : (
                  <ul className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
                    {incoming.map((r) => (
                      <RequestRow
                        key={r.id}
                        r={r}
                        t={t}
                        cm={cm}
                        actingId={actingId}
                        onReview={review}
                      />
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>

        {/* Store Swap Policies (design right rail) */}
        <aside
          data-mol-id="swap-policies"
          className={cm.cn(
            cm.sp('p', 6),
            cm.alignSelf('start'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.stack(4),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              cm.sp('pb', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 20),
            )}
          >
            <h2
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(8),
                  cm.w(8),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary', 10),
                  cm.flexShrink(0),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('lg'),
                    cm.textColor('primary-dark'),
                  )}
                >
                  policy
                </span>
              </span>
              {t('swapRequests.policyHeading', {}, { defaultValue: 'Store Swap Policies' })}
            </h2>
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('default'),
                cm.bgColor('surface-container'),
                cm.textColor('primary-dark'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t('swapRequests.policyActive', {}, { defaultValue: 'Active' })}
            </span>
          </div>
          <ul className={cm.cn(cm.stack(4))}>
            {(
              [
                {
                  icon: 'timelapse',
                  titleKey: 'swapRequests.policy.deadline',
                  titleDefault: 'Peer Swap Deadline',
                  bodyKey: 'swapRequests.policy.deadlineBody',
                  bodyDefault:
                    'Shifts can be swapped peer-to-peer up to 2 hours before the scheduled start time.',
                },
                {
                  icon: 'how_to_reg',
                  titleKey: 'swapRequests.policy.approval',
                  titleDefault: 'Manager Approval Window',
                  bodyKey: 'swapRequests.policy.approvalBody',
                  bodyDefault:
                    'Requests still pending 24 hours before start are declined automatically so the roster never gaps.',
                },
                {
                  icon: 'payments',
                  titleKey: 'swapRequests.policy.overtime',
                  titleDefault: 'Overtime Acknowledgment',
                  bodyKey: 'swapRequests.policy.overtimeBody',
                  bodyDefault:
                    'A swap that pushes the receiver into overtime shows the cost and requires explicit acknowledgment at approval.',
                },
              ] as const
            ).map((row) => (
              <li key={row.icon} className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(8),
                    cm.w(8),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('primary-dark'),
                    cm.flexShrink(0),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{row.icon}</span>
                </span>
                <span className={cm.cn(cm.minW(0))}>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.display('block'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(row.titleKey, {}, { defaultValue: row.titleDefault })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.display('block'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(row.bodyKey, {}, { defaultValue: row.bodyDefault })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}

type Translate = ReturnType<typeof useTranslation>['t']
type ClassMap = ReturnType<typeof getClassMap>

function RequestRow({
  r,
  t,
  cm,
  actingId,
  onReview,
}: {
  r: SwapRequestRow
  t: Translate
  cm: ClassMap
  actingId: string | null
  onReview: (id: string, status: 'approved' | 'denied') => Promise<void>
}) {
  return (
    <li
      data-mol-id={`swap-request-${r.id}`}
      className={cm.cn(
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-low'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
      )}
    >
      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            className={cm.cn(
              cm.display('grid'),
              cm.h(10),
              cm.w(10),
              cm.placeItems('center'),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 10),
              cm.textColor('primary-dark'),
              cm.fontWeight('bold'),
            )}
          >
            {r.requester_initial}
          </span>
          <div className={cm.cn(cm.minW(0))}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {r.requester_name}{' '}
              {r.kind === 'drop'
                ? t('dashboard.wantsToDrop', {}, { defaultValue: 'wants to drop' })
                : t('dashboard.wantsToSwap', {}, { defaultValue: 'wants to swap' })}{' '}
              <Link
                to={`/shifts/${r.shift_id}`}
                className={cm.cn(
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.textColor('primary-dark'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {r.shift_role} · {r.shift_date} · {r.shift_time_label}
              </Link>
              {r.target_name ? ` → ${r.target_name}` : ''}
            </p>
            {r.note ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {r.note}
              </p>
            ) : null}
          </div>
        </span>
        {r.status === 'pending' ? (
          <span className={cm.flex({ align: 'center', gap: 'sm' })}>
            <button
              type="button"
              onClick={() => onReview(r.id, 'approved')}
              disabled={actingId === r.id}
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
              onClick={() => onReview(r.id, 'denied')}
              disabled={actingId === r.id}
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
          <RequestStatusPill status={r.status} />
        )}
      </div>
    </li>
  )
}
