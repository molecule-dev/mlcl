import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

/**
 * Gradient CTA + brand treatment shared by nav, hero and closing CTA —
 * Stitch landing design: deep-indigo `from-primary to-primary-container`
 * gradient fills with rounded-xl corners.
 */
const GRADIENT_CTA = () =>
  getClassMap().cn(
    getClassMap().gradientDirection('br'),
    getClassMap().gradientFrom('primary'),
    getClassMap().gradientTo('primary-dark'),
    getClassMap().textColor('white'),
    getClassMap().when({ on: 'hover' }).opacity(90),
    getClassMap().transition('opacity'),
  )

const FEATURES = [
  {
    key: 'availability',
    defaultTitle: 'Availability that respects you',
    defaultBody: 'Set weekly hours, buffers, and timezone-aware overrides — {{app}} does the math.',
    icon: 'schedule',
    tall: false,
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'sync',
    defaultTitle: 'Two-way calendar sync',
    defaultBody:
      'Connect Google, Outlook, and Apple Calendar — {{app}} writes both ways and avoids conflicts.',
    icon: 'sync_alt',
    tall: false,
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-fixed'),
        getClassMap().textColor('secondary'),
      )
    },
  },
  {
    key: 'booking',
    defaultTitle: 'Polished booking links',
    defaultBody: 'Share /your-name/30min and let invitees pick a slot from a calm, branded page.',
    icon: 'tune',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-fixed'),
        getClassMap().textColor('tertiary'),
      )
    },
    tall: true,
  },
  {
    key: 'reminders',
    defaultTitle: 'Considerate reminders',
    defaultBody:
      'Email and push reminders for both sides, plus reschedule links that respect time zones.',
    icon: 'notifications_active',
    tall: false,
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'roundRobin',
    defaultTitle: 'Round-robin routing',
    defaultBody:
      'Distribute inbound meetings fairly across your team based on real-time availability.',
    icon: 'alt_route',
    tall: false,
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-fixed'),
        getClassMap().textColor('secondary'),
      )
    },
  },
] as const

/** Mini event-type rows inside the tall "booking links" bento card. */
const EVENT_TYPES = [
  {
    key: 'coffee',
    icon: 'coffee',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('primary'),
      )
    },
    name: 'Coffee Chat',
    duration: '15 min',
  },
  {
    key: 'teamSync',
    icon: 'group',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-fixed'),
        getClassMap().textColor('secondary'),
      )
    },
    name: 'Team Sync',
    duration: '45 min',
  },
  {
    key: 'deepDive',
    icon: 'diversity_3',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-fixed'),
        getClassMap().textColor('tertiary'),
      )
    },
    name: 'Deep Dive',
    duration: '60 min',
  },
] as const

interface PublicService {
  id: string
  name: string
  slug: string
  description: string | null
  duration_minutes: number
  price_cents: number
}

/** "Where schedules align" → gradient-clipped final word (Stitch hero). */
function splitLastWord(text: string): [string, string] {
  const idx = text.lastIndexOf(' ')
  return idx === -1 ? ['', text] : [text.slice(0, idx + 1), text.slice(idx + 1)]
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const http = useHttpClient()
  const year = new Date().getFullYear()
  const [services, setServices] = useState<PublicService[]>([])
  const [servicesError, setServicesError] = useState(false)

  // Public catalog — signed-out visitors included. NEVER call an authed
  // endpoint (e.g. GET /api/event-types) from this page: it 401s for every
  // visitor (the m018 failure).
  useEffect(() => {
    let cancelled = false
    http
      .get('/api/event-types/public/services')
      .then((res) => {
        if (cancelled) return
        const body = res.data as { services?: PublicService[] }
        setServices(Array.isArray(body.services) ? body.services : [])
      })
      .catch(() => {
        if (cancelled) return
        setServicesError(true)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const [heroHead, heroTail] = splitLastWord(
    t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' }).replace(
      /\.$/,
      '',
    ),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
            cm.h(20),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
            <Link
              to="/"
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tighter'),
              )}
            >
              <BrandWordmark as="span" />
            </Link>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
                cm.letterSpacing('tight'),
              )}
            >
              <a
                href="#features"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <Link
                to="/about"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About' })}
              </Link>
            </div>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  GRADIENT_CTA(),
                  cm.cornerRadius('lg'),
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
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary', 80),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-get-started"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    GRADIENT_CTA(),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start scheduling' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 20),
            cm.when({ from: 'md' }).sp('pt', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(16),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.textColor('on-surface'),
                )}
              >
                {heroHead}
                <span
                  className={cm.cn(
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-dark'),
                    cm.bgClip('text'),
                    cm.textColor('transparent'),
                  )}
                >
                  {heroTail}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('light'),
                  cm.maxW('lg'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Share a booking link, set your availability, and let {{app}} handle the calendar math across every timezone.',
                  },
                )}
              </p>
              <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-cta"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('xl'),
                    cm.shadow('xl'),
                    cm.shadowColor('primary', 20),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    GRADIENT_CTA(),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Create your booking link' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.pricingCta', {}, { defaultValue: 'See pricing' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.flexWrap('wrap'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('xl'))}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span>
                  {t('landing.trust.noCard', {}, { defaultValue: 'No credit card required' })}
                </span>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('primary'),
                    cm.textSize('xl'),
                    cm.sp('ml', 4),
                  )}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span>{t('landing.trust.trial', {}, { defaultValue: '14-day free trial' })}</span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.socialProof',
                  {},
                  {
                    defaultValue: 'Trusted by founders, recruiters, and consultants worldwide',
                  },
                )}
              </p>
            </div>

            {/* Hero visual — asymmetric booking card over a blurred gradient
               blob (Stitch design). Static mock, no live data. */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.h({ px: 480 }),
                cm.when({ from: 'lg' }).h({ px: 560 }),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', '1/2'),
                  cm.offset('left', '1/2'),
                  cm.translateX('-1/2'),
                  cm.translateY('-1/2'),
                  cm.w('3/4'),
                  cm.h('3/4'),
                  cm.cornerRadius('full'),
                  cm.blur('3xl'),
                  cm.gradientDirection('tr'),
                  cm.gradientFrom('primary-light', 60),
                  cm.gradientTo('secondary-light', 60),
                )}
              />
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.w('full'),
                  cm.maxW({ px: 420 }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.shadow('2xl'),
                  cm.shadowColor('on-surface', 10),
                  cm.when({ from: 'lg' }).translateY(8),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'start', gap: 'md' }), cm.sp('mb', 6))}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(14),
                      cm.h(14),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-light'),
                      cm.textColor('primary'),
                      cm.fontWeight('bold'),
                      cm.shadow('sm'),
                    )}
                  >
                    SJ
                  </div>
                  <div>
                    <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'))}>
                      {t('landing.bookingCard.name', {}, { defaultValue: 'Sarah Johnson' })}
                    </h3>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'landing.bookingCard.session',
                        {},
                        { defaultValue: 'Product Strategy Session' },
                      )}
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.sp('ml', 'auto'),
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                      cm.cornerRadius('full'),
                      cm.whiteSpace('nowrap'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      schedule
                    </span>
                    30 min
                  </div>
                </div>
                {/* Timezone slider */}
                <div className={cm.sp('mb', 4)}>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between', align: 'center' }),
                      cm.sp('mb', 2),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface-variant'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {t(
                        'landing.bookingCard.timezoneLabel',
                        {},
                        { defaultValue: 'Your timezone' },
                      )}
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t('landing.bookingCard.timezone', {}, { defaultValue: 'UTC -5 (EST)' })}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.bgColor('surface-container-high'),
                      cm.cornerRadius('full'),
                      cm.position('relative'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 0),
                        cm.offset('left', '1/3'),
                        cm.w('1/4'),
                        cm.h('full'),
                        cm.bgColor('primary'),
                        cm.cornerRadius('full'),
                      )}
                    />
                  </div>
                </div>
                {/* Time slots */}
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                  <div
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.flex({ justify: 'between', align: 'center' }),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <div className={cm.flex({ direction: 'col' })}>
                      <span className={cm.cn(cm.fontWeight('semibold'))}>
                        {t('landing.bookingCard.slot1', {}, { defaultValue: '9:00 AM' })}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t('landing.bookingCard.date', {}, { defaultValue: 'Tuesday, Oct 24' })}
                      </span>
                    </div>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'))}
                      aria-hidden="true"
                    >
                      chevron_right
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.flex({ justify: 'between', align: 'center' }),
                      // text-primary on the light primary-fixed chip was 3.92:1
                      // (axe serious); text-on-primary-fixed is the pairing the
                      // framework mixes for this bg — 11.2:1 light / 11.4:1 dark.
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-fixed'),
                      cm.textColor('on-primary-fixed'),
                      cm.shadow('lg'),
                      cm.shadowColor('primary', 10),
                    )}
                  >
                    <div className={cm.flex({ direction: 'col' })}>
                      <span className={cm.cn(cm.fontWeight('bold'))}>
                        {t('landing.bookingCard.slot2', {}, { defaultValue: '10:30 AM' })}
                      </span>
                      {/* No opacity on text: #4f46e5 at 80% over the fixed bg was 2.95:1. */}
                      <span className={cm.cn(cm.textSize('xs'))}>
                        {t('landing.bookingCard.date', {}, { defaultValue: 'Tuesday, Oct 24' })}
                      </span>
                    </div>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.fontWeight('bold'))}
                      aria-hidden="true"
                    >
                      check
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.flex({ justify: 'between', align: 'center' }),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <div className={cm.flex({ direction: 'col' })}>
                      <span className={cm.cn(cm.fontWeight('semibold'))}>
                        {t('landing.bookingCard.slot3', {}, { defaultValue: '1:15 PM' })}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t('landing.bookingCard.date', {}, { defaultValue: 'Tuesday, Oct 24' })}
                      </span>
                    </div>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'))}
                      aria-hidden="true"
                    >
                      chevron_right
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="services"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
        >
          <h2
            className={cm.cn(
              cm.sp('mb', 3),
              cm.textCenter,
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.servicesHeading', {}, { defaultValue: 'Services & pricing' })}
          </h2>
          <p
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textCenter,
              cm.textSize('lg'),
              cm.textColor('on-surface-variant', 80),
            )}
          >
            {t(
              'landing.servicesSubheading',
              {},
              {
                defaultValue:
                  'Pick a service, choose a time that suits you, and book in under a minute.',
              },
            )}
          </p>
          {servicesError ? (
            <p className={cm.cn(cm.textCenter, cm.textColor('on-surface-variant'))}>
              {t(
                'landing.servicesUnavailable',
                {},
                { defaultValue: 'Our price list is being updated — please check back shortly.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              {services.map((svc) => (
                <article
                  key={svc.id}
                  data-testid={`service-card-${svc.slug}`}
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.transition('shadow'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between', align: 'start' }),
                      cm.sp('mb', 2),
                    )}
                  >
                    <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>{svc.name}</h3>
                    <span
                      data-testid={`service-price-${svc.slug}`}
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.textColor('primary'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {svc.price_cents > 0
                        ? `$${Math.round(svc.price_cents / 100)}`
                        : t('landing.freeLabel', {}, { defaultValue: 'Free' })}
                    </span>
                  </div>
                  {svc.description && (
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.sp('mb', 4),
                        cm.textColor('on-surface-variant', 80),
                      )}
                    >
                      {svc.description}
                    </p>
                  )}
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mb', 6),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'landing.durationLabel',
                      { minutes: svc.duration_minutes },
                      { defaultValue: '{{minutes}} minutes' },
                    )}
                  </p>
                  <Link
                    to={`/book/${svc.slug}`}
                    data-testid={`service-book-${svc.slug}`}
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 2),
                      cm.sp('mt', 'auto'),
                      cm.cornerRadius('lg'),
                      cm.fontWeight('semibold'),
                      cm.textAlign('center'),
                      GRADIENT_CTA(),
                    )}
                  >
                    {t('landing.bookNow', {}, { defaultValue: 'Book now' })}
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Features bento — "Engineered for your time" (Stitch). The booking
           links card spans two rows and carries mini event-type rows. */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
        >
          <div className={cm.textCenter}>
            <h2
              className={cm.cn(
                cm.sp('mb', 3),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Meetings that schedule themselves' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mb', 12),
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.featuresSubheading',
                {},
                {
                  defaultValue:
                    'Everything you need to orchestrate meetings across teams, borders, and tools without the back-and-forth.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col' }),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('2xl'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                  cm.duration(300),
                  f.tall ? cm.when({ from: 'lg' }).rowSpan(2) : '',
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    cm.sp('mb', 6),
                    f.tile,
                  )}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    `landing.feature.${f.key}.body`,
                    { app: APP_NAME },
                    { defaultValue: f.defaultBody },
                  )}
                </p>
                {f.tall ? (
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.sp('mt', 'auto'),
                      cm.sp('pt', 8),
                    )}
                  >
                    {EVENT_TYPES.map((e) => (
                      <div
                        key={e.key}
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'sm' }),
                          cm.bgColor('surface-container-lowest'),
                          cm.sp('p', 3),
                          cm.cornerRadius('lg'),
                          cm.shadow('sm'),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w(8),
                            cm.h(8),
                            cm.cornerRadius('default'),
                            e.tile,
                          )}
                        >
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                            aria-hidden="true"
                          >
                            {e.icon}
                          </span>
                        </div>
                        <div>
                          <div className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                            {t(`landing.eventType.${e.key}.name`, {}, { defaultValue: e.name })}
                          </div>
                          <div
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            {t(
                              `landing.eventType.${e.key}.duration`,
                              {},
                              { defaultValue: e.duration },
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        {/* Testimonial (Stitch) */}
        <section className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <div
            className={cm.cn(
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('3xl'),
              cm.sp('p', 12),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('top', 8),
                cm.offset('left', 8),
                cm.textSize('6xl'),
                cm.textColor('surface-container-highest'),
                cm.rotate(180),
                cm.opacity(50),
              )}
              aria-hidden="true"
            >
              format_quote
            </span>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center' }),
                cm.position('relative'),
                cm.zIndex(10),
                cm.textAlign('center'),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('tight'),
                  cm.sp('mb', 8),
                )}
              >
                {t(
                  'landing.testimonial.quote',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      "Meridian didn't just organize my calendar; it gave me back hours of my week.",
                  },
                )}
              </p>
              <div className={cm.flex({ align: 'center', gap: 'md' })}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary'),
                    cm.fontWeight('bold'),
                  )}
                >
                  MC
                </div>
                <div className={cm.cn(cm.textAlign('left'))}>
                  <div className={cm.cn(cm.fontWeight('bold'))}>
                    {t('landing.testimonial.name', {}, { defaultValue: 'Marcus Chen' })}
                  </div>
                  <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'landing.testimonial.role',
                      {},
                      { defaultValue: 'VP of Engineering, Acme Corp' },
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'Stop chasing replies. Start sending links.' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free to start, polished from day one. Pro adds unlimited booking links and custom branding; Team adds round-robin and shared availability.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-cta-signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.shadow('xl'),
                cm.shadowColor('primary', 20),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                GRADIENT_CTA(),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Create your booking link' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('mt', 8))}>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(12),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(2))}>
            <div className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.sp('mb', 3))}>
              <BrandWordmark footer as="span" size="sm" />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('sm'),
                cm.fontWeight('light'),
                cm.sp('mb', 4),
              )}
            >
              {APP_TAGLINE}.{' '}
              {t(
                'landing.footer.mission',
                {},
                { defaultValue: 'Designed for professionals whose lives are measured in minutes.' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'common.copyrightBuiltWithMolecule',
                { year, app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}' },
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
            </p>
          </div>
          <div>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 3))}>
              {t('landing.footer.productHeading', {}, { defaultValue: 'Product' })}
            </h4>
            <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.textSize('sm'))}>
              <li>
                <a
                  href="#features"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.features', {}, { defaultValue: 'Features' })}
                </a>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 3))}>
              {t('landing.footer.legalHeading', {}, { defaultValue: 'Legal' })}
            </h4>
            <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.textSize('sm'))}>
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.terms', {}, { defaultValue: 'Terms' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
