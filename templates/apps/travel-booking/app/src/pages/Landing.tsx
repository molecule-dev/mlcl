import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { DestinationDiscoveryCard } from '../components/DestinationDiscoveryCard.js'
import { PropertyListingCard } from '../components/PropertyListingCard.js'
import { SojournHeroSearchCard } from '../components/SojournHeroSearchCard.js'

const FEATURED_DESTINATIONS = [
  {
    id: 'd1',
    name: 'Oaxaca, Mexico',
    subtitle: 'Cloud forests, mezcal cellars, and hand-carved villas',
    thumbnail: 'https://picsum.photos/seed/sojourn-tb-d1/1200/900',
    pill: 'Editor pick',
  },
  {
    id: 'd2',
    name: 'Faroe Islands',
    subtitle: 'Turf-roofed cabins on basalt cliffs, aurora at midnight',
    thumbnail: 'https://picsum.photos/seed/sojourn-tb-d2/1200/900',
    pill: 'Rare find',
  },
  {
    id: 'd3',
    name: 'Cinque Terre, Italy',
    subtitle: 'Lighthouse suites, swimming coves, and villages by boat',
    thumbnail: 'https://picsum.photos/seed/sojourn-tb-d3/1200/900',
    pill: 'Coastal',
  },
  {
    id: 'd4',
    name: 'Patagonia, Argentina',
    subtitle: 'Working ranches, glacier hikes, and open-fire dinners',
    thumbnail: 'https://picsum.photos/seed/sojourn-tb-d4/1200/900',
    pill: 'Adventure',
  },
] as const

const PREVIEW_PROPERTIES = [
  {
    id: 'villa-azul-resort',
    name: 'Villa Azul Resort',
    city: 'Corralejo',
    country: 'Spain',
    rating: 4.9,
    review_count: 402,
    price_per_night_cents: 38700,
    thumbnail_url: 'https://picsum.photos/seed/sojourn-tb-p14/800/600',
    amenities: ['Three pools', 'Spa', 'Beach shuttle'],
    badges: ['travelers_choice'],
  },
  {
    id: 'the-downtown-loft',
    name: 'The Downtown Loft',
    city: 'New York',
    country: 'United States',
    rating: 4.8,
    review_count: 254,
    price_per_night_cents: 52400,
    thumbnail_url: 'https://picsum.photos/seed/sojourn-tb-p15/800/600',
    amenities: ['Freight elevator', 'Chef’s kitchen', 'Record player'],
    badges: ['guest_favorite'],
  },
  {
    id: 'pinecrest-a-frame',
    name: 'Pinecrest A-Frame',
    city: 'Pinecrest',
    country: 'United States',
    rating: 4.9,
    review_count: 189,
    price_per_night_cents: 24300,
    thumbnail_url: 'https://picsum.photos/seed/sojourn-tb-p16/800/600',
    amenities: ['Woodstove', 'Lake access', 'Fire pit'],
    badges: ['editors_pick'],
  },
]

const EDITORIAL = [
  {
    id: 'e1',
    tag: 'Field guide',
    title: 'How to plan a slow week in Oaxaca',
    read: '7 min read',
    thumbnail: 'https://picsum.photos/seed/sojourn-tb-e1/800/600',
  },
  {
    id: 'e2',
    tag: 'Worth the trip',
    title: 'Six remote retreats with private hot tubs',
    read: '5 min read',
    thumbnail: 'https://picsum.photos/seed/sojourn-tb-e2/800/600',
  },
  {
    id: 'e3',
    tag: 'New',
    title: 'Booking Patagonia: shoulder seasons that pay off',
    read: '6 min read',
    thumbnail: 'https://picsum.photos/seed/sojourn-tb-e3/800/600',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated) navigate('/search', { replace: true })
  }, [isAuthenticated, navigate])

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
          <BrandWordmark size="lg" />
          <div className={cm.flex({ align: 'center', gap: 'lg' })}>
            <Link
              to="/search"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('landing.nav.search', {}, { defaultValue: 'Search stays' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/search"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('accent'),
                  cm.textColor('on-accent'),
                  cm.when({ on: 'hover' }).bgColor('accent-hover'),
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
                    cm.cornerRadius('lg'),
                    cm.bgColor('accent'),
                    cm.textColor('on-accent'),
                    cm.when({ on: 'hover' }).bgColor('accent-hover'),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                  )}
                >
                  {t(
                    'landing.nav.join',
                    { appName: APP_NAME },
                    { defaultValue: 'Join {{appName}}' },
                  )}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <SojournHeroSearchCard />

        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 20),
            cm.mxAuto,
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 8))}>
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
                  cm.fontFamily('headline'),
                )}
              >
                {t('landing.destinations.heading', {}, { defaultValue: 'Featured destinations' })}
              </h2>
            </div>
            <Link
              to="/search"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
              )}
            >
              {t('landing.destinations.seeAll', {}, { defaultValue: 'See all destinations' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.gap(5),
              cm.overflow('auto', 'x'),
              cm.sp('pb', 4),
              cm.snapType('x'),
              cm.snapStrictness('mandatory'),
              cm.hideScrollbar,
            )}
          >
            {FEATURED_DESTINATIONS.map((d) => (
              <div key={d.id} className={cm.cn(cm.w(72), cm.flexShrink(0), cm.snapAlign('start'))}>
                <DestinationDiscoveryCard destination={d} />
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
            <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 8))}>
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
                  {t('landing.preview.eyebrow', {}, { defaultValue: 'A peek inside' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.sp('mt', 2),
                    cm.lineHeight('tight'),
                    cm.letterSpacing('tight'),
                    cm.fontFamily('headline'),
                  )}
                >
                  {t('landing.preview.heading', {}, { defaultValue: 'Stays loved by travelers' })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.sp('mt', 2),
                    cm.maxW('xl'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.preview.subheading',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'Every property on {{appName}} is personally vetted by our editorial team — no aggregator inventory, no bait-and-switch listings, and free cancellation on every itinerary.',
                    },
                  )}
                </p>
              </div>
              <Link
                to="/search"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                )}
              >
                {t('landing.preview.browseAll', {}, { defaultValue: 'Browse the full collection' })}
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
              {PREVIEW_PROPERTIES.map((p) => (
                <PropertyListingCard key={p.id} property={p} />
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
          <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 8))}>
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
                {t('landing.journal.eyebrow', {}, { defaultValue: 'From the journal' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                  cm.letterSpacing('tight'),
                  cm.fontFamily('headline'),
                )}
              >
                {t('landing.journal.heading', {}, { defaultValue: 'Stories worth packing for' })}
              </h2>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {EDITORIAL.map((item) => (
              <article
                key={item.id}
                className={cm.cn(
                  'group',
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('all'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.aspectRatio([4, 3]),
                    cm.bgColor('surface-variant'),
                    cm.overflow('hidden'),
                  )}
                >
                  <img
                    src={item.thumbnail}
                    alt=""
                    className={cm.cn(
                      cm.w('full'),
                      cm.h('full'),
                      cm.objectFit('cover'),
                      cm.transition('transform'),
                      cm.duration(500),
                      cm.when({ group: 'hover' }).scale(105),
                    )}
                  />
                </div>
                <div className={cm.sp('p', 5)}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing({ em: 0.25 }),
                      cm.textColor('accent'),
                    )}
                  >
                    {item.tag}
                  </p>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 2),
                      cm.lineHeight('snug'),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {item.title}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('mt', 3),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {item.read}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.sp('mb', 8),
                cm.textCenter,
                cm.lineHeight('tight'),
                cm.letterSpacing('tight'),
                cm.fontFamily('headline'),
              )}
            >
              {t('landing.testimonials.heading', {}, { defaultValue: "Wanderers' words" })}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(8),
              )}
            >
              {[
                {
                  quote: t(
                    'landing.testimonials.quote1',
                    {},
                    {
                      defaultValue:
                        'The villa matched the photos down to the espresso cups. Booking took three minutes and cancellation terms were printed right on the listing.',
                    },
                  ),
                  author: t('landing.testimonials.author1', {}, { defaultValue: 'Marta R.' }),
                },
                {
                  quote: t(
                    'landing.testimonials.quote2',
                    {},
                    {
                      defaultValue:
                        'I found a turf-roofed cabin in the Faroes that was on no other platform — and the host answered within the hour.',
                    },
                  ),
                  author: t('landing.testimonials.author2', {}, { defaultValue: 'Devon K.' }),
                },
                {
                  quote: t(
                    'landing.testimonials.quote3',
                    {},
                    {
                      defaultValue:
                        'Our flight was cancelled and support rebooked us before we even finished the airline form. That is the whole product for me.',
                    },
                  ),
                  author: t('landing.testimonials.author3', {}, { defaultValue: 'Ines P.' }),
                },
              ].map((item) => (
                <figure
                  key={item.author}
                  className={cm.cn(
                    cm.bgColor('surface'),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 6),
                    cm.shadow('sm'),
                    cm.textAlign('center'),
                    cm.flex({ direction: 'col', gap: 'md' }),
                  )}
                >
                  <blockquote
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.italic,
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    “{item.quote}”
                  </blockquote>
                  <figcaption
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.fontFamily('headline'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {item.author}
                  </figcaption>
                </figure>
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
              cm.bgColor('coral', 40),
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
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
              )}
            >
              {t(
                'landing.cta.eyebrow',
                { appName: APP_NAME },
                { defaultValue: '{{appName}} members' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.sp('mt', 3),
                cm.lineHeight({ ratio: 0.95 }),
                cm.letterSpacing('tight'),
                cm.fontFamily('headline'),
              )}
            >
              {t(
                'landing.cta.heading',
                {},
                { defaultValue: 'Wander without worry. Every itinerary, every time.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.maxW('2xl'),
                cm.mxAuto,
                // white/85 was 4.1:1 on the teal CTA band (axe fail); solid white = 5.04:1
                cm.textColor('white'),
              )}
            >
              {t(
                'landing.cta.subheading',
                {},
                {
                  defaultValue:
                    'Free cancellation, members-only rates, and a 24/7 trip concierge — earn miles on every booking and unlock first access to new properties.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', justify: 'center' }),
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
                to="/search"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 40),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
              >
                {t('nav.browseStays', {}, { defaultValue: 'Browse stays' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pt', 12),
            cm.sp('pb', 8),
            cm.mxAuto,
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(10),
            )}
          >
            <div>
              <BrandWordmark as="span" size="lg" footer />
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 3),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('landing.footer.tagline', {}, { defaultValue: 'Wander without worry.' })}
              </p>
            </div>
            <div>
              <h4
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mb', 3),
                  cm.fontFamily('headline'),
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
                      cm.when({ on: 'hover' }).textColor('accent'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('nav.about', {}, { defaultValue: 'About' })}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/pricing"
                    className={cm.cn(
                      cm.when({ on: 'hover' }).textColor('accent'),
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
                  cm.fontFamily('headline'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.footer.explore', {}, { defaultValue: 'Explore' })}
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
                      cm.when({ on: 'hover' }).textColor('accent'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('common.search', {}, { defaultValue: 'Search' })}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                    className={cm.cn(
                      cm.when({ on: 'hover' }).textColor('accent'),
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
                      cm.when({ on: 'hover' }).textColor('accent'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mb', 3),
                  cm.fontFamily('headline'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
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
                      cm.when({ on: 'hover' }).textColor('accent'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('nav.privacy', {}, { defaultValue: 'Privacy Policy' })}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    className={cm.cn(
                      cm.when({ on: 'hover' }).textColor('accent'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('nav.terms', {}, { defaultValue: 'Terms of Service' })}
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
        </div>
      </footer>
    </div>
  )
}
