import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import MiniMap from '../components/MiniMap.js'
import SideNavBar from '../components/SideNavBar.js'
import { PageHeader, StatusBadge } from '../components/StatusBadge.js'
import { categoryIcon, ISSUE_CATEGORIES, timeAgo, useCategoryLabel } from '../lib/issues.js'

interface CommunityIssue {
  id: string
  category: string
  description: string
  status: string
  derived_address: string
  reporter_name: string
  confirmation_count: number
  confirmed_by_me: boolean
  is_mine: boolean
  created_at: string
  x: number
  y: number
}

/**
 * Explore — the community map + list of reported issues with category and
 * status filters, and the CONFIRM ("me too") action on other residents'
 * reports. Clicking a pin selects the matching list row and vice versa.
 */
export function ExplorePage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const categoryLabel = useCategoryLabel()

  const [issues, setIssues] = useState<CommunityIssue[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('open')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  useEffect(() => {
    document.title = t(
      'explore.pageTitle',
      { appName: APP_NAME },
      { defaultValue: 'Explore — {{appName}}' },
    )
  }, [t])

  const fetchIssues = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await http.get('/api/issues?limit=100')
      const raw: CommunityIssue[] = Array.isArray(res)
        ? (res as CommunityIssue[])
        : Array.isArray((res as { data?: unknown })?.data)
          ? (res as { data: CommunityIssue[] }).data
          : []
      setIssues(raw)
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setLoadError(
        t('explore.loadError', {}, { defaultValue: 'Could not load community issues. Try again.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    void fetchIssues()
  }, [fetchIssues])

  const filtered = useMemo(
    () =>
      issues.filter((i) => {
        if (categoryFilter && i.category !== categoryFilter) return false
        if (statusFilter === 'open' && ['resolved', 'dismissed'].includes(i.status)) return false
        if (statusFilter && statusFilter !== 'open' && i.status !== statusFilter) return false
        return true
      }),
    [issues, categoryFilter, statusFilter],
  )

  async function handleConfirm(id: string) {
    if (confirmingId) return
    setConfirmingId(id)
    try {
      await http.post(`/api/issues/${id}/confirmations`, {})
      // Domain event: a resident corroborated a neighbor's report.
      void track({ name: 'issue.confirmed', properties: { issue_id: id } })
      await fetchIssues()
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setLoadError(
        err instanceof Error && err.message
          ? err.message
          : t('explore.confirmError', {}, { defaultValue: 'Could not confirm that report.' }),
      )
    } finally {
      setConfirmingId(null)
    }
  }

  const selected = filtered.find((i) => i.id === selectedId) ?? null
  const activeCount = useMemo(
    () => issues.filter((i) => !['resolved', 'dismissed'].includes(i.status)).length,
    [issues],
  )
  // The design's expanded primary incident card — pinned above the stream,
  // tracking the selection (or the first row when nothing is selected).
  const featured = selected ?? filtered[0] ?? null

  /** 4-stage dispatch progression (design: Municipal SLA Progression). */
  const dispatchStage = (status: string): number => {
    if (status === 'submitted') return 1
    if (status === 'acknowledged') return 2
    if (status === 'in_review') return 3
    return 4
  }

  return (
    <div className={cm.cn(cm.surface, cm.textColor('on-surface'))}>
      <SideNavBar>
        <main className={cm.cn(cm.minH('screen'))}>
          <div
            className={cm.cn(
              cm.mxAuto,
              cm.maxW('6xl'),
              cm.sp('px', 6),
              cm.sp('py', 8),
              cm.stack(6),
            )}
          >
            <PageHeader
              molId="explore-title"
              title={t('explore.title', {}, { defaultValue: 'Civic Incidents Live Map' })}
              subtitle={t(
                'explore.subtitle',
                {},
                {
                  defaultValue:
                    'What your neighbors have reported across the city. Confirm the ones you see too.',
                },
              )}
              action={
                <div className={cm.flex({ align: 'center', gap: 3 })}>
                  {/* Live telemetry capsule (design: citywide active ticker) */}
                  <span
                    data-mol-id="explore-telemetry"
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.textSize('xs'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.display('hidden'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ from: 'lg' }).display('flex'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.position('relative'),
                        cm.display('flex'),
                        cm.h(2),
                        cm.w(2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.display('inline-flex'),
                          cm.h('full'),
                          cm.w('full'),
                          cm.animation('ping'),
                          cm.cornerRadius('full'),
                          cm.bgColor({ var: '--color-status-resolved' }),
                          cm.opacity(75),
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.position('relative'),
                          cm.display('inline-flex'),
                          cm.h(2),
                          cm.w(2),
                          cm.cornerRadius('full'),
                          cm.bgColor({ var: '--color-status-resolved' }),
                        )}
                      />
                    </span>
                    <span>
                      <strong className={cm.textColor('primary')}>
                        {t(
                          'explore.activeCount',
                          { count: activeCount },
                          { defaultValue: '{{count}} active' },
                        )}
                      </strong>{' '}
                      {t('explore.citywide', {}, { defaultValue: 'citywide' })}
                    </span>
                  </span>
                  <Link
                    data-mol-id="explore-report-cta"
                    to="/report"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.cornerRadius('lg'),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.flexShrink(0),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).opacity(90),
                    )}
                  >
                    {t('explore.report', {}, { defaultValue: 'Report an issue' })}
                  </Link>
                </div>
              }
            />

            {/* Filters */}
            <div
              data-mol-id="explore-filters"
              className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.flexWrap('wrap'))}
            >
              <label
                htmlFor="explore-category-filter"
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}
              >
                {t('explore.category', {}, { defaultValue: 'Category' })}
              </label>
              <select
                id="explore-category-filter"
                data-mol-id="explore-category-filter"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-lowest'),
                )}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">
                  {t('explore.allCategories', {}, { defaultValue: 'All categories' })}
                </option>
                {ISSUE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
              <label
                htmlFor="explore-status-filter"
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}
              >
                {t('explore.status', {}, { defaultValue: 'Status' })}
              </label>
              <select
                id="explore-status-filter"
                data-mol-id="explore-status-filter"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-lowest'),
                )}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="open">
                  {t('explore.openOnly', {}, { defaultValue: 'Open only' })}
                </option>
                <option value="">
                  {t('explore.allStatuses', {}, { defaultValue: 'All statuses' })}
                </option>
                {['submitted', 'acknowledged', 'in_review', 'resolved', 'dismissed'].map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            {loadError && (
              <p
                className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
                data-mol-id="explore-error"
              >
                {loadError}
              </p>
            )}

            {/* Map + list stack below lg so a phone gets the full width for each. */}
            <div
              className={cm.cn(
                cm.flex({ align: 'start', gap: 6 }),
                cm.flexDirection('col'),
                cm.when({ from: 'lg' }).flexDirection('row'),
              )}
            >
              {/* Map — w-full keeps the stacked (mobile) child stretched to the
                column; align-start would otherwise hug it to content width. */}
              <div
                data-mol-id="explore-map-wrap"
                className={cm.cn(
                  cm.flex1,
                  cm.w('full'),
                  cm.when({ from: 'lg' }).w('auto'),
                  cm.minW({ px: 300 }),
                  cm.maxW({ px: 520 }),
                  cm.stack(2),
                )}
              >
                <MiniMap
                  data-mol-id="explore-map"
                  pins={filtered.map((i) => ({
                    id: i.id,
                    x: i.x,
                    y: i.y,
                    color: `var(--color-cat-${i.category})`,
                  }))}
                  onPinClick={setSelectedId}
                  selectedPinId={selectedId}
                />
                {selected && (
                  <div
                    data-mol-id="explore-map-popover"
                    className={cm.cn(
                      cm.stack(1),
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 50),
                      cm.textSize('sm'),
                    )}
                  >
                    <span className={cm.flex({ align: 'center', gap: 2 })}>
                      <span
                        className="material-symbols-outlined"
                        style={{ color: `var(--color-cat-${selected.category})` }}
                        aria-hidden
                      >
                        {categoryIcon(selected.category)}
                      </span>
                      <span className={cm.fontWeight('semibold')}>{selected.derived_address}</span>
                      <StatusBadge status={selected.status} />
                    </span>
                    <span className={cm.cn(cm.textColor('on-surface-variant'), cm.lineClamp(2))}>
                      {selected.description}
                    </span>
                    <Link
                      data-mol-id="explore-map-open"
                      to={`/reports/${selected.id}`}
                      className={cm.cn(
                        cm.textColor('primary'),
                        cm.textDecoration('underline'),
                        cm.textSize('xs'),
                      )}
                    >
                      {t('explore.openReport', {}, { defaultValue: 'Open report' })}
                    </Link>
                  </div>
                )}
              </div>

              {/* List */}
              <section
                data-mol-id="explore-list"
                className={cm.cn(
                  cm.flex1,
                  cm.w('full'),
                  cm.when({ from: 'lg' }).w('auto'),
                  cm.minW(0),
                  cm.stack(3),
                )}
              >
                {/* Primary active incident card (design: expanded #RIV docket) */}
                {featured && (
                  <article
                    data-mol-id="explore-featured"
                    data-category={featured.category}
                    data-status={featured.status}
                    className={cm.cn(
                      cm.stack(3),
                      cm.sp('p', 4),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(2),
                      cm.borderColor('primary', undefined, 30),
                      cm.bgColor('surface-container-low', 40),
                    )}
                  >
                    <div
                      className={cm.flex({
                        align: 'center',
                        justify: 'between',
                        gap: 3,
                        wrap: 'wrap',
                      })}
                    >
                      <div className={cm.flex({ align: 'center', gap: 2, wrap: 'wrap' })}>
                        <StatusBadge status={featured.status} />
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', gap: 1 }),
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface-container'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          <span
                            className={cm.cn(cm.h(1.5), cm.w(1.5), cm.cornerRadius('full'))}
                            style={{ background: `var(--color-cat-${featured.category})` }}
                          />
                          {categoryLabel(featured.category)}
                        </span>
                      </div>
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 1 }),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 15 }),
                            cm.textColor('primary'),
                          )}
                          aria-hidden
                        >
                          schedule
                        </span>
                        {timeAgo(featured.created_at, t)}
                      </span>
                    </div>
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('bold'),
                        cm.lineHeight('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {featured.description}
                    </h3>
                    <div
                      className={cm.cn(
                        cm.display('grid'),
                        cm.gridColumns(2),
                        cm.gap(2),
                        cm.textSize('xs'),
                      )}
                    >
                      <span className={cm.flex({ align: 'center', gap: 1, wrap: 'wrap' })}>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 15 }),
                            cm.textColor('primary'),
                          )}
                          aria-hidden
                        >
                          location_on
                        </span>
                        <span className={cm.fontWeight('medium')}>{featured.derived_address}</span>
                      </span>
                      <span className={cm.flex({ align: 'center', gap: 1 })}>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 15 }),
                            cm.textColor('primary'),
                          )}
                          aria-hidden
                        >
                          verified_user
                        </span>
                        {featured.reporter_name ||
                          t('explore.aResident', {}, { defaultValue: 'A resident' })}
                      </span>
                      <span className={cm.flex({ align: 'center', gap: 1 })}>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 15 }),
                            cm.textColor('primary'),
                          )}
                          aria-hidden
                        >
                          engineering
                        </span>
                        {t(
                          'explore.dispatchStage',
                          { stage: dispatchStage(featured.status) },
                          { defaultValue: 'Dispatch stage {{stage}} of 4' },
                        )}
                      </span>
                      <span className={cm.flex({ align: 'center', gap: 1 })}>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 15 }),
                            cm.textColor('primary'),
                          )}
                          aria-hidden
                        >
                          task_alt
                        </span>
                        {t(
                          'explore.confirmations',
                          { count: featured.confirmation_count },
                          { defaultValue: '{{count}} confirmations' },
                        )}
                      </span>
                    </div>
                    {/* 4-stage SLA progression stepper */}
                    <div
                      className={cm.cn(
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 50),
                        cm.bgColor('surface-container-lowest'),
                        cm.sp('p', 3),
                      )}
                    >
                      <div className={cnStepperHead(cm)}>
                        <span>
                          {t(
                            'explore.slaProgression',
                            {},
                            { defaultValue: 'Municipal SLA Progression' },
                          )}
                        </span>
                        <span className={cnStepperStage(cm)}>
                          {t(
                            'explore.stageOf',
                            { stage: dispatchStage(featured.status) },
                            { defaultValue: 'Stage {{stage}} of 4' },
                          )}
                        </span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.position('relative'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('between'),
                          cm.sp('pt', 1),
                        )}
                      >
                        {(
                          [
                            [1, 'Logged'],
                            [2, 'Verified'],
                            [3, 'Crew Dispatched'],
                            [4, 'Sealed & Proof'],
                          ] as const
                        ).map(([step, label]) => {
                          const current = dispatchStage(featured.status)
                          const done = step < current
                          const active = step === current
                          return (
                            <div
                              key={step}
                              className={cm.flex({ direction: 'col', align: 'center', gap: 1 })}
                            >
                              <span
                                className={cnStepDot(cm, done, active)}
                                style={
                                  active
                                    ? { background: 'var(--color-status-in-review)' }
                                    : undefined
                                }
                              >
                                {done ? '✓' : step}
                              </span>
                              <span
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  active ? cm.fontWeight('bold') : '',
                                  active
                                    ? cm.textColor({ var: '--color-status-in-review' })
                                    : cm.textColor('on-surface-variant'),
                                )}
                              >
                                {t(`explore.step${step}`, {}, { defaultValue: label })}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                    <div className={cm.flex({ gap: 2, wrap: 'wrap' })}>
                      {!featured.is_mine &&
                        (featured.confirmed_by_me ? (
                          <span
                            data-mol-id="explore-featured-confirmed"
                            className={cnFeaturedConfirm(cm)}
                          >
                            {t('explore.confirmed', {}, { defaultValue: 'Confirmed by you' })}
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-mol-id="explore-featured-confirm"
                            disabled={confirmingId === featured.id || !!confirmingId}
                            onClick={() => void handleConfirm(featured.id)}
                            className={cnFeaturedBtn(cm)}
                          >
                            <span
                              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                              aria-hidden
                            >
                              sms
                            </span>
                            {confirmingId === featured.id
                              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                              : t('explore.confirm', {}, { defaultValue: 'Me too' })}
                          </button>
                        ))}
                      <Link
                        data-mol-id="explore-featured-open"
                        to={`/reports/${featured.id}`}
                        className={cnFeaturedOpen(cm)}
                      >
                        {t('explore.inspectDocket', {}, { defaultValue: 'Inspect Docket Detail' })}
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                          aria-hidden
                        >
                          arrow_forward
                        </span>
                      </Link>
                    </div>
                  </article>
                )}
                {loading ? (
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                  </p>
                ) : filtered.length === 0 ? (
                  <p
                    data-mol-id="explore-empty"
                    className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  >
                    {t(
                      'explore.empty',
                      {},
                      { defaultValue: 'No reports match these filters right now.' },
                    )}
                  </p>
                ) : (
                  filtered.map((issue) => (
                    <div
                      key={issue.id}
                      data-mol-id="explore-item"
                      data-category={issue.category}
                      data-status={issue.status}
                      data-selected={issue.id === selectedId}
                      // Selecting a list row is a pointer convenience only —
                      // the row also exposes a real Details link/button, so
                      // keyboard users lose nothing. role+tabIndex keep the
                      // interaction honest for screen readers.
                      role="button"
                      tabIndex={0}
                      className={cm.cn(
                        cm.stack(2),
                        cm.sp('p', 4),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.bgColor('surface-container-lowest'),
                        cm.transition('colors'),
                        cm.cursor('pointer'),
                        issue.id === selectedId
                          ? cm.borderColor('primary')
                          : cm.cn(
                              cm.borderColor('outline-variant', undefined, 50),
                              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            ),
                      )}
                      onClick={() => setSelectedId(issue.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setSelectedId(issue.id)
                        }
                      }}
                    >
                      <div className={cm.flex({ align: 'center', justify: 'between', gap: 3 })}>
                        <span className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.minW(0))}>
                          <span
                            className="material-symbols-outlined"
                            style={{ color: `var(--color-cat-${issue.category})` }}
                            aria-hidden
                          >
                            {categoryIcon(issue.category)}
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.textTruncate,
                            )}
                          >
                            {categoryLabel(issue.category)} · {issue.derived_address}
                          </span>
                        </span>
                        <StatusBadge status={issue.status} />
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.lineClamp(2),
                        )}
                      >
                        {issue.description}
                      </p>
                      <div className={cm.flex({ align: 'center', justify: 'between', gap: 3 })}>
                        <span
                          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        >
                          {issue.reporter_name ||
                            t('explore.aResident', {}, { defaultValue: 'A resident' })}{' '}
                          · {timeAgo(issue.created_at, t)} ·{' '}
                          {t(
                            'explore.confirmations',
                            { count: issue.confirmation_count },
                            { defaultValue: '{{count}} confirmations' },
                          )}
                        </span>
                        <span className={cm.flex({ gap: 2 })}>
                          {!issue.is_mine &&
                            (issue.confirmed_by_me ? (
                              <span
                                data-mol-id="explore-item-confirmed"
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.fontWeight('semibold'),
                                  cm.textColor('primary'),
                                )}
                              >
                                {t('explore.confirmed', {}, { defaultValue: 'Confirmed by you' })}
                              </span>
                            ) : (
                              <button
                                type="button"
                                data-mol-id="explore-item-confirm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  void handleConfirm(issue.id)
                                }}
                                disabled={confirmingId === issue.id || !!confirmingId}
                                className={cm.cn(
                                  cm.sp('px', 3),
                                  cm.cornerRadius('full'),
                                  cm.borderWidth(),
                                  cm.borderColor('primary'),
                                  cm.textColor('primary'),
                                  cm.textSize('xs'),
                                  cm.fontWeight('semibold'),
                                  cm.sp('py', 1),
                                  cm.whiteSpace('nowrap'),
                                  cm.when({ on: 'hover' }).bgColor('primary-container', 30),
                                  cm.when({ on: 'disabled' }).opacity(50),
                                )}
                              >
                                {confirmingId === issue.id
                                  ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                                  : t('explore.confirm', {}, { defaultValue: 'Me too' })}
                              </button>
                            ))}
                          <Link
                            data-mol-id="explore-item-open"
                            to={`/reports/${issue.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('medium'),
                              cm.textColor('primary'),
                              cm.textDecoration('underline'),
                            )}
                          >
                            {t('explore.details', {}, { defaultValue: 'Details' })}
                          </Link>
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </section>
            </div>
          </div>
        </main>
      </SideNavBar>
    </div>
  )
}

export default ExplorePage

/* ── featured-card class helpers ── */

const cnStepperHead = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.flex({ align: 'center', justify: 'between' }),
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.textColor('on-surface-variant'),
  )

const cnStepperStage = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textColor('primary'))

const cnStepDot = (cm: ReturnType<typeof getClassMap>, done: boolean, active: boolean): string =>
  cm.cn(
    cm.flex({ align: 'center', justify: 'center' }),
    cm.h(6),
    cm.w(6),
    cm.cornerRadius('full'),
    cm.textSize({ px: 11 }),
    cm.fontWeight('bold'),
    done
      ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary'))
      : active
        ? cm.cn(
            cm.textColor('white'),
            cm.ring(4),
            cm.ringColor({ var: '--color-status-in-review' }, 20),
          )
        : cm.cn(cm.bgColor('surface-variant'), cm.textColor('on-surface-variant')),
  )

const cnFeaturedBtn = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.flex({ align: 'center', justify: 'center', gap: 1 }),
    cm.sp('py', 2),
    cm.sp('px', 3),
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.cornerRadius('lg'),
    cm.bgColor('primary-container'),
    cm.textColor('on-primary'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).bgColor('primary'),
  )

const cnFeaturedOpen = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.flex({ align: 'center', gap: 1 }),
    cm.sp('py', 2),
    cm.sp('px', 3),
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('primary'),
    cm.textColor('primary'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
  )

const cnFeaturedConfirm = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'), cm.textColor('primary'))
