import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface ProfileMe {
  id: string
  name: string | null
  email: string | null
  username: string | null
  planKey: string
  createdAt: string
  preferences: { bio?: string }
}

interface OverviewStats {
  total_check_ins: number
  active_habits: number
  longest_active_streak: number
  best_ever_streak: number
}

interface AchievementRow {
  id: string
  code: string
  name: string
  description: string
  icon: string
  threshold_days: number
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond'
  unlocked: boolean
  unlocked_at: string | null
  progress_days: number
}

const TIER_COLOR: Record<AchievementRow['tier'], string> = {
  bronze: '#cd7f32',
  silver: '#c0c0c0',
  gold: '#fbbf24',
  platinum: '#e5e7eb',
  diamond: '#06b6d4',
}

function formatJoinDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

function planLabel(plan: string): string {
  if (!plan || plan === 'free') return 'Free'
  return plan.charAt(0).toUpperCase() + plan.slice(1)
}

function initialsOf(name: string | null, email: string | null): string {
  const source = name?.trim() || email || ''
  const parts = source.split(/\s+|@/).filter(Boolean)
  const letters = parts.slice(0, 2).map((p) => p.charAt(0).toUpperCase())
  return letters.join('') || '?'
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [me, setMe] = useState<ProfileMe | null>(null)
  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [achievementsList, setAchievementsList] = useState<AchievementRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setLoading(true)
        const [meResp, overviewResp, achievementsResp] = await Promise.all([
          http.get('/api/profile/me'),
          http.get('/api/reports/overview'),
          http.get('/api/achievements'),
        ])
        if (cancelled) return
        const meData = unwrapSingle<ProfileMe>(meResp)
        const overviewData = unwrapSingle<OverviewStats>(overviewResp)
        const achievements = unwrapList<AchievementRow>(achievementsResp)
        setMe(meData)
        setStats(overviewData)
        setAchievementsList(achievements)
        setError(null)
      } catch (err) {
        if (cancelled) return
        const msg = err instanceof Error ? err.message : String(err)
        setError(msg)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http])

  const unlocked = achievementsList.filter((a) => a.unlocked)
  const achievementsTotal = achievementsList.length
  const recent = [...unlocked]
    .sort((a, b) => {
      const ta = a.unlocked_at ? new Date(a.unlocked_at).getTime() : 0
      const tb = b.unlocked_at ? new Date(b.unlocked_at).getTime() : 0
      return tb - ta
    })
    .slice(0, 8)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('profile.eyebrow', {}, { defaultValue: 'Your profile' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 2),
          )}
        >
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </h1>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : !me ? null : (
        <>
          <section
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius({ rem: 2 }),
              cm.textColor('white'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--color-gradient-hero-start), var(--color-gradient-hero-end))',
            }}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('bottom', -20),
                cm.w(64),
                cm.h(64),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -10),
                cm.offset('top', 10),
                cm.w(40),
                cm.h(40),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
              )}
              style={{ background: 'rgba(249,115,22,0.3)' }}
            />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(24),
                  cm.h(24),
                  cm.cornerRadius('full'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('white'),
                  cm.shadow('lg'),
                )}
                style={{ background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)' }}
              >
                {initialsOf(me.name, me.email)}
              </div>
              <div className={cm.flex1}>
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                  data-testid="profile-name"
                >
                  {me.name || me.email}
                </h2>
                <p
                  className={cm.cn(cm.textColor('white', 85), cm.sp('mt', 1))}
                  data-testid="profile-email"
                >
                  {me.email}
                </p>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 4))}>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 20),
                      cm.backdropBlur('md'),
                    )}
                    data-testid="profile-plan"
                  >
                    {planLabel(me.planKey)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      local_fire_department
                    </span>
                    {t(
                      'profile.heroStreak',
                      { count: stats?.longest_active_streak ?? 0 },
                      { defaultValue: '{{count}}-day longest active streak' },
                    )}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className={cm.grid({ cols: 4, gap: 'md' })}>
            {[
              {
                label: t('profile.stat.checkins', {}, { defaultValue: 'Check-ins' }),
                value: String(stats?.total_check_ins ?? 0),
                accent: 'var(--mol-color-primary)',
              },
              {
                label: t('profile.stat.habits', {}, { defaultValue: 'Active habits' }),
                value: String(stats?.active_habits ?? 0),
                accent: 'var(--mol-color-secondary)',
              },
              {
                label: t('profile.stat.bestEver', {}, { defaultValue: 'Best ever' }),
                value: `${stats?.best_ever_streak ?? 0}d`,
                accent: 'var(--color-flame)',
              },
              {
                label: t('nav.achievements', {}, { defaultValue: 'Achievements' }),
                value: `${unlocked.length} / ${achievementsTotal}`,
                accent: '#fbbf24',
              },
            ].map((s) => (
              <div
                key={s.label}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.accentCard({ tone: 'custom' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
                style={{ ['--mol-accent' as string]: s.accent }}
              >
                <p className={cm.accentCardLabel({ tone: 'custom' })}>{s.label}</p>
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface'),
                  )}
                >
                  {s.value}
                </p>
              </div>
            ))}
          </section>

          <section
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.sp('p', 6),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('profile.trophyEyebrow', {}, { defaultValue: 'Trophy case' })}
                </p>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 1))}>
                  {t('profile.trophyHeading', {}, { defaultValue: 'Recently unlocked' })}
                </h3>
              </div>
              <Link
                to="/achievements"
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textPrimary)}
              >
                {t('profile.trophyLink', {}, { defaultValue: 'See all →' })}
              </Link>
            </div>
            {recent.length === 0 ? (
              <p
                className={cm.cn(cm.sp('mt', 5), cm.textCenter, cm.textColor('on-surface-variant'))}
              >
                {t(
                  'profile.trophyEmpty',
                  {},
                  {
                    defaultValue:
                      'No achievements unlocked yet — check in to start your first streak.',
                  },
                )}
              </p>
            ) : (
              <div className={cm.cn(cm.sp('mt', 5), cm.grid({ cols: 4, gap: 'md' }))}>
                {recent.map((a) => {
                  const color = TIER_COLOR[a.tier] ?? '#cd7f32'
                  return (
                    <div
                      key={a.id}
                      data-testid="profile-achievement"
                      className={cm.cn(
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.alignItems('center'),
                        cm.textAlign('center'),
                        cm.sp('p', 4),
                        cm.cornerRadius('xl'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.transition('colors'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.w(16),
                          cm.h(16),
                          cm.cornerRadius('full'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.textSize('3xl'),
                          cm.shadow('sm'),
                        )}
                        style={{ backgroundColor: `${color}33` }}
                      >
                        <span aria-hidden="true">{a.icon}</span>
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.sp('mt', 3),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {a.name}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.sp('mt', 1),
                        )}
                        style={{ color }}
                      >
                        {a.tier}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className={cm.grid({ cols: 2, gap: 'md' })}>
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.sp('p', 6),
              )}
            >
              <h3
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.sp('mt', 3),
                  cm.textColor('on-surface'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {me.preferences?.bio ||
                  t(
                    'profile.bioEmpty',
                    {},
                    { defaultValue: 'Add a short bio in Settings to introduce yourself.' },
                  )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('mt', 4),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>calendar_today</span>
                {t(
                  'profile.joinedDate',
                  { date: formatJoinDate(me.createdAt) },
                  { defaultValue: 'Member since {{date}}' },
                )}
              </div>
            </div>

            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.sp('p', 6),
              )}
            >
              <h3
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('settings.account', {}, { defaultValue: 'Account' })}
              </h3>
              <div className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(2, 'vertical'))}>
                <Link
                  to="/settings"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                      settings
                    </span>
                    {t('profile.action.settings', {}, { defaultValue: 'Account settings' })}
                  </span>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                    chevron_right
                  </span>
                </Link>
                <Link
                  to="/notifications"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                      notifications
                    </span>
                    {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
                  </span>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                    chevron_right
                  </span>
                </Link>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                      workspace_premium
                    </span>
                    {t('profile.action.plan', {}, { defaultValue: 'Manage subscription' })}
                  </span>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                    chevron_right
                  </span>
                </Link>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
