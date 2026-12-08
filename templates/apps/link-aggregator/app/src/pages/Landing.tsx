import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { type LinkPost, timeAgo } from '../components/LinkPostCard.js'
import { formatCount, type SubSummary } from '../components/SubBadge.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { VoteCluster, type VoteDirection } from '../components/VoteCluster.js'

const FALLBACK_POSTS: LinkPost[] = [
  {
    id: 'demo-1',
    title: 'A field guide to slow-rendered, AI-tolerant interfaces',
    url: 'https://example.com/slow-rendered',
    domain: 'example.com',
    text: null,
    submitter_id: 'mira',
    submitter_name: 'mira',
    sub_slug: 'design',
    sub_name: 'design',
    points: 412,
    comment_count: 87,
    tags: ['design', 'ai', 'longread'],
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
  },
  {
    id: 'demo-2',
    title: 'After three years of Postgres, I\u2019m still finding new tricks',
    url: 'https://blog.example.io/postgres-tricks',
    domain: 'blog.example.io',
    text: null,
    submitter_id: 'arnav',
    submitter_name: 'arnav',
    sub_slug: 'databases',
    sub_name: 'databases',
    points: 264,
    comment_count: 53,
    tags: ['postgres', 'databases'],
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 7).toISOString(),
  },
  {
    id: 'demo-3',
    title: 'Why I left X for a tiny self-hosted aggregator',
    url: null,
    domain: null,
    text: 'A short essay on quitting the algorithmic timeline.',
    submitter_id: 'ren',
    submitter_name: 'ren',
    sub_slug: 'meta',
    sub_name: 'meta',
    points: 198,
    comment_count: 41,
    tags: ['meta', 'opinion'],
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
  },
]

const FALLBACK_SUBS: SubSummary[] = [
  {
    slug: 'design',
    name: 'design',
    description: 'Interfaces, type, and the small details that make them feel right.',
    member_count: 18420,
  },
  {
    slug: 'databases',
    name: 'databases',
    description: 'Schema design, query plans, and operational war stories.',
    member_count: 9120,
  },
  {
    slug: 'reading',
    name: 'reading',
    description: 'Long essays, books worth marking, and a slow share queue.',
    member_count: 12700,
  },
  {
    slug: 'typography',
    name: 'typography',
    description: 'Kerning, grids, and the typefaces worth arguing about.',
    member_count: 8400,
  },
  {
    slug: 'slowreading',
    name: 'slowreading',
    description: 'Marginalia, rereading, and the art of finishing long books.',
    member_count: 12000,
  },
  {
    slug: 'selfhosting',
    name: 'selfhosting',
    description: 'Tiny servers, big uptime, and quitting the managed web.',
    member_count: 5200,
  },
]

function toLandingPost(row: unknown): LinkPost {
  const r = row as Record<string, unknown>
  const tags = r.tags
  let parsedTags: string[] = []
  if (Array.isArray(tags)) parsedTags = tags.filter((x): x is string => typeof x === 'string')
  else if (typeof tags === 'string') {
    try {
      const j = JSON.parse(tags)
      if (Array.isArray(j)) parsedTags = j.filter((x): x is string => typeof x === 'string')
    } catch (_error) {
      // non-JSON tags string — parsedTags stays [] as the safe fallback
      parsedTags = []
    }
  }
  return {
    id: String(r.id),
    title: String(r.title ?? ''),
    url: (r.url as string | null) ?? null,
    domain: (r.domain as string | null) ?? null,
    text: (r.text as string | null) ?? null,
    submitter_id: String(r.submitter_id ?? ''),
    submitter_name: String(r.submitter_name ?? ''),
    sub_slug: String(r.sub_slug ?? ''),
    sub_name: String(r.sub_name ?? r.sub_slug ?? ''),
    points: Number(r.points ?? 0),
    comment_count: Number(r.comment_count ?? 0),
    tags: parsedTags,
    created_at: String(r.created_at ?? new Date().toISOString()),
  }
}

function toLandingSub(row: unknown): SubSummary {
  const r = row as Record<string, unknown>
  return {
    slug: String(r.slug ?? r.name ?? ''),
    name: String(r.name ?? r.slug ?? ''),
    description: (r.description as string | null) ?? '',
    member_count: Number(r.member_count ?? 0),
  }
}

/** One divided row inside the landing's single "Trending paths" card. */
function LandingPostRow({ post }: { post: LinkPost }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const detailHref = `/links/${post.id}`
  const titleClass = cm.cn(
    cm.fontWeight('semibold'),
    cm.textSize('lg'),
    cm.textColor('on-surface'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
    cm.lineHeight('snug'),
    cm.decorationColor('outline-variant'),
    cm.underlineOffset(4),
    cm.when({ on: 'hover' }).textDecoration('underline'),
  )
  return (
    <article
      className={cm.cn(
        cm.flex({ align: 'start', gap: 'md' }),
        cm.sp('p', 5),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 30),
        cm.when({ last: true }).borderWidth(0, 'bottom'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
        cm.transition('colors'),
      )}
    >
      <VoteCluster score={post.points} direction={(post.user_vote ?? null) as VoteDirection} />
      <div
        className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flexFactor(1), cm.minW(0))}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.flexWrap('wrap'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {post.sub_slug && (
            <Link
              to={`/subs/${post.sub_slug}`}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              c/{post.sub_name || post.sub_slug}
            </Link>
          )}
          <span aria-hidden="true">•</span>
          <span>
            {t(
              'linkPostCard.byUser',
              { user: post.submitter_name || post.submitter_id },
              { defaultValue: 'by {{user}}' },
            )}
          </span>
          <span aria-hidden="true">•</span>
          <time dateTime={post.created_at}>{timeAgo(post.created_at)}</time>
        </div>
        {post.url ? (
          <a href={post.url} target="_blank" rel="noopener noreferrer" className={titleClass}>
            {post.title}
          </a>
        ) : (
          <Link to={detailHref} className={titleClass}>
            {post.title}
          </Link>
        )}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.sp('pt', 1),
            cm.textColor('on-surface-variant'),
          )}
        >
          {post.domain ? (
            <>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                link
              </span>
              <a
                href={post.url ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {post.domain}
              </a>
            </>
          ) : (
            <>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                article
              </span>
              <span>{t('landing.textPost', {}, { defaultValue: 'Text post' })}</span>
            </>
          )}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.textSize('sm'),
            cm.sp('pt', 3),
            cm.textColor('on-surface-variant'),
            cm.fontWeight('medium'),
          )}
        >
          <Link
            to={detailHref}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              chat_bubble
            </span>
            {t(
              'linkPostCard.commentsCount',
              { count: post.comment_count },
              { defaultValue: '{{count}} comments' },
            )}
          </Link>
        </div>
      </div>
    </article>
  )
}

const FEATURES = [
  { icon: 'swap_vert', tint: 'primary' as const },
  { icon: 'format_list_bulleted', tint: 'secondary' as const },
  { icon: 'explore', tint: 'primary' as const },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [posts, setPosts] = useState<LinkPost[] | null>(null)
  const [subs, setSubs] = useState<SubSummary[] | null>(null)

  useEffect(() => {
    let active = true
    http
      .get<{ data?: unknown }>('/api/links?sort=hot&limit=3')
      .then((res) => {
        if (!active) return
        const list = (res as { data?: { data?: unknown[] } | unknown[] }).data
        const rows = Array.isArray(list)
          ? list
          : Array.isArray((list as { data?: unknown[] })?.data)
            ? (list as { data: unknown[] }).data
            : []
        setPosts(rows.map(toLandingPost))
      })
      .catch(() => active && setPosts(FALLBACK_POSTS))
    http
      .get<{ data?: unknown }>('/api/subs?limit=6')
      .then((res) => {
        if (!active) return
        const list = (res as { data?: { data?: unknown[] } | unknown[] }).data
        const rows = Array.isArray(list)
          ? list
          : Array.isArray((list as { data?: unknown[] })?.data)
            ? (list as { data: unknown[] }).data
            : []
        setSubs(rows.map(toLandingSub))
      })
      .catch(() => active && setSubs(FALLBACK_SUBS))
    return () => {
      active = false
    }
  }, [http])

  const previewPosts = posts && posts.length > 0 ? posts : FALLBACK_POSTS
  const previewSubs = subs && subs.length > 0 ? subs : FALLBACK_SUBS
  const year = new Date().getFullYear()

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.flexWrap('wrap'),
          cm.rowGap(2),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <Link
            to="/"
            aria-label={APP_NAME}
            className={cm.cn(cm.whiteSpace('nowrap'), cm.flexShrink(0))}
          >
            <BrandWordmark as="span" size="lg" />
          </Link>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
            aria-label={t('landing.primaryNav', {}, { defaultValue: 'Primary' })}
          >
            <Link
              to="/feed"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navBrowse', {}, { defaultValue: 'Browse' })}
            </Link>
            <Link
              to="/subs"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navSubs', {}, { defaultValue: 'Subs' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
            </Link>
          </nav>
        </div>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.minW(0),
            cm.flexWrap('wrap'),
            cm.rowGap(2),
          )}
        >
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/feed"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),

                cm.cornerRadius('lg'),

                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.whiteSpace('nowrap'),
                cm.flexShrink(0),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-join-cta"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),

                  cm.cornerRadius('lg'),

                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.joinCta', { appName: APP_NAME }, { defaultValue: 'Join {{appName}}' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className={cm.cn(cm.flex({ direction: 'col' }), cm.flexFactor(1))}>
        {/* Hero — soft violet→orange wash behind a giant two-tone headline */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.zIndex(-10),
              cm.gradientDirection('br'),
              cm.gradientFrom({ var: '--color-hero-from' }),
              cm.gradientTo({ var: '--color-hero-to' }),
            )}
          />
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
              cm.sp('px', 6),
              cm.sp('py', 24),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.maxW('4xl'),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
            )}
          >
            <h1
              className={cm.cn(
                cm.textSize('6xl'),
                cm.when({ from: 'md' }).textSize('8xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tighter'),
                cm.textColor('on-surface'),
                cm.lineHeight({ ratio: 0.95 }),
              )}
            >
              {t('landing.headlinePrefix', {}, { defaultValue: 'Mark the' })}{' '}
              <span className={cm.textColor('primary')}>
                {t('landing.headlineAccent', {}, { defaultValue: 'path' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.maxW('2xl'),
                cm.fontWeight('medium'),
                cm.when({ from: 'md' }).textSize('2xl'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.subhead',
                {},
                {
                  defaultValue:
                    'A grounded community for curious readers. Discover, share, and discuss the best links on the web.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.flexWrap('wrap'),
                cm.justifyContent('center'),
                cm.sp('pt', 4),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-join"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),

                  cm.cornerRadius('lg'),

                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.textAlign('center'),
                )}
              >
                {t('landing.joinCta', { appName: APP_NAME }, { defaultValue: 'Join {{appName}}' })}
              </Link>
              <Link
                to="/subs"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),

                  cm.cornerRadius('lg'),

                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.textAlign('center'),
                )}
              >
                {t('landing.exploreSubs', {}, { defaultValue: 'Explore subs' })}
              </Link>
            </div>
          </div>
        </section>

        {/* Trending paths — three posts inside one divided card */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.maxW('4xl'),
            cm.w('full'),
            cm.sp('mx', 'auto'),
          )}
          aria-label={t('landing.trendingTitle', {}, { defaultValue: 'Trending paths' })}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 8))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'), cm.textSize('2xl'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              local_fire_department
            </span>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.trendingTitle', {}, { defaultValue: 'Trending paths' })}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
              cm.overflow('hidden'),
            )}
          >
            {previewPosts.map((p) => (
              <LandingPostRow key={p.id} post={p} />
            ))}
          </div>
          <div className={cm.cn(cm.sp('mt', 6), cm.textAlign('center'))}>
            <Link
              to="/feed"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.display('inline-flex'),
                cm.textColor('primary'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).textColor('primary-hover'),
                cm.transition('colors'),
              )}
            >
              {t('landing.viewMore', {}, { defaultValue: 'View more paths' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>

        {/* Feature grid — three pillars on a white band */}
        <section
          className={cm.cn(
            cm.bgColor('surface'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 20))}
          >
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'lg' }),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.textAlign('center'),
              )}
            >
              {FEATURES.map((f, i) => (
                <div
                  key={f.icon}
                  className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'sm' }))}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(16),
                      cm.h(16),
                      cm.cornerRadius('2xl'),
                      cm.shadow('sm'),
                      f.tint === 'primary'
                        ? cm.cn(cm.bgColor('primary-container'), cm.textColor('primary'))
                        : cm.cn(cm.bgColor('secondary-container'), cm.textColor('secondary')),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                      aria-hidden="true"
                    >
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      `landing.feature${i + 1}Title`,
                      {},
                      {
                        defaultValue: [
                          'Vote what matters',
                          'Nest the conversation',
                          'Find your sub',
                        ][i],
                      },
                    )}
                  </h3>
                  <p
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}
                  >
                    {t(
                      `landing.feature${i + 1}Body`,
                      {},
                      {
                        defaultValue: [
                          'Help surface the most insightful content with simple upvote and downvote mechanics.',
                          'Dive deep into discussions with color-coded, deeply nested comment threads that stay readable.',
                          'Discover niche communities curated by passionate people just like you.',
                        ][i],
                      },
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Popular communities — pill chips with member counts */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.maxW('7xl'),
            cm.w('full'),
            cm.sp('mx', 'auto'),
          )}
        >
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.textAlign('center'),
              cm.sp('mb', 8),
            )}
          >
            {t('landing.communitiesTitle', {}, { defaultValue: 'Popular communities' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.gap(4),
            )}
          >
            {previewSubs.map((s) => (
              <Link
                key={s.slug}
                to={`/subs/${s.slug}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.roundedFull,
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  cm.when({ on: 'hover' }).shadow('sm'),
                  cm.transition('all'),
                )}
              >
                <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                  c/{s.name || s.slug}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.textColor('on-surface-variant'),
                    cm.bgColor('surface-container-high'),
                  )}
                >
                  {formatCount(s.member_count)}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Closing CTA — deep violet gradient band */}
        <section
          className={cm.cn(
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo({ var: '--color-cta-gradient-to' }),
            cm.textColor('white'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
              cm.sp('px', 6),
              cm.sp('py', 24),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tighter'),
              )}
            >
              {t('landing.closingTitle', {}, { defaultValue: 'Ready to stack some stones?' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('medium'),
                cm.when({ from: 'md' }).textSize('xl'),
                cm.textColor({ var: '--color-cta-gradient-sub' }),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.closingBody',
                {},
                { defaultValue: 'Join thousands of curious minds sharing the best of the web.' },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-closing-join"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 4),

                cm.cornerRadius('lg'),

                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.display('inline-block'),
                cm.bgColor({ var: '--color-cta-inverse-bg' }),
                cm.textColor({ var: '--color-cta-inverse-text' }),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t(
                'landing.closingCta',
                { appName: APP_NAME },
                { defaultValue: 'Join {{appName}} today' },
              )}
            </Link>
          </div>
        </section>

        {/* Footer */}
        <footer
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', justify: 'between', align: 'center', gap: 'md' }),
              cm.sp('px', 6),
              cm.sp('py', 12),
              cm.maxW('7xl'),
              cm.w('full'),
              cm.sp('mx', 'auto'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.gap(6),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).textAlign('left'),
            )}
          >
            <BrandWordmark footer as="span" />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.textSize('xs'),
                cm.flexWrap('wrap'),
                cm.justifyContent('center'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <Link
                to="/privacy"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('secondary'),
                  cm.textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.transition('colors'),
                )}
              >
                {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
              </Link>
              <Link
                to="/terms"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('secondary'),
                  cm.textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.transition('colors'),
                )}
              >
                {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
              </Link>
              <Link
                to="/about"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('secondary'),
                  cm.textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.transition('colors'),
                )}
              >
                {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
              </Link>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('secondary'),
                  cm.textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
            </div>
            <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.copyright',
                { year, app: APP_NAME },
                { defaultValue: '\u00a9 {{year}} {{app}}' },
              )}
              {' — Built with '}
              <a
                href="https://molecule.dev"
                target="_blank"
                rel="noopener noreferrer"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.fontWeight('medium'),
                )}
              >
                Molecule.dev
              </a>
            </div>
          </div>
        </footer>
      </main>
    </div>
  )
}

export default Landing
