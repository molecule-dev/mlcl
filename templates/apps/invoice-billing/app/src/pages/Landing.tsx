import { Link, useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { ActivityFeed, type ActivityItem } from '../components/ActivityFeed.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'
import { ThemeToggle } from '../components/ThemeToggle.js'
import { useIsMobile } from '../components/useIsMobile.js'

const SAMPLE_ACTIVITY: ActivityItem[] = [
  {
    id: 'sample-1',
    kind: 'paid',
    invoice_number: 'INV-1042',
    client_name: 'Aperture Studio',
    message: 'Aperture Studio paid your invoice',
    amount_cents: 480000,
    occurred_at: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
  },
  {
    id: 'sample-2',
    kind: 'viewed',
    invoice_number: 'INV-1041',
    client_name: 'Northwind Coffee Co',
    message: 'Northwind Coffee Co opened your invoice',
    occurred_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'sample-3',
    kind: 'sent',
    invoice_number: 'INV-1040',
    client_name: 'Vega Print Group',
    message: 'Invoice sent to Vega Print Group',
    amount_cents: 215000,
    occurred_at: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
  },
]

const STATS = [
  { key: 'processed', metric: '$2.4B+', label: 'Processed annually', tone: 'accent' },
  { key: 'businesses', metric: '40k+', label: 'Businesses worldwide', tone: 'primary' },
  { key: 'paymentTime', metric: '3 days', label: 'Average payment time', tone: 'surface' },
] as const

const FEATURES = [
  {
    icon: 'edit_note',
    title: 'Polished invoices',
    body: 'A/B-tested layouts, your brand colors, and a one-tap "Pay" button.',
  },
  {
    icon: 'autorenew',
    title: 'Recurring billing',
    body: 'Schedule monthly retainers and watch them auto-collect via Stripe.',
  },
  {
    icon: 'analytics',
    title: 'Tax-ready reports',
    body: 'Revenue, aging, and tax summaries exportable to CSV or QBO.',
  },
  {
    icon: 'group',
    title: 'Client workspace',
    body: 'Outstanding balances, payment history, contact details — at a glance.',
  },
]

/** The design renders the headline's final word in brand coral
 *  ("Get paid <span class=text-primary>faster.</span>"). Splitting the
 *  translated string keeps the i18n contract intact; the newline in the
 *  key still breaks the line via whitespace-pre-line on the h1. */
function HeroTitle({ text }: { text: string }) {
  const idx = text.lastIndexOf(' ')
  if (idx <= 0) return <>{text}</>
  const head = text.slice(0, idx)
  const tail = text.slice(idx + 1)
  return (
    <>
      {head} <span style={{ color: 'var(--color-accent)' }}>{tail}</span>
    </>
  )
}

export function Landing() {
  const isMobile = useIsMobile()
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      data-mol-id="page-landing"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top nav — flat translucent surface, near-black wordmark, coral CTA. */}
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', isMobile ? 5 : 10),
          cm.sp('py', 5),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
        )}
      >
        <BrandWordmark />
        <nav className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          {isMobile ? null : (
            <>
              <a
                href="#features"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface', 70),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary-dark'),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface', 70),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary-dark'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <ThemeToggle />
            </>
          )}
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('xl'),
                cm.textColor('on-primary'),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
                cm.when({ on: 'hover' }).opacity(90),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-accent-dark) 0%, var(--color-accent) 100%)',
              }}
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
                  cm.textColor('on-surface', 70),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary-dark'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-nav-start-free"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-primary'),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-accent-dark) 0%, var(--color-accent) 100%)',
                }}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <main
        className={cm.cn(
          cm.w('full'),
          cm.sp('mx', 'auto'),
          cm.maxW('7xl'),
          cm.sp('px', isMobile ? 5 : 8),
        )}
      >
        {/* Hero — 2-col: headline left, invoice mockup right. */}
        <section
          className={cm.cn(
            cm.grid({ gap: 'xl' }),
            cm.alignItems('center'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.sp('pt', isMobile ? 8 : 12),
            cm.sp('pb', 20),
          )}
        >
          <div className={cm.cn(cm.maxW('2xl'))}>
            <h1
              className={cm.cn(
                cm.whiteSpace('pre-line'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing({ em: -0.02 }),
                cm.lineHeight({ ratio: 1.1 }),
                cm.textColor('on-surface'),
              )}
            >
              <HeroTitle
                text={t(
                  'landing.hero.title',
                  {},
                  { defaultValue: 'Send invoices.\nGet paid faster.' },
                )}
              />
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.sp('mt', 6),
                cm.sp('mb', 10),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
                cm.maxW('lg'),
              )}
            >
              {t(
                'landing.hero.subtitle',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} pairs polished invoices with built-in payments, recurring billing, and tax-ready reports. Bookkeeping-free.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('mb', 12),
                cm.flexWrap('wrap'),
              )}
            >
              <button
                type="button"
                data-mol-id="landing-hero-start-trial"
                onClick={() => navigate('/signup')}
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-primary'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-accent-dark) 0%, var(--color-accent) 100%)',
                }}
              >
                {t('landing.hero.cta', {}, { defaultValue: 'Send your first invoice' })}
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                )}
              >
                {t('landing.hero.secondary', {}, { defaultValue: 'See a sample invoice' })}
              </button>
            </div>
            {/* Trusted-by strip — the design renders gray placeholder blocks.
                No opacity on the text: #1a1a2e at 60% over the #f0f9f9 page
                bg = 4.41:1 (axe serious). Full-opacity text is 15.9:1; the
                placeholder blocks keep the gray, washed look via `grayscale`
                alone (decorative, aria-hidden). */}
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.grayscale())}>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.trustedBy', {}, { defaultValue: 'Trusted by' })}
              </span>
              <div className={cm.cn(cm.display('flex'), cm.gap(4))} aria-hidden="true">
                <span
                  className={cm.cn(
                    cm.h(6),
                    cm.w(20),
                    cm.cornerRadius('default'),
                    cm.bgColor('outline-variant'),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.h(6),
                    cm.w(24),
                    cm.cornerRadius('default'),
                    cm.bgColor('outline-variant'),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.h(6),
                    cm.w(16),
                    cm.cornerRadius('default'),
                    cm.bgColor('outline-variant'),
                  )}
                />
              </div>
            </div>
          </div>

          {/* Invoice mockup — static presentational card (design: INV-2024-089,
              Paid chip, two line items, teal total). No /api calls. */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w('full'),
              cm.maxW('lg'),
              cm.when({ from: 'lg' }).sp('ml', 'auto'),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.blur({ px: 100 }),
              )}
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.cornerRadius('3xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('xl'),
                cm.sp('p', 8),
              )}
              data-testid="landing-invoice-mock"
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('mb', 8),
                  cm.sp('pb', 4),
                  cm.alignItems('start'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('surface-container'),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing({ em: 0.05 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.mock.invoiceLabel', {}, { defaultValue: 'Invoice' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    INV-2024-089
                  </div>
                </div>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.cornerRadius('full'),
                    cm.sp('py', 1),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-paid-light)',
                    color: 'var(--color-paid)',
                  }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    check_circle
                  </span>
                  {t('landing.mock.paid', {}, { defaultValue: 'Paid' })}
                </span>
              </div>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.sp('mb', 8))}>
                {[
                  {
                    name: 'Design System Consultation',
                    meta: '40 hrs @ $150/hr',
                    amount: '$6,000.00',
                  },
                  {
                    name: 'Frontend Development',
                    meta: 'Milestone 1 completion',
                    amount: '$12,500.00',
                  },
                ].map((line) => (
                  <div
                    key={line.name}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                      cm.sp('p', 4),
                    )}
                  >
                    <div>
                      <div className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
                        {t(`landing.mock.line.${line.name}`, {}, { defaultValue: line.name })}
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.sp('mt', 1),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(`landing.mock.meta.${line.name}`, {}, { defaultValue: line.meta })}
                      </div>
                    </div>
                    <div
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                        cm.tabularNumbers,
                      )}
                    >
                      {line.amount}
                    </div>
                  </div>
                ))}
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('pt', 4),
                  cm.alignItems('end'),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('surface-container'),
                )}
              >
                <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('landing.mock.due', {}, { defaultValue: 'Due: Oct 15' })}
                </div>
                <div className={cm.textAlign('right')}>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.sp('mb', 1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.mock.totalLabel', {}, { defaultValue: 'Total Amount' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('primary-dark'),
                      cm.tabularNumbers,
                    )}
                  >
                    $18,500.00
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats trio — bordered cards on the page background. */}
        <section className={cm.cn(cm.sp('mb', 24))}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(8),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {STATS.map((stat) => (
              <div
                key={stat.key}
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor('surface-container-low'),
                  cm.sp('p', 8),
                )}
              >
                <div
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.tabularNumbers,
                  )}
                  style={{
                    color:
                      stat.tone === 'accent'
                        ? 'var(--color-accent)'
                        : stat.tone === 'primary'
                          ? 'var(--color-primary-dark)'
                          : 'var(--mol-color-text)',
                  }}
                >
                  {t(`landing.stat.${stat.key}.metric`, {}, { defaultValue: stat.metric })}
                </div>
                <div className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface-variant'))}>
                  {t(`landing.stat.${stat.key}.label`, {}, { defaultValue: stat.label })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Features grid */}
        <section id="features" className={cm.cn(cm.sp('mb', 24))}>
          <div className={cm.cn(cm.maxW('3xl'), cm.sp('mb', 12))}>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing({ em: -0.02 }),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.features.title',
                {},
                { defaultValue: 'Everything to bill, collect, and reconcile.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.sp('mt', 3),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.features.subtitle',
                {},
                { defaultValue: 'Everything you need to manage receivables without the clutter.' },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(6),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((feat) => (
              <div
                key={feat.icon}
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor('surface-container-lowest'),
                  cm.shadow('lg'),
                  cm.transition('shadow'),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.sp('p', 6),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 4),
                    cm.h(12),
                    cm.w(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('2xl'),
                      cm.textColor('primary-dark'),
                    )}
                    aria-hidden="true"
                  >
                    {feat.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`landing.features.${feat.icon}.title`, {}, { defaultValue: feat.title })}
                </h3>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.features.${feat.icon}.body`, {}, { defaultValue: feat.body })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Live ledger section — app content the design doesn't have; kept. */}
        <section className={cm.cn(cm.sp('mb', 24))}>
          <div
            className={cm.cn(
              cm.grid({ gap: 'xl' }),
              cm.alignItems('start'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridTemplate([{ fr: 1.4 }, { fr: 1 }]),
            )}
          >
            <div>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.18 }),
                )}
                style={{ color: 'var(--color-accent)' }}
              >
                {t('landing.activity.eyebrow', {}, { defaultValue: 'A real ledger, in real time' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.letterSpacing('tight'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                  cm.sp('mt', 2),
                )}
              >
                {t(
                  'landing.activity.title',
                  {},
                  { defaultValue: 'See every payment, the moment it lands.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.sp('mt', 4),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.activity.body',
                  {},
                  {
                    defaultValue:
                      "When a client opens, prints, or pays an invoice, you'll know — without refreshing your inbox.",
                  },
                )}
              </p>
            </div>
            <ActivityFeed
              items={SAMPLE_ACTIVITY}
              title={t(
                'landing.activity.feedTitle',
                { appName: APP_NAME },
                { defaultValue: 'Today on {{appName}}' },
              )}
            />
          </div>
        </section>

        {/* Final CTA — teal band card, coral CTA. */}
        <section
          id="pricing"
          className={cm.cn(
            cm.cornerRadius('3xl'),
            cm.textAlign('center'),
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.sp('mb', 16),
            cm.textColor('on-primary'),
          )}
          style={{ backgroundColor: 'var(--color-sidebar)' }}
        >
          <div className={cm.cn(cm.sp('mx', 'auto'), cm.textAlign('center'), cm.maxW('3xl'))}>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.letterSpacing('tight'),
                cm.fontWeight('extrabold'),
              )}
            >
              {t(
                'landing.cta.title',
                {},
                { defaultValue: 'Start free. Send your first invoice in two minutes.' },
              )}
            </h2>
            <p
              className={cm.cn(cm.textSize('base'), cm.sp('mt', 4), cm.textColor('on-primary', 80))}
            >
              {t(
                'landing.cta.body',
                {},
                {
                  defaultValue:
                    'No credit card. The free plan includes 25 invoices and 25 clients.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-final-cta"
              className={cm.cn(
                cm.display('inline-block'),
                cm.cornerRadius('xl'),
                cm.textColor('on-primary'),
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.textSize('lg'),
                cm.fontWeight('medium'),
                cm.sp('mt', 8),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
                cm.when({ on: 'hover' }).opacity(90),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-accent-dark) 0%, var(--color-accent) 100%)',
              }}
            >
              {t(
                'landing.cta.button',
                { appName: APP_NAME },
                { defaultValue: 'Create my {{appName}} account' },
              )}
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Landing
