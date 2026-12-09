import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'envelopes',
    icon: 'savings',
    defaultTitle: 'Envelope budgeting',
    defaultBody:
      'Give every dollar a job. Assign income to categories before the month begins so you spend on purpose, not by accident.',
  },
  {
    key: 'goals',
    icon: 'flag',
    defaultTitle: 'Goal tracking',
    defaultBody:
      'Save toward emergencies, vacations, and big purchases with monthly contribution targets and visible progress.',
  },
  {
    key: 'reports',
    icon: 'bar_chart',
    defaultTitle: 'Spending insight',
    defaultBody:
      'Trend lines and category breakdowns answer where the money actually went — not just where you thought it did.',
  },
  {
    key: 'import',
    icon: 'upload_file',
    defaultTitle: 'CSV import',
    defaultBody:
      'Drag in statements from any bank — {{appName}} dedupes, maps payees, and applies category rules automatically.',
  },
] as const

/* Decorative envelope rows for the hero mockup card (mirrors the Stitch
   design: "Available to budget" header + two funded envelopes). */
const ENVELOPES = [
  {
    key: 'groceries',
    icon: 'shopping_cart',
    get iconClass() {
      return getClassMap().textColor('tertiary')
    },
    nameKey: 'landing.mock.envelope1',
    defaultName: 'Groceries',
    amount: '$400.00',
    noteKey: 'landing.mock.leftToSpend',
    defaultNote: 'Left to spend',
    progress: 60,
  },
  {
    key: 'rent',
    icon: 'home',
    get iconClass() {
      return getClassMap().textColor('primary')
    },
    nameKey: 'landing.mock.envelope2',
    defaultName: 'Rent & Utilities',
    amount: '$0.00',
    noteKey: 'landing.mock.funded',
    defaultNote: 'Funded',
    progress: 100,
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top nav bar */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.h(16),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <Link to="/" className={cm.flex({ align: 'center', gap: 'sm' })}>
            <BrandWordmark as="span" size="lg" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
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
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start budgeting' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — split panel: copy + envelope-budget mockup */}
        <section className={cm.cn(cm.sp('py', 20), cm.sp('px', 6))}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('px', 6),
              cm.mxAuto,
              cm.flex({ direction: 'col', align: 'center', gap: 'xl' }),
              cm.when({ from: 'md' }).flexDirection('row'),
            )}
          >
            <div
              className={cm.cn(cm.when({ from: 'md' }).w('1/2'), cm.spaceBetween(8, 'vertical'))}
            >
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize({ px: 56 }),
                  cm.lineHeight('tight'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('lg'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'A zero-based budget app that gives every dollar a job. Precise control for your peace of mind.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.textSize('base'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                    cm.textAlign('center'),
                    cm.shadow('sm'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Get started — free' })}
                  <span className="material-symbols-outlined" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.textSize('base'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 5),
                    cm.transition('colors'),
                    cm.textAlign('center'),
                  )}
                >
                  {t('landing.heroSecondaryCta', {}, { defaultValue: 'See how it works' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg' }),
                  cm.flexWrap('wrap'),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                )}
              >
                <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('success'),
                      cm.textSize('base'),
                    )}
                  >
                    check_circle
                  </span>
                  {t('landing.proof1', {}, { defaultValue: 'No ads, ever' })}
                </span>
                <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('success'),
                      cm.textSize('base'),
                    )}
                  >
                    check_circle
                  </span>
                  {t('landing.proof2', {}, { defaultValue: 'Bank-grade encryption' })}
                </span>
                <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('success'),
                      cm.textSize('base'),
                    )}
                  >
                    check_circle
                  </span>
                  {t('landing.proof3', {}, { defaultValue: '34,000+ households' })}
                </span>
              </div>
            </div>

            {/* Envelope-budget mockup — "Available to budget" + funded envelopes */}
            <div className={cm.cn(cm.when({ from: 'md' }).w('1/2'), cm.w('full'))}>
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.bgColor('surface-secondary'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 6),
                  cm.shadow('xl'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 0),
                    cm.offset('left', 0),
                    cm.w('full'),
                    cm.h(2),
                  )}
                  style={{
                    background:
                      'linear-gradient(90deg, var(--color-secondary), var(--color-primary))',
                  }}
                />
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 6),
                  )}
                >
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.fontWeight('medium'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {t(
                        'landing.mock.availableLabel',
                        {},
                        { defaultValue: 'Available to budget' },
                      )}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('primary-dark'),
                        cm.tabularNumbers,
                        cm.sp('mt', 1),
                      )}
                    >
                      $1,240.00
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(10),
                      cm.w(10),
                      cm.bgColor('primary', 10),
                      cm.cornerRadius('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">account_balance_wallet</span>
                  </div>
                </div>
                <div className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
                  {ENVELOPES.map((env) => (
                    <div
                      key={env.key}
                      className={cm.cn(
                        cm.bgColor('surface'),
                        cm.sp('p', 4),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 50),
                        cm.shadow('sm'),
                        cm.flex({ align: 'center', justify: 'between' }),
                      )}
                    >
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <span
                          className={cm.cn('material-symbols-outlined', env.iconClass)}
                          aria-hidden="true"
                        >
                          {env.icon}
                        </span>
                        <div>
                          <p className={cm.cn(cm.fontWeight('medium'))}>
                            {t(env.nameKey, {}, { defaultValue: env.defaultName })}
                          </p>
                          <div
                            className={cm.cn(
                              cm.w(32),
                              cm.h(1.5),
                              cm.bgColor('surface-container'),
                              cm.cornerRadius('full'),
                              cm.sp('mt', 2),
                            )}
                          >
                            <div
                              className={cm.cn(
                                cm.h('full'),
                                cm.bgColor('primary'),
                                cm.cornerRadius('full'),
                              )}
                              style={{ width: `${env.progress}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      <div className={cm.textRight}>
                        <p className={cm.cn(cm.fontWeight('medium'), cm.tabularNumbers)}>
                          {env.amount}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                            cm.sp('mt', 1),
                          )}
                        >
                          {t(env.noteKey, {}, { defaultValue: env.defaultNote })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature quad */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto)}
        >
          <div
            className={cm.cn(
              cm.textAlign('center'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.sp('mb', 12),
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <p
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.featuresEyebrow',
                { appName: APP_NAME },
                { defaultValue: 'How {{appName}} works' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.featuresTitle', {}, { defaultValue: 'A budget you can actually keep.' })}
            </h2>
          </div>
          <div className={cm.grid({ cols: 4, gap: 'md' })}>
            {FEATURES.map((f) => (
              <article
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}>
                    {f.icon}
                  </span>
                </span>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 4))}>
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    `landing.feature.${f.key}.body`,
                    { appName: APP_NAME },
                    { defaultValue: f.defaultBody },
                  )}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* CTA band — full-bleed brand gradient with email capture */}
        <section
          className={cm.cn(cm.sp('py', 24), cm.textAlign('center'), cm.sp('px', 6), cm.w('full'))}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary-hover), var(--color-primary-dark))',
          }}
        >
          <div
            className={cm.cn(cm.maxW('3xl'), cm.sp('mx', 'auto'), cm.spaceBetween(8, 'vertical'))}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
              )}
            >
              {t('landing.ctaTitle', {}, { defaultValue: 'Give every dollar a job' })}
            </h2>
            <p
              className={cm.cn(cm.textSize('lg'))}
              style={{
                color: 'color-mix(in srgb, var(--color-on-primary) 76%, var(--color-primary))',
              }}
            >
              {t(
                'landing.ctaBody',
                { appName: APP_NAME },
                {
                  defaultValue: `Join thousands of households taking control of their money with ${APP_NAME}.`,
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', justify: 'center', gap: 'md' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.maxW('md'),
                cm.sp('mx', 'auto'),
              )}
            >
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder={t(
                  'landing.ctaEmailPlaceholder',
                  {},
                  { defaultValue: 'Your email address' },
                )}
                aria-label={t(
                  'landing.ctaEmailPlaceholder',
                  {},
                  { defaultValue: 'Your email address' },
                )}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-surface'),
                  cm.w('full'),
                  cm.bgColor('surface'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('tertiary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              />
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('lg'),
                  cm.whiteSpace('nowrap'),
                  cm.transition('opacity'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.textAlign('center'),
                )}
                style={{
                  background: 'var(--color-tertiary)',
                  // --color-on-tertiary is the contrast-corrected pair token
                  // (#3b1a00 on light / #78350f on dark); white on the amber
                  // CTA measured 3.19:1 and fails WCAG AA at this size.
                  color: 'var(--color-on-tertiary)',
                }}
              >
                {t('landing.ctaButton', {}, { defaultValue: 'Start free' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer — brand column + link groups on the tinted band */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 16),
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 12),
          cm.sp('mt', 24),
          cm.bgColor('surface-secondary'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div className={cm.columnSpan(2)}>
            <div className={cm.cn(cm.sp('mb', 4))}>
              <BrandWordmark as="span" footer />
            </div>
            <p
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
                cm.textSize('sm'),
              )}
            >
              {t(
                'common.copyrightBuiltWithMolecule',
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
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.footer.product', {}, { defaultValue: 'Product' })}
            </h4>
            <ul
              className={cm.cn(
                cm.spaceBetween(3, 'vertical'),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <li>
                <a
                  href="#features"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footer.features', {}, { defaultValue: 'Features' })}
                </a>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
            </h4>
            <ul
              className={cm.cn(
                cm.spaceBetween(3, 'vertical'),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.about', {}, { defaultValue: 'About' })}
                </Link>
              </li>
              <li className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(3))}>
                <LegalModalLinks
                  linkClassName={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                  appName={APP_NAME}
                  loadContent={loadContent}
                  privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                  termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
                />
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
