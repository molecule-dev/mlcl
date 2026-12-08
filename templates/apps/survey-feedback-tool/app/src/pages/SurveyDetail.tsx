import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { KpiStatCard } from '../components/KpiStatCard.js'
import { ResponsesHeroCard } from '../components/ResponsesHeroCard.js'
import { StatusPill, type StatusVariant } from '../components/StatusPill.js'

interface SurveyApiRow {
  id: string
  title: string
  description: string
  status: string
  slug: string | null
  response_count: number
  published_at: string | null
}

interface AnalyticsSummary {
  total_responses: number
  completed_responses: number
  completion_rate: number
  nps: number | null
  promoters: number
  passives: number
  detractors: number
}

function statusToVariant(status?: string): StatusVariant {
  switch (status) {
    case 'published':
      return 'active'
    case 'closed':
    case 'archived':
      return 'closed'
    default:
      return 'draft'
  }
}

interface TabLinkProps {
  to: string
  active?: boolean
  icon: string
  label: string
}

function TabLink({ to, active, icon, label }: TabLinkProps) {
  const cm = getClassMap()
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 2 }),
        cm.sp('px', 4),
        cm.sp('py', 2),
        cm.fontWeight('semibold'),
        cm.textSize('sm'),
        cm.cornerRadius('full'),
        cm.transition('colors'),
        active
          ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
          : cm.cn(
              cm.bgColor('surface'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border' }),
            ),
      )}
    >
      <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
        {icon}
      </span>
      {label}
    </Link>
  )
}

export function SurveyDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const surveyId = id ?? ''

  const [survey, setSurvey] = useState<SurveyApiRow | null>(null)
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [closing, setClosing] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')

  useEffect(() => {
    let cancelled = false
    if (!surveyId) return
    setLoading(true)
    Promise.allSettled([
      http.get<SurveyApiRow>(`/api/surveys/${surveyId}`),
      http.get<AnalyticsSummary>(`/api/responses/analytics/summary?survey_id=${surveyId}`),
    ])
      .then(([surveyResult, analyticsResult]) => {
        if (cancelled) return
        if (surveyResult.status === 'fulfilled' && surveyResult.value?.data) {
          setSurvey(surveyResult.value.data)
        } else if (surveyResult.status === 'rejected') {
          setError(
            surveyResult.reason instanceof Error
              ? surveyResult.reason.message
              : 'Could not load survey.',
          )
        }
        if (analyticsResult.status === 'fulfilled' && analyticsResult.value?.data) {
          setAnalytics(analyticsResult.value.data)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, surveyId])

  const shareUrl = useMemo(() => {
    if (!survey?.slug) return null
    return `${window.location.origin}/s/${survey.slug}`
  }, [survey?.slug])

  async function handlePublish() {
    if (!surveyId) return
    setPublishing(true)
    setError(null)
    try {
      const response = await http.post<SurveyApiRow>(`/api/surveys/${surveyId}/publish`)
      if (response?.data) {
        // Domain event: go-live from the overview page.
        void track({ name: 'survey.published', properties: { survey_id: String(surveyId) } })
        setSurvey(response.data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish the survey.')
    } finally {
      setPublishing(false)
    }
  }

  async function handleClose() {
    if (!surveyId) return
    setClosing(true)
    setError(null)
    try {
      const response = await http.post<SurveyApiRow>(`/api/surveys/${surveyId}/close`)
      if (response?.data) {
        // Domain event: survey lifecycle end.
        void track({ name: 'survey.closed', properties: { survey_id: String(surveyId) } })
        setSurvey(response.data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not close the survey.')
    } finally {
      setClosing(false)
    }
  }

  async function handleCopyShareUrl() {
    if (!shareUrl) return
    if (await copyTextWithFallback(shareUrl)) {
      setCopyState('copied')
      setTimeout(() => setCopyState('idle'), 1600)
    } else {
      // Clipboard write failed — error state is shown to the user via setCopyState
      setCopyState('error')
      setTimeout(() => setCopyState('idle'), 2400)
    }
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('surveyDetail.loading', {}, { defaultValue: 'Loading survey…' })}
      </div>
    )
  }

  if (!survey) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {error ?? t('surveyDetail.notFound', {}, { defaultValue: 'Survey not found.' })}
      </div>
    )
  }

  const variant = statusToVariant(survey.status)
  const responses = analytics?.total_responses ?? survey.response_count ?? 0
  const completionPct = analytics?.completion_rate ?? 0
  const npsValue = analytics?.nps
  // Drop-off is the complement of completion: respondents who started but
  // did not finish. Healthy per the design system when it stays under 20%.
  const dropOffPct = Math.max(0, Math.round(100 - completionPct))
  const dropOffHealthy = dropOffPct < 20

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('p', 8), cm.maxW('7xl'), cm.mxAuto, cm.w('full'))}>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}>
        <Link
          to="/surveys"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.fontWeight('semibold'),
            cm.textSize('xs'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">
            arrow_back
          </span>
          {t('surveyDetail.back', {}, { defaultValue: 'All surveys' })}
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 4 }),
            cm.flexWrap('wrap'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
              <StatusPill variant={variant} />
              <span
                data-testid="survey-id-label"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('surveyDetail.surveyId', { id: surveyId }, { defaultValue: 'ID {{id}}' })}
              </span>
            </div>
            <h1
              data-testid="survey-title"
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {survey.title}
            </h1>
            {survey.description && (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('2xl'),
                )}
              >
                {survey.description}
              </p>
            )}
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.flexWrap('wrap'))}>
            <Link
              to={`/surveys/${surveyId}/build`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              <span
                className="material-symbols-outlined"
                style={{ fontSize: 18 }}
                aria-hidden="true"
              >
                edit
              </span>
              {t('surveyDetail.editCta', {}, { defaultValue: 'Edit survey' })}
            </Link>
            {survey.status === 'draft' && (
              <button
                type="button"
                data-testid="publish-survey"
                disabled={publishing || !surveyId}
                onClick={handlePublish}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--color-border' }),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: 18 }}
                  aria-hidden="true"
                >
                  publish
                </span>
                {publishing
                  ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                  : t('common.publish', {}, { defaultValue: 'Publish' })}
              </button>
            )}
            {survey.status === 'published' && (
              <button
                type="button"
                data-testid="close-survey"
                disabled={closing || !surveyId}
                onClick={handleClose}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--color-border' }),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: 18 }}
                  aria-hidden="true"
                >
                  block
                </span>
                {closing
                  ? t('surveyDetail.closing', {}, { defaultValue: 'Closing…' })
                  : t('surveyDetail.closeCta', {}, { defaultValue: 'Close survey' })}
              </button>
            )}
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className={cm.cn(cm.textColor({ var: '--color-on-error' }), cm.textSize('sm'))}
          >
            {error}
          </p>
        )}
      </div>

      <nav
        aria-label={t('surveyDetail.tabsAria', {}, { defaultValue: 'Survey sections' })}
        className={cm.cn(cm.flex({ gap: 2 }), cm.flexWrap('wrap'))}
      >
        <TabLink
          to={`/surveys/${surveyId}`}
          active
          icon="dashboard"
          label={t('surveyDetail.tabOverview', {}, { defaultValue: 'Overview' })}
        />
        <TabLink
          to={`/surveys/${surveyId}/build`}
          icon="edit_note"
          label={t('surveyDetail.tabBuilder', {}, { defaultValue: 'Builder' })}
        />
        <TabLink
          to={`/surveys/${surveyId}/responses`}
          icon="how_to_vote"
          label={t('surveyDetail.tabResponses', {}, { defaultValue: 'Responses' })}
        />
        <TabLink
          to={`/surveys/${surveyId}/analytics`}
          icon="analytics"
          label={t('nav.analytics', {}, { defaultValue: 'Analytics' })}
        />
      </nav>

      <ResponsesHeroCard
        responsesThisWeek={responses}
        changeLabel={t(
          'surveyDetail.heroChange',
          { count: responses },
          { defaultValue: '{{count}} total responses' },
        )}
        npsAverage={typeof npsValue === 'number' ? npsValue : 0}
        avgCompletion={`${completionPct}%`}
      />

      <section
        className={cm.cn(cm.grid({ cols: 1, gap: 4 }), cm.when({ from: 'sm' }).gridColumns(3))}
      >
        <KpiStatCard
          label={t('surveyDetail.kpiResponses', {}, { defaultValue: 'Total responses' })}
          value={responses.toLocaleString()}
          trend={t('surveyDetail.kpiResponsesTrend', {}, { defaultValue: 'All-time count' })}
          icon="how_to_vote"
          accent="primary"
          trendTone="up"
        />
        <KpiStatCard
          label={t('surveyDetail.kpiCompletion', {}, { defaultValue: 'Completion' })}
          value={`${completionPct}%`}
          trend={t(
            'surveyDetail.kpiCompletionTrend',
            { count: analytics?.completed_responses ?? 0 },
            { defaultValue: '{{count}} completed' },
          )}
          icon="task_alt"
          accent="success"
          trendTone="up"
        />
        <KpiStatCard
          label={t('surveyDetail.kpiNps', {}, { defaultValue: 'Latest NPS' })}
          value={typeof npsValue === 'number' ? String(npsValue) : '—'}
          trend={t(
            'surveyDetail.kpiNpsTrend',
            { p: analytics?.promoters ?? 0, d: analytics?.detractors ?? 0 },
            { defaultValue: '{{p}} promoters · {{d}} detractors' },
          )}
          icon="thumb_up"
          accent="secondary"
          trendTone="up"
        />
      </section>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.gap(8),
          cm.when({ from: 'lg' }).gridTemplate([{ min: 0, max: { fr: 1 } }, { px: 300 }]),
          cm.when({ from: 'lg' }).alignItems('start'),
        )}
      >
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 3 }),
            cm.sp('p', 6),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor({ var: '--color-border' }),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 2 }))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('base'),
                cm.textColor('on-surface'),
              )}
            >
              {t('surveyDetail.shareTitle', {}, { defaultValue: 'Share link' })}
            </h2>
            <StatusPill variant={shareUrl ? 'active' : 'draft'} />
          </div>
          {shareUrl ? (
            <>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'surveyDetail.shareBody',
                  {},
                  {
                    defaultValue:
                      'Anyone with this link can respond. We auto-record device, locale, and submission timestamp.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.h(12),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--color-border' }),
                  cm.bgColor('surface-secondary'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
                  style={{ fontSize: 18 }}
                  aria-hidden="true"
                >
                  link
                </span>
                <code
                  data-testid="share-url"
                  className={cm.cn(
                    cm.flex1,
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                    cm.textTruncate,
                    cm.fontFamily('mono'),
                  )}
                >
                  {shareUrl}
                </code>
                <button
                  type="button"
                  data-testid="copy-share-url"
                  onClick={handleCopyShareUrl}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 20),
                    cm.transition('colors'),
                  )}
                >
                  {copyState === 'copied'
                    ? t('common.copiedBang', {}, { defaultValue: 'Copied!' })
                    : copyState === 'error'
                      ? t('surveyDetail.copyError', {}, { defaultValue: 'Copy failed' })
                      : t('common.copy', {}, { defaultValue: 'Copy' })}
                </button>
              </div>
              <Link
                to={`/s/${survey.slug}`}
                target="_blank"
                rel="noreferrer"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.alignSelf('start'),
                )}
              >
                {t('surveyDetail.openPublic', {}, { defaultValue: 'Open public survey →' })}
              </Link>
            </>
          ) : (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'surveyDetail.shareBodyUnpublished',
                {},
                {
                  defaultValue: 'Publish the survey to generate a public share link.',
                },
              )}
            </p>
          )}
        </section>

        <aside
          data-mol-id="survey-health"
          aria-labelledby="survey-health-heading"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-secondary'),
            cm.borderWidth(),
            cm.borderColor({ var: '--color-border' }),
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 6),
          )}
        >
          <h2
            id="survey-health-heading"
            data-testid="survey-health-heading"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.fontWeight('semibold'),
              cm.textSize('lg'),
              cm.textColor('on-surface'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(8),
                cm.w(8),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
              )}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                monitor_heart
              </span>
            </span>
            {t('surveyDetail.health.heading', {}, { defaultValue: 'Survey Health' })}
          </h2>
          {responses === 0 ? (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
              data-testid="survey-health-empty"
            >
              {t(
                'surveyDetail.health.empty',
                {},
                {
                  defaultValue: 'Health metrics appear with the first responses.',
                },
              )}
            </p>
          ) : (
            <div className={cm.cn(cm.stack(6), cm.sp('mt', 6))}>
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 2),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t('surveyDetail.health.dropOff', {}, { defaultValue: 'Drop-off rate' })}
                  </span>
                  <span
                    data-testid="survey-health-dropoff"
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      dropOffHealthy ? cm.textColor('success') : cm.textColor('warning'),
                    )}
                  >
                    {t(
                      'surveyDetail.health.percent',
                      { value: dropOffPct },
                      { defaultValue: '{{value}}%' },
                    )}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(1.5),
                    cm.w('full'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-dim'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h('full'),
                      cm.cornerRadius('full'),
                      dropOffHealthy ? cm.bgColor('success') : cm.bgColor('warning'),
                    )}
                    style={{ width: `${Math.min(100, dropOffPct)}%` }}
                  />
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 2),
                  )}
                >
                  {t(
                    'surveyDetail.health.dropOffNote',
                    {},
                    { defaultValue: 'Healthy range (under 20%)' },
                  )}
                </p>
              </div>
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 2),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t('surveyDetail.health.completion', {}, { defaultValue: 'Completion rate' })}
                  </span>
                  <span
                    data-testid="survey-health-completion"
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'surveyDetail.health.percent',
                      { value: completionPct },
                      { defaultValue: '{{value}}%' },
                    )}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(1.5),
                    cm.w('full'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-dim'),
                  )}
                >
                  <div
                    className={cm.cn(cm.h('full'), cm.cornerRadius('full'), cm.bgColor('primary'))}
                    style={{ width: `${Math.min(100, Math.max(0, completionPct))}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

export default SurveyDetail
