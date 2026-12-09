/**
 * Landing — Agora public marketing home.
 *
 * Trio: gradient hero → trending threads (signature feature embed) →
 * featured categories triad → CTA strip.
 */
import { Link, Navigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CategoryCard, type CategoryCardData } from '../components/CategoryCard.js'
import { Footer } from '../components/Footer.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { ThreadRow, type ThreadRowData } from '../components/ThreadRow.js'

const SAMPLE_TRENDING: ThreadRowData[] = [
  {
    id: 'sample-1',
    title:
      'After eight years of running my own studio, here is the one process change I wish I had made on day one.',
    author: 'mira-ken',
    authorBadge: 'op',
    category: 'design-craft',
    categorySlug: 'design-craft',
    categoryColor: '#0e7c6b',
    flair: 'Discussion',
    timestamp: '2h',
    commentCount: 247,
    score: 1820,
    voteState: 'up',
    status: 'hot',
    excerpt:
      'I used to hand-stitch every brief. Switching to a five-question intake template made room for the actual creative work — and clients still feel heard.',
  },
  {
    id: 'sample-2',
    title: 'Show & tell: a 90-day moss garden experiment with surprisingly forgiving species',
    author: 'lichen-and-stone',
    category: 'gardening',
    categorySlug: 'gardening',
    categoryColor: '#16a34a',
    flair: 'Show & Tell',
    timestamp: '5h',
    commentCount: 88,
    score: 612,
    status: 'pinned',
  },
  {
    id: 'sample-3',
    title: 'Help me debug this: useEffect runs twice on mount but only in StrictMode dev builds',
    author: 'kotaro',
    category: 'web-dev',
    categorySlug: 'web-dev',
    categoryColor: '#0c6558',
    flair: 'Help',
    timestamp: '8h',
    commentCount: 41,
    score: 96,
    status: 'resolved',
  },
]

const SAMPLE_CATEGORIES: CategoryCardData[] = [
  {
    slug: 'design-craft',
    name: 'design-craft',
    description: 'Studio practice, briefs, pricing, and the people-side of visual work.',
    emoji: '🪶',
    accentColor: '#0e7c6b',
    subscribers: 48200,
    activeNow: 312,
  },
  {
    slug: 'gardening',
    name: 'gardening',
    description: 'Forgiving species, balcony bins, and the slow joy of growing things.',
    emoji: '🌿',
    accentColor: '#16a34a',
    subscribers: 132100,
    activeNow: 884,
  },
  {
    slug: 'web-dev',
    name: 'web-dev',
    description: 'Frontend, backend, deployment — pragmatic answers from working engineers.',
    emoji: '💻',
    accentColor: '#0c6558',
    subscribers: 287300,
    activeNow: 2014,
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { isAuthenticated, state } = useAuth()

  // Authenticated users browsing to / should land on /feed (the live
  // forum), not the marketing page filled with sample-thread previews.
  if (state.initialized && isAuthenticated) {
    return <Navigate to="/feed" replace />
  }

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface'),
        )}
      >
        <Link to="/" className={cm.cn(cm.flex({ direction: 'col' }))}>
          <BrandWordmark as="span" withTagline />
        </Link>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <Link
            to="/categories"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.navCategories', {}, { defaultValue: 'Categories' })}
          </Link>
          <Link
            to="/feed"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.navFeed', {}, { defaultValue: 'Trending' })}
          </Link>
          <ThemeToggle />
          <Link
            to="/login"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
          <Link
            to="/signup"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.transition('colors'),
            )}
          >
            {t('landing.navJoin', { appName: APP_NAME }, { defaultValue: 'Join {{appName}}' })}
          </Link>
        </div>
      </header>

      <main className={cm.cn(cm.flex1, cm.overflow('hidden'))}>
        {/* Hero — light typographic split with a live thread preview (Quorum design) */}
        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.when({ from: 'lg' }).sp('py', 24))}
        >
          <div
            className={cm.cn(
              cm.maxW({ px: 1120 }),
              cm.sp('mx', 'auto'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'lg' }).flexDirection('row'),
              cm.alignItems('center'),
              cm.gap(12),
              cm.when({ from: 'lg' }).gap(16),
            )}
          >
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.spaceBetween(8, 'vertical'),
                cm.textAlign('center'),
                cm.when({ from: 'lg' }).textAlign('left'),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.display('inline-block'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'landing.heroEyebrow',
                  { appName: APP_NAME, tagline: APP_TAGLINE },
                  { defaultValue: 'Welcome to {{appName}} — {{tagline}}' },
                )}
              </span>
              <h1
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.textColor('on-surface'),
                  '[font-family:var(--font-headline)]',
                )}
              >
                {t(
                  'landing.heroHeadline',
                  {},
                  { defaultValue: 'Discussions that compound, instead of disappear.' },
                )}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.maxW('2xl'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.heroLede',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is a slow-cooked forum for hobbyists, builders, and quietly opinionated experts. Earn standing one good thread at a time.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  cm.justifyContent('center'),
                  cm.when({ from: 'lg' }).justifyContent('start'),
                  cm.sp('pt', 2),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-join"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('semibold'),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                    cm.textSize('lg'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    arrow_forward
                  </span>
                  {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
                </Link>
                <Link
                  to="/categories"
                  data-mol-id="landing-hero-browse"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('semibold'),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(2),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).borderColor('outline'),
                    cm.textColor('on-surface'),
                    cm.bgColor('surface'),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                    cm.textSize('lg'),
                  )}
                >
                  {t('landing.heroCtaSecondary', {}, { defaultValue: 'Browse communities' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg' }),
                  cm.flexWrap('wrap'),
                  cm.justifyContent('center'),
                  cm.when({ from: 'lg' }).justifyContent('start'),
                )}
              >
                <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.heroStat1', {}, { defaultValue: '847k' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('nav.members', {}, { defaultValue: 'Members' })}
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.heroStat2', {}, { defaultValue: '2,180' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.heroStat2Label', {}, { defaultValue: 'Communities' })}
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.heroStat3', {}, { defaultValue: '4.6m' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.heroStat3Label', {}, { defaultValue: 'Threads this year' })}
                  </span>
                </div>
              </div>
            </div>

            {/* Thread preview card — the app's own ThreadRow with its vote column */}
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.w('full'),
                cm.maxW('md'),
                cm.when({ from: 'lg' }).maxW('none'),
              )}
            >
              <div
                className={cm.cn(
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.overflow('hidden'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('transform'),
                )}
              >
                <ThreadRow thread={SAMPLE_TRENDING[0]} href="/signup" />
              </div>
            </div>
          </div>
        </section>

        {/* Trending — white band (design: Trending Now) */}
        <section
          className={cm.cn(
            cm.bgColor('surface'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 12),
              cm.maxW({ px: 1120 }),
              cm.sp('mx', 'auto'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                cm.sp('mb', 6),
                cm.flexWrap('wrap'),
              )}
            >
              <div>
                <h2
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--color-accent' }))}
                    aria-hidden="true"
                  >
                    trending_up
                  </span>
                  {t(
                    'landing.trendingTitle',
                    {},
                    { defaultValue: 'What the room is talking about' },
                  )}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 1),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.trendingSubtitle',
                    {},
                    {
                      defaultValue: 'Live previews — sign in to vote, comment, or open a thread.',
                    },
                  )}
                </p>
              </div>
              <Link
                to="/feed"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('landing.trendingViewAll', {}, { defaultValue: 'See all' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_forward</span>
              </Link>
            </div>
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              {SAMPLE_TRENDING.map((thread) => (
                <ThreadRow key={thread.id} thread={thread} href="/signup" />
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pb', 16),
            cm.maxW({ px: 1120 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <div className={cm.cn(cm.sp('mb', 6))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.communitiesTitle', {}, { defaultValue: 'Communities to begin with' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.communitiesSubtitle',
                {},
                { defaultValue: 'Earn karma, share work, ask better questions.' },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(4),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {SAMPLE_CATEGORIES.map((c) => (
              <CategoryCard key={c.slug} category={c} href="/signup" />
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pb', 20),
            cm.maxW({ px: 1120 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.sp('p', 10),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface'),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.ctaEyebrow', {}, { defaultValue: 'Ready when you are' })}
            </span>
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.ctaHeadline',
                {},
                { defaultValue: 'Find your community. Bring your voice.' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.maxW('xl'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Sign up free. Build reputation across topics that matter to you, and help the rest of us think a little more clearly.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-active'),
                cm.transition('colors'),
              )}
            >
              {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_forward</span>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Landing
