import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { DestinationDiscoveryCard } from '../components/DestinationDiscoveryCard.js'
import { PropertyListingCard } from '../components/PropertyListingCard.js'
import { SojournHeroSearchCard } from '../components/SojournHeroSearchCard.js'
import { loadContent } from '../config.js'
import { unwrapList } from '../lib/unwrap.js'

// Destination names must match cities/countries that exist in the seeded
// property data so each card's /search?q= link returns real results.
const FEATURED_DESTINATIONS = [
  {
    id: 'd1',
    name: 'Tokyo, Japan',
    subtitle: 'Garden pavilions and quiet ryokan mornings',
    thumbnail: 'https://picsum.photos/seed/sojourn-d1/1200/900',
    pill: 'Editor pick',
  },
  {
    id: 'd2',
    name: 'Lisbon, Portugal',
    subtitle: 'Hilltop miradouros and pastel facades',
    thumbnail: 'https://picsum.photos/seed/sojourn-d2/1200/900',
    pill: 'Trending',
  },
  {
    id: 'd3',
    name: 'Bellagio, Italy',
    subtitle: 'Lakeside villas and slow Lake Como mornings',
    thumbnail: 'https://picsum.photos/seed/sojourn-d3/1200/900',
    pill: 'Lakefront',
  },
  {
    id: 'd4',
    name: 'Marrakech, Morocco',
    subtitle: 'Riads, souks, and rooftop terraces',
    thumbnail: 'https://picsum.photos/seed/sojourn-d4/1200/900',
    pill: 'Riads',
  },
] as const

interface PreviewProperty {
  id: string
  name: string
  city: string
  country: string
  rating: number
  review_count: number
  price_per_night_cents: number
  thumbnail_url?: string | null
  amenities?: string[]
  badges?: string[]
}

const EDITORIAL = [
  {
    id: 'e1',
    tag: "Editor's pick",
    title: 'The New Nordic Culinary Wave in Copenhagen',
    read: '8 min read',
    thumbnail: 'https://picsum.photos/seed/sojourn-e1/800/600',
  },
  {
    id: 'e2',
    tag: 'Trending',
    title: 'Finding Solitude in the Maldives',
    read: '6 min read',
    thumbnail: 'https://picsum.photos/seed/sojourn-e2/800/600',
  },
  {
    id: 'e3',
    tag: 'New',
    title: 'Mid-Century Masterpieces in Palm Springs',
    read: '5 min read',
    thumbnail: 'https://picsum.photos/seed/sojourn-e3/800/600',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [previewProperties, setPreviewProperties] = useState<PreviewProperty[]>([])

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/properties')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<PreviewProperty>(res)
        setPreviewProperties(list.slice(0, 3))
      })
      .catch(() => undefined)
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
      {/* Top nav band */}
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
            <LanguagePicker display="icon" />
            {isAuthenticated ? (
              <Link
                to="/trips"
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
        {/* Hero — full-bleed image + floating search pill (design) */}
        <SojournHeroSearchCard />

        {/* Featured destinations — pt clears the floating search pill */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pt', 28),
            cm.when({ from: 'md' }).sp('pt', 32),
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
                  cm.fontWeight('bold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                )}
                style={{ fontFamily: 'var(--font-headline)', fontWeight: 400 }}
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

        {/* Stay-the-app preview — three real properties styled exactly
            like the in-app PropertyListingCard so visitors see the app
            from the inside. */}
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
                    cm.fontWeight('bold'),
                    cm.sp('mt', 2),
                    cm.lineHeight('tight'),
                  )}
                  style={{ fontFamily: 'var(--font-headline)', fontWeight: 400 }}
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
                        'Every property on {{appName}} is personally vetted by our editorial team — no aggregator inventory, no bait-and-switch listings.',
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
              {previewProperties.length > 0
                ? previewProperties.map((p) => <PropertyListingCard key={p.id} property={p} />)
                : Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className={cm.cn(
                        cm.aspectRatio([4, 3]),
                        cm.cornerRadius('2xl'),
                        cm.bgColor('surface-container'),
                        cm.animation('pulse'),
                      )}
                    />
                  ))}
            </div>
          </div>
        </section>

        {/* Editorial / journal */}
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
                  cm.fontWeight('bold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                )}
                style={{ fontFamily: 'var(--font-headline)', fontWeight: 400 }}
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
                      cm.textColor('accent-ink'),
                    )}
                  >
                    {item.tag}
                  </p>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('semibold'),
                      cm.sp('mt', 2),
                      cm.lineHeight('snug'),
                    )}
                    style={{ fontFamily: 'var(--font-headline)', fontWeight: 400 }}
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

        {/* Loyalty teaser — design: ocean rounded panel, gold glow blobs,
            copy left and a blended image right */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('pb', 20), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.bgColor('primary'),
              cm.cornerRadius('xl'),
              cm.overflow('hidden'),
              cm.position('relative'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.alignItems('center'),
            )}
          >
            {/* Decorative ambient gradient/shapes */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.opacity(20),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            >
              <div
                className={cm.cn(
                  cm.w(96),
                  cm.h(96),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('top', 0),
                  cm.offset('right', 0),
                  cm.bgColor('accent'),
                  cm.mixBlend('multiply'),
                  cm.blur('3xl'),
                  cm.translateX('1/3'),
                  cm.translateY('-1/3'),
                )}
              />
              <div
                className={cm.cn(
                  cm.w(96),
                  cm.h(96),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('bottom', 0),
                  cm.offset('left', 0),
                  cm.bgColor('surface'),
                  cm.mixBlend('overlay'),
                  cm.blur('3xl'),
                  cm.translateX('-1/3'),
                  cm.translateY('1/3'),
                )}
              />
            </div>
            <div
              className={cm.cn(
                cm.sp('p', 12),
                cm.when({ from: 'md' }).sp('p', 20),
                cm.position('relative'),
                cm.zIndex(10),
                cm.w('full'),
                cm.when({ from: 'md' }).w('1/2'),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.alignItems('start'),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.letterSpacing('wider'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.sp('mb', 4),
                )}
                style={{ color: 'var(--color-accent-on-primary)' }}
              >
                {t(
                  'landing.cta.eyebrow',
                  { appName: APP_NAME },
                  { defaultValue: '{{appName}} members' },
                )}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('medium'),
                  cm.sp('mb', 6),
                  cm.textColor('on-primary'),
                )}
                style={{ fontFamily: 'var(--font-headline)', fontWeight: 400 }}
              >
                {t(
                  'landing.cta.heading',
                  {},
                  { defaultValue: 'Members-only rates. Every booking, every time.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.fontWeight('light'),
                  cm.textColor('on-primary', 80),
                  cm.textSize('lg'),
                  cm.sp('mb', 8),
                  cm.maxW('md'),
                )}
              >
                {t(
                  'landing.cta.subheading',
                  {},
                  {
                    defaultValue:
                      'Earn loyalty points on every stay, unlock late checkouts and room upgrades, and get first access to new properties before they list publicly.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ wrap: 'wrap', align: 'center', gap: 'md' }))}>
                <Link
                  to="/signup"
                  data-mol-id="landing-loyalty-cta"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('medium'),
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.cornerRadius('full'),
                    cm.bgColor('accent'),
                    cm.textColor('on-accent'),
                    cm.when({ on: 'hover' }).bgColor('accent-ink'),
                    cm.transition('all'),
                    cm.duration(300),
                    cm.shadow('lg'),
                    cm.shadowColor('accent', 20),
                  )}
                >
                  {t('landing.cta.signup', {}, { defaultValue: 'Create free account' })}
                  <span className={'material-symbols-outlined'} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/search"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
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
            <div
              className={cm.cn(
                cm.w('full'),
                cm.when({ from: 'md' }).w('1/2'),
                cm.position('relative'),
                cm.minH({ px: 280 }),
                cm.when({ from: 'md' }).minH({ px: 420 }),
              )}
            >
              <img
                alt=""
                src="https://picsum.photos/seed/sojourn-circle/1200/900"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.w('full'),
                  cm.h('full'),
                  cm.objectFit('cover'),
                  cm.objectPosition('center'),
                )}
              />
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.when({ from: 'md' }).w('1/3'),
                )}
                style={{
                  backgroundImage:
                    'linear-gradient(to right, var(--color-primary) 0%, transparent 100%)',
                }}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={cm.cn(
          cm.bgColor('surface'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            )}
          >
            <BrandWordmark as="span" footer withTagline />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                cm.textSize('sm'),
              )}
            >
              <Link
                to="/about"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <Link
                to="/search"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('common.search', {}, { defaultValue: 'Search' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              </Link>
              <LegalModalLinks
                linkClassName={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
              />
            </div>
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 8),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
            )}
          >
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
      </footer>
    </div>
  )
}
