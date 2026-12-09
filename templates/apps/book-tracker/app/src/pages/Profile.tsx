import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ReviewCard } from '../components/ReviewCard.js'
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
  finished_books: number
  pages_read: number
  avg_rating: number
  by_shelf: Record<string, number>
}

interface ReviewRow {
  id: string
  book_id: string
  title: string
  author: string
  cover_style: string
  rating: number | null
  review: string | null
  finished_at: string | null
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

const MARGINALIA_ENTRIES = [
  {
    key: 'eliot',
    quote:
      'Character is not cut in marble; it is not something solid and unalterable. It is something living and changing.',
    source: 'George Eliot, Middlemarch (p. 612)',
    when: 'Transcribed from a 2H pencil margin',
  },
  {
    key: 'kimmerer',
    quote:
      'The earth does not belong to us; we belong to the earth. To honor a page is simply to honor the wood that lent itself to human thought.',
    source: 'Commonplace notebook',
    when: 'Transcribed at the desk lamplight',
  },
] as const

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [me, setMe] = useState<ProfileMe | null>(null)
  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [reviews, setReviews] = useState<ReviewRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        setLoading(true)
        const [meResp, overviewResp, reviewsResp] = await Promise.all([
          http.get('/profile/me'),
          http.get('/reports/overview'),
          http.get('/reviews'),
        ])
        if (cancelled) return
        setMe(unwrapSingle<ProfileMe>(meResp))
        setStats(unwrapSingle<OverviewStats>(overviewResp))
        setReviews(unwrapList<ReviewRow>(reviewsResp))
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

  const recentReviews = reviews.slice(0, 4)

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
              style={{ background: 'rgba(217,119,6,0.3)' }}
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
                      auto_stories
                    </span>
                    {t(
                      'profile.heroReading',
                      { count: stats?.by_shelf?.reading ?? 0 },
                      { defaultValue: '{{count}} books in progress' },
                    )}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className={cm.grid({ cols: 4, gap: 'md' })}>
            {[
              {
                label: t('profile.stat.finished', {}, { defaultValue: 'Books finished' }),
                value: String(stats?.finished_books ?? 0),
                accent: 'var(--mol-color-primary)',
              },
              {
                label: t('profile.stat.pages', {}, { defaultValue: 'Pages read' }),
                value: String(stats?.pages_read ?? 0),
                accent: 'var(--mol-color-secondary)',
              },
              {
                label: t('profile.stat.avgRating', {}, { defaultValue: 'Avg rating' }),
                value:
                  (stats?.avg_rating ?? 0) > 0 ? `${(stats?.avg_rating ?? 0).toFixed(1)}★` : '—',
                accent: 'var(--color-achievement)',
              },
              {
                label: t('nav.reviews', {}, { defaultValue: 'Reviews' }),
                value: String(reviews.length),
                accent: 'var(--color-flame)',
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
                  {t('profile.reviewsEyebrow', {}, { defaultValue: 'From your shelf' })}
                </p>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 1))}>
                  {t('profile.reviewsHeading', {}, { defaultValue: 'Recent Reflections & Essays' })}
                </h3>
              </div>
              <Link
                to="/reviews"
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textPrimary)}
              >
                {t('profile.reviewsLink', {}, { defaultValue: 'See all →' })}
              </Link>
            </div>
            {recentReviews.length === 0 ? (
              <p
                className={cm.cn(cm.sp('mt', 5), cm.textCenter, cm.textColor('on-surface-variant'))}
              >
                {t(
                  'profile.reviewsEmpty',
                  {},
                  {
                    defaultValue: 'No reviews yet — finish a book and write the first one.',
                  },
                )}
              </p>
            ) : (
              <div className={cm.cn(cm.sp('mt', 5), cm.spaceBetween(4, 'vertical'))}>
                {recentReviews.map((r) => (
                  <ReviewCard
                    key={r.id}
                    bookId={r.book_id}
                    title={r.title}
                    author={r.author}
                    coverStyle={r.cover_style}
                    rating={r.rating}
                    review={r.review}
                    finishedAt={r.finished_at}
                    compact
                  />
                ))}
              </div>
            )}
          </section>

          {/* Marginalia & commonplace entries — transcribed lines worth keeping */}
          <section
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
            )}
            data-mol-id="profile-marginalia-section"
          >
            <div
              className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' })}
            >
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 1))}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('xl'))}
                  aria-hidden="true"
                >
                  edit_note
                </span>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                  {t(
                    'profile.marginaliaHeading',
                    {},
                    { defaultValue: 'Marginalia & Commonplace Entries' },
                  )}
                </h3>
              </div>
              <Link
                to="/reviews"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textPrimary,
                  cm.display('inline-flex'),
                  cm.sp('py', 2),
                )}
              >
                {t('profile.marginaliaLink', {}, { defaultValue: 'View all reflections →' })}
              </Link>
            </div>
            <ul className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.sp('mt', 3))}>
              {MARGINALIA_ENTRIES.map((entry) => (
                <li
                  key={entry.key}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.bgColor('surface-bright'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.display('flex'),
                    cm.gap(3),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('secondary'),
                      cm.textSize('lg'),
                      cm.flexShrink(0),
                      cm.sp('mt', 0.5),
                    )}
                    aria-hidden="true"
                  >
                    format_quote
                  </span>
                  <div className={cm.cn(cm.flexGrow(), cm.minW(0))}>
                    <p className={cm.cn(cm.textSize('sm'), cm.italic, cm.textColor('on-surface'))}>
                      “
                      {t(`profile.marginaliaQuote.${entry.key}`, {}, { defaultValue: entry.quote })}
                      ”
                    </p>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 2),
                      )}
                    >
                      <span>
                        {t(
                          `profile.marginaliaSource.${entry.key}`,
                          {},
                          { defaultValue: entry.source },
                        )}
                      </span>
                      <span>
                        {t(`profile.marginaliaWhen.${entry.key}`, {}, { defaultValue: entry.when })}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 3),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'profile.marginaliaNote',
                {},
                {
                  defaultValue:
                    'Transcribe a line from any book desk — margin notes keep the page they came from.',
                },
              )}
            </p>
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
