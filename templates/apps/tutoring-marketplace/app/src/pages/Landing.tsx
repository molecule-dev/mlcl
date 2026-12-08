import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { HeroSearchSection } from '../components/HeroSearchSection.js'
import { ReviewCard } from '../components/ReviewCard.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { TutorCard } from '../components/TutorCard.js'

type TutorRow = {
  id: string
  display_name?: string
  name?: string
  headline?: string
  bio?: string
  hourly_rate?: number
  rate_per_hour_cents?: number
  rating_average?: number | string
  rating_count?: number
  session_count?: number
  subjects?: string[]
  subject?: string
  verified?: boolean
  avatar_url?: string
}

// Demo tutor UUIDs match the seed migration in
// api/migrations/0011_seed_demo_tutors.sql so featured cards link to real
// tutor profiles in the database (not 404).
const FEATURED_TUTORS_FALLBACK = [
  {
    id: '22222222-2222-2222-2222-222222222201',
    name: 'Dr. Maya Rivera',
    avatarSeed: 'demo-rivera',
    headline: 'PhD physics. Builds intuition from first principles.',
    subjects: ['Physics', 'Calculus', 'AP Physics C', 'IB HL'],
    ratePerHour: 95,
    rating: 4.95,
    reviewCount: 312,
    verified: true,
    topRated: true,
    online: true,
  },
  {
    id: '22222222-2222-2222-2222-222222222202',
    name: 'Adaeze Okafor',
    avatarSeed: 'demo-okafor',
    headline: 'Bilingual writing coach for IELTS, TOEFL & college essays.',
    subjects: ['English', 'IELTS', 'TOEFL', 'Essay coaching'],
    ratePerHour: 60,
    rating: 4.88,
    reviewCount: 184,
    verified: true,
    online: false,
  },
  {
    id: '22222222-2222-2222-2222-222222222203',
    name: 'Kenji Tanaka',
    avatarSeed: 'demo-tanaka',
    headline: 'Software engineer turned tutor — Python, algorithms, ML.',
    subjects: ['Python', 'Algorithms', 'Machine learning'],
    ratePerHour: 110,
    rating: 4.92,
    reviewCount: 247,
    verified: true,
    topRated: true,
    online: true,
  },
] as const

const FEATURE_PILLARS = [
  {
    icon: 'verified',
    title: 'Verified expertise',
    body: 'Every tutor passes ID, credentials, and a teaching demo before they appear.',
  },
  {
    icon: 'event_available',
    title: 'Flexible scheduling',
    body: 'Pick a slot that fits your week. Reschedule up to 12 hours before with no fee.',
  },
  {
    icon: 'shield',
    title: 'Money-back guarantee',
    body: 'Not the right fit? Your first session is on us — no questions asked.',
  },
] as const

const TESTIMONIALS = [
  {
    id: 'r1',
    reviewerName: 'Priya Patel',
    reviewerAvatarSeed: 'priya-patel',
    rating: 5,
    body: 'Dr. Rivera made calculus feel obvious. My SAT math went from 680 to 790 in six weeks.',
    postedAgo: '2 weeks ago',
    subject: 'AP Calculus BC',
  },
  {
    id: 'r2',
    reviewerName: 'Marcus Kim',
    reviewerAvatarSeed: 'marcus-kim',
    rating: 5,
    body: 'Booking was effortless. Adaeze gave my Common App essay a personality I didn’t know I had.',
    postedAgo: '1 month ago',
    subject: 'College essays',
  },
  {
    id: 'r3',
    reviewerName: 'Eun-Ji Lee',
    reviewerAvatarSeed: 'eunji-lee',
    rating: 5,
    body: 'Kenji explains data structures like a pro. I shipped my first graph algorithm after two sessions.',
    postedAgo: '3 weeks ago',
    subject: 'CS — algorithms',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [featured, setFeatured] = useState<TutorRow[] | null>(null)

  useEffect(() => {
    let active = true
    http
      .get<TutorRow[]>(`/api/tutors?limit=3`)
      .then((res) => {
        if (!active) return
        const rows = (res as { data?: TutorRow[] | null }).data
        if (Array.isArray(rows) && rows.length > 0) {
          setFeatured(rows)
        }
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [http])

  const featuredCards =
    featured && featured.length > 0
      ? featured.map((t) => ({
          id: t.id,
          name: t.display_name ?? t.name ?? 'Tutor',
          avatarSeed: t.avatar_url ?? t.id,
          headline: t.headline ?? '',
          subjects: Array.isArray(t.subjects) ? t.subjects : t.subject ? [t.subject] : [],
          ratePerHour:
            typeof t.hourly_rate === 'number'
              ? t.hourly_rate
              : typeof t.rate_per_hour_cents === 'number'
                ? Math.round(t.rate_per_hour_cents / 100)
                : 0,
          rating: Number(t.rating_average ?? 0),
          reviewCount: t.rating_count ?? 0,
          verified: t.verified ?? false,
          topRated: false,
          online: false,
        }))
      : FEATURED_TUTORS_FALLBACK.map((t) => ({ ...t, subjects: [...t.subjects] }))

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.flexWrap('wrap'),
          cm.columnGap(4),
          cm.rowGap(2),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.backdropBlur('md'),
          cm.bgColor('surface', 80),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.minW(0),
            cm.whiteSpace('nowrap'),
            cm.flexShrink(0),
          )}
        >
          <BrandWordmark as="span" />
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.flexWrap('wrap'),
            cm.minW(0),
            cm.rowGap(2),
          )}
        >
          <Link
            to="/search"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('landing.nav.findTutors', {}, { defaultValue: 'Find tutors' })}
          </Link>
          <Link
            to="/become-tutor"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t(
              'landing.nav.becomeTutor',
              { appName: APP_NAME },
              { defaultValue: 'Teach on {{appName}}' },
            )}
          </Link>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.bgColor('secondary'),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textColor('on-secondary'),
                cm.shadow('md'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('secondary-dark'),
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
                  cm.fontWeight('semibold'),
                  cm.whiteSpace('nowrap'),
                  cm.cornerRadius('full'),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary'),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textColor('on-secondary'),
                  cm.shadow('md'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('secondary-dark'),
                )}
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className={cm.cn(cm.sp('py', 10), cm.stack(16))}>
        <HeroSearchSection />

        <section
          className={cm.cn(cm.maxW('2xl'), cm.sp('mx', 'auto'), cm.w('full'), cm.sp('px', 6))}
        >
          <div className={cm.cn(cm.textCenter, cm.maxW('xl'), cm.sp('mx', 'auto'))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.pillars.eyebrow',
                { appName: APP_NAME },
                { defaultValue: 'Why {{appName}}' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.fontFamily('display'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.pillars.headline',
                { tagline: APP_TAGLINE },
                { defaultValue: '{{tagline}} — without the friction.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.sp('mt', 10),
            )}
          >
            {FEATURE_PILLARS.map((p) => (
              <article
                key={p.title}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 10),
                  cm.shadow('sm'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(12),
                    cm.w(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('chalk-booked-light'),
                    cm.textColor('primary-dark'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {p.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.sp('mt', 4),
                    cm.fontFamily('display'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(`landing.pillars.${p.icon}.title`, {}, { defaultValue: p.title })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.pillars.${p.icon}.body`, {}, { defaultValue: p.body })}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(cm.maxW('2xl'), cm.sp('mx', 'auto'), cm.w('full'), cm.sp('px', 6))}
        >
          <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 6))}>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.featured.eyebrow', {}, { defaultValue: 'Featured tutors' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 1),
                  cm.fontFamily('display'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.featured.headline',
                  {},
                  { defaultValue: 'Hand-picked, top-rated, and ready this week.' },
                )}
              </h2>
            </div>
            <Link
              to="/search"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
              )}
            >
              {t('landing.featured.viewAll', {}, { defaultValue: 'Browse all tutors' })}
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                arrow_forward
              </span>
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {featuredCards.map((tutor) => (
              <TutorCard key={tutor.id} {...tutor} subjects={[...tutor.subjects]} />
            ))}
          </div>
        </section>

        <section
          className={cm.cn(cm.maxW('2xl'), cm.sp('mx', 'auto'), cm.w('full'), cm.sp('px', 6))}
        >
          <div className={cm.cn(cm.textCenter, cm.maxW('xl'), cm.sp('mx', 'auto'))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.howItWorks.eyebrow', {}, { defaultValue: 'How it works' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 1),
                cm.fontFamily('display'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.howItWorks.headline',
                {},
                { defaultValue: 'Learning starts in three simple steps.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(12),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.sp('mt', 12),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', { percent: 16 }),
                cm.offset('right', { percent: 16 }),
                cm.offset('top', 12),
                cm.display('hidden'),
                cm.h(0.5),
                cm.bgColor('chalk-booked-light'),
                cm.when({ from: 'md' }).display('block'),
              )}
            />
            {(
              [
                {
                  icon: 'search',
                  step: t('landing.howItWorks.find.step', {}, { defaultValue: '1. Find' }),
                  body: t(
                    'landing.howItWorks.find.body',
                    {},
                    {
                      defaultValue:
                        'Browse our network of vetted tutors by subject, price, and availability.',
                    },
                  ),
                },
                {
                  icon: 'calendar_month',
                  step: t('landing.howItWorks.book.step', {}, { defaultValue: '2. Book' }),
                  body: t(
                    'landing.howItWorks.book.body',
                    {},
                    {
                      defaultValue:
                        'Schedule a session that fits your week. Secure payments keep it simple.',
                    },
                  ),
                },
                {
                  icon: 'school',
                  step: t('landing.howItWorks.learn.step', {}, { defaultValue: '3. Learn' }),
                  body: t(
                    'landing.howItWorks.learn.body',
                    {},
                    {
                      defaultValue:
                        'Meet online or in person and reach your goals faster with expert feedback.',
                    },
                  ),
                },
              ] as const
            ).map((item) => (
              <div
                key={item.icon}
                className={cm.cn(
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.textCenter,
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(24),
                    cm.w(24),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('chalk-booked-light'),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'), cm.textColor('primary'))}
                  >
                    {item.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xl'),
                    cm.sp('mt', 6),
                    cm.fontFamily('display'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {item.step}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.maxW('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(cm.maxW('2xl'), cm.sp('mx', 'auto'), cm.w('full'), cm.sp('px', 6))}
        >
          <div className={cm.cn(cm.textCenter, cm.maxW('xl'), cm.sp('mx', 'auto'))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.testimonials.eyebrow', {}, { defaultValue: 'From recent students' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 1),
                cm.fontFamily('display'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.testimonials.headline',
                {},
                { defaultValue: 'Real outcomes, in their own words.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'md' }),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.sp('mt', 8),
            )}
          >
            {TESTIMONIALS.map((review) => (
              <ReviewCard key={review.id} {...review} />
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('chalk-verified'),
            cm.gradientVia('primary'),
            cm.gradientTo('primary-dark'),
            cm.textColor('on-primary'),
            cm.shadow('xl'),
            cm.sp('p', 12),
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -24),
              cm.offset('bottom', -24),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
            )}
          />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'lg' }),
              cm.position('relative'),
              cm.zIndex(10),
              cm.flexWrap('wrap'),
            )}
          >
            <div className={cm.cn(cm.maxW('xl'), cm.stack(3))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(85),
                )}
              >
                {t('landing.tutorCta.eyebrow', {}, { defaultValue: 'Become a tutor' })}
              </p>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.fontFamily('display'),
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.tutorCta.headline',
                  {},
                  { defaultValue: 'Earn doing what you love. Teach on your schedule.' },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('base'), cm.opacity(90))}>
                {t(
                  'landing.tutorCta.body',
                  {},
                  {
                    defaultValue:
                      'Set your own rates, build a reputation with verified reviews, and we handle scheduling, payments, and reminders.',
                  },
                )}
              </p>
            </div>
            <Link
              to="/become-tutor"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.textColor('primary-dark'),
                cm.shadow('lg'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.03 }),
              )}
            >
              {t('landing.tutorCta.button', {}, { defaultValue: 'Apply to teach' })}
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-low'),
          cm.w('full'),
          cm.sp('py', 12),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('5xl'),
            cm.sp('px', 6),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.gap(8),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.mxAuto,
          )}
        >
          <div>
            <BrandWordmark as="span" footer />
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 3),
                cm.maxW('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.footer.blurb',
                {},
                {
                  defaultValue:
                    'Connecting curious minds with passionate experts to make learning accessible and inspiring.',
                },
              )}
            </p>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.platform', {}, { defaultValue: 'Platform' })}
            </h4>
            <ul
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <li>
                <Link
                  to="/search"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.nav.findTutors', {}, { defaultValue: 'Find tutors' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/become-tutor"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t(
                    'landing.nav.becomeTutor',
                    { appName: APP_NAME },
                    { defaultValue: 'Teach on {{appName}}' },
                  )}
                </Link>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.company', {}, { defaultValue: 'Company' })}
            </h4>
            <ul
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.about', {}, { defaultValue: 'About' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.support', {}, { defaultValue: 'Support' })}
            </h4>
            <ul
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 10),
            cm.textCenter,
            cm.sp('px', 6),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}' },
          )}{' '}
          — Built with{' '}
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
        </p>
      </footer>
    </div>
  )
}
