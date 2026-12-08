import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { DestinationOrbCard } from '../components/DestinationOrbCard.js'
import { PublicSiteFooter } from '../components/PublicSiteFooter.js'
import { TripCountdownHeroCard } from '../components/TripCountdownHeroCard.js'
import { TripCoverCard } from '../components/TripCoverCard.js'
import { SAMPLE_DESTINATIONS, SAMPLE_TRIPS, SAMPLE_UPCOMING_TRIP } from '../lib/sampleData.js'

const FEATURE_TRIAD = [
  {
    id: 'feat-day',
    icon: 'view_timeline',
    title: 'Day-by-day timelines',
    body: 'Drag stops to reorder, drop in transport segments, and watch the whole itinerary recalculate as a single living document.',
  },
  {
    id: 'feat-collab',
    icon: 'group',
    title: 'Plan together, in real time',
    body: 'Invite up to five collaborators per trip — every change syncs live, and comments thread under each stop.',
  },
  {
    id: 'feat-bookings',
    icon: 'confirmation_number',
    title: 'Bookings in one inbox',
    body: 'Forward confirmation emails to bookings@waypoint.app and the flight, hotel, and activity details land directly on the day they belong to.',
  },
] as const

const TRUST_BADGES = [
  { icon: 'shield_lock', label: 'End-to-end encrypted itineraries' },
  { icon: 'workspace_premium', label: 'Used by 12,000+ travelers' },
  { icon: 'verified', label: 'No ads. No data resold.' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const previewDestinations = SAMPLE_DESTINATIONS.slice(0, 4)
  const previewTrips = SAMPLE_TRIPS.filter((t) => t.status !== 'cancelled').slice(0, 3)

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
          cm.zIndex(40),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <BrandWordmark />
          <div className={cm.flex({ align: 'center', gap: 'lg' })}>
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('common.howItWorks', {}, { defaultValue: 'How it works' })}
            </a>
            <a
              href="#preview"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t(
                'landing.nav.preview',
                { appName: APP_NAME },
                { defaultValue: 'Inside {{appName}}' },
              )}
            </a>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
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
                    cm.fontWeight('semibold'),
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('inline'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-container'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.nav.join', {}, { defaultValue: 'Start a free trip' })}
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
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 12),
            cm.mxAuto,
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(10),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.when({ from: 'lg' }).columnSpan(7)}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'landing.hero.eyebrow',
                  { tagline: APP_TAGLINE },
                  { defaultValue: 'Trip planner · {{tagline}}' },
                )}
              </p>
              <h1
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 0.95 }),
                  cm.fontWeight('extrabold'),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t('landing.hero.title', {}, { defaultValue: 'Plan it once. Wander it together.' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mt', 6),
                  cm.maxW('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.hero.subtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} turns a folder full of half-formed plans into a shared, day-by-day itinerary your group can actually follow — with bookings, maps, and budget tracked in one place.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  cm.sp('mt', 8),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-container'),
                    cm.transition('colors'),
                    cm.shadow('lg'),
                  )}
                >
                  {t('landing.hero.ctaPrimary', {}, { defaultValue: 'Start a free trip' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <a
                  href="#preview"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.hero.ctaSecondary', {}, { defaultValue: 'See a sample trip' })}
                </a>
              </div>
              <ul
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                  cm.sp('mt', 8),
                )}
              >
                {TRUST_BADGES.map((b) => (
                  <li
                    key={b.label}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))}
                      aria-hidden="true"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {b.icon}
                    </span>
                    {t(`landing.hero.trust.${b.icon}`, {}, { defaultValue: b.label })}
                  </li>
                ))}
              </ul>
            </div>
            <div className={cm.when({ from: 'lg' }).columnSpan(5)}>
              <TripCountdownHeroCard trip={SAMPLE_UPCOMING_TRIP} />
            </div>
          </div>
        </section>

        <section id="features" className={cm.cn(cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
            <div className={cm.cn(cm.maxW('2xl'))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'landing.features.eyebrow',
                  { appName: APP_NAME },
                  { defaultValue: 'How {{appName}} works' },
                )}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                  cm.letterSpacing('tight'),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t(
                  'landing.features.heading',
                  {},
                  { defaultValue: 'Built for travelers, not spreadsheets.' },
                )}
              </h2>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(6),
                cm.sp('mt', 10),
              )}
            >
              {FEATURE_TRIAD.map((f) => (
                <article
                  key={f.id}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.accentCard({ tone: 'primary' }),
                    cm.bgColor('surface'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                    >
                      {f.icon}
                    </span>
                  </span>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.sp('mt', 4),
                      cm.lineHeight('snug'),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ fontFamily: 'var(--font-headline)' }}
                  >
                    {t(`landing.features.${f.id}.title`, {}, { defaultValue: f.title })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 3),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.features.${f.id}.body`, {}, { defaultValue: f.body })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          id="preview"
          className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
              cm.sp('mb', 8),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'landing.preview.eyebrow',
                  { appName: APP_NAME },
                  { defaultValue: 'Inside {{appName}}' },
                )}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                  cm.letterSpacing('tight'),
                )}
                style={{ fontFamily: 'var(--font-headline)' }}
              >
                {t(
                  'landing.preview.heading',
                  {},
                  { defaultValue: 'A few trips that travelers are wandering right now' },
                )}
              </h2>
            </div>
            <Link
              to="/signup"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('landing.preview.cta', {}, { defaultValue: 'Plan one of your own' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {previewTrips.map((trip) => (
              <TripCoverCard key={trip.id} trip={trip} />
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
            <div
              className={cm.cn(
                cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
                cm.sp('mb', 8),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    cm.textColor('primary'),
                  )}
                >
                  {t('landing.destinations.eyebrow', {}, { defaultValue: 'Where to next' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.sp('mt', 2),
                    cm.lineHeight('tight'),
                    cm.letterSpacing('tight'),
                  )}
                  style={{ fontFamily: 'var(--font-headline)' }}
                >
                  {t(
                    'landing.destinations.heading',
                    {},
                    { defaultValue: 'Editor-curated destinations' },
                  )}
                </h2>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
                cm.gap(5),
              )}
            >
              {previewDestinations.map((d) => (
                <DestinationOrbCard key={d.id} destination={d} />
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.w(96),
              cm.h(96),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', -24),
              cm.offset('bottom', -24),
              cm.bgColor('accent', 40),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('left', -24),
              cm.offset('top', -24),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textCenter,
              cm.mxAuto,
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                // Not `text-accent`: this eyebrow sits inside the bg-primary
                // band, where orange-500 measures 1.91:1 against the teal.
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                cm.textColor('accent-on-primary'),
              )}
            >
              {t('landing.cta.eyebrow', {}, { defaultValue: 'Start on the free plan' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.sp('mt', 3),
                cm.lineHeight({ ratio: 0.95 }),
                cm.letterSpacing('tight'),
              )}
              style={{ fontFamily: 'var(--font-headline)' }}
            >
              {t('landing.cta.heading', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.maxW('2xl'),
                cm.mxAuto,
                cm.textColor('on-primary'),
              )}
            >
              {t(
                'landing.cta.subheading',
                {},
                {
                  defaultValue:
                    'Up to five trips, five collaborators, and five stops on the free plan — with real-time sync included, and Pro lifting the caps when your plans grow.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', justify: 'center', wrap: 'wrap' }),
                cm.sp('mt', 8),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('accent'),
                  cm.textColor('on-accent'),
                  cm.when({ on: 'hover' }).bgColor('accent-hover'),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                )}
              >
                {t('landing.cta.signup', {}, { defaultValue: 'Create free account' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('on-primary', undefined, 40),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('on-primary', 10),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicSiteFooter />
    </div>
  )
}
