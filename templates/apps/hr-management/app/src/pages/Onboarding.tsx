import { useCallback, useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList } from '../lib/unwrap.js'

interface OnboardingTask {
  id: string
  label: string
  status: 'done' | 'in_progress' | 'todo'
  category: string
}

interface OnboardingJourney {
  id: string
  employee_name: string
  employee_initial: string
  role: string
  department: string
  start_date: string
  buddy_name: string
  progress_pct: number
  checklist_total: number
  checklist_done: number
  next_item: string
  tasks: OnboardingTask[]
}

const STATUS_ICON: Record<OnboardingTask['status'], string> = {
  done: 'check_circle',
  in_progress: 'pending',
  todo: 'radio_button_unchecked',
}

const STATUS_COLOR: Record<OnboardingTask['status'], string> = {
  get done() {
    return getClassMap().textColor('success')
  },
  get in_progress() {
    return getClassMap().textColor('warning')
  },
  get todo() {
    return getClassMap().textColor('on-surface-variant', 60)
  },
}

export function Onboarding() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [journeys, setJourneys] = useState<OnboardingJourney[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  const load = useCallback((): Promise<void> => {
    setLoading(true)
    return http
      .get('/api/onboarding')
      .then((res) => {
        const list = unwrapList<OnboardingJourney>(res)
        setJourneys(list)
        const inProgress = list.find((j) => j.progress_pct < 100)
        setActiveId(inProgress?.id ?? list[0]?.id ?? null)
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  const active = journeys.find((j) => j.id === activeId) ?? null

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(6))}>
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
          {t('onboarding.eyebrow', {}, { defaultValue: 'New hires' })}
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
          {t('onboarding.heading', {}, { defaultValue: 'Onboarding journeys' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'onboarding.subheading',
            {},
            { defaultValue: 'Templated checklists, buddy assignments, and progress at a glance.' },
          )}
        </p>
      </header>

      {loading ? (
        <p className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : error ? (
        <LoadErrorBanner message={error} onRetry={load} />
      ) : (
        <div
          className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
        >
          <ul
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(5),
              'stack',
              cm.gap(3),
              cm.display('flex'),
              cm.flexDirection('col'),
            )}
          >
            {journeys.length === 0 ? (
              <li
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.textCenter,
                  cm.textSize('sm'),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'onboarding.empty',
                  {},
                  { defaultValue: 'No onboarding journeys yet — add an employee to start one.' },
                )}
              </li>
            ) : (
              journeys.map((j) => {
                const active = j.id === activeId
                return (
                  <li key={j.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(j.id)}
                      className={cm.cn(
                        cm.sp('p', 5),
                        cm.w('full'),
                        cm.textAlign('left'),
                        cm.cornerRadius('2xl'),
                        cm.borderWidth(),
                        cm.transition('all'),
                        active
                          ? cm.cn(
                              cm.bgColor('primary', 5),
                              cm.borderColor('primary'),
                              cm.shadow('sm'),
                            )
                          : cm.cn(
                              cm.bgColor('surface-container-lowest'),
                              cm.borderColor('outline-variant', undefined, 20),
                              cm.when({ on: 'hover' }).translateY(-0.5),
                              cm.when({ on: 'hover' }).shadow('md'),
                            ),
                      )}
                    >
                      <div className={cm.flex({ align: 'center', gap: 'md' })}>
                        <span
                          className={cm.cn(
                            cm.display('grid'),
                            cm.h(12),
                            cm.w(12),
                            cm.placeItems('center'),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary', 10),
                            cm.textColor('primary-dark'),
                            cm.textSize('lg'),
                            cm.fontWeight('extrabold'),
                            cm.letterSpacing('tight'),
                          )}
                        >
                          {j.employee_initial}
                        </span>
                        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('bold'),
                              cm.textColor('on-surface'),
                            )}
                          >
                            {j.employee_name}
                          </p>
                          <p
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            {j.role} · {j.department}
                          </p>
                        </div>
                        <span
                          className={cm.cn(
                            cm.textSize('lg'),
                            cm.fontWeight('extrabold'),
                            cm.tabularNumbers,
                            cm.letterSpacing('tight'),
                            j.progress_pct === 100
                              ? cm.textColor('success')
                              : cm.textColor('primary-dark'),
                          )}
                        >
                          {j.progress_pct}%
                        </span>
                      </div>
                      <div className={cm.cn(cm.sp('mt', 4))}>
                        <div
                          className={cm.cn(
                            cm.h(2),
                            cm.overflow('hidden'),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface-container-low'),
                          )}
                        >
                          <div
                            className={cm.cn(
                              cm.h('full'),
                              cm.cornerRadius('full'),
                              cm.bgColor('primary'),
                              cm.transition('all'),
                            )}
                            style={{ width: `${j.progress_pct}%` }}
                          />
                        </div>
                      </div>
                      <p
                        className={cm.cn(
                          cm.sp('mt', 3),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          'onboarding.startsLabel',
                          { date: j.start_date },
                          { defaultValue: 'Starts {{date}}' },
                        )}{' '}
                        ·{' '}
                        {t(
                          'onboarding.buddyLabel',
                          { name: j.buddy_name },
                          { defaultValue: 'Buddy {{name}}' },
                        )}
                      </p>
                    </button>
                  </li>
                )
              })
            )}
          </ul>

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
            {active ? (
              <>
                <header
                  className={cm.flex({
                    align: 'center',
                    justify: 'between',
                    wrap: 'wrap',
                    gap: 'sm',
                  })}
                >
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
                      {t('onboarding.detailEyebrow', {}, { defaultValue: 'Checklist' })}
                    </p>
                    <h2
                      className={cm.cn(
                        cm.sp('mt', 1),
                        cm.textSize('xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {active.employee_name}
                    </h2>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'onboarding.checklistProgress',
                        { done: active.checklist_done, total: active.checklist_total },
                        { defaultValue: '{{done}} / {{total}} done' },
                      )}{' '}
                      · {t('onboarding.nextLabel', {}, { defaultValue: 'next:' })}{' '}
                      <span
                        className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}
                      >
                        {active.next_item}
                      </span>
                    </p>
                  </div>
                  {active.progress_pct === 100 ? (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                        cm.cornerRadius('full'),
                        cm.bgColor('success', 10),
                        cm.textColor('success'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                        aria-hidden="true"
                      >
                        celebration
                      </span>
                      {t('common.complete', {}, { defaultValue: 'Complete' })}
                    </span>
                  ) : null}
                </header>
                {active.tasks.length === 0 ? (
                  <p
                    className={cm.cn(
                      cm.sp('mt', 6),
                      cm.textCenter,
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'onboarding.completeMessage',
                      {},
                      { defaultValue: 'All onboarding tasks done. Welcome aboard.' },
                    )}
                  </p>
                ) : (
                  <ol className={cm.cn(cm.sp('mt', 6), cm.stack(2))}>
                    {active.tasks.map((task) => (
                      <li
                        key={task.id}
                        className={cm.cn(
                          cm.sp('p', 3),
                          cm.flex({ align: 'center', gap: 'md' }),
                          cm.cornerRadius('xl'),
                          cm.bgColor('surface-container-low'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 20),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 22 }),
                            STATUS_COLOR[task.status],
                          )}
                          aria-hidden="true"
                        >
                          {STATUS_ICON[task.status]}
                        </span>
                        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.textColor('on-surface'),
                              task.status === 'done'
                                ? cm.cn(cm.textDecoration('line-through'), cm.opacity(60))
                                : '',
                            )}
                          >
                            {task.label}
                          </p>
                          <p
                            className={cm.cn(
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('black'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {task.category}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            ) : (
              <p
                className={cm.cn(
                  cm.textCenter,
                  cm.sp('py', 12),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'onboarding.pickJourney',
                  {},
                  { defaultValue: 'Pick a journey to view its checklist.' },
                )}
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
