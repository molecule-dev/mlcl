import { useState } from 'react'
import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'kitchen',
    defaultTitle: 'Kitchen display',
    defaultBody:
      'A glance-friendly board that turns chaos into a clean kanban — new, preparing, ready, served.',
    icon: 'soup_kitchen',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'tables',
    defaultTitle: 'Smart floor plan',
    defaultBody:
      'Drag a table, seat a party, watch ticket times tick. Available, occupied, reserved, dirty.',
    icon: 'table_restaurant',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
  },
  {
    key: 'qr_ordering',
    defaultTitle: 'Table-side QR menus',
    defaultBody:
      'Guests order from their phones, kitchen sees it instantly, payments split themselves.',
    icon: 'qr_code_2',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'analytics',
    defaultTitle: 'Service analytics',
    defaultBody:
      'Hourly revenue, top items, server leaderboards. Know which Sundays beat which Tuesdays.',
    icon: 'insights',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
] as const

/* Kanban mockup columns — the design's kitchen board (New / Preparing / Ready)
   rendered as static product art for the hero. Classes are spelled out
   literally (no interpolation) so Tailwind's scanner picks them up; the
   bracketed var() values resolve to the kanban tokens in theme.css. */
const KANBAN_COLUMNS = [
  {
    key: 'new',
    defaultLabel: 'New',
    count: 3,
    get card() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-kanban-new-bg' }),
        getClassMap().borderColor({ var: '--color-kanban-new-border' }),
      )
    },
    get strong() {
      return getClassMap().textColor({ var: '--color-kanban-new-text' })
    },
    tickets: [
      {
        id: '#4012',
        time: '2m',
        table: { key: 'table12', def: 'Table 12' },
        items: { key: 'itemsBurger', def: '2x Burger, 1x Fries' },
        done: false,
      },
      {
        id: '#4013',
        time: '0m',
        table: { key: 'tableTakeout', def: 'Takeout' },
        items: { key: 'itemsSalad', def: '1x Salad, 1x Soup' },
        done: false,
      },
    ],
  },
  {
    key: 'preparing',
    defaultLabel: 'Preparing',
    count: 2,
    get card() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-kanban-prep-bg' }),
        getClassMap().borderColor({ var: '--color-kanban-prep-border' }),
      )
    },
    get strong() {
      return getClassMap().textColor({ var: '--color-kanban-prep-text' })
    },
    tickets: [
      {
        id: '#4009',
        time: '12:45',
        table: { key: 'table4', def: 'Table 4' },
        items: { key: 'itemsSteak', def: '3x Steak, 3x Wine' },
        done: false,
      },
    ],
  },
  {
    key: 'ready',
    defaultLabel: 'Ready',
    count: 1,
    get card() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-kanban-ready-bg' }),
        getClassMap().borderColor({ var: '--color-kanban-ready-border' }),
      )
    },
    get strong() {
      return getClassMap().textColor({ var: '--color-kanban-ready-text' })
    },
    tickets: [
      {
        id: '#4005',
        time: '',
        table: { key: 'table8', def: 'Table 8' },
        items: { key: 'itemsDesserts', def: 'Desserts' },
        done: true,
      },
    ],
  },
] as const

const TRUSTED = [
  { key: 'trusted1', def: 'Pomodoro Pasta' },
  { key: 'trusted2', def: 'Maple & Smoke' },
  { key: 'trusted3', def: 'Mile End Bagels' },
  { key: 'trusted4', def: "Otto's Yakitori" },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const [subscribed, setSubscribed] = useState(false)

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
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.shadow('sm'),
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
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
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
              {t('landing.navFeatures', {}, { defaultValue: 'Features' })}
            </a>
            <Link
              to="/menu/guest"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.tryGuestMenu', {}, { defaultValue: 'Guest menu demo' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navAbout', {}, { defaultValue: 'About' })}
            </Link>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('medium'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                  cm.when({ on: 'active' }).scale(95),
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
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('block'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-cta"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.fontWeight('medium'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Open your kitchen' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — headline left, kitchen kanban mockup right */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.when({ from: 'lg' }).sp('py', 32),
              cm.position('relative'),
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
              <div className={cm.cn(cm.maxW('2xl'))}>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('bold'),
                    cm.lineHeight({ ratio: 1.1 }),
                    cm.letterSpacing('tight'),
                    cm.fontFamily('display'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.heroTitle',
                    { tagline: APP_TAGLINE },
                    { defaultValue: '{{tagline}}' },
                  )}
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.sp('mb', 10),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { app: APP_NAME },
                    {
                      defaultValue:
                        '{{app}} replaces three half-broken systems with one warm, fast point of sale — kitchen display, table map, QR ordering, and analytics on every device.',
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
                      cm.textSize('lg'),
                      cm.fontWeight('medium'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.cornerRadius('full'),
                      cm.when({ on: 'hover' }).bgColor('primary-hover'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start a free 14-day kitchen' })}
                  </Link>
                  <Link
                    to="/menu/guest"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.textSize('lg'),
                      cm.fontWeight('medium'),
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.textColor('on-surface'),
                      cm.bgColor('surface-container'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.cornerRadius('full'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                      play_circle
                    </span>
                    {t('landing.guestDemoCta', {}, { defaultValue: 'See the guest view' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('pt', 8),
                    cm.sp('mt', 12),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 60),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.sp('mb', 4),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('landing.socialProof', {}, { defaultValue: 'Loved by service teams at' })}
                  </p>
                  <div className={cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' })}>
                    {TRUSTED.map((b) => (
                      <span
                        key={b.key}
                        className={cm.cn(
                          cm.fontFamily('display'),
                          cm.fontWeight('bold'),
                          cm.textSize('base'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(`landing.${b.key}`, {}, { defaultValue: b.def })}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Kitchen kanban mockup */}
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('3xl'),
                  cm.sp('p', 6),
                  cm.shadow('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.when({ from: 'lg' }).sp('mr', { rem: -3 }),
                )}
                aria-hidden="true"
              >
                <div
                  className={
                    cm.flex({ gap: 'md' }) + ' ' + cm.cn(cm.overflow('auto', 'x'), cm.sp('pb', 2))
                  }
                >
                  {KANBAN_COLUMNS.map((col) => (
                    <div
                      key={col.key}
                      className={cm.cn(
                        cm.flexShrink(0),
                        cm.w(64),
                        cm.bgColor('surface'),
                        cm.cornerRadius('2xl'),
                        cm.sp('p', 4),
                        cm.shadow('sm'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                      )}
                    >
                      <div
                        className={
                          cm.flex({ align: 'center', justify: 'between' }) + ' ' + cm.sp('mb', 4)
                        }
                      >
                        <h3
                          className={cm.cn(
                            cm.fontWeight('semibold'),
                            cm.fontFamily('display'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {t(
                            `landing.kanban.col.${col.key}`,
                            {},
                            { defaultValue: col.defaultLabel },
                          )}
                        </h3>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.cornerRadius('full'),
                            col.card,
                            col.strong,
                          )}
                        >
                          {col.count}
                        </span>
                      </div>
                      <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
                        {col.tickets.map((tk) => (
                          <div
                            key={tk.id}
                            className={cm.cn(
                              cm.sp('p', 3),
                              cm.cornerRadius('lg'),
                              cm.borderWidth(),
                              col.card,
                            )}
                          >
                            <div
                              className={
                                cm.flex({ align: 'center', justify: 'between' }) +
                                ' ' +
                                cm.sp('mb', 2)
                              }
                            >
                              <span
                                className={cm.cn(
                                  cm.fontFamily('mono'),
                                  cm.textSize('sm'),
                                  cm.fontWeight('bold'),
                                  col.strong,
                                )}
                              >
                                {tk.id}
                              </span>
                              {tk.done ? (
                                <span
                                  className={cm.cn(
                                    cm.iconGlyphFont,
                                    cm.textSize('sm'),
                                    cm.textColor('success'),
                                  )}
                                >
                                  check_circle
                                </span>
                              ) : (
                                <span className={cm.cn(cm.textSize('xs'), col.strong)}>
                                  {tk.time}
                                </span>
                              )}
                            </div>
                            <div
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.fontWeight('medium'),
                                cm.sp('mb', 1),
                                cm.textColor('on-surface'),
                              )}
                            >
                              {t(
                                `landing.kanban.${tk.table.key}`,
                                {},
                                { defaultValue: tk.table.def },
                              )}
                            </div>
                            <div
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {t(
                                `landing.kanban.${tk.items.key}`,
                                {},
                                { defaultValue: tk.items.def },
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
        >
          <h2
            className={cm.cn(
              cm.sp('mb', 4),
              cm.textCenter,
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('display'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'One warm system. Every shift, every table.' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textCenter,
              cm.maxW('2xl'),
              cm.mxAuto,
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'landing.featuresSubheading',
              {},
              {
                defaultValue:
                  'Built for service-minded teams. No franchise lock-in, no clunky kiosks, no weekly reboots.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.fontWeight('bold'),
                    cm.fontFamily('display'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 60),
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
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.fontFamily('display'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Open your kitchen in under an hour' })}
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
                    'Plug in any tablet, scan the printer, drop in your menu. We will hand-import last week of orders so you start with real numbers.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-footer-cta"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.textSize('lg'),
                cm.fontWeight('medium'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start a free 14-day kitchen' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.cornerRadius('2xl', 'top'),
          cm.sp('mt', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(12),
            cm.sp('px', 8),
            cm.sp('py', 16),
          )}
        >
          <div>
            {/* footer lockup: shared BrandWordmark (footer variant keeps the
                per-page brand-wordmark e2e contract header-scoped) */}
            <div className={cm.flex({ align: 'center', gap: 'sm' }) + ' ' + cm.sp('mb', 4)}>
              <BrandWordmark as="span" size="md" footer />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'landing.footerBlurb',
                {},
                { defaultValue: 'Warmth in every order. Built for modern restaurants.' },
              )}
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {/* landing-scoped key: the shared `common.copyrightBuiltWithMolecule`
                  value already ends in plain-text "Built with Molecule.dev", which
                  would duplicate the linked sibling below. */}
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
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
            <h4
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footerCompany', {}, { defaultValue: 'Company' })}
            </h4>
            <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.textDecoration('underline'),
                    cm.decorationColor('tertiary'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerAboutUs', {}, { defaultValue: 'About Us' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.textDecoration('underline'),
                    cm.decorationColor('tertiary'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerPartner', {}, { defaultValue: 'Partner with Us' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/menu/guest"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.textDecoration('underline'),
                    cm.decorationColor('tertiary'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.tryGuestMenu', {}, { defaultValue: 'Guest menu demo' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footerLegal', {}, { defaultValue: 'Legal' })}
            </h4>
            <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.textDecoration('underline'),
                    cm.decorationColor('tertiary'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerPrivacy', {}, { defaultValue: 'Privacy Policy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.textDecoration('underline'),
                    cm.decorationColor('tertiary'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerTerms', {}, { defaultValue: 'Terms of Service' })}
                </Link>
              </li>
              <li>
                <a
                  href="mailto:hello@molecule.dev"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.textDecoration('underline'),
                    cm.decorationColor('tertiary'),
                    cm.underlineOffset(4),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerContact', {}, { defaultValue: 'Contact' })}
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.fontFamily('display'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footerSubscribe', {}, { defaultValue: 'Subscribe' })}
            </h4>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'landing.footerSubscribeBlurb',
                {},
                { defaultValue: 'Get the latest restaurant tech news.' },
              )}
            </p>
            <form
              className={cm.flex({ gap: 'sm' })}
              onSubmit={(e) => {
                e.preventDefault()
                setSubscribed(true)
              }}
            >
              <label className={cm.srOnly} htmlFor="landing-subscribe-email">
                {t('landing.footerSubscribeLabel', {}, { defaultValue: 'Email address' })}
              </label>
              <input
                id="landing-subscribe-email"
                type="email"
                required
                placeholder={t(
                  'landing.footerSubscribePlaceholder',
                  {},
                  { defaultValue: 'Email address' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary'),
                )}
              />
              <button
                type="submit"
                data-mol-id="landing-footer-subscribe"
                aria-label={t('landing.footerSubscribe', {}, { defaultValue: 'Subscribe' })}
                className={cm.cn(
                  cm.bgColor('secondary'),
                  cm.textColor('on-secondary'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </form>
            {subscribed && (
              <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('success'))}>
                {t('landing.footerSubscribed', {}, { defaultValue: 'Subscribed — thank you!' })}
              </p>
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
