import { useEffect, useMemo, useState } from 'react'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type LeaderboardEntry, LeaderboardPanel } from '../components/LeaderboardPanel.js'

interface BackendEntry {
  user_id: string
  total_xp: number | string
  current_streak?: number | string
  name?: string | null
  email?: string | null
}

const TABS = ['friends', 'global'] as const

const NAME_FLAGS = ['🇪🇸', '🇫🇷', '🇯🇵', '🇩🇪', '🇮🇹', '🇰🇷', '🇨🇳', '🇧🇷']

function adapt(rows: BackendEntry[], meId: string | null): LeaderboardEntry[] {
  return rows.map((r, idx) => ({
    id: String(r.user_id),
    rank: idx + 1,
    name: r.name?.trim() || (r.email?.split('@')[0] ?? `Learner ${idx + 1}`),
    flag: NAME_FLAGS[idx % NAME_FLAGS.length],
    avatar: `https://picsum.photos/seed/parlance-${r.user_id}/96/96`,
    xp: Number(r.total_xp ?? 0),
    isCurrentUser: meId != null && String(r.user_id) === meId,
  }))
}

export function Leaderboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<{ id?: string }>()
  const [tab, setTab] = useState<(typeof TABS)[number]>('friends')
  const [weekly, setWeekly] = useState<LeaderboardEntry[]>([])
  const [global, setGlobal] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const userId = user?.id ?? null

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get<{ entries: BackendEntry[] } | { data: { entries: BackendEntry[] } }>(
        '/api/leaderboard/weekly',
      ),
      http.get<{ entries: BackendEntry[] } | { data: { entries: BackendEntry[] } }>(
        '/api/leaderboard/all-time',
      ),
    ])
      .then(([weeklyRes, globalRes]) => {
        if (cancelled) return
        const wBody =
          weeklyRes && typeof weeklyRes === 'object' && 'data' in weeklyRes
            ? (weeklyRes as { data: { entries: BackendEntry[] } }).data
            : (weeklyRes as { entries: BackendEntry[] })
        const gBody =
          globalRes && typeof globalRes === 'object' && 'data' in globalRes
            ? (globalRes as { data: { entries: BackendEntry[] } }).data
            : (globalRes as { entries: BackendEntry[] })
        setWeekly(adapt(wBody?.entries ?? [], userId))
        setGlobal(adapt(gBody?.entries ?? [], userId))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('leaderboard.loadError', {}, { defaultValue: 'Could not load leaderboard.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, userId])

  const entries = tab === 'friends' ? weekly : global
  const period = useMemo(
    () =>
      tab === 'friends'
        ? t('leaderboard.weeklyPeriod', {}, { defaultValue: 'This week · friends' })
        : t('leaderboard.globalPeriod', {}, { defaultValue: 'All time · global' }),
    [tab, t],
  )

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textSize('xs'),
            cm.textColor('primary'),
          )}
        >
          {t('leaderboard.eyebrow', {}, { defaultValue: 'Weekly XP race' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.sp('mt', 1),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('leaderboard.heading', {}, { defaultValue: 'Leaderboard' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
          )}
        >
          {t(
            'leaderboard.subheading',
            {},
            { defaultValue: 'XP this week. Resets on Sunday at midnight in your local time.' },
          )}
        </p>
      </header>

      {error && (
        <p
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('xs'),
            cm.textCenter,
            cm.cornerRadius('xl'),
            cm.bgColor('error-container', 40),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </p>
      )}

      <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            aria-pressed={tab === item}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('all'),
              tab === item
                ? cm.cn(
                    cm.gradientDirection('r'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-dark'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 30),
                  )
                : cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                  ),
            )}
          >
            {t(`leaderboard.tab.${item}`, {}, { defaultValue: item })}
          </button>
        ))}
      </div>

      {loading && entries.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('leaderboard.loading', {}, { defaultValue: 'Loading leaderboard…' })}
        </p>
      ) : entries.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t(
            'leaderboard.empty',
            {},
            { defaultValue: 'No learners yet — earn some XP to be the first.' },
          )}
        </p>
      ) : (
        <LeaderboardPanel entries={entries} period={period} />
      )}

      {/* Reward strip. */}
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius('3xl'),
          cm.gradientDirection('br'),
          cm.gradientFrom('secondary'),
          cm.gradientTo('secondary-dark'),
          cm.textColor('white'),
          cm.shadow('xl'),
          cm.shadowColor('secondary', 30),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textSize({ px: 10 }),
              cm.textColor('secondary-fixed', 90),
              cm.sp('mb', 2),
            )}
          >
            {t('leaderboard.rewardEyebrow', {}, { defaultValue: 'This week’s prize' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'leaderboard.rewardHeading',
              { count: 3 },
              { defaultValue: 'Top {{count}} earn the gold league badge' },
            )}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.opacity(90), cm.maxW('md'))}>
            {t(
              'leaderboard.rewardBody',
              {},
              {
                defaultValue:
                  'Holding gold three weeks in a row promotes you to diamond. Friendly stakes only.',
              },
            )}
          </p>
        </div>
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize({ px: 140 }),
            cm.position('absolute'),
            cm.offset('right', -6),
            cm.offset('bottom', -10),
            cm.opacity(20),
          )}
          aria-hidden="true"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          workspace_premium
        </span>
      </section>
    </div>
  )
}

export default Leaderboard
