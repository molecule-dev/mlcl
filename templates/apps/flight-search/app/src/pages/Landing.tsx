import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { FlightResultCard, type FlightSummary } from '../components/FlightResultCard.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingTopNav } from '../components/LandingTopNav.js'
import { SkylarkHeroSearchCard } from '../components/SkylarkHeroSearchCard.js'

const FEATURE_CARDS = [
  {
    id: 'compare',
    icon: 'compare_arrows',
    eyebrow: 'Compare',
    title: 'Every airline, one screen',
    body: 'Live fares from 40+ carriers — full-service, low-cost, regional — sortable by price, duration, stops, or carbon.',
  },
  {
    id: 'alerts',
    icon: 'trending_down',
    eyebrow: 'Alert',
    title: 'Track fares that move',
    body: 'Watch a route once, get pinged the second it dips. Average member saves $237 per booked trip.',
  },
  {
    id: 'multicity',
    icon: 'route',
    eyebrow: 'Plan',
    title: 'Multi-city without the math',
    body: 'Up to six segments, mixed cabins, mixed airlines — {{app}} threads the cheapest combination automatically.',
  },
] as const

const PREVIEW_FLIGHTS: ReadonlyArray<FlightSummary> = [
  {
    id: 'demo-1',
    airline: 'Atlas Air',
    flight_number: 'AT 421',
    origin_code: 'JFK',
    origin_city: 'New York',
    destination_code: 'CDG',
    destination_city: 'Paris',
    departure_time: '2026-05-12T22:15:00Z',
    arrival_time: '2026-05-13T11:25:00Z',
    duration_minutes: 430,
    stops: 0,
    price: 482,
    cabin_class: 'economy',
    deal_label: 'cheapest',
  },
  {
    id: 'demo-2',
    airline: 'Skywell',
    flight_number: 'SW 8821',
    origin_code: 'JFK',
    origin_city: 'New York',
    destination_code: 'CDG',
    destination_city: 'Paris',
    departure_time: '2026-05-12T18:40:00Z',
    arrival_time: '2026-05-13T08:55:00Z',
    duration_minutes: 495,
    stops: 1,
    stop_cities: ['LHR'],
    price: 568,
    cabin_class: 'economy',
    deal_label: 'deal',
  },
  {
    id: 'demo-3',
    airline: 'Polar Edge',
    flight_number: 'PE 12',
    origin_code: 'JFK',
    origin_city: 'New York',
    destination_code: 'CDG',
    destination_city: 'Paris',
    departure_time: '2026-05-12T20:05:00Z',
    arrival_time: '2026-05-13T09:30:00Z',
    duration_minutes: 445,
    stops: 0,
    price: 894,
    cabin_class: 'premium_economy',
    deal_label: 'expensive',
  },
]

const SOCIAL_PROOF = [
  { count: '40+', label: 'airlines compared' },
  { count: '1.2M', label: 'price drops tracked' },
  { count: '$237', label: 'average saved per trip' },
  { count: '4.8★', label: 'on the App Store' },
] as const

/* Trending destinations (design: circular badges in a snap-scrolling row).
   Token-gradient monograms stand in for the design's photography. */
const TRENDING_DESTINATIONS = [
  { key: 'lisbon', city: 'Lisbon', code: 'LIS', tone: 'flight-dest-a' },
  { key: 'newYork', city: 'New York', code: 'JFK', tone: 'flight-dest-b' },
  { key: 'rome', city: 'Rome', code: 'FCO', tone: 'flight-dest-c' },
  { key: 'sydney', city: 'Sydney', code: 'SYD', tone: 'flight-dest-a' },
  { key: 'madrid', city: 'Madrid', code: 'MAD', tone: 'flight-dest-b' },
  { key: 'tokyo', city: 'Tokyo', code: 'HND', tone: 'flight-dest-c' },
  { key: 'paris', city: 'Paris', code: 'CDG', tone: 'flight-dest-a' },
] as const

/* Popular deals (design: photo cards with from-prices). Curated landing
   content — token-gradient tiles with route codes stand in for photography,
   the same adaptation the trending row uses. */
const POPULAR_DEALS = [
  {
    key: 'london',
    city: 'London',
    country: 'UK',
    code: 'LHR',
    price: 299,
    duration: '7h 15m',
    stops: 0,
    carriers: ['AT', 'SK'],
    tone: 'flight-dest-a',
  },
  {
    key: 'paris',
    city: 'Paris',
    country: 'France',
    code: 'CDG',
    price: 345,
    duration: '7h 40m',
    stops: 0,
    carriers: ['PE', 'AT'],
    tone: 'flight-dest-b',
  },
  {
    key: 'tokyo',
    city: 'Tokyo',
    country: 'Japan',
    code: 'HND',
    price: 680,
    duration: '14h 5m',
    stops: 0,
    carriers: ['SW', 'PE'],
    tone: 'flight-dest-c',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top nav */}
      <LandingTopNav />

      <main>
        {/* Hero */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pt', 10),
            cm.sp('pb', 16),
            cm.mxAuto,
          )}
        >
          <SkylarkHeroSearchCard />
        </section>

        {/* Popular deals — design section; curated fares out of New York */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('pb', 20), cm.mxAuto)}
          aria-labelledby="landing-deals-heading"
        >
          <h2
            id="landing-deals-heading"
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.deals.heading',
              { city: t('landing.deals.originCity', {}, { defaultValue: 'New York' }) },
              { defaultValue: 'Popular deals from {{city}}' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 8),
            )}
          >
            {t(
              'landing.deals.subheading',
              {},
              { defaultValue: 'Hand-picked fares for your next adventure.' },
            )}
          </p>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {POPULAR_DEALS.map((deal) => (
              <Link
                key={deal.key}
                to="/search"
                data-mol-id={`landing-deal-${deal.key}`}
                className={cm.cn(
                  'group',
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.overflow('hidden'),
                  cm.ring(1),
                  cm.ringColor('outline-variant', 40),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(40),
                    cm.textSize('2xl'),
                    cm.fontWeight('black'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white'),
                    cm.tabularNumbers,
                    cm.when({ group: 'hover' }).scale({ ratio: 1.02 }),
                    cm.transition('transform'),
                    deal.tone,
                  )}
                  aria-hidden="true"
                >
                  {deal.code}
                </div>
                <div className={cm.cn(cm.sp('p', 5))}>
                  <div
                    className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'sm' }))}
                  >
                    <h3
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                      )}
                    >
                      {t(`landing.deals.${deal.key}.city`, {}, { defaultValue: deal.city })}
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {`, ${deal.country}`}
                      </span>
                    </h3>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('lg'),
                        cm.textColor('primary'),
                        cm.tabularNumbers,
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {t(
                        'landing.deals.fromPrice',
                        { price: deal.price },
                        { defaultValue: 'from ${{price}}' },
                      )}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('mt', 2),
                      cm.textColor('on-surface-variant'),
                      cm.fontFamily('mono'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      schedule
                    </span>
                    {deal.duration} (
                    {deal.stops === 0
                      ? t('landing.deals.nonstop', {}, { defaultValue: 'Non-stop' })
                      : t('landing.deals.stops', { n: deal.stops }, { defaultValue: '{{n}} stop' })}
                    )
                  </div>
                  <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.sp('mt', 4))}>
                    {deal.carriers.map((carrier) => (
                      <span
                        key={carrier}
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w(6),
                          cm.h(6),
                          cm.roundedFull,
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface-variant'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                        )}
                        aria-hidden="true"
                      >
                        {carrier}
                      </span>
                    ))}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Feature triad */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('pb', 20), cm.mxAuto)}>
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
                {t('landing.features.eyebrow', { app: APP_NAME }, { defaultValue: 'Why {{app}}' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.features.heading',
                  {},
                  { defaultValue: 'Built for travelers who actually compare' },
                )}
              </h2>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(5),
            )}
          >
            {FEATURE_CARDS.map((feature) => (
              <article
                key={feature.id}
                className={cm.cn(
                  cm.sp('p', 6),
                  'group',
                  cm.position('relative'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                  cm.ring(1),
                  cm.ringColor('outline-variant', 40),
                  cm.overflow('hidden'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.ring(1),
                    cm.ringColor('primary', 20),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>
                    {feature.icon}
                  </span>
                </span>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 4),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    cm.textColor('accent-dark'),
                  )}
                >
                  {t(
                    `landing.features.${feature.id}.eyebrow`,
                    {},
                    { defaultValue: feature.eyebrow },
                  )}
                </p>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 2),
                    cm.lineHeight('tight'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(`landing.features.${feature.id}.title`, {}, { defaultValue: feature.title })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 3),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    `landing.features.${feature.id}.body`,
                    { app: APP_NAME },
                    { defaultValue: feature.body },
                  )}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Inside-the-app preview */}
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
                  {t('landing.preview.eyebrow', {}, { defaultValue: 'A peek inside' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 2),
                    cm.lineHeight('tight'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'landing.preview.heading',
                    { route: 'JFK → CDG' },
                    { defaultValue: 'Live results for {{route}}' },
                  )}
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
                    { app: APP_NAME },
                    {
                      defaultValue:
                        'This is exactly how a real search looks on {{app}} — deal pills, route diagrams, tabular fares.',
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
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                )}
              >
                {t('landing.preview.searchCta', {}, { defaultValue: 'Search your own route' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
              {PREVIEW_FLIGHTS.map((flight) => (
                <FlightResultCard key={flight.id} flight={flight} />
              ))}
            </div>
          </div>
        </section>

        {/* Trending destinations — design section, adapted to token badges */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}
          aria-labelledby="landing-trending-heading"
        >
          <h2
            id="landing-trending-heading"
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.sp('mb', 8),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.trending.heading', {}, { defaultValue: 'Trending destinations' })}
          </h2>
          <div className={cm.cn(cm.flex({ gap: 'lg' }), cm.overflow('auto', 'x'), cm.sp('pb', 2))}>
            {TRENDING_DESTINATIONS.map((d) => (
              <Link
                key={d.key}
                to="/search"
                data-mol-id={`landing-trending-${d.key}`}
                className={cm.cn(
                  'group',
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.flexShrink(0),
                  cm.snapAlign('center'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(24),
                    cm.h(24),
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('white'),
                    cm.tabularNumbers,
                    cm.ring(4),
                    cm.ringColor('transparent'),
                    cm.when({ group: 'hover' }).ringColor('primary', 20),
                    cm.when({ group: 'hover' }).scale(105),
                    cm.transition('all'),
                    d.tone,
                  )}
                  aria-hidden="true"
                >
                  {d.code}
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {t(`landing.trending.${d.key}`, {}, { defaultValue: d.city })}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Social proof */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {SOCIAL_PROOF.map((stat) => (
              <div key={stat.label} className={cm.textCenter}>
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                  )}
                >
                  {stat.count}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 2),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    `landing.proof.${stat.label.replace(/\s+/g, '_')}`,
                    {},
                    { defaultValue: stat.label },
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA band */}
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
              cm.bgColor('accent', 30),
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
              cm.offset('left', -20),
              cm.offset('top', -20),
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
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                cm.textColor('accent-light'),
              )}
            >
              {t('landing.cta.eyebrow', { app: APP_NAME }, { defaultValue: '{{app}} Pro' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 3),
                cm.lineHeight({ ratio: 0.95 }),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.cta.heading',
                {},
                { defaultValue: 'Find the next great fare before everyone else.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.maxW('2xl'),
                cm.mxAuto,
                cm.textColor('white', 85),
              )}
            >
              {t(
                'landing.cta.subheading',
                {},
                {
                  defaultValue:
                    'Unlimited price alerts, multi-city itineraries, and member-only error fares — free to start, $9/month for Pro.',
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
                  cm.when({ on: 'hover' }).bgColor('accent', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                )}
              >
                {t('landing.cta.signup', {}, { defaultValue: 'Start tracking fares' })}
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
                {t('landing.cta.explore', {}, { defaultValue: 'Try a search' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  )
}
