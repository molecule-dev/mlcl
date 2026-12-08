import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PageBody, PageHeader } from '../components/PageHeader.js'
import { StatCard } from '../components/StatCard.js'
import { StreakBadge } from '../components/StreakBadge.js'

interface Achievement {
  id: string
  label: string
  description: string
  icon: string
  unlocked: boolean
}

interface ProfilePayload {
  profile: {
    id: string
    name: string
    email: string
    initials: string
    created_at: string
    streak_days: number
  }
  kpis: {
    active_subjects: number
    total_hours: number
    quizzes_taken: number
    decks: number
    badges_total: number
    badges_unlocked: number
  }
  achievements: Achievement[]
}

const formatYear = (iso: string): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return String(d.getFullYear())
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [data, setData] = useState<ProfilePayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<ProfilePayload>('/api/profile')
      .then((res) => {
        if (cancelled) return
        setData(res.data ?? null)
        setError(null)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('nav.couldNotLoadProfile', {}, { defaultValue: 'Could not load profile.' }),
        )
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const profile = data?.profile
  const kpis = data?.kpis
  const achievements = data?.achievements ?? []

  return (
    <div
      data-mol-id="page-profile"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('settings.account', {}, { defaultValue: 'Account' })}
        title={t('profile.title', {}, { defaultValue: 'Your profile' })}
        subtitle={t(
          'profile.subtitle',
          {},
          { defaultValue: 'A snapshot of your learning identity.' },
        )}
      />

      <PageBody>
        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}

        {data === null && !error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('nav.loadingProfile', {}, { defaultValue: 'Loading profile…' })}
          </p>
        ) : profile && kpis ? (
          <>
            <section
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.when({ from: 'lg' }).gridTemplate([{ px: 280 }, { fr: 1 }]),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.textAlign('center'),
                  cm.cornerRadius('3xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('white'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(28),
                    cm.w(28),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.ring(4),
                    cm.ringColor('white', 30),
                  )}
                >
                  {profile.initials}
                </div>
                <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 4))}>
                  {profile.name || profile.email}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    'serif-text',
                    cm.italic,
                    cm.textColor('primary-fixed', 90),
                  )}
                >
                  {profile.email}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    'serif-text',
                    cm.italic,
                    cm.textColor('primary-fixed', 80),
                    cm.sp('mt', 1),
                  )}
                >
                  {t(
                    'profile.member',
                    { year: formatYear(profile.created_at) },
                    { defaultValue: 'Member since {{year}}' },
                  )}
                </p>
                <StreakBadge
                  days={profile.streak_days}
                  active={profile.streak_days > 0}
                  className={cm.sp('mt', 5)}
                />
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.cornerRadius('3xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(6),
                )}
              >
                <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(4))}>
                  <StatCard
                    tone="primary"
                    icon="auto_stories"
                    label={t('profile.kpi.subjects', {}, { defaultValue: 'Active subjects' })}
                    value={kpis.active_subjects}
                  />
                  <StatCard
                    tone="success"
                    icon="schedule"
                    label={t('profile.kpi.hours', {}, { defaultValue: 'Total hours' })}
                    value={kpis.total_hours}
                  />
                  <StatCard
                    tone="info"
                    icon="quiz"
                    label={t('profile.kpi.quizzes', {}, { defaultValue: 'Quizzes taken' })}
                    value={kpis.quizzes_taken}
                  />
                  <StatCard
                    tone="warning"
                    icon="emoji_events"
                    label={t('profile.kpi.badges', {}, { defaultValue: 'Badges earned' })}
                    value={`${kpis.badges_unlocked} / ${kpis.badges_total}`}
                  />
                </div>
              </div>
            </section>

            <section>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 4),
                )}
              >
                {t('nav.achievements', {}, { defaultValue: 'Achievements' })}
              </h3>
              {achievements.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    'serif-text',
                    cm.italic,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'profile.achievements.empty',
                    {},
                    { defaultValue: 'Complete sessions to start unlocking badges.' },
                  )}
                </p>
              ) : (
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(1),
                    cm.gap(3),
                    cm.when({ from: 'sm' }).gridColumns(2),
                    cm.when({ from: 'lg' }).gridColumns(3),
                  )}
                >
                  {achievements.map((a) => (
                    <div
                      key={a.id}
                      className={cm.cn(
                        cm.sp('p', 5),
                        cm.flex({ align: 'start', gap: 'md' }),
                        cm.cornerRadius('2xl'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 15),
                        cm.bgColor('surface-container-lowest'),
                        !a.unlocked && cm.opacity(50),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.h(12),
                          cm.w(12),
                          cm.flexShrink(0),
                          cm.cornerRadius('xl'),
                          cm.gradientDirection('br'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('primary-container'),
                          cm.textColor('white'),
                          cm.shadow(),
                        )}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">
                          {a.icon}
                        </span>
                      </div>
                      <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                        <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                          {a.label}
                          {!a.unlocked ? (
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.fontWeight('semibold'),
                                cm.sp('ml', 2),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('wider'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {t('profile.locked', {}, { defaultValue: 'Locked' })}
                            </span>
                          ) : null}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            'serif-text',
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {a.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </PageBody>
    </div>
  )
}
