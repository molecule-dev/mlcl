import { useEffect, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

interface ProfileStats {
  total_entries: number
  longest_streak: number
  current_streak: number
  member_since: string
  total_words: number
  mood_counts: { radiant: number; good: number; neutral: number; low: number; struggling: number }
  milestones: { id: string; label: string; date: string; icon: string }[]
  top_prompts: { slug: string; body: string; uses: number }[]
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserProfile>()
  const [stats, setStats] = useState<ProfileStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    http
      .get('/api/journal/profile-stats')
      .then((res) => {
        if (cancelled) return
        const data = unwrapSingle<ProfileStats>(res)
        if (
          data &&
          typeof (data as ProfileStats).total_entries === 'number' &&
          (data as ProfileStats).mood_counts
        ) {
          setStats(data)
        } else {
          setError(true)
        }
      })
      .catch(() => {
        // Flag only; translated at render (see Journal note on t churn).
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, reload])

  const memberDate = stats
    ? new Date(stats.member_since).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : ''
  const totalMoodEntries = stats
    ? Object.values(stats.mood_counts).reduce((a, b) => a + b, 0) || 1
    : 1

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius('3xl'),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--mol-color-primary) 0%, var(--mol-color-secondary) 60%, var(--color-accent) 100%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -20),
            cm.w(60),
            cm.h(60),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -16),
            cm.offset('bottom', -16),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          style={{ background: 'rgba(167, 139, 250, 0.4)' }}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.w(24),
              cm.h(24),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
            )}
          >
            {(user?.name?.[0] || user?.email?.[0] || 'L').toUpperCase()}
          </div>
          <div>
            <p
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 75),
              )}
            >
              {t('profile.eyebrow', {}, { defaultValue: 'Your journey' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mt', 1),
              )}
            >
              {user?.name ||
                user?.email?.split('@')[0] ||
                t('profile.fallbackName', {}, { defaultValue: 'Reflector' })}
            </h1>
            <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('white', 85))}>
              {t(
                'profile.memberSince',
                { date: memberDate },
                { defaultValue: 'Reflecting since {{date}}' },
              )}
            </p>
          </div>
        </div>
      </header>

      {loading && !stats ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('profile.loading', {}, { defaultValue: 'Refreshing your stats…' })}
        </p>
      ) : error && !stats ? (
        <LoadErrorBanner
          message={t('profile.loadError', {}, { defaultValue: 'Failed to load stats.' })}
          retryLabel={t('common.tryAgain', {}, { defaultValue: 'Try again' })}
          onRetry={() => setReload((r) => r + 1)}
        />
      ) : stats ? (
        <>
          <section
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {[
              {
                key: 'entries',
                icon: 'menu_book',
                label: t('profile.totalEntries', {}, { defaultValue: 'Reflections' }),
                value: stats.total_entries,
              },
              {
                key: 'words',
                icon: 'edit_note',
                label: t('profile.totalWords', {}, { defaultValue: 'Words written' }),
                value: stats.total_words.toLocaleString(),
              },
              {
                key: 'streak',
                icon: 'local_fire_department',
                label: t('profile.longestStreak', {}, { defaultValue: 'Longest streak' }),
                value: t(
                  'profile.streakValue',
                  { days: stats.longest_streak },
                  { defaultValue: '{{days}}d' },
                ),
              },
            ].map((stat) => (
              <div
                key={stat.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.accentCard({ tone: 'primary' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                  aria-hidden="true"
                  style={{ color: 'var(--mol-color-primary)', fontVariationSettings: "'FILL' 1" }}
                >
                  {stat.icon}
                </span>
                <p className={cm.cn(cm.accentCardLabel({ tone: 'primary' }), cm.sp('mt', 4))}>
                  {stat.label}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mt', 1),
                  )}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.spaceBetween(4, 'vertical'),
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
              {t('profile.moodMix', {}, { defaultValue: 'Your mood mix this season' })}
            </h3>
            <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              {(['radiant', 'good', 'neutral', 'low', 'struggling'] as const).map((level) => {
                const count = stats.mood_counts[level]
                const pct = Math.round((count / totalMoodEntries) * 100)
                const color = (
                  {
                    radiant: 'var(--color-mood-radiant-dot)',
                    good: 'var(--color-mood-good-dot)',
                    neutral: 'var(--color-mood-neutral-dot)',
                    low: 'var(--color-mood-low-dot)',
                    struggling: 'var(--color-mood-struggling-dot)',
                  } as const
                )[level]
                return (
                  <div key={level} className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.w(24),
                      )}
                    >
                      {t(`profile.mood.${level}`, {}, { defaultValue: level })}
                    </span>
                    <div
                      className={cm.cn(
                        cm.flex1,
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container'),
                        cm.position('relative'),
                        cm.overflow('hidden'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.inset(0, 'y'),
                          cm.offset('left', 0),
                          cm.cornerRadius('full'),
                        )}
                        style={{ width: `${pct}%`, backgroundColor: color }}
                      />
                    </div>
                    <span
                      className={cm.cn(
                        cm.fontWeight('extrabold'),
                        cm.textSize('sm'),
                        cm.tabularNumbers,
                        cm.w(14),
                        cm.textAlign('right'),
                      )}
                    >
                      {pct}%
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.spaceBetween(4, 'vertical'),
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
              {t('profile.milestones', {}, { defaultValue: 'Milestones' })}
            </h3>
            {stats.milestones.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'profile.milestonesEmpty',
                  {},
                  {
                    defaultValue:
                      'Your first milestone is one entry away — write whenever you feel ready.',
                  },
                )}
              </p>
            ) : (
              <ul
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                {stats.milestones.map((m) => (
                  <li
                    key={m.id}
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface-container'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                      style={{
                        color: 'var(--mol-color-primary)',
                        fontVariationSettings: "'FILL' 1",
                      }}
                    >
                      {m.icon}
                    </span>
                    <div>
                      <p
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t(`profile.milestone.${m.id}`, {}, { defaultValue: m.label })}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {new Date(m.date).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Frequently Explored — the user's most-used reflection prompts,
              mirrored from the design's favorite-prompts bento. Rendered from
              real usage counts (profile-stats.top_prompts), never sample data. */}
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.spaceBetween(4, 'vertical'),
            )}
          >
            <h3
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                aria-hidden="true"
                style={{ color: 'var(--mol-color-primary)', fontVariationSettings: "'FILL' 1" }}
              >
                favorite
              </span>
              {t('profile.frequentlyExplored', {}, { defaultValue: 'Frequently Explored' })}
            </h3>
            {stats.top_prompts.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'profile.frequentlyExploredEmpty',
                  {},
                  {
                    defaultValue:
                      'Write with a reflection prompt and your most-explored ones will gather here.',
                  },
                )}
              </p>
            ) : (
              <ul
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'sm' }).gridColumns(3),
                )}
              >
                {stats.top_prompts.map((p) => (
                  <li
                    key={p.slug}
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.flex({ direction: 'col', justify: 'between', gap: 'sm' }),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-lowest'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.transition('colors'),
                    )}
                  >
                    <p className={cm.cn(cm.textColor('on-surface'), cm.lineHeight('relaxed'))}>
                      &ldquo;{p.body}&rdquo;
                    </p>
                    <p
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ color: 'var(--color-accent)' }}
                    >
                      {t(
                        'profile.promptUses',
                        { count: p.uses },
                        { defaultValue: 'Used {{count}} time(s)' },
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
