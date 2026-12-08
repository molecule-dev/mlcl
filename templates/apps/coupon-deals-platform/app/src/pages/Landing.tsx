import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { DealCard, type DealCardDeal } from '../components/DealCard.js'
import { HotDealsRow } from '../components/HotDealsRow.js'
import { SafeLink } from '../components/SafeLink.js'
import { loadContent } from '../config.js'
import { unwrapList } from '../lib/unwrap.js'

const FEATURES = [
  {
    key: 'local',
    icon: 'local_offer',
    defaultTitle: 'Local & online deals',
    defaultBody:
      'Hand-picked merchants in your city, plus exclusive online promo codes — refreshed every morning.',
  },
  {
    key: 'qr',
    icon: 'qr_code_scanner',
    defaultTitle: 'Scan-and-go QR',
    defaultBody:
      'Show one QR at the counter; the merchant marks the coupon redeemed in real time. No paper, no awkward "is this valid?".',
  },
  {
    key: 'savings',
    icon: 'savings',
    defaultTitle: 'Track every dollar saved',
    defaultBody:
      'Lifetime savings, expiring coupons, and your top-saving merchants — all on one Dashboard.',
  },
  {
    key: 'alerts',
    icon: 'alarm',
    defaultTitle: 'Expiry alerts that actually fire',
    defaultBody: 'Hot deals and saved coupons ping you 24h before they vanish — never miss a snag.',
  },
] as const

/* Hero collage — the Stitch design floats three rotated coupon cards with
   scissor-cut bottom edges next to the headline. Static sample data; the
   real feed renders one section below via HotDealsRow. */
const HERO_CARDS = [
  {
    key: 'pizzeria',
    glyph: 'restaurant',
    get placement() {
      return getClassMap().cn(
        getClassMap().offset('top', 0),
        getClassMap().offset('right', 0),
        getClassMap().rotate(6),
        getClassMap().zIndex(10),
      )
    },
    badgeKey: 'expiring',
    off: '50% OFF',
    save: 'Save $14',
  },
  {
    key: 'kicks',
    glyph: 'shopping_bag',
    get placement() {
      return getClassMap().cn(
        getClassMap().offset('top', 48),
        getClassMap().offset('left', -2),
        getClassMap().rotate(-3),
        getClassMap().zIndex(20),
      )
    },
    badgeKey: null,
    off: '30% OFF',
    save: 'Save $45',
  },
  {
    key: 'cafe',
    glyph: 'local_cafe',
    get placement() {
      return getClassMap().cn(
        getClassMap().offset('bottom', 2),
        getClassMap().offset('right', 12),
        getClassMap().rotate(2),
        getClassMap().zIndex(30),
      )
    },
    badgeKey: null,
    off: 'BOGO',
    save: 'Save $6',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [trendingDeals, setTrendingDeals] = useState<DealCardDeal[] | null>(null)
  const [trendingError, setTrendingError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get('/deals/public?limit=4')
      .then((res) => {
        if (cancelled) return
        setTrendingDeals(unwrapList<DealCardDeal>(res).slice(0, 4))
      })
      .catch(() => {
        if (cancelled) return
        setTrendingError(
          t('landing.trendingError', {}, { defaultValue: 'Could not load trending deals.' }),
        )
        setTrendingDeals([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const footerLinkClass = cm.cn(
    cm.fontWeight('semibold'),
    cm.display('inline-block'),
    cm.sp('py', 1),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
  )

  const navLinkClass = cm.cn(
    cm.fontFamily('headline'),
    cm.fontWeight('bold'),
    cm.letterSpacing('tight'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.antialiased,
      )}
    >
      <nav
        data-mol-id="landing-nav"
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.mxAuto,
            cm.maxW('screen-2xl'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
            <SafeLink to="/">
              <BrandWordmark as="span" />
            </SafeLink>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.display('hidden'),
                cm.when({ from: 'lg' }).display('flex'),
              )}
            >
              <SafeLink
                to="/deals"
                className={cm.cn(
                  navLinkClass,
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.sp('pb', 1),
                )}
              >
                {t('nav.deals', {}, { defaultValue: 'Deals' })}
              </SafeLink>
              <SafeLink to="/merchants" className={navLinkClass}>
                {t('nav.merchants', {}, { defaultValue: 'Merchants' })}
              </SafeLink>
              <SafeLink to="/near-me" className={navLinkClass}>
                {t('nav.nearMe', {}, { defaultValue: 'Near Me' })}
              </SafeLink>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  'pulse-gradient',
                  cm.textColor('on-primary'),
                  'shadow-ambient',
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.cornerRadius('lg'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-cta"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('xl'),
                    'pulse-gradient',
                    cm.textColor('on-primary'),
                    'shadow-ambient',
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                  )}
                >
                  {t('landing.navCta', {}, { defaultValue: 'Get the app' })}
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), 'icon-fill')}
                    aria-hidden="true"
                  >
                    download
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 20), cm.when({ from: 'lg' }).sp('py', 32))}
        >
          <div
            className={cm.cn(
              cm.mxAuto,
              cm.grid({ gap: 'lg' }),
              cm.maxW('screen-2xl'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(16),
              cm.alignItems('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.spaceBetween(8, 'vertical'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.display('inline-flex'),
                  cm.w('fit'),
                  cm.alignItems('center'),
                  cm.bgColor('surface-container'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                )}
              >
                <span
                  className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(3), cm.w(3))}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(
                      cm.animation('ping'),
                      cm.position('absolute'),
                      cm.display('inline-flex'),
                      cm.h('full'),
                      cm.w('full'),
                      cm.cornerRadius('full'),
                      cm.bgColor('secondary'),
                      cm.opacity(75),
                    )}
                  />
                  <span
                    className={cm.cn(
                      cm.position('relative'),
                      cm.display('inline-flex'),
                      cm.cornerRadius('full'),
                      cm.h(3),
                      cm.w(3),
                      cm.bgColor('secondary'),
                    )}
                  />
                </span>
                <span
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: '$4.2M saved this month' })}
                </span>
              </div>
              <h1
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.lineHeight('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.heroTitleTop', {}, { defaultValue: 'Grab it before' })} <br />
                <span
                  className={cm.cn(
                    cm.textColor('primary'),
                    cm.position('relative'),
                    cm.display('inline-block'),
                  )}
                >
                  {t('landing.heroTitleAccent', {}, { defaultValue: "it's gone." })}
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', -2),
                      cm.offset('left', 0),
                      cm.w('full'),
                      cm.h(4),
                      cm.bgColor('primary-container', 30),
                      cm.zIndex(-10),
                      cm.rotate(-2),
                    )}
                  />
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.maxW('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.maxW('lg'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'The hunt is on. Discover flash sales, exclusive merchant deals, and massive discounts in your city — redeem with a QR and never pay full price.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  cm.sp('pt', 4),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.cornerRadius('xl'),
                    'pulse-gradient',
                    cm.textColor('on-primary'),
                    'shadow-ambient',
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('transform'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start Hunting' })}
                  <span className={cm.cn('material-symbols-outlined icon-fill')} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/deals"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    'shadow-ambient',
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.browseCta', {}, { defaultValue: 'Browse Map' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                  cm.sp('pt', 4),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {[
                  { glyph: 'star', label: '4.8 / 5 in the App Store' },
                  { glyph: 'group', label: '120,000+ deal hunters' },
                  { glyph: 'verified', label: 'Verified merchants only' },
                ].map((proof) => (
                  <span
                    key={proof.glyph}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.fontWeight('medium'),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('secondary'),
                        'icon-fill',
                      )}
                    >
                      {proof.glyph}
                    </span>
                    {t(`landing.socialProof.${proof.glyph}`, {}, { defaultValue: proof.label })}
                  </span>
                ))}
              </div>
            </div>

            <div
              className={cm.cn(
                cm.position('relative'),
                cm.h({ px: 600 }),
                cm.display('hidden'),
                cm.when({ from: 'lg' }).display('block'),
              )}
              data-mol-id="hero-collage"
            >
              {HERO_CARDS.map((card) => (
                <div
                  key={card.key}
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.w(72),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('xl'),
                    'shadow-ambient scissor-cut-bottom',
                    card.placement,
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.position('relative'),
                      cm.h(40),
                      cm.bgColor('surface-container-high'),
                      cm.cornerRadius('xl', 'top'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('7xl'),
                        cm.textColor('primary', 60),
                      )}
                      style={{ fontVariationSettings: "'FILL' 1, 'wght' 300" }}
                    >
                      {card.glyph}
                    </span>
                    {card.badgeKey === 'expiring' && (
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.position('absolute'),
                          cm.offset('top', 3),
                          cm.offset('left', 3),
                          cm.bgColor('error'),
                          cm.textColor('on-error'),
                          cm.cornerRadius('full'),
                          cm.fontFamily('headline'),
                          cm.fontWeight('bold'),
                          cm.textSize('xs'),
                        )}
                      >
                        {t('landing.heroCardExpiring', {}, { defaultValue: 'Expiring Soon' })}
                      </span>
                    )}
                  </div>
                  <div className={cm.cn(cm.sp('p', 5), cm.bgColor('surface-container-lowest'))}>
                    <h3
                      className={cm.cn(
                        cm.fontFamily('headline'),
                        cm.fontWeight('bold'),
                        cm.textSize('lg'),
                        cm.lineHeight('tight'),
                        cm.sp('mb', 1),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(
                        `landing.heroCard.${card.key}.name`,
                        {},
                        {
                          defaultValue:
                            card.key === 'pizzeria'
                              ? "Luigi's Pizzeria"
                              : card.key === 'kicks'
                                ? 'Urban Kicks'
                                : 'Morning Grind',
                        },
                      )}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mb', 4),
                      )}
                    >
                      {t(
                        `landing.heroCard.${card.key}.item`,
                        {},
                        {
                          defaultValue:
                            card.key === 'pizzeria'
                              ? 'Any Large Pizza'
                              : card.key === 'kicks'
                                ? 'Select Footwear'
                                : 'Artisan Lattes',
                        },
                      )}
                    </p>
                    <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                      <div
                        className={cm.cn(
                          cm.fontFamily('headline'),
                          cm.fontWeight('extrabold'),
                          cm.textSize('2xl'),
                          cm.textColor('primary'),
                        )}
                      >
                        {card.off}
                      </div>
                      <div
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.bgColor('secondary'),
                          cm.textColor('on-secondary'),
                          cm.cornerRadius('full'),
                          cm.fontFamily('headline'),
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                        )}
                      >
                        {card.save}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.sp('px', 6), cm.sp('my', 12))}>
          <div
            className={cm.cn(
              cm.mxAuto,
              cm.maxW('screen-2xl'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius({ rem: 2 }),
              cm.sp('px', 6),
              cm.sp('py', 12),
              cm.when({ from: 'md' }).sp('px', 12),
              cm.when({ from: 'md' }).sp('py', 20),
            )}
          >
            <HotDealsRow
              eyebrow={t('landing.trendingEyebrow', {}, { defaultValue: "Don't blink" })}
              heading={t('landing.trendingHeading', {}, { defaultValue: "Today's Hottest Deals" })}
              viewAllTo="/deals"
            >
              {trendingDeals === null ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('landing.trendingLoading', {}, { defaultValue: 'Loading trending deals…' })}
                </p>
              ) : trendingError ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{trendingError}</p>
              ) : trendingDeals.length === 0 ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'landing.trendingEmpty',
                    {},
                    { defaultValue: 'No deals are live right now — check back soon.' },
                  )}
                </p>
              ) : (
                trendingDeals.map((deal) => <DealCard key={deal.id} deal={deal} linked={false} />)
              )}
            </HotDealsRow>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.maxW('xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.maxW('screen-xl'),
          )}
        >
          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('landing.featuresEyebrow', { app: APP_NAME }, { defaultValue: 'Why {{app}}' })}
          </p>
          <h2
            className={cm.cn(
              cm.textCenter,
              cm.sp('mt', 2),
              cm.sp('mb', 12),
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Built for serious deal hunters.' })}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  'shadow-ambient',
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.when({ on: 'hover' }).shadow('md'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(12),
                    cm.w(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary-container', 30),
                    cm.textColor('on-primary-container'),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                    style={{ fontVariationSettings: "'FILL' 1, 'wght' 400" }}
                  >
                    {f.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.textSize('lg'),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('xl'),
              cm.mxAuto,
              cm.sp('p', 12),
              cm.position('relative'),
              cm.maxW('screen-xl'),
              cm.cornerRadius({ rem: 2 }),
              'pulse-gradient',
              cm.textColor('on-primary'),
              cm.textAlign('center'),
              cm.overflow('hidden'),
              'shadow-ambient',
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('top', -20),
                cm.h(72),
                cm.w(72),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -12),
                cm.offset('bottom', -20),
                cm.h(64),
                cm.w(64),
                cm.cornerRadius('full'),
                cm.bgColor('secondary', 30),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />
            <h2
              className={cm.cn(
                cm.position('relative'),
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Ready to grab your first deal?' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.position('relative'),
                cm.textColor('on-primary', 85),
              )}
            >
              {t(
                'landing.ctaSubheading',
                {},
                { defaultValue: 'Sign up takes 30 seconds. No credit card.' },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('mt', 8),
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.fontFamily('headline'),
                cm.fontWeight('bold'),
                cm.textSize('base'),
                cm.whiteSpace('nowrap'),
                cm.position('relative'),
                cm.display('inline-flex'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).opacity(95),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
                'shadow-ambient',
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Create my free account' })}
              <span className={cm.cn('material-symbols-outlined icon-fill')} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('px', 6),
          cm.bgColor('surface-container'),
          cm.sp('py', 12),
          cm.sp('mt', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.mxAuto,
            cm.grid({ gap: 'lg' }),
            cm.maxW('screen-2xl'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(8),
          )}
        >
          <div className={cm.cn(cm.columnSpan(1), cm.when({ from: 'md' }).columnSpan(2))}>
            <div className={cm.sp('mb', 4)}>
              <BrandWordmark as="span" footer />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
                cm.maxW('sm'),
              )}
            >
              {t(
                'landing.footerTagline',
                { tagline: APP_TAGLINE },
                {
                  defaultValue:
                    '{{tagline}} — discover, snag, and save on the best experiences and products around you.',
                },
              )}
            </p>
          </div>
          <div>
            <h3
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.footerExplore', {}, { defaultValue: 'Explore' })}
            </h3>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              <li>
                <SafeLink to="/deals" className={footerLinkClass}>
                  {t('nav.deals', {}, { defaultValue: 'Browse Deals' })}
                </SafeLink>
              </li>
              <li>
                <SafeLink to="/merchants" className={footerLinkClass}>
                  {t('nav.merchants', {}, { defaultValue: 'Top Merchants' })}
                </SafeLink>
              </li>
              <li>
                <SafeLink to="/near-me" className={footerLinkClass}>
                  {t('nav.nearMe', {}, { defaultValue: 'Near Me' })}
                </SafeLink>
              </li>
            </ul>
          </div>
          <div>
            <h3
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.footerCompany', {}, { defaultValue: 'Company' })}
            </h3>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              <li>
                <Link to="/about" className={footerLinkClass}>
                  {t('nav.about', {}, { defaultValue: 'About' })}
                </Link>
              </li>
              <li>
                <Link to="/pricing" className={footerLinkClass}>
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </Link>
              </li>
              <li className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(4))}>
                <LegalModalLinks
                  linkClassName={footerLinkClass}
                  appName={APP_NAME}
                  loadContent={loadContent}
                  privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                  termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
                />
              </li>
            </ul>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.mxAuto,
            cm.sp('mt', 12),
            cm.sp('pt', 8),
            cm.textSize('sm'),
            cm.maxW('screen-2xl'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.textColor('on-surface-variant'),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.copyrightBuiltWithMolecule',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}. All rights reserved. Built with Molecule.dev.' },
            )}
          </p>
        </div>
      </footer>
    </div>
  )
}
