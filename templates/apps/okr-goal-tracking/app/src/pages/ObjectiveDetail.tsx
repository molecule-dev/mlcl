import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { KeyResultRow } from '../components/KeyResultRow.js'
import { ProgressRing } from '../components/ProgressRing.js'
import {
  type CheckInRow,
  type ObjectiveWithKrs,
  toKeyResultRowData,
  toNumber,
  type UiStatus,
  uiStatus,
} from '../lib/api.js'

const STATUS_COPY: Record<UiStatus, { label: string; tone: string; ring: string }> = {
  'on-track': {
    label: 'On track',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success-text'),
      )
    },
    ring: 'var(--color-status-on-track, #10b981)',
  },
  'at-risk': {
    label: 'At risk',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
    ring: 'var(--color-status-at-risk, #f59e0b)',
  },
  behind: {
    label: 'Behind',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('error-light'),
        getClassMap().textColor('error'),
      )
    },
    ring: 'var(--color-status-behind, #dc2626)',
  },
  'not-started': {
    label: 'Not started',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-secondary'),
        getClassMap().textColor('foreground'),
      )
    },
    ring: 'var(--color-outline, #94a3b8)',
  },
  completed: {
    label: 'Completed',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-100'),
        getClassMap().textColor('violet-800'),
      )
    },
    ring: 'var(--color-status-completed, #8b5cf6)',
  },
}

const SCOPE_LABEL: Record<string, string> = {
  individual: 'Individual',
  team: 'Team',
  company: 'Company',
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function ObjectiveDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth<UserProfile>()
  const http = useHttpClient()
  const [objective, setObjective] = useState<ObjectiveWithKrs | null>(null)
  const [checkIns, setCheckIns] = useState<CheckInRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let aborted = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get<ObjectiveWithKrs>(`/api/objectives/${id}`),
      http.get<CheckInRow[]>(`/api/check-ins?objective_id=${id}`),
    ])
      .then(([objRes, insRes]) => {
        if (aborted) return
        setObjective(objRes.data)
        setCheckIns(insRes.data ?? [])
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load objective')
        setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [http, id])

  if (loading) {
    return (
      <div
        data-testid="objective-loading"
        className={cm.cn(
          cm.sp('p', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('objectiveDetail.loading', {}, { defaultValue: 'Loading objective…' })}
      </div>
    )
  }

  if (error || !objective) {
    return (
      <div className={cm.cn(cm.stack(4), cm.sp('p', 8), cm.textCenter)}>
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {error ?? t('objectiveDetail.notFound', {}, { defaultValue: 'Objective not found.' })}
        </p>
        <div>
          <Link
            to="/objectives"
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('indigo-700'))}
          >
            {t('objectiveDetail.backToList', {}, { defaultValue: 'Back to objectives' })}
          </Link>
        </div>
      </div>
    )
  }

  const status = STATUS_COPY[uiStatus(objective.status)]
  const ownerName = (
    user?.name ??
    user?.email ??
    t('common.you', {}, { defaultValue: 'You' })
  ).split('@')[0]
  const krs = objective.key_results ?? []

  return (
    <div className={cm.cn(cm.stack(8))}>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.textSize('sm'))}>
        <Link
          to="/objectives"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textColor('indigo-700'),
            cm.when({ on: 'hover' }).textColor('indigo-900'),
          )}
        >
          {t('objectiveDetail.backToList', {}, { defaultValue: 'Objectives' })}
        </Link>
        <span className={cm.cn(cm.textColor('on-surface-variant'))}>/</span>
        <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
          {objective.title}
        </span>
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.accentCard({ tone: 'custom' }),
          cm.cornerRadius('3xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
        style={{ ['--mol-accent' as string]: status.ring }}
      >
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'start', gap: 'lg' }),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div className={cm.cn(cm.stack(3), cm.flexFactor(1))}>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
              <span className={cm.accentCardLabel({ tone: 'custom' })}>
                {t(
                  `objective.scopes.${objective.scope}` as 'objective.scopes.team',
                  {},
                  { defaultValue: SCOPE_LABEL[objective.scope] ?? objective.scope },
                )}
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  status.tone,
                )}
              >
                {t(
                  `objectiveDetail.status.${uiStatus(objective.status)}` as 'objectiveDetail.status.onTrack',
                  {},
                  { defaultValue: status.label },
                )}
              </span>
            </div>
            <h1
              data-testid="objective-title"
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.lineHeight({ ratio: 1.1 }),
              )}
            >
              {objective.title}
            </h1>
            {objective.description && (
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.maxW('2xl'),
                )}
              >
                {objective.description}
              </p>
            )}
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('pt', 2))}>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.fontWeight('bold'),
                    cm.w(8),
                    cm.h(8),
                    cm.cornerRadius('full'),
                    cm.bgColor('indigo-100'),
                    cm.textColor('indigo-800'),
                    cm.textSize('xs'),
                  )}
                >
                  {ownerName.slice(0, 2).toUpperCase()}
                </div>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'objectiveDetail.owner',
                    { name: ownerName },
                    { defaultValue: 'Owned by {{name}}' },
                  )}
                </span>
              </div>
              <Link
                to={`/objectives/${objective.id}/edit`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.fontWeight('bold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>edit</span>
                {t('objectiveDetail.edit', {}, { defaultValue: 'Edit objective' })}
              </Link>
            </div>
          </div>
          <ProgressRing
            value={objective.progress}
            size={140}
            stroke={12}
            status={uiStatus(objective.status)}
            label={t('nav.progress', {}, { defaultValue: 'Progress' })}
          />
        </div>
      </section>

      <section className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <div
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8), cm.stack(4))}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('objectiveDetail.keyResultsHeading', {}, { defaultValue: 'Key results' })}
            </h2>
            <Link
              to="/check-in"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-primary-hover) 0%, var(--color-secondary) 100%)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>fact_check</span>
              {t('objectiveDetail.runCheckIn', {}, { defaultValue: 'Run check-in' })}
            </Link>
          </div>
          {krs.length === 0 ? (
            <div
              data-testid="objective-no-krs"
              className={cm.cn(
                cm.sp('p', 6),
                cm.textCenter,
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t(
                'objectiveDetail.noKrs',
                {},
                { defaultValue: 'No key results yet. Add one from Edit.' },
              )}
            </div>
          ) : (
            <ul className={cm.cn(cm.stack(3))}>
              {krs.map((kr) => (
                <li key={kr.id}>
                  <KeyResultRow kr={toKeyResultRowData(kr)} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4), cm.stack(4))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
            )}
          >
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('objectiveDetail.timelineHeading', {}, { defaultValue: 'Check-in timeline' })}
            </h3>
            {checkIns.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'objectiveDetail.noCheckIns',
                  {},
                  { defaultValue: 'No check-ins yet for this objective.' },
                )}
              </p>
            ) : (
              <ol className={cm.cn(cm.stack(4))}>
                {checkIns.slice(0, 8).map((c, idx) => {
                  const status = (c.status ?? 'on_track') as string
                  const tone = uiStatus(status)
                  return (
                    <li key={c.id} className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                      <div
                        className={cm.cn(
                          cm.flex({ direction: 'col', align: 'center' }),
                          cm.flexShrink(0),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.fontWeight('bold'),
                            cm.w(8),
                            cm.h(8),
                            cm.cornerRadius('full'),
                            cm.textSize({ px: 11 }),
                            idx === 0
                              ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                              : cm.cn(
                                  cm.bgColor('primary-container'),
                                  cm.textColor('on-primary-container'),
                                ),
                          )}
                        >
                          {c.value != null ? String(toNumber(c.value)) : '—'}
                        </span>
                        {idx < Math.min(checkIns.length - 1, 7) && (
                          <span
                            className={cm.cn(
                              cm.w('px'),
                              cm.flexFactor(1),
                              cm.bgColor('outline-variant', 60),
                              cm.sp('mt', 1),
                            )}
                            style={{ minHeight: '24px' }}
                          />
                        )}
                      </div>
                      <div className={cm.cn(cm.stack(1))}>
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.textSize({ px: 10 }),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {formatDate(c.created_at)} ·{' '}
                          {t(
                            `objectiveDetail.status.${tone}` as 'objectiveDetail.status.on-track',
                            {},
                            { defaultValue: STATUS_COPY[tone].label },
                          )}
                        </span>
                        {c.note && (
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.textColor('on-surface'),
                              cm.lineHeight('snug'),
                            )}
                          >
                            {c.note}
                          </p>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        </aside>
      </section>
    </div>
  )
}

export default ObjectiveDetail
