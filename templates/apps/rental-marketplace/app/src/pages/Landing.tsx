import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { DestinationDiscoveryCard } from '../components/DestinationDiscoveryCard.js'
import { RoostHeroSearchCard } from '../components/RoostHeroSearchCard.js'
import { RoostListingCard } from '../components/RoostListingCard.js'
import { loadContent } from '../config.js'
import { unwrapList } from '../lib/unwrap.js'

const FEATURED_DESTINATIONS = [
  {
    id: 'd1',
    name: 'Big Sur, California',
    subtitle: 'Cliffside cabins, redwoods, and fog that rolls in by 4pm',
    thumbnail: 'https://picsum.photos/seed/roost-d1/1200/900',
    pill: 'Editor pick',
  },
  {
    id: 'd2',
    name: 'Marrakech, Morocco',
    subtitle: 'Riads with tiled courtyards, plunge pools, and rooftop breakfasts',
    thumbnail: 'https://picsum.photos/seed/roost-d2/1200/900',
    pill: 'Most loved',
  },
  {
    id: 'd3',
    name: 'Faroe Islands',
    subtitle: 'Glass cabins on basalt cliffs — aurora, sea, and complete quiet',
    thumbnail: 'https://picsum.photos/seed/roost-d3/1200/900',
    pill: 'Rare find',
  },
  {
    id: 'd4',
    name: 'Saint-Émilion, France',
    subtitle: 'Stone cottages on working vineyards — bicycles to the village',
    thumbnail: 'https://picsum.photos/seed/roost-d4/1200/900',
    pill: 'Slow travel',
  },
] as const

interface PreviewListing {
  id: string
  title: string
  city: string
  country: string
  rating: number
  review_count: number
  price_per_night_cents: number
  thumbnail_url?: string | null
  amenities?: string[]
  badges?: string[]
}

const FALLBACK_LISTINGS: PreviewListing[] = [
  {
    id: 'l1',
    title: 'Sunlit Cliffside Cabin',
    city: 'Big Sur',
    country: 'United States',
    rating: 4.94,
    review_count: 287,
    price_per_night_cents: 31800,
    thumbnail_url: 'https://picsum.photos/seed/roost-l1/800/600',
    amenities: ['Outdoor cedar tub', 'Ocean view', 'Pet friendly'],
    badges: ['superhost', 'instant_book'],
  },
  {
    id: 'l3',
    title: 'Riad with Tiled Courtyard',
    city: 'Marrakech',
    country: 'Morocco',
    rating: 4.97,
    review_count: 522,
    price_per_night_cents: 24500,
    thumbnail_url: 'https://picsum.photos/seed/roost-l3/800/600',
    amenities: ['Plunge pool', 'Rooftop terrace', 'Breakfast included'],
    badges: ['superhost', 'instant_book'],
  },
  {
    id: 'l6',
    title: 'Glass House on the Cliffs',
    city: 'Faroe Islands',
    country: 'Faroe Islands',
    rating: 4.99,
    review_count: 88,
    price_per_night_cents: 41200,
    thumbnail_url: 'https://picsum.photos/seed/roost-l6/800/600',
    amenities: ['Geothermal hot tub', 'Aurora wake-up', 'Sauna'],
    badges: ['superhost', 'rare_find'],
  },
]

const EDITORIAL = [
  {
    id: 'e1',
    tag: 'Field guide',
    title: 'Five cabins where you can hear the ocean from bed',
    read: '6 min read',
    thumbnail: 'https://picsum.photos/seed/roost-e1/800/600',
  },
  {
    id: 'e2',
    tag: 'Worth the trip',
    title: 'How to plan a Marrakech week the locals do',
    read: '8 min read',
    thumbnail: 'https://picsum.photos/seed/roost-e2/800/600',
  },
  {
    id: 'e3',
    tag: 'Hosting',
    title: 'What it takes to earn the Superhost badge',
    read: '5 min read',
    thumbnail: 'https://picsum.photos/seed/roost-e3/800/600',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [previews, setPreviews] = useState<PreviewListing[]>(FALLBACK_LISTINGS)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/listings?limit=6')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<PreviewListing>(res.data)
        if (list.length > 0) setPreviews(list.slice(0, 3))
      })
      .catch(() => {
        /* keep fallback */
      })
    return () => {
      cancelled = true
    }
  }, [http])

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
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(40),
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
          <BrandWordmark size="lg" invert />
          <div className={cm.flex({ align: 'center', gap: 'lg' })}>
            <Link
              to="/search"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).textColor('primary-fixed'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.search', {}, { defaultValue: 'Find a stay' })}
            </Link>
            <Link
              to="/host"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).textColor('primary-fixed'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.host', {}, { defaultValue: 'Become a host' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/search"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  // text-white was 3.66:1 on the teal (axe serious); the theme's
                  // dark on-primary ink clears 4.5:1 on the brand teal.
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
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
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('inline'),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).textColor('primary-fixed'),
                    cm.transition('colors'),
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
                    cm.fontWeight('medium'),
                    // dark on-primary ink on the teal pill (see the dashboard CTA note)
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-dark'),
                    cm.transition('colors'),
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
        {/* Full-bleed image hero with the design's search pill */}
        <RoostHeroSearchCard />

        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('pb', 20), cm.mxAuto)}>
          <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 8))}>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('primary-dark'),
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
                {t(
                  'landing.destinations.heading',
                  {},
                  { defaultValue: 'Destinations our hosts love' },
                )}
              </h2>
            </div>
            <Link
              to="/search"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('primary-dark'),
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
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(5),
            )}
          >
            {FEATURED_DESTINATIONS.map((d) => (
              <DestinationDiscoveryCard key={d.id} destination={d} />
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
                    cm.textColor('primary-dark'),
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
                  {t(
                    'landing.preview.heading',
                    {},
                    { defaultValue: 'Hand-picked stays this month' },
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
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'Every {{appName}} listing is hosted by a real person — verified, reviewed, and free to cancel up to 48 hours before check-in.',
                    },
                  )}
                </p>
              </div>
              <Link
                to="/search"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary-dark'),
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
              {previews.map((p) => (
                <RoostListingCard key={p.id} listing={p} />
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
                  cm.textColor('primary-dark'),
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
                {t('landing.journal.heading', {}, { defaultValue: 'Stories from the road' })}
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
                      cm.textColor('accent-on-surface'),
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

        {/* Why travelers choose Roost — trust pillars */}
        <section className={cm.cn(cm.bgColor('surface-container-low', 50))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 12),
                cm.textCenter,
                cm.fontFamily('headline'),
              )}
            >
              {t(
                'landing.why.heading',
                { appName: APP_NAME },
                { defaultValue: 'Why travelers choose {{appName}}' },
              )}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(10),
              )}
            >
              {[
                {
                  key: 'vetted',
                  icon: 'verified_user',
                  title: 'Vetted Hosts',
                  body: 'Every host passes a rigorous background check and identity verification process to ensure your safety and comfort.',
                },
                {
                  key: 'support',
                  icon: 'support_agent',
                  title: '24/7 Global Support',
                  body: 'Our dedicated team is always on standby, ready to assist you anywhere, anytime during your stay.',
                },
                {
                  key: 'quality',
                  icon: 'diamond',
                  title: 'Premium Quality',
                  body: 'Look for the Superhost gold badge for guaranteed exceptional hospitality, cleanliness, and amenities.',
                },
              ].map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(cm.flex({ direction: 'col', align: 'center' }), cm.textCenter)}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 6),
                      cm.w(16),
                      cm.h(16),
                      cm.bgColor('surface'),
                      cm.cornerRadius('full'),
                      cm.shadow('sm'),
                      cm.textColor('primary'),
                      cm.borderWidth(),
                      cm.borderColor('primary', undefined, 15),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}>{f.icon}</span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xl'),
                      cm.sp('mb', 3),
                      cm.fontFamily('headline'),
                    )}
                  >
                    {t(`landing.why.${f.key}.title`, {}, { defaultValue: f.title })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.why.${f.key}.body`, {}, { defaultValue: f.body })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Host banner — dark card with polaroid collage */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.bgColor('on-primary'),
              cm.cornerRadius('2xl'),
              cm.overflow('hidden'),
              cm.shadow('2xl'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.position('relative'),
            )}
            data-mol-id="host-banner"
          >
            <div
              className={cm.cn(
                cm.when({ from: 'md' }).w({ percent: 60 }),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('center'),
                cm.position('relative'),
                cm.zIndex(10),
                cm.sp('p', 10),
                cm.when({ from: 'md' }).sp('p', 16),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 6),
                  cm.textColor('white'),
                  cm.fontFamily('headline'),
                )}
              >
                {t('landing.cta.heading', {}, { defaultValue: 'Become a host' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mb', 8),
                  cm.maxW('md'),
                  cm.textColor('white', 75),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.cta.subheading',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Turn your extra space into extra income. Join thousands of {{appName}} hosts earning money while sharing their local culture.',
                  },
                )}
              </p>
              <div>
                <Link
                  to="/host"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.bgColor('accent'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('accent-hover'),
                    cm.transition('colors'),
                    cm.shadow('lg'),
                    cm.shadowColor('accent', 30),
                    cm.display('inline-block'),
                  )}
                >
                  {t('landing.cta.host', {}, { defaultValue: 'Start hosting' })}
                </Link>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.when({ from: 'md' }).w({ percent: 40 }),
                cm.position('relative'),
                cm.minH({ px: 300 }),
                cm.bgColor('primary-dark'),
                cm.overflow('hidden'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.sp('p', 6),
              )}
            >
              {/* Polaroid styled images */}
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.w('full'),
                  cm.maxW('xs'),
                  cm.aspectRatio('square'),
                  cm.rotate(3),
                  cm.shadow('xl'),
                  cm.bgColor('surface'),
                  cm.sp('p', 3),
                  cm.sp('pb', 12),
                  cm.cornerRadius('sm'),
                  cm.zIndex(10),
                )}
              >
                <img
                  src="https://picsum.photos/seed/roost-host-1/800/800"
                  alt={t(
                    'landing.hostBanner.polaroid1Alt',
                    {},
                    { defaultValue: 'Host home interior' },
                  )}
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                />
              </div>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.w('full'),
                  cm.maxW('xs'),
                  cm.aspectRatio('square'),
                  cm.rotate(-6),
                  cm.shadow('xl'),
                  cm.bgColor('surface'),
                  cm.sp('p', 3),
                  cm.sp('pb', 12),
                  cm.cornerRadius('sm'),
                  cm.offset('right', 4),
                  cm.offset('top', 8),
                  cm.opacity(90),
                )}
              >
                <img
                  src="https://picsum.photos/seed/roost-host-2/800/800"
                  alt={t('landing.hostBanner.polaroid2Alt', {}, { defaultValue: 'Host apartment' })}
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                />
              </div>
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
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
            )}
          >
            <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
              <div className={cm.cn(cm.sp('mb', 4))}>
                <BrandWordmark as="span" footer />
              </div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mb', 6),
                  cm.maxW('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.footer.tagline',
                  {},
                  {
                    defaultValue:
                      'Connecting travelers with unique homes and unforgettable experiences around the world.',
                  },
                )}
              </p>
            </div>
            <div>
              <h4
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.textTransform('uppercase'),
                  cm.textSize('xs'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.footer.exploreLabel', {}, { defaultValue: 'Explore' })}
              </h4>
              <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.textSize('sm'))}>
                <li>
                  <Link
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.textDecoration('underline'),
                    )}
                    to="/search"
                  >
                    {t('landing.footer.search', {}, { defaultValue: 'Find a stay' })}
                  </Link>
                </li>
                <li>
                  <Link
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.textDecoration('underline'),
                    )}
                    to="/host"
                  >
                    {t('landing.footer.host', {}, { defaultValue: 'Become a host' })}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.textTransform('uppercase'),
                  cm.textSize('xs'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.footer.companyLabel', {}, { defaultValue: 'Company' })}
              </h4>
              <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.textSize('sm'))}>
                <li>
                  <Link
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.textDecoration('underline'),
                    )}
                    to="/about"
                  >
                    {t('landing.footer.about', {}, { defaultValue: 'About' })}
                  </Link>
                </li>
                <li>
                  <Link
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.textDecoration('underline'),
                    )}
                    to="/pricing"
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
                  cm.sp('mb', 4),
                  cm.textTransform('uppercase'),
                  cm.textSize('xs'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.footer.legalLabel', {}, { defaultValue: 'Legal' })}
              </h4>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.alignItems('start'),
                  cm.textSize('sm'),
                )}
              >
                <LegalModalLinks
                  linkClassName={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.textDecoration('underline'),
                  )}
                  appName={APP_NAME}
                  loadContent={loadContent}
                  privacyLabel={t('landing.footer.privacyPolicy', {}, { defaultValue: 'Privacy' })}
                  termsLabel={t('landing.footer.terms', {}, { defaultValue: 'Terms' })}
                />
              </div>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('mt', 8),
              cm.sp('pt', 6),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('center'),
              cm.when({ from: 'md' }).justifyContent('between'),
            )}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'common.copyrightAllRightsReserved',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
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
        </div>
      </footer>
    </div>
  )
}
