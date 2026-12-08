import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import type { TroveProduct } from '../components/TroveProductCard.js'
import { TroveProductCard } from '../components/TroveProductCard.js'

const FEATURED: TroveProduct[] = [
  {
    id: 'p_aurora_ui',
    slug: 'aurora-ui-kit',
    name: 'Aurora UI Kit — Figma + Code',
    description: '120+ components, dark/light themes, Figma plus React/TS code.',
    priceCents: 6900,
    originalPriceCents: 9900,
    pricingModel: 'paid',
    fileType: 'FIGMA + ZIP',
    coverImage: 'https://picsum.photos/seed/aurora-ui-kit/800/500',
    totalSales: 1284,
    badge: 'bestseller',
  },
  {
    id: 'p_lumen_icons',
    slug: 'lumen-icon-set',
    name: 'Lumen Icon Set — 540 Icons',
    description: 'Optical-corrected outline icons. SVG + PNG.',
    priceCents: 3200,
    pricingModel: 'paid',
    fileType: 'SVG ZIP',
    coverImage: 'https://picsum.photos/seed/lumen-icons/800/500',
    totalSales: 642,
    badge: 'new',
  },
  {
    id: 'p_focus_handbook',
    slug: 'focus-handbook',
    name: 'The Focus Handbook',
    description: '180-page guide for makers who ship. PDF + EPUB.',
    priceCents: 1900,
    pricingModel: 'paid',
    fileType: 'PDF + EPUB',
    coverImage: 'https://picsum.photos/seed/focus-handbook/800/500',
    totalSales: 2341,
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }), cm.minH('screen'))}>
      <Header />
      <main>
        {/* Hero — flat warm surface with a soft radial glow top-right. */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('py', 20),
            cm.when({ from: 'md' }).sp('py', 32),
          )}
        >
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.zIndex(0))}
            style={{
              background:
                'radial-gradient(circle at top right, color-mix(in srgb, var(--color-primary) 6%, transparent), transparent 40%)',
            }}
          />
          <div
            className={cm.cn(
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.zIndex(10),
              cm.maxW({ px: 1200 }),
            )}
          >
            <div
              className={cm.cn(
                cm.grid({ gap: 'xl' }),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.stack(8))}>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.sp('mb', 4),
                    cm.display('inline-block'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary-dark'),
                  )}
                >
                  {t(
                    'landing.eyebrow',
                    { appName: APP_NAME },
                    { defaultValue: '{{appName}} — for indie creators' },
                  )}
                </span>
                <h1
                  className={cm.cn(
                    cm.fontWeight('extrabold'),
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('7xl'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.headlinePart1', {}, { defaultValue: 'Your creations,' })}{' '}
                  <span
                    className={cm.cn(
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('accent'),
                      cm.bgClip('text'),
                      cm.textColor('transparent'),
                    )}
                  >
                    {t('landing.headlinePart2', {}, { defaultValue: 'delivered instantly' })}
                  </span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.sp('mb', 8),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.maxW('lg'),
                  )}
                >
                  {t(
                    'landing.subtitle',
                    {},
                    {
                      defaultValue:
                        'A fast, branded storefront for digital products. License keys, instant downloads, and clear revenue dashboards — without the marketplace fees.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ gap: 'md' }),
                    cm.flexDirection('col'),
                    cm.when({ from: 'sm' }).flexDirection('row'),
                    cm.flexWrap('wrap'),
                  )}
                >
                  {isAuthenticated ? (
                    <Link
                      to="/dashboard"
                      data-mol-id="landing-cta-dashboard"
                      className={cm.cn(
                        cm.sp('px', 8),
                        cm.sp('py', 4),
                        cm.fontWeight('bold'),
                        cm.textSize('lg'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.gap(2),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.cornerRadius('xl'),
                        cm.shadow('lg'),
                        cm.shadowColor('primary', 20),
                        cm.when({ on: 'hover' }).bgColor('primary-hover'),
                        cm.transition('colors'),
                      )}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                        dashboard
                      </span>
                      {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
                    </Link>
                  ) : (
                    <Link
                      to="/signup"
                      data-mol-id="landing-cta-signup"
                      className={cm.cn(
                        cm.sp('px', 8),
                        cm.sp('py', 4),
                        cm.fontWeight('bold'),
                        cm.textSize('lg'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.gap(2),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.cornerRadius('xl'),
                        cm.shadow('lg'),
                        cm.shadowColor('primary', 20),
                        cm.when({ on: 'hover' }).bgColor('primary-hover'),
                        cm.transition('colors'),
                      )}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                        rocket_launch
                      </span>
                      {t('landing.ctaPrimary', {}, { defaultValue: 'Start selling free' })}
                    </Link>
                  )}
                  <Link
                    to="/shop"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(2),
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.shadow('sm'),
                      cm.when({ on: 'hover' }).borderColor('primary'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.ctaSecondary', {}, { defaultValue: 'Browse the storefront' })}
                    <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                      arrow_forward
                    </span>
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ gap: 'lg' }),
                    cm.sp('mt', 10),
                    cm.flexWrap('wrap'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {[
                    {
                      icon: 'verified',
                      label: t('landing.trust.fees', {}, { defaultValue: '0% transaction fees' }),
                    },
                    {
                      icon: 'bolt',
                      label: t('landing.trust.delivery', {}, { defaultValue: 'Instant delivery' }),
                    },
                    {
                      icon: 'lock',
                      label: t(
                        'landing.trust.licenses',
                        {},
                        { defaultValue: 'License keys included' },
                      ),
                    },
                  ].map((item) => (
                    <span
                      key={item.icon}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        style={{ fontSize: 18 }}
                      >
                        {item.icon}
                      </span>
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>
              {/* Floating product card — tilted white card over a blurred
                  brand-gradient halo (the "delivered product" moment). */}
              <div className={cm.cn(cm.position('relative'), cm.when({ from: 'lg' }).sp('ml', 12))}>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.gradientDirection('tr'),
                    cm.gradientFrom('primary', 10),
                    cm.gradientTo('accent', 10),
                    cm.cornerRadius('3xl'),
                    cm.blur('lg'),
                    cm.rotate(3),
                    cm.scale(105),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.bgColor('surface'),
                    cm.cornerRadius('3xl'),
                    cm.shadow('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('border-light'),
                    cm.maxW('md'),
                    cm.sp('mx', 'auto'),
                    cm.rotate(-2),
                    cm.when({ on: 'hover' }).rotate(0),
                    cm.transition('transform'),
                    cm.duration(500),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'start', justify: 'between' }),
                      cm.sp('mb', 6),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(12),
                        cm.h(12),
                        cm.cornerRadius('xl'),
                        cm.bgColor('bg-secondary'),
                        cm.borderWidth(),
                        cm.borderColor('primary-light'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        style={{ fontSize: 24 }}
                      >
                        folder_zip
                      </span>
                    </div>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.roundedFull,
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.bgColor('success-light'),
                        cm.textColor('success'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('success'),
                        )}
                      />
                      {t('landing.preview.downloadReady', {}, { defaultValue: 'Download ready' })}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.preview.productName', {}, { defaultValue: 'SaaS UI Kit Pro' })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.sp('mb', 6),
                      cm.textColor('on-surface-variant'),
                      cm.lineClamp(2),
                    )}
                  >
                    {t(
                      'landing.preview.productDesc',
                      {},
                      {
                        defaultValue:
                          'Complete design system and component library for your next indie hacker project.',
                      },
                    )}
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.sp('mb', 6),
                      cm.cornerRadius('lg'),
                      cm.bgColor('bg-secondary'),
                      cm.borderWidth(),
                      cm.borderColor('border-light'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.sp('mb', 1),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('landing.preview.licenseLabel', {}, { defaultValue: 'License Key' })}
                    </div>
                    <div
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('accent'),
                        cm.letterSpacing('wider'),
                      )}
                      style={{ fontFamily: 'var(--font-family-mono)' }}
                    >
                      {t(
                        'landing.preview.licenseValue',
                        {},
                        { defaultValue: 'TRV-A1B2-CDEF-GHIJ' },
                      )}
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('mt', 8),
                      cm.sp('pt', 4),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('border-light'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                      style={{
                        fontFamily: 'var(--font-family-mono)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {t('landing.preview.price', {}, { defaultValue: '$29' })}
                    </span>
                    <Link
                      to="/shop"
                      data-mol-id="landing-preview-buy"
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 3),
                        cm.fontWeight('bold'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.cornerRadius('xl'),
                        cm.when({ on: 'hover' }).bgColor('primary-hover'),
                        cm.transition('colors'),
                        cm.shadow('sm'),
                      )}
                    >
                      {t('landing.preview.buyNow', {}, { defaultValue: 'Buy now' })}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stat strip — warm brand band, mono figures. */}
        <section
          className={cm.cn(cm.borderWidth(undefined, 'y'), cm.sp('py', 12))}
          style={{
            backgroundColor: 'var(--color-primary-container)',
            borderColor: 'var(--color-primary-light)',
          }}
        >
          <div className={cm.cn(cm.mxAuto, cm.sp('px', 6), cm.maxW({ px: 1200 }))}>
            <div
              className={cm.cn(
                cm.grid({ gap: 8 }),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
              )}
            >
              {[
                {
                  value: t('landing.stats.paid', {}, { defaultValue: '$24M' }),
                  label: t('landing.stats.paidLabel', {}, { defaultValue: 'Paid to creators' }),
                  tone: cm.textColor('primary'),
                },
                {
                  value: t('landing.stats.sold', {}, { defaultValue: '180k+' }),
                  label: t('landing.stats.soldLabel', {}, { defaultValue: 'Products sold' }),
                  tone: cm.textColor('on-surface'),
                },
                {
                  value: t('landing.stats.countries', {}, { defaultValue: '97' }),
                  label: t('landing.stats.countriesLabel', {}, { defaultValue: 'Countries' }),
                  tone: cm.textColor('on-surface'),
                },
                {
                  value: t('landing.stats.fee', {}, { defaultValue: '0%' }),
                  label: t('landing.stats.feeLabel', {}, { defaultValue: 'Platform fee' }),
                  tone: cm.textColor('accent'),
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.alignItems('center'),
                    cm.when({ from: 'md' }).alignItems('start'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      stat.tone,
                    )}
                    style={{
                      fontFamily: 'var(--font-family-mono)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {stat.value}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                    )}
                  >
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works — numbered watermark cards on the page surface. */}
        <section className={cm.cn(cm.sp('py', 24), cm.sp('px', 6))}>
          <div className={cm.cn(cm.mxAuto, cm.maxW({ px: 1200 }))}>
            <div className={cm.cn(cm.textAlign('center'), cm.sp('mb', 16))}>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.how.title', {}, { defaultValue: 'From file to revenue in minutes' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('2xl'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'landing.how.subtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Skip the complex setups. {{appName}} gives you a beautiful checkout page instantly.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 8 }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {[
                {
                  icon: 'cloud_upload',
                  title: t('landing.how.step1Title', {}, { defaultValue: 'Upload your file' }),
                  body: t(
                    'landing.how.step1Body',
                    {},
                    {
                      defaultValue:
                        'Drag and drop your digital product. We handle the secure hosting and delivery automatically.',
                    },
                  ),
                },
                {
                  icon: 'sell',
                  title: t('landing.how.step2Title', {}, { defaultValue: 'Set your price' }),
                  body: t(
                    'landing.how.step2Body',
                    {},
                    {
                      defaultValue:
                        'Choose one-time payment or subscription. Offer discounts or let customers pay what they want.',
                    },
                  ),
                },
                {
                  icon: 'payments',
                  title: t('landing.how.step3Title', {}, { defaultValue: 'Get paid directly' }),
                  body: t(
                    'landing.how.step3Body',
                    {},
                    {
                      defaultValue:
                        'Connect your Stripe or PayPal account. Money goes straight to you, no waiting periods.',
                    },
                  ),
                },
              ].map((step, idx) => (
                <div
                  key={step.icon}
                  className={cm.cn(
                    cm.sp('p', 8),
                    'group',
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('primary-light'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.transition('shadow'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('right', 0),
                      cm.opacity(10),
                      cm.when({ group: 'hover' }).opacity(20),
                      cm.transition('opacity'),
                      cm.textColor('primary'),
                      cm.fontWeight('extrabold'),
                    )}
                    style={{
                      fontFamily: 'var(--font-family-mono)',
                      fontSize: '6rem',
                      lineHeight: 1,
                      padding: '1rem',
                    }}
                    aria-hidden="true"
                  >
                    {idx + 1}
                  </span>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 6),
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.w(14),
                      cm.h(14),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                      style={{ fontSize: 24 }}
                    >
                      {step.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 3),
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {step.title}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Featured products — live commerce slice from the storefront. */}
        <section
          className={cm.cn(cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 24), cm.maxW({ px: 1200 }))}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'end', justify: 'between' }),
              cm.sp('mb', 8),
              cm.flexWrap('wrap'),
              cm.gap(4),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-dark'),
                )}
              >
                {t('landing.featured.eyebrow', {}, { defaultValue: 'Featured this week' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.featured.title',
                  {},
                  { defaultValue: 'Indie products our buyers love' },
                )}
              </h2>
            </div>
            <Link
              to="/shop"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.textColor('primary-dark'),
                cm.when({ on: 'hover' }).textColor('primary-hover'),
              )}
            >
              {t('landing.featured.viewAll', {}, { defaultValue: 'See the full storefront' })}
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                arrow_forward
              </span>
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {FEATURED.map((product) => (
              <TroveProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default Landing
