import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AlcoveHeroSearchCard } from '../components/AlcoveHeroSearchCard.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CategoryTile } from '../components/CategoryTile.js'
import { type VenueListing, VenueListingCard } from '../components/VenueListingCard.js'
import { unwrapList } from '../lib/unwrap.js'

const CATEGORIES = [
  {
    id: 'studio',
    name: 'Studios',
    subtitle: 'Daylight studios with cycloramas + strobes',
    thumbnail: 'https://picsum.photos/seed/alcove-cat-studio/1200/900',
    count: 124,
  },
  {
    id: 'loft',
    name: 'Lofts',
    subtitle: 'Skylit, hardwood, freight elevator — ready to host',
    thumbnail: 'https://picsum.photos/seed/alcove-cat-loft/1200/900',
    count: 96,
  },
  {
    id: 'rooftop',
    name: 'Rooftops',
    subtitle: 'Skyline patios with retractable awnings + bars',
    thumbnail: 'https://picsum.photos/seed/alcove-cat-rooftop/1200/900',
    count: 41,
  },
  {
    id: 'garden',
    name: 'Gardens',
    subtitle: 'Walled gardens, willow canopies, golden-hour magic',
    thumbnail: 'https://picsum.photos/seed/alcove-cat-garden/1200/900',
    count: 28,
  },
  {
    id: 'banquet',
    name: 'Banquet Halls',
    subtitle: 'Restored halls and stained-glass ballrooms',
    thumbnail: 'https://picsum.photos/seed/alcove-cat-banquet/1200/900',
    count: 33,
  },
  {
    id: 'workshop',
    name: 'Workshops',
    subtitle: 'Industrial spaces with mezzanines + tooling',
    thumbnail: 'https://picsum.photos/seed/alcove-cat-workshop/1200/900',
    count: 19,
    href: '/search?type=loft',
  },
] as const

const EDITORIAL_PREVIEW_LIMIT = 3

const EDITORIAL = [
  {
    id: 'e1',
    tag: "Editor's pick",
    title: 'Photoshoot lofts that flatter every brand palette',
    read: '8 min read',
    thumbnail: 'https://picsum.photos/seed/alcove-ed-1/800/600',
  },
  {
    id: 'e2',
    tag: 'How-to',
    title: 'Booking a workshop venue that scales 10 → 100',
    read: '6 min read',
    thumbnail: 'https://picsum.photos/seed/alcove-ed-2/800/600',
  },
  {
    id: 'e3',
    tag: 'New',
    title: 'Five rare-find rooftops we just added this season',
    read: '5 min read',
    thumbnail: 'https://picsum.photos/seed/alcove-ed-3/800/600',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [previewVenues, setPreviewVenues] = useState<VenueListing[]>([])

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/venues')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<VenueListing>(res.data)
        setPreviewVenues(list.slice(0, EDITORIAL_PREVIEW_LIMIT))
      })
      .catch(() => {
        // Silent fallback — Landing renders without preview rows if the
        // venue catalog hasn't seeded yet.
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
              {t('landing.nav.search', {}, { defaultValue: 'Browse spaces' })}
            </Link>
            <Link
              to="/host"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('landing.nav.host', {}, { defaultValue: 'Become a host' })}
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
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pt', 10),
            cm.sp('pb', 16),
            cm.mxAuto,
          )}
        >
          <AlcoveHeroSearchCard />
        </section>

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
                {t('landing.categories.eyebrow', {}, { defaultValue: 'Browse by space' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                  cm.fontFamily('headline'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.categories.heading',
                  {},
                  { defaultValue: 'Every kind of space, every kind of event' },
                )}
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
              {t('landing.categories.seeAll', {}, { defaultValue: 'See every category' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          {/* 1/2/3 columns — the tile's top-right count pill needs vertical
              room to clear the bottom-left title; six-across shrank every tile
              until the pill sat on the title text (WAVE-3 contrast fix). */}
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(5),
            )}
          >
            {CATEGORIES.map((c) => (
              <CategoryTile key={c.id} category={c} />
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
                    cm.fontFamily('headline'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'landing.preview.heading',
                    {},
                    { defaultValue: 'Hand-picked spaces this month' },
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
                        'Every venue on {{appName}} is personally walked through by our editorial team. No aggregator inventory, no bait-and-switch listings.',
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
            {previewVenues.length > 0 ? (
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.when({ from: 'lg' }).gridColumns(3),
                  cm.gap(6),
                )}
              >
                {previewVenues.map((v) => (
                  <VenueListingCard key={v.id} venue={v} />
                ))}
              </div>
            ) : (
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.when({ from: 'lg' }).gridColumns(3),
                  cm.gap(6),
                )}
              >
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className={cm.cn(
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface'),
                      cm.shadow('sm'),
                      cm.overflow('hidden'),
                      cm.animation('pulse'),
                    )}
                  >
                    <div className={cm.cn(cm.aspectRatio([4, 3]), cm.bgColor('surface-variant'))} />
                    <div className={cm.sp('p', 5)}>
                      <div
                        className={cm.cn(
                          cm.h(4),
                          cm.w('3/4'),
                          cm.bgColor('surface-variant'),
                          cm.cornerRadius('default'),
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.h(3),
                          cm.w('1/2'),
                          cm.sp('mt', 3),
                          cm.bgColor('surface-variant'),
                          cm.cornerRadius('default'),
                        )}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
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
                  cm.fontFamily('headline'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.journal.heading', {}, { defaultValue: 'Stories worth booking for' })}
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
                    alt={item.title}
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
                      cm.letterSpacing('tight'),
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
                cm.textColor('accent-bright'),
              )}
            >
              {t('landing.cta.eyebrow', {}, { defaultValue: 'Become a host' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.sp('mt', 3),
                cm.lineHeight({ ratio: 0.95 }),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.cta.heading', {}, { defaultValue: 'Your space deserves an audience.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.maxW('2xl'),
                cm.mxAuto,
                /* /95 — /85 composites to 4.17:1 on the #2b7a6f CTA band
                   (axe color-contrast serious); /95 composites to 4.77:1. */
                cm.textColor('on-primary', 95),
              )}
            >
              {t(
                'landing.cta.subheading',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'List on {{appName}} in 20 minutes. We bring the editorial photography, transparent pricing, and a calendar that protects your downtime.',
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
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('accent', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                )}
              >
                {t('landing.cta.signup', {}, { defaultValue: 'List your space' })}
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
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
              >
                {t('landing.cta.explore', {}, { defaultValue: 'Browse spaces first' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-low'),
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
              cm.gap(10),
              cm.when({ from: 'md' }).gridColumns(4),
            )}
          >
            <div>
              <BrandWordmark as="span" size="lg" footer />
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 3),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('landing.footer.tagline', {}, { defaultValue: 'Every space, a story.' })}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/search"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('accent'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.footer.search', {}, { defaultValue: 'Browse' })}
              </Link>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('accent'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/privacy"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('accent'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              </Link>
              <Link
                to="/terms"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('accent'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.terms', {}, { defaultValue: 'Terms' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/login"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('accent'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('accent'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.footer.signUp', {}, { defaultValue: 'Join' })}
              </Link>
              <Link
                to="/host"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('accent'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.nav.host', {}, { defaultValue: 'Become a host' })}
              </Link>
            </div>
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 10),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('pt', 6),
              cm.textAlign('center'),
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
