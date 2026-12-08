import { Link, useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { InventoryHeroCard } from '../components/InventoryHeroCard.js'
import { InventoryKpiCard } from '../components/InventoryKpiCard.js'

const SAMPLE_TREND = [820, 860, 905, 880, 940, 990, 1020, 1080, 1110, 1095, 1140, 1180]

const TRUSTED = [
  { icon: 'local_shipping', label: 'FreightOS' },
  { icon: 'conveyor_belt', label: 'LogisSync' },
  { icon: 'warehouse', label: 'StoreLine' },
  { icon: 'inventory', label: 'PackerCo' },
  { icon: 'forklift', label: 'MoveIt' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const navigate = useNavigate()

  type Feature = {
    icon: string
    titleKey: string
    titleDefault: string
    bodyKey: string
    bodyDefault: string
  }

  const features: Feature[] = [
    {
      icon: 'inventory_2',
      titleKey: 'landing.features.skuTitle',
      titleDefault: 'SKU truth across every site',
      bodyKey: 'landing.features.skuBody',
      bodyDefault:
        'A single ledger from receiving to shipment. Bin-level accuracy, audit-ready movement history, and zero double counting.',
    },
    {
      icon: 'qr_code_scanner',
      titleKey: 'landing.features.scanTitle',
      titleDefault: 'Scan-first floor flow',
      bodyKey: 'landing.features.scanBody',
      bodyDefault:
        'Stock transfers, cycle counts, and putaway driven by handheld scanners with offline-tolerant sync.',
    },
    {
      icon: 'monitoring',
      titleKey: 'landing.features.forecastTitle',
      titleDefault: 'Forecasts that earn their keep',
      bodyKey: 'landing.features.forecastBody',
      bodyDefault:
        'Reorder points adapt to seasonality and lead time. Buyers see what to order, not what shipped last month.',
    },
  ]

  type Proof = { metric: string; labelKey: string; labelDefault: string }
  const proof: Proof[] = [
    { metric: '128', labelKey: 'landing.proof.warehouses', labelDefault: 'Warehouses live' },
    { metric: '42M', labelKey: 'landing.proof.movements', labelDefault: 'Movements / month' },
    { metric: '99.7%', labelKey: 'landing.proof.accuracy', labelDefault: 'Cycle-count accuracy' },
    { metric: '< 4s', labelKey: 'landing.proof.scan', labelDefault: 'Median scan latency' },
  ]

  return (
    <div className={cm.cn(cm.bgColor('background'), cm.minH('screen'), cm.textColor('on-surface'))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
        )}
      >
        <BrandWordmark />
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#proof"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            {t('landing.nav.proof', { appName: APP_NAME }, { defaultValue: 'Why {{appName}}' })}
          </a>
          <a
            href="#preview"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            {t('landing.nav.preview', {}, { defaultValue: 'Inside the console' })}
          </a>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('sm'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                data-icon="arrow_forward"
              >
                arrow_forward
              </span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  data-icon="arrow_forward"
                >
                  arrow_forward
                </span>
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero — dark navy operations band with a radial cyan glow
          (design: bg-navy + radial primary/20 at top right). */}
      <section
        className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}
        id="preview"
        style={{ backgroundColor: 'var(--color-sidebar)' }}
      >
        <div
          aria-hidden="true"
          className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(70))}
          style={{
            background:
              'radial-gradient(ellipse at top right, var(--color-sidebar-active) 0%, transparent 55%)',
          }}
        />
        <div
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pt', 20),
            cm.sp('pb', 16),
            cm.position('relative'),
            cm.sp('mx', 'auto'),
            cm.maxW({ px: 1280 }),
            cm.when({ from: 'md' }).sp('pt', 28),
            cm.when({ from: 'md' }).sp('pb', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.alignItems('center'),
              cm.gap(12),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.when({ from: 'lg' }).gap(20),
            )}
          >
            <div className={cm.stack(6)}>
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 10),
                  cm.bgColor('white', 5),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.backdropBlur('sm'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.w(2), cm.h(2), cm.roundedFull, cm.bgColor('secondary'))}
                />
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('white', 70),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'Inventory · Operations · Truth' })}
                </span>
              </span>
              <h1
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('6xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.textColor('white'),
                )}
              >
                {APP_TAGLINE}.
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('white', 60),
                  cm.maxW('xl'),
                )}
              >
                {t(
                  'landing.lede',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} brings every SKU, every warehouse, and every movement into one console — designed for ops leads who count what counts and refuse to lose a unit between systems.',
                  },
                )}
              </p>
              {/* Email-capture form — the design's hero lead-in. Submitting
                  routes into the real signup flow. */}
              <form
                className={cm.cn(
                  cm.flex({ gap: 'sm' }),
                  cm.maxW('md'),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                )}
                onSubmit={(e) => {
                  e.preventDefault()
                  navigate('/signup')
                }}
              >
                <input
                  type="email"
                  required
                  data-testid="landing-email-input"
                  placeholder={t(
                    'landing.emailPlaceholder',
                    {},
                    { defaultValue: 'Enter work email' },
                  )}
                  aria-label={t(
                    'landing.emailPlaceholder',
                    {},
                    { defaultValue: 'Enter work email' },
                  )}
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    cm.borderColor('white', undefined, 10),
                    cm.bgColor('white', 5),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textColor('white'),
                    cm.when({ part: 'placeholder' }).textColor('white', 40),
                    cm.transition('shadow'),
                    cm.when({ on: 'focus' }).borderColor('transparent'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                />
                <button
                  type="submit"
                  data-mol-id="landing-hero-start-trial"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.whiteSpace('nowrap'),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t('landing.cta.primary', {}, { defaultValue: 'Start a free trial' })}
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                    data-icon="arrow_forward"
                  >
                    arrow_forward
                  </span>
                </button>
              </form>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('white', 50))}>
                {t(
                  'landing.trialNote',
                  {},
                  { defaultValue: '14-day free trial. No credit card required.' },
                )}
              </p>
            </div>

            <div className={cm.cn(cm.position('relative'), cm.stack(4))}>
              {/* Browser-chrome frame — the design presents the product shot
                  in a dark mac-style window. */}
              <div
                className={cm.cn(
                  cm.overflow('hidden'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 10),
                  cm.bgColor('white', 5),
                  cm.shadow('2xl'),
                  cm.backdropBlur('xl'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.h(8),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('white', undefined, 10),
                    cm.bgColor('white', 5),
                    cm.sp('px', 4),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(cm.w(3), cm.h(3), cm.roundedFull, cm.bgColor('error', 80))}
                  />
                  <span
                    className={cm.cn(cm.w(3), cm.h(3), cm.roundedFull, cm.bgColor('warning', 80))}
                  />
                  <span
                    className={cm.cn(cm.w(3), cm.h(3), cm.roundedFull, cm.bgColor('success', 80))}
                  />
                </div>
                <div className={cm.cn(cm.sp('p', 4))}>
                  <InventoryHeroCard
                    totalUnits={42318}
                    uniqueSkus={1284}
                    changePercent={3.2}
                    trend={SAMPLE_TREND}
                    periodLabel={t(
                      'landing.heroCard.period',
                      {},
                      { defaultValue: 'Last 12 weeks' },
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.display('grid'),
                      cm.gridColumns(2),
                      cm.gap(3),
                    )}
                  >
                    <InventoryKpiCard
                      label={t('landing.kpis.lowStock', {}, { defaultValue: 'Low-stock SKUs' })}
                      value="18"
                      tone="warning"
                      icon="warning"
                      hint={t(
                        'landing.kpis.lowStockHint',
                        {},
                        { defaultValue: 'Below reorder point' },
                      )}
                    />
                    <InventoryKpiCard
                      label={t('landing.kpis.incoming', {}, { defaultValue: 'Inbound today' })}
                      value="3,240"
                      tone="info"
                      icon="local_shipping"
                      hint={t(
                        'landing.kpis.incomingHint',
                        {},
                        { defaultValue: '4 trucks · 2 PO numbers' },
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust bar — grayscale wordmark strip under the hero. */}
      <section
        className={cm.cn(
          cm.sp('py', 10),
          cm.sp('px', 6),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.bgColor('surface'),
        )}
      >
        <p
          className={cm.cn(
            cm.sp('mb', 6),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textAlign('center'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('landing.trustedBy', {}, { defaultValue: 'Trusted by operations teams at' })}
        </p>
        <div
          className={cm.cn(
            cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'xl' }),
            cm.opacity(60),
            cm.grayscale(),
          )}
        >
          {TRUSTED.map((brand) => (
            <span
              key={brand.label}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}
                data-icon={brand.icon}
                aria-hidden="true"
              >
                {brand.icon}
              </span>
              {brand.label}
            </span>
          ))}
        </div>
      </section>

      <section
        id="features"
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 16),
          cm.sp('mx', 'auto'),
          cm.maxW({ px: 1280 }),
        )}
      >
        <div
          className={cm.cn(
            cm.stack(3),
            cm.sp('mb', 10),
            cm.textAlign('center'),
            cm.maxW('2xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('primary'),
            )}
          >
            {t('landing.features.eyebrow', {}, { defaultValue: 'Built for operators' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.features.title', {}, { defaultValue: 'Three rails of inventory truth.' })}
          </h2>
          <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
            {t(
              'landing.features.body',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Operations runs on the boring stuff: counts, movements, alerts. {{appName}} makes the boring stuff fast, observable, and impossible to fake.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(cm.display('grid'), cm.when({ from: 'md' }).gridColumns(3), cm.gap(6))}
        >
          {features.map((feature) => (
            <article
              key={feature.titleKey}
              className={cm.cn(
                cm.stack(3),
                cm.sp('p', 6),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 60),
                cm.bgColor('surface-container-lowest'),
                cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('all'),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(12),
                  cm.w(12),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
                  data-icon={feature.icon}
                >
                  {feature.icon}
                </span>
              </span>
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(feature.titleKey, {}, { defaultValue: feature.titleDefault })}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(feature.bodyKey, {}, { defaultValue: feature.bodyDefault })}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Metrics band — navy with emerald tabular numbers (design). */}
      <section
        id="proof"
        className={cm.cn(
          cm.borderWidth(undefined, 'y'),
          cm.borderColor('white', undefined, 10),
          cm.sp('py', 16),
          cm.sp('px', 6),
        )}
        style={{ backgroundColor: 'var(--color-sidebar)' }}
      >
        <div className={cm.cn(cm.sp('mx', 'auto'), cm.maxW({ px: 1280 }))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              cm.sp('mb', 8),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.textColor('white', 60),
              )}
            >
              {t(
                'landing.proof.eyebrow',
                { appName: APP_NAME },
                { defaultValue: 'Across the {{appName}} network' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.textAlign('center'),
                cm.letterSpacing('tight'),
                cm.textColor('white'),
              )}
            >
              {t(
                'landing.proof.title',
                {},
                { defaultValue: 'Numbers operators trust because they ship every day.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(8),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.when({ from: 'md' }).divider('x'),
              cm.when({ from: 'md' }).dividerColor('white', 10),
            )}
          >
            {proof.map((item) => (
              <div
                key={item.labelKey}
                className={cm.cn(cm.stack(1), cm.sp('p', 4), cm.textAlign('center'))}
              >
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('secondary'),
                    cm.tabularNumbers,
                    cm.when({ from: 'md' }).textSize('5xl'),
                  )}
                >
                  {item.metric}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.18 }),
                    cm.textColor('white', 60),
                  )}
                >
                  {t(item.labelKey, {}, { defaultValue: item.labelDefault })}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={cm.cn(cm.sp('px', 6), cm.sp('pb', 20))}>
        <div
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.maxW({ px: 1080 }),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            cm.textAlign('center'),
            cm.sp('p', 10),
            cm.stack(4),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.cta.title', {}, { defaultValue: 'Bring inventory under one roof.' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            {t(
              'landing.cta.body',
              {},
              {
                defaultValue:
                  'Plug in your warehouses, import SKUs, and have your team running scan-driven cycle counts within a day.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
              cm.flexWrap('wrap'),
            )}
          >
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 6),
                cm.h(12),
                cm.fontWeight('bold'),
                cm.cornerRadius('md'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('sm'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('common.startFree', {}, { defaultValue: 'Start free' })}
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                data-icon="arrow_forward"
              >
                arrow_forward
              </span>
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 6),
                cm.h(12),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('background-secondary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </div>
        </div>
      </section>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('px', 6),
          cm.sp('py', 6),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <p>
          {t(
            'landing.footer.copy',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}} · Inventory under control.' },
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
        <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
          <Link to="/pricing" className={cm.cn(cm.when({ on: 'hover' }).textColor('on-surface'))}>
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <Link to="/about" className={cm.cn(cm.when({ on: 'hover' }).textColor('on-surface'))}>
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
          <Link to="/login" className={cm.cn(cm.when({ on: 'hover' }).textColor('on-surface'))}>
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
          <Link to="/signup" className={cm.cn(cm.when({ on: 'hover' }).textColor('on-surface'))}>
            {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
          </Link>
        </div>
      </footer>
    </div>
  )
}

export default Landing
