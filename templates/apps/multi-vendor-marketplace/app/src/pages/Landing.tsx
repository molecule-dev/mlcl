import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { type VendryProduct, VendryProductCard } from '../components/VendryProductCard.js'
import { type VendryVendor, VendryVendorCard } from '../components/VendryVendorCard.js'
import {
  type ApiProduct,
  type ApiVendor,
  productFromApi,
  vendorFromApi,
} from '../utils/marketplaceApi.js'

const FEATURED_VENDORS: VendryVendor[] = [
  {
    id: 'mira-co',
    slug: 'mira-co-ceramics',
    name: 'Mira & Co. Ceramics',
    tagline: 'Hand-thrown stoneware from Lisbon',
    rating: 4.9,
    product_count: 87,
    total_sales: 1240,
    verified: true,
    featured: true,
    location: 'Lisbon, PT',
  },
  {
    id: 'oak-saint',
    slug: 'oak-and-saint',
    name: 'Oak & Saint',
    tagline: 'Slow-grown wooden home goods',
    rating: 4.8,
    product_count: 42,
    total_sales: 880,
    verified: true,
    featured: false,
    location: 'Asheville, NC',
  },
  {
    id: 'noor-textiles',
    slug: 'noor-textiles',
    name: 'Noor Textiles',
    tagline: 'Block-printed linen + organic cotton',
    rating: 5,
    product_count: 124,
    total_sales: 3450,
    verified: true,
    featured: true,
    location: 'Jaipur, IN',
  },
]

const TRENDING_PRODUCTS: VendryProduct[] = [
  {
    id: 'p-stoneware-mug',
    name: 'Sienna Stoneware Mug — set of 2',
    price_cents: 4800,
    rating: 4.9,
    review_count: 240,
    vendor_name: 'Mira & Co. Ceramics',
    vendor_slug: 'mira-co-ceramics',
    vendor_verified: true,
  },
  {
    id: 'p-walnut-board',
    name: 'Walnut Heirloom Cutting Board',
    price_cents: 9200,
    original_price_cents: 11200,
    rating: 4.8,
    review_count: 162,
    on_sale: true,
    badge: 'Sale',
    vendor_name: 'Oak & Saint',
    vendor_slug: 'oak-and-saint',
    vendor_verified: true,
  },
  {
    id: 'p-block-print-throw',
    name: 'Block-Print Cotton Throw',
    price_cents: 14000,
    rating: 5,
    review_count: 612,
    vendor_name: 'Noor Textiles',
    vendor_slug: 'noor-textiles',
    vendor_verified: true,
    badge: 'Trending',
  },
  {
    id: 'p-amber-pendant',
    name: 'Amber Glass Pendant',
    price_cents: 7800,
    rating: 4.7,
    review_count: 98,
    vendor_name: 'Mira & Co. Ceramics',
    vendor_slug: 'mira-co-ceramics',
    vendor_verified: true,
  },
]

/** Hero collage tiles — staggered, slightly rotated product shots per the Stitch design. */
const HERO_TILES = [
  {
    seed: 'vendry-hero-pottery',
    chip: FEATURED_VENDORS[0].name,
    get className() {
      return getClassMap().cn(
        getClassMap().position('absolute'),
        getClassMap().offset('top', 0),
        getClassMap().offset('right', 10),
        getClassMap().w({ px: 240 }),
        getClassMap().h({ px: 320 }),
        getClassMap().rotate(2),
        getClassMap().zIndex(20),
        getClassMap().when({ on: 'hover' }).rotate(0),
        getClassMap().transition('transform'),
        getClassMap().duration(500),
      )
    },
  },
  {
    seed: 'vendry-hero-leather',
    chip: FEATURED_VENDORS[1].name,
    get className() {
      return getClassMap().cn(
        getClassMap().position('absolute'),
        getClassMap().offset('top', { px: 120 }),
        getClassMap().offset('left', 0),
        getClassMap().w({ px: 220 }),
        getClassMap().h({ px: 280 }),
        getClassMap().rotate(-3),
        getClassMap().zIndex(10),
        getClassMap().when({ on: 'hover' }).rotate(0),
        getClassMap().transition('transform'),
        getClassMap().duration(500),
      )
    },
  },
  {
    seed: 'vendry-hero-linen',
    chip: FEATURED_VENDORS[2].name,
    get className() {
      return getClassMap().cn(
        getClassMap().position('absolute'),
        getClassMap().offset('bottom', { px: 40 }),
        getClassMap().offset('right', { px: 100 }),
        getClassMap().w({ px: 260 }),
        getClassMap().h({ px: 260 }),
        getClassMap().rotate(3),
        getClassMap().zIndex(30),
        getClassMap().when({ on: 'hover' }).rotate(0),
        getClassMap().transition('transform'),
        getClassMap().duration(500),
      )
    },
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()

  const [vendors, setVendors] = useState<VendryVendor[]>(FEATURED_VENDORS)
  const [products, setProducts] = useState<VendryProduct[]>(TRENDING_PRODUCTS)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http
        .get('/api/storefront/featured-vendors?limit=6')
        .then((res) => {
          const body = (res as { data?: { data?: ApiVendor[] } | ApiVendor[] }).data
          const arr = Array.isArray(body) ? body : (body?.data ?? [])
          return arr.map(vendorFromApi)
        })
        .catch(() => [] as VendryVendor[]),
      http
        .get('/api/storefront/trending?limit=8')
        .then((res) => {
          const body = (res as { data?: { data?: ApiProduct[] } | ApiProduct[] }).data
          const arr = Array.isArray(body) ? body : (body?.data ?? [])
          return arr.map(productFromApi)
        })
        .catch(() => [] as VendryProduct[]),
    ]).then(([nextVendors, nextProducts]) => {
      if (cancelled) return
      if (nextVendors.length) setVendors(nextVendors)
      if (nextProducts.length) setProducts(nextProducts)
    })
    return () => {
      cancelled = true
    }
  }, [http])

  return (
    <div className={cm.cn(cm.minH('screen'), cm.bgColor('background'), cm.textColor('on-surface'))}>
      {/* Top nav (public landing) — cream chrome per the Stitch design */}
      <header
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor({ var: '--color-cream' }, 90),
          cm.backdropBlur('md'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.maxW('full'),
            cm.mxAuto,
            cm.maxW('7xl'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
            <Link
              to="/"
              data-mol-id="landing-logo"
              className={cm.flexShrink(0)}
              aria-label={APP_NAME}
            >
              <BrandWordmark as="span" size="lg" />
            </Link>
            <nav
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              <Link
                to="/catalog"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('landing.nav.shop', {}, { defaultValue: 'Shop' })}
              </Link>
              <Link
                to="/vendor/apply"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t(
                  'landing.nav.sell',
                  { appName: APP_NAME },
                  { defaultValue: 'Sell on {{appName}}' },
                )}
              </Link>
            </nav>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <ThemeToggle />
            {isAuthenticated ? (
              <Link
                to="/catalog"
                data-mol-id="landing-keep-shopping"
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.minH({ px: 40 }),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                {t('landing.nav.keepShopping', {}, { defaultValue: 'Keep shopping' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('px', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.minH({ px: 40 }),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-join"
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.fontWeight('medium'),
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.minH({ px: 40 }),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('primary-dark'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t('landing.nav.signUp', {}, { defaultValue: 'Join' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero — warm cream wash, split copy/collage per the Stitch design */}
      <section
        className={cm.cn(
          cm.overflow('hidden'),
          cm.gradientDirection('b'),
          cm.gradientFrom({ var: '--color-cream-warm' }),
          cm.gradientTo({ var: '--color-surface' }),
          cm.sp('pt', 16),
          cm.sp('pb', 20),
          cm.when({ from: 'md' }).sp('pt', 20),
          cm.when({ from: 'md' }).sp('pb', 24),
        )}
      >
        <div
          className={cm.cn(
            cm.mxAuto,
            cm.maxW('full'),
            cm.sp('mx', 'auto'),
            cm.display('grid'),
            cm.maxW('7xl'),
            cm.gridColumns(1),
            cm.alignItems('center'),
            cm.gap(16),
            cm.sp('px', 6),
            cm.when({ from: 'lg' }).gridColumns(2),
          )}
        >
          <div className={cm.maxW('2xl')}>
            <div
              className={cm.cn(
                cm.sp('mb', 8),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.sp('px', 4),
                cm.sp('py', 1.5),
                cm.shadow('sm'),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-2, 'horizontal'))}>
                {HERO_TILES.map((tile) => (
                  <img
                    key={tile.seed}
                    src={`https://picsum.photos/seed/${tile.seed}-maker/48/48`}
                    alt=""
                    className={cm.cn(
                      cm.h(6),
                      cm.w(6),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface'),
                      cm.objectFit('cover'),
                    )}
                    loading="lazy"
                  />
                ))}
              </div>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('landing.hero.badge', {}, { defaultValue: 'Handmade, small-batch, local' })}
              </span>
            </div>
            <h1
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.sp('mb', 6),
                cm.textSize('5xl'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
              )}
            >
              {t('vendryMarketHero.title', {}, { defaultValue: 'Every maker, one marketplace.' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mb', 10),
                cm.maxW('lg'),
                cm.textSize('lg'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
                cm.when({ from: 'md' }).textSize('xl'),
              )}
            >
              {t(
                'vendryMarketHero.description',
                {},
                {
                  defaultValue:
                    'Discover thousands of independent vendors, hand-curated collections, and storefronts run by the people who pour heart into them. Shop bold, support real makers.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ gap: 'md', wrap: 'wrap' }),
                cm.sp('mb', 10),
                cm.flexDirection('col'),
                cm.alignItems('start'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.when({ from: 'sm' }).alignItems('center'),
              )}
            >
              <Link
                to="/catalog"
                data-mol-id="landing-hero-shop"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.w('full'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.sp('px', 8),
                  cm.sp('py', 3.5),
                  cm.textSize('base'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.when({ from: 'sm' }).w('auto'),
                )}
              >
                {t('vendryMarketHero.primaryCta', {}, { defaultValue: 'Shop the marketplace' })}
              </Link>
              <Link
                to="/vendor/apply"
                data-mol-id="landing-hero-open-shop"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.w('full'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor({ var: '--color-teal' }),
                  cm.bgColor('transparent'),
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.textSize('base'),
                  cm.fontWeight('medium'),
                  cm.textColor({ var: '--color-teal' }),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--color-teal' }, 8),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.when({ from: 'sm' }).w('auto'),
                )}
              >
                {t(
                  'vendryMarketHero.secondaryCta',
                  { appName: APP_NAME },
                  { defaultValue: 'Sell on {{appName}}' },
                )}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--color-teal' }, 12),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor({ var: '--color-teal-dark' }),
                cm.when({ dark: true }).textColor({ var: '--color-teal' }),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden
              >
                verified
              </span>
              {t('landing.hero.trustBadge', {}, { defaultValue: 'Trusted by 4,200 makers' })}
            </div>
          </div>

          {/* Staggered collage — rotated product shots with vendor chips */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.display('hidden'),
              cm.h({ px: 600 }),
              cm.when({ from: 'md' }).display('block'),
            )}
            aria-hidden
          >
            {HERO_TILES.map((tile) => (
              <div
                key={tile.seed}
                className={[
                  tile.className,
                  cm.overflow('hidden'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('xl'),
                ].join(' ')}
              >
                <img
                  src={`https://picsum.photos/seed/${tile.seed}/520/640`}
                  alt=""
                  className={cm.cn(cm.h('full'), cm.w('full'), cm.objectFit('cover'))}
                  loading="lazy"
                />
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', 4),
                    cm.offset('left', 4),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 90),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor({ var: '--color-violet-accent' }),
                    cm.backdropBlur(),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.h(1.5),
                      cm.w(1.5),
                      cm.cornerRadius('full'),
                      cm.bgColor({ var: '--color-violet-accent' }),
                    )}
                  />
                  {tile.chip}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <main
        className={cm.cn(
          cm.maxW('full'),
          cm.mxAuto,
          cm.sp('px', 8),
          cm.sp('py', 10),
          cm.maxW({ px: 1400 }),
        )}
      >
        {/* Featured Vendors */}
        <section className={cm.cn(cm.sp('mt', 4))}>
          <div
            className={cm.cn(
              cm.flex({ justify: 'between', align: 'end', wrap: 'wrap', gap: 'md' }),
              cm.sp('mb', 6),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--color-teal-dark' }),
                  cm.when({ dark: true }).textColor({ var: '--color-teal' }),
                )}
              >
                {t('landing.featured.eyebrow', {}, { defaultValue: 'Spotlight shops' })}
              </p>
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                )}
              >
                {t(
                  'landing.featured.title',
                  {},
                  { defaultValue: 'Vendors making waves this month' },
                )}
              </h2>
            </div>
            <Link
              to="/catalog"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('landing.featured.cta', {}, { defaultValue: 'Browse all vendors' })}
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }} aria-hidden>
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
            {vendors.slice(0, 3).map((vendor) => (
              <VendryVendorCard key={vendor.id} vendor={vendor} />
            ))}
          </div>
        </section>

        {/* Trending Products */}
        <section className={cm.cn(cm.sp('mt', 20))}>
          <div
            className={cm.cn(
              cm.flex({ justify: 'between', align: 'end', wrap: 'wrap', gap: 'md' }),
              cm.sp('mb', 6),
            )}
          >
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
                {t('landing.trending.eyebrow', {}, { defaultValue: 'Trending now' })}
              </p>
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                )}
              >
                {t('landing.trending.title', {}, { defaultValue: 'What shoppers are loving' })}
              </h2>
            </div>
            <Link
              to="/catalog"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('landing.trending.cta', {}, { defaultValue: 'Shop the catalog' })}
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }} aria-hidden>
                arrow_forward
              </span>
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 2, gap: 'md' }),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {products.slice(0, 4).map((product) => (
              <VendryProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>

        {/* Vendor pitch */}
        <section
          className={cm.cn(
            cm.sp('mt', 20),
            cm.sp('p', 10),
            cm.flex({ direction: 'col', gap: 'md', align: 'start' }),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius('3xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.bgColor({ var: '--color-cream-warm' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.when({ from: 'md' }).justifyContent('between'),
          )}
        >
          <div className={cm.cn(cm.maxW('xl'), cm.position('relative'), cm.zIndex(10))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--color-teal-dark' }),
                cm.when({ dark: true }).textColor({ var: '--color-teal' }),
              )}
            >
              {t('landing.sellPitch.eyebrow', {}, { defaultValue: 'For makers' })}
            </p>
            <h3
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.sp('mt', 2),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.when({ from: 'md' }).textSize('4xl'),
              )}
            >
              {t(
                'landing.sellPitch.title',
                {},
                { defaultValue: 'Open a shop. Keep what makes it yours.' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.sellPitch.description',
                {},
                {
                  defaultValue:
                    'A flat 8% commission, payouts every Friday, your storefront, your story. We handle the marketplace; you stay in your craft.',
                },
              )}
            </p>
          </div>
          <Link
            to="/vendor/apply"
            data-mol-id="landing-sell-cta"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 20),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('primary-dark'),
            )}
          >
            <span className="material-symbols-outlined" aria-hidden>
              add_business
            </span>
            {t('landing.sellPitch.cta', {}, { defaultValue: 'Apply to sell' })}
          </Link>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -24),
              cm.offset('top', 0),
              cm.h(72),
              cm.w(72),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--color-teal' }, 10),
              cm.blur('3xl'),
            )}
            aria-hidden
          />
        </section>
      </main>

      {/* Footer — cream, 4-column grid per the Stitch design */}
      <footer
        className={cm.cn(
          cm.sp('mt', 12),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.bgColor({ var: '--color-cream-warm' }),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.display('grid'),
            cm.maxW('7xl'),
            cm.gridColumns(1),
            cm.gap(8),
            cm.sp('px', 8),
            cm.sp('py', 12),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div>
            <div className={cm.cn(cm.sp('mb', 4), cm.display('block'))}>
              <BrandWordmark as="span" size="md" footer />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mb', 6),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.footer.tagline',
                {},
                { defaultValue: 'Every maker, one marketplace. Built for creators.' },
              )}
            </p>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.sp('mb', 4),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.shopHeading', {}, { defaultValue: 'Shop' })}
            </h4>
            <ul className={cm.cn(cm.textSize('sm'), cm.spaceBetween(3, 'vertical'))}>
              <li>
                <Link
                  to="/catalog"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor({ var: '--color-teal' }),
                  )}
                >
                  {t('landing.nav.shop', {}, { defaultValue: 'Shop' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor({ var: '--color-teal' }),
                  )}
                >
                  {t('landing.featured.cta', {}, { defaultValue: 'Browse all vendors' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/catalog"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor({ var: '--color-teal' }),
                  )}
                >
                  {t('landing.trending.cta', {}, { defaultValue: 'Shop the catalog' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.sp('mb', 4),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.sellHeading', {}, { defaultValue: 'Sell' })}
            </h4>
            <ul className={cm.cn(cm.textSize('sm'), cm.spaceBetween(3, 'vertical'))}>
              <li>
                <Link
                  to="/vendor/apply"
                  className={cm.cn(cm.fontWeight('semibold'), cm.textColor('primary'))}
                >
                  {t(
                    'landing.nav.sell',
                    { appName: APP_NAME },
                    { defaultValue: 'Sell on {{appName}}' },
                  )}
                </Link>
              </li>
              <li>
                <Link
                  to="/vendor/apply"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor({ var: '--color-teal' }),
                  )}
                >
                  {t('landing.footer.becomeVendor', {}, { defaultValue: 'Become a vendor' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.sp('mb', 4),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.legalHeading', {}, { defaultValue: 'Legal' })}
            </h4>
            <ul className={cm.cn(cm.textSize('sm'), cm.spaceBetween(3, 'vertical'))}>
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor({ var: '--color-teal' }),
                  )}
                >
                  {t('nav.about', {}, { defaultValue: 'About' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor({ var: '--color-teal' }),
                  )}
                >
                  {t('nav.privacy', {}, { defaultValue: 'Privacy Policy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor({ var: '--color-teal' }),
                  )}
                >
                  {t('nav.terms', {}, { defaultValue: 'Terms of Service' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.maxW('7xl'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.sp('px', 8),
            cm.sp('py', 6),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textAlign('center'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'landing.footer.copyright',
              { year: new Date().getFullYear(), name: APP_NAME },
              { defaultValue: '© {{year}} {{name}} — every maker, one marketplace.' },
            )}
            {' — Built with '}
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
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

export default Landing
