import { useMemo } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import type { TranslateFunction } from '@molecule/app-i18n'
import { useAuth, useGet, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import type { ObjectiveCardData } from '../components/ObjectiveCard.js'
import { ObjectiveCard } from '../components/ObjectiveCard.js'
import { ProgressRing } from '../components/ProgressRing.js'
import { type CheckInRow, type ObjectiveRow, toNumber, uiStatus } from '../lib/api.js'

interface Achievement {
  id: string
  icon: string
  label: string
  tone: 'amber' | 'indigo' | 'emerald'
}

const TONE: Record<Achievement['tone'], string> = {
  get amber() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get indigo() {
    return getClassMap().cn(
      getClassMap().bgColor('indigo-100'),
      getClassMap().textColor('indigo-700'),
    )
  },
  get emerald() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success-text'),
    )
  },
}

function deriveAchievements(
  objectives: ObjectiveRow[],
  checkInCount: number,
  t: TranslateFunction,
): Achievement[] {
  const out: Achievement[] = []
  const completed = objectives.filter((o) => o.status === 'completed').length
  if (completed > 0) {
    out.push({
      id: 'a-completed',
      icon: 'flag_circle',
      tone: 'emerald',
      label:
        completed === 1
          ? t('profile.achievementCompletedOne', {}, { defaultValue: 'Completed 1 objective' })
          : t(
              'profile.achievementCompletedMany',
              { count: completed },
              { defaultValue: 'Completed {{count}} objectives' },
            ),
    })
  }
  if (checkInCount >= 1) {
    out.push({
      id: 'a-checkins',
      icon: 'workspace_premium',
      tone: 'amber',
      label:
        checkInCount === 1
          ? t('profile.achievementCheckInsOne', {}, { defaultValue: '1 check-in logged' })
          : t(
              'profile.achievementCheckInsMany',
              { count: checkInCount },
              { defaultValue: '{{count}} check-ins logged' },
            ),
    })
  }
  if (objectives.length > 0) {
    const onTrack = objectives.filter((o) => uiStatus(o.status) === 'on-track').length
    if (onTrack > 0) {
      out.push({
        id: 'a-ontrack',
        icon: 'rocket_launch',
        tone: 'indigo',
        label:
          onTrack === 1
            ? t('profile.achievementOnTrackOne', {}, { defaultValue: '1 objective on track' })
            : t(
                'profile.achievementOnTrackMany',
                { count: onTrack },
                { defaultValue: '{{count}} objectives on track' },
              ),
      })
    }
  }
  return out
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()

  const {
    data: rawObjectives,
    loading,
    error,
    execute,
  } = useGet<ObjectiveRow[]>('/api/objectives?archived=false', { immediate: true })
  const { data: rawCheckIns } = useGet<CheckInRow[]>('/api/check-ins', {
    immediate: true,
  })

  // eslint-disable-next-line react-hooks/exhaustive-deps -- rawObjectives ?? [] creates a new array reference each render; memos depend on stable identity from rawObjectives
  const objectives = rawObjectives ?? []
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rawCheckIns ?? [] creates a new array reference each render; memos depend on stable identity from rawCheckIns
  const checkIns = rawCheckIns ?? []

  const cards: ObjectiveCardData[] = useMemo(
    () =>
      objectives.slice(0, 3).map((o) => ({
        id: o.id,
        title: o.title,
        description: o.description ?? '',
        ownerName: user?.name ?? user?.email ?? t('common.you', {}, { defaultValue: 'You' }),
        period: '',
        progress: toNumber(o.progress),
        status: uiStatus(o.status),
        keyResultCount: 0,
        keyResultsCompleted: 0,
      })),
    [objectives, t, user],
  )

  const overallProgress = useMemo(() => {
    if (objectives.length === 0) return 0
    return Math.round(
      objectives.reduce((sum, o) => sum + toNumber(o.progress), 0) / objectives.length,
    )
  }, [objectives])

  const onTrackKrs = useMemo(
    () => objectives.filter((o) => uiStatus(o.status) === 'on-track').length,
    [objectives],
  )

  const achievements = useMemo(
    () => deriveAchievements(objectives, checkIns.length, t),
    [objectives, checkIns, t],
  )

  return (
    <div className={cm.cn(cm.stack(8))} data-testid="profile-page">
      <header
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-nav-bg) 0%, var(--color-primary-hover) 55%, var(--color-secondary) 100%)',
        }}
      >
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('top', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('sky-400', 30),
            cm.blur('3xl'),
          )}
        />
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.position('relative'))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(20),
              cm.h(20),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textColor('white'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
            )}
          >
            {(user?.name ?? user?.email ?? 'A').slice(0, 1).toUpperCase()}
          </div>
          <div className={cm.cn(cm.stack(2), cm.flex1, cm.minW(0))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.textColor('sky-200'),
              )}
            >
              {t('profile.eyebrow', {}, { defaultValue: 'Climber profile' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('white'),
              )}
            >
              {user?.name ?? t('profile.guestName', {}, { defaultValue: 'Climber' })}
            </h1>
            <p
              data-testid="profile-email"
              className={cm.cn(cm.textSize('sm'), cm.textColor('indigo-100'))}
            >
              {user?.email ?? 'climber@team.com'}
            </p>
          </div>
          <ProgressRing
            value={overallProgress}
            size={130}
            stroke={11}
            status={
              overallProgress >= 75 ? 'on-track' : overallProgress >= 50 ? 'at-risk' : 'behind'
            }
            label={t('profile.streakLabel', {}, { defaultValue: 'Quarter so far' })}
            className={cm.cn(cm.textColor('white'), cm.flexShrink(0))}
          />
        </div>
      </header>

      <section className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <div
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(7), cm.stack(4))}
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
              {t('profile.activeHeading', {}, { defaultValue: 'Active objectives' })}
            </h2>
            <Link
              to="/objectives"
              className={cm.cn(
                // inline-flex + py: a bare text link is ~16-20px tall — under
                // the mobile tap-target floor (fleet-qa 2026-09-22).
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('indigo-700'),
                cm.when({ on: 'hover' }).textColor('indigo-900'),
                cm.transition('colors'),
              )}
            >
              {t('profile.allObjectives', {}, { defaultValue: 'All objectives →' })}
            </Link>
          </div>
          <div className={cm.cn(cm.stack(3))} data-testid="profile-objective-list">
            {error ? (
              <LoadErrorBanner
                message={t(
                  'profile.loadError',
                  {},
                  { defaultValue: 'Could not load your objectives.' },
                )}
                onRetry={async () => {
                  await execute()
                }}
                retryLabel={t('common.retry', {}, { defaultValue: 'Retry' })}
              />
            ) : loading ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('profile.loading', {}, { defaultValue: 'Loading objectives…' })}
              </p>
            ) : cards.length === 0 ? (
              <div
                data-testid="profile-empty"
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(2),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor('outline-variant'),
                  cm.textAlign('center'),
                )}
              >
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'profile.empty',
                    {},
                    {
                      defaultValue: 'No active objectives yet — create your first to get started.',
                    },
                  )}
                </p>
                <Link
                  to="/objectives/new"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.display('inline-block'),
                    cm.alignSelf('center'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('colors'),
                  )}
                >
                  {t('profile.createFirst', {}, { defaultValue: 'Create objective' })}
                </Link>
              </div>
            ) : (
              cards.map((obj) => (
                <ObjectiveCard key={obj.id} objective={obj} href={`/objectives/${obj.id}`} />
              ))
            )}
          </div>
        </div>
        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(5), cm.stack(4))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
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
              {t('profile.statsHeading', {}, { defaultValue: 'This quarter' })}
            </h3>
            <div className={cm.cn(cm.grid({ cols: 3, gap: 'sm' }))}>
              <div
                className={cm.cn(
                  cm.stack(1),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('indigo-50'),
                )}
              >
                <span
                  data-testid="stat-objectives"
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.textColor('indigo-700'),
                  )}
                >
                  {objectives.length}
                </span>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('indigo-700'),
                  )}
                >
                  {t('profile.statObjectives', {}, { defaultValue: 'Objectives' })}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.stack(1),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('warning-light'),
                )}
              >
                <span
                  data-testid="stat-checkins"
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.textColor('warning'),
                  )}
                >
                  {checkIns.length}
                </span>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('warning'),
                  )}
                >
                  {t('profile.statCheckIns', {}, { defaultValue: 'Check-ins' })}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.stack(1),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('success-light'),
                )}
              >
                <span
                  data-testid="stat-ontrack"
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.textColor('success-text'),
                  )}
                >
                  {onTrackKrs}
                </span>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('success-text'),
                  )}
                >
                  {t('profile.statOnTrack', {}, { defaultValue: 'On track' })}
                </span>
              </div>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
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
              {t('nav.achievements', {}, { defaultValue: 'Achievements' })}
            </h3>
            {achievements.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'profile.noAchievements',
                  {},
                  { defaultValue: 'Complete a check-in to unlock your first achievement.' },
                )}
              </p>
            ) : (
              <ul className={cm.cn(cm.stack(2))} data-testid="profile-achievements">
                {achievements.map((a) => (
                  <li
                    key={a.id}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('p', 3),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('xl'),
                        TONE[a.tone],
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {a.icon}
                      </span>
                    </span>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {a.label}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </section>
    </div>
  )
}

export default Profile
