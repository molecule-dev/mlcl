import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SessionCard, type SessionCardItem } from '../components/SessionCard.js'
import { StillpointTopBar } from '../components/StillpointTopBar.js'
import { StreakRingCard } from '../components/StreakRingCard.js'
import { TodaySessionHeroCard } from '../components/TodaySessionHeroCard.js'
import type {
  ApiCategory,
  ApiSession,
  ApiStatsDailyServer,
  ApiStatsStreak,
  ApiStatsSummaryServer,
  ApiUserPreferences,
} from '../lib/api.js'
import { toMinutes, toneFor } from '../lib/api.js'

interface CategoryWithCount extends ApiCategory {
  session_count: number
}

function formatToday(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

function sessionToCard(s: ApiSession, categories: CategoryWithCount[]): SessionCardItem {
  const cat = categories.find((c) => c.id === s.category_id)
  return {
    id: s.slug || s.id,
    title: s.title,
    instructor: s.instructor_name ?? '',
    durationMinutes: toMinutes(s.duration_seconds),
    category: toneFor(cat?.slug ?? null),
    categoryLabel: cat?.label ?? '',
    description: s.description ?? '',
  }
}

export function Home() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserProfile>()
  const firstName =
    user?.name?.split(' ')[0] ??
    user?.email?.split('@')[0] ??
    t('stillpoint.home.friend', {}, { defaultValue: 'friend' })

  const [sessions, setSessions] = useState<ApiSession[]>([])
  const [categories, setCategories] = useState<CategoryWithCount[]>([])
  const [streak, setStreak] = useState<ApiStatsStreak | null>(null)
  const [summary, setSummary] = useState<ApiStatsSummaryServer | null>(null)
  const [daily, setDaily] = useState<ApiStatsDailyServer[]>([])
  const [preferences, setPreferences] = useState<ApiUserPreferences | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    Promise.all([
      http.get<ApiSession[]>('/sessions?limit=4'),
      http.get<CategoryWithCount[]>('/categories'),
      http.get<ApiStatsStreak>('/stats/streak'),
      http.get<ApiStatsSummaryServer>('/stats/summary'),
      http.get<ApiStatsDailyServer[]>('/stats/daily'),
      http.get<ApiUserPreferences>('/preferences'),
    ])
      .then(([s, c, st, su, d, pr]) => {
        if (cancelled) return
        setSessions(Array.isArray(s.data) ? s.data : [])
        setCategories(Array.isArray(c.data) ? c.data : [])
        setStreak(st.data ?? null)
        setSummary(su.data ?? null)
        setDaily(Array.isArray(d.data) ? d.data : [])
        setPreferences(pr.data ?? null)
      })
      .catch((err) => {
        if (cancelled) return
        setLoadError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const todaySession = sessions[0] ?? null
  const recommended = useMemo(
    () => sessions.slice(1, 4).map((s) => sessionToCard(s, categories)),
    [sessions, categories],
  )
  const todayCard = useMemo(
    () => (todaySession ? sessionToCard(todaySession, categories) : null),
    [todaySession, categories],
  )

  const weeklyGoal = preferences?.weekly_goal_minutes ?? 120
  const minutesThisWeek = summary?.total_minutes ?? 0
  const sessionsThisWeek = summary?.total_sessions ?? 0
  // /stats/daily buckets by UTC date (matching Stats.tsx), so read today's
  // real minutes from the same bucket instead of estimating.
  const todayIso = new Date().toISOString().split('T')[0]
  const minutesToday = daily.find((d) => d.date === todayIso)?.minutes ?? 0

  return (
    <>
      <StillpointTopBar
        title={t(
          'stillpoint.home.heading',
          { name: firstName },
          { defaultValue: 'Welcome back, {{name}} 🪷' },
        )}
        eyebrow={
          <>
            <span data-testid="home-date">{formatToday()}</span>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.cornerRadius('full'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('status.today', {}, { defaultValue: 'Today' })}
            </span>
          </>
        }
      />

      {loadError ? (
        <div
          data-testid="home-load-error"
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('error'),
            cm.textColor('error'),
            cm.bgColor('error-container', 30),
          )}
        >
          {t(
            'stillpoint.home.loadError',
            { error: loadError },
            { defaultValue: "Couldn't load your practice: {{error}}" },
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={cm.cn(
              cm.sp('ml', 3),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('error'),
              cm.when({ on: 'hover' }).bgColor('error', 10),
              cm.transition('colors'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
          cm.alignItems('stretch'),
        )}
      >
        {todayCard ? (
          <TodaySessionHeroCard
            sessionId={todayCard.id}
            eyebrow={t('stillpoint.home.heroEyebrow', {}, { defaultValue: "Today's session" })}
            title={todayCard.title}
            instructor={todayCard.instructor}
            durationMinutes={todayCard.durationMinutes}
            category={todayCard.categoryLabel}
          />
        ) : (
          <div
            data-testid="home-hero-empty"
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(8),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline'),
              cm.sp('p', 12),
              cm.textAlign('center'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {loading
              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
              : t(
                  'stillpoint.home.empty',
                  {},
                  { defaultValue: 'No sessions yet — check back soon.' },
                )}
          </div>
        )}
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(4))}>
          <StreakRingCard
            days={streak?.current_streak ?? 0}
            minutesThisWeek={minutesThisWeek}
            weeklyGoalMinutes={weeklyGoal}
            headline={t('stillpoint.home.streakHeadline', {}, { defaultValue: 'day streak' })}
            subline={t(
              'stillpoint.home.streakSubline',
              {},
              { defaultValue: 'Stillness compounds. Show up tomorrow.' },
            )}
          />
        </div>
      </div>

      <div
        data-testid="home-kpis"
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(3),
          cm.gap(4),
        )}
      >
        <KpiCard
          icon="self_improvement"
          accent={cm.textColor('primary')}
          bar="var(--color-primary)"
          label={t('stillpoint.home.kpi.minutes', {}, { defaultValue: 'Minutes today' })}
          value={String(minutesToday)}
          testid="home-kpi-minutes"
        />
        <KpiCard
          icon="spa"
          accent={cm.textColor('secondary')}
          bar="var(--color-secondary)"
          label={t('stillpoint.home.kpi.sessions', {}, { defaultValue: 'Sessions this week' })}
          value={String(sessionsThisWeek)}
          testid="home-kpi-sessions"
        />
        <KpiCard
          icon="local_fire_department"
          accent={cm.textColor('accent')}
          bar="var(--color-accent)"
          label={t('stillpoint.home.kpi.streak', {}, { defaultValue: 'Day streak' })}
          value={String(streak?.current_streak ?? 0)}
          testid="home-kpi-streak"
        />
      </div>

      <section className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xl'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('stillpoint.home.recommendedHeading', {}, { defaultValue: 'Recommended for you' })}
          </h2>
          <Link
            to="/library"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('stillpoint.home.viewAll', {}, { defaultValue: 'View library →' })}
          </Link>
        </div>
        {recommended.length > 0 ? (
          <div
            data-testid="home-recommended"
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(4),
            )}
          >
            {recommended.map((s) => (
              <SessionCard key={s.id} session={s} />
            ))}
          </div>
        ) : (
          <div
            data-testid="home-recommended-empty"
            className={cm.cn(
              cm.sp('p', 8),
              cm.textCenter,
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'stillpoint.home.noRecommended',
              {},
              { defaultValue: 'Recommendations will appear as you practice.' },
            )}
          </div>
        )}
      </section>
    </>
  )
}

interface KpiCardProps {
  icon: string
  accent: string
  /** The accent bar's color (`--mol-accent`). */
  bar: string
  label: string
  value: string
  testid: string
}

function KpiCard({ icon, accent, bar, label, value, testid }: KpiCardProps) {
  const cm = getClassMap()
  return (
    <div
      data-testid={testid}
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.sp('p', 5),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.bgColor('surface-container-lowest'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.accentCard({ tone: 'custom' }),
        accent,
      )}
      style={{ ['--mol-accent' as string]: bar }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <span
          aria-hidden="true"
          className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          {icon}
        </span>
        <span className={cm.cn(cm.accentCardLabel({ tone: 'custom' }))}>{label}</span>
      </div>
      <p
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.textColor('on-surface'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
        )}
      >
        {value}
      </p>
    </div>
  )
}
