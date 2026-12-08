import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { QuizCard, type QuizCardProps } from '../components/QuizCard.js'
import { QuizStatsRow } from '../components/QuizStatsRow.js'

interface UserShape {
  id: string
  name?: string
  username?: string
  email?: string
}

interface QuizRow {
  id: string
  title: string
  category?: string | null
  status: string
  time_per_question_s?: number
  play_count?: number
}

const CATEGORY_GLYPH: Record<string, string> = {
  geography: 'public',
  science: 'science',
  history: 'history_edu',
  arts: 'palette',
  sports: 'sports_soccer',
  pop: 'theater_comedy',
  general: 'auto_awesome',
}
const CATEGORY_HUE: Record<string, NonNullable<QuizCardProps['hue']>> = {
  geography: 'sky',
  science: 'tertiary',
  history: 'emerald',
  arts: 'rose',
  sports: 'amber',
  pop: 'rose',
  general: 'sky',
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

function quizRowToCard(q: QuizRow): QuizCardProps {
  const cat = (q.category ?? 'general').toLowerCase()
  return {
    id: q.id,
    title: q.title,
    category: q.category ?? 'General',
    questions: 0,
    plays: q.play_count ?? 0,
    durationMinutes: Math.max(1, Math.round(((q.time_per_question_s ?? 20) * 5) / 60)),
    difficulty: 'medium',
    iconGlyph: CATEGORY_GLYPH[cat] ?? 'auto_awesome',
    hue: CATEGORY_HUE[cat] ?? 'sky',
    ctaTo: `/quiz/${q.id}`,
  }
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { username } = useParams<{ username: string }>()
  const { user } = useAuth<UserShape>()
  const http = useHttpClient()
  const isMe = !username || username === user?.username || username === user?.email?.split('@')[0]
  const [quizzes, setQuizzes] = useState<QuizRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const refresh = useCallback(async () => {
    if (!isMe || !user?.id) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(false)
    try {
      const res = await http.get('/api/quizzes?mine=true')
      const list = unwrap<QuizRow[]>(res) ?? []
      const published = (Array.isArray(list) ? list : []).filter((q) => q.status === 'published')
      setQuizzes(published)
    } catch (_error) {
      // Failed fetch must not render as "Nothing published yet."
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [http, isMe, user])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const displayName =
    user?.name ??
    username ??
    t('profile.guest', { appName: APP_NAME }, { defaultValue: '{{appName}} player' })
  const handle = `@${user?.username ?? username ?? `${APP_NAME.toLowerCase()}.player`}`

  const totalPlays = quizzes.reduce((sum, q) => sum + (q.play_count ?? 0), 0)

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('py', 8))} data-testid="profile">
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('primary'),
          cm.gradientTo('tertiary'),
          cm.textColor('white'),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 30),
        )}
      >
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('amber-400', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('top', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('p', 10),
            cm.flex({ direction: 'col', gap: 6 }),
            cm.when({ from: 'lg' }).flexDirection('row'),
            cm.when({ from: 'lg' }).alignItems('end'),
            cm.when({ from: 'lg' }).justifyContent('between'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }))}>
            <div
              className={cm.cn(
                cm.w(28),
                cm.h(28),
                cm.cornerRadius('3xl'),
                cm.ring(4),
                cm.ringColor('white', 30),
                cm.gradientDirection('br'),
                cm.gradientFrom('amber-400'),
                cm.gradientTo('rose-500'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.shadow('lg'),
              )}
              aria-hidden="true"
            >
              {displayName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('amber-400', 25),
                  cm.borderWidth(),
                  cm.borderColor('amber-300', undefined, 30),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('amber-100'),
                  cm.sp('mb', 2),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  workspace_premium
                </span>
                {t('profile.tier', { appName: APP_NAME }, { defaultValue: '{{appName}} player' })}
              </span>
              <h1
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
                data-testid="profile-display-name"
              >
                {displayName}
              </h1>
              <p className={cm.cn(cm.textColor('white', 80))}>{handle}</p>
            </div>
          </div>
          {isMe ? (
            <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
              <Link
                to="/settings"
                data-testid="profile-edit"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.textSize('xs'),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.when({ on: 'hover' }).bgColor('surface', 25),
                  cm.transition('colors'),
                )}
              >
                {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
              </Link>
              <Link
                to="/my-quizzes"
                data-testid="profile-create"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('amber-400'),
                  cm.textColor('amber-950'),
                  cm.textSize('xs'),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.shadow('lg'),
                  cm.shadowColor('amber-400', 30),
                  cm.when({ on: 'hover' }).bgColor('amber-300'),
                )}
              >
                {t('profile.createQuiz', {}, { defaultValue: 'Build a quiz' })}
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <QuizStatsRow
        stats={[
          {
            key: 'published',
            label: 'Published quizzes',
            value: String(quizzes.length),
            glyph: 'edit_note',
            accent: 'primary',
          },
          {
            key: 'plays',
            label: 'Total plays',
            value: totalPlays.toLocaleString(),
            glyph: 'sports_esports',
            accent: 'amber',
          },
          {
            key: 'avg',
            label: 'Per-quiz plays',
            value: quizzes.length ? String(Math.round(totalPlays / quizzes.length)) : '0',
            glyph: 'trending_up',
            accent: 'emerald',
          },
        ]}
      />

      <section>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('profile.hosted.title', {}, { defaultValue: 'Published quizzes' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('semibold'),
            )}
          >
            {t(
              'profile.hosted.count',
              { count: quizzes.length },
              { defaultValue: '{{count}} published' },
            )}
          </span>
        </div>
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner
            onRetry={refresh}
            message={t(
              'common.loadError',
              {},
              { defaultValue: 'Something went wrong loading this content.' },
            )}
          />
        ) : quizzes.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.textColor('on-surface-variant'),
            )}
          >
            <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'), cm.sp('mb', 1))}>
              {t('profile.noPublished', {}, { defaultValue: 'Nothing published yet.' })}
            </p>
            {isMe ? (
              <Link
                to="/my-quizzes"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('profile.startBuilding', {}, { defaultValue: 'Start building →' })}
              </Link>
            ) : null}
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
            data-testid="profile-quiz-grid"
          >
            {quizzes.map((q) => (
              <QuizCard key={q.id} {...quizRowToCard(q)} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default Profile
