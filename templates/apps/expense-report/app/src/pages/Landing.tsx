import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'capture',
    icon: 'photo_camera',
    defaultTitle: 'Snap, attach, done',
    defaultBody:
      'Drop a photo of any receipt and {{app}} matches it to the right expense, line by line.',
  },
  {
    key: 'workflow',
    icon: 'approval_delegation',
    defaultTitle: 'Approvals that move',
    defaultBody:
      'Two-tier approval flow with reviewer notes, policy violation flags, and one-tap reimbursement marking.',
  },
  {
    key: 'policy',
    icon: 'policy',
    defaultTitle: 'Policy guardrails',
    defaultBody:
      'Daily caps, per-category limits, and receipt-required thresholds enforced at submission time.',
  },
  {
    key: 'export',
    icon: 'download',
    defaultTitle: 'Auditable exports',
    defaultBody:
      'CSV exports of every report, expense, and approval state — ready for your accounting team.',
  },
] as const

const PRESS_LOGOS = [
  'Atlas Travel',
  'Northwind Holdings',
  'Lumen Robotics',
  'Castle & Co.',
  'Fairhaven Group',
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      data-mol-id="page-landing"
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 80),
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
            cm.sp('mx', 'auto'),
          )}
        >
          <BrandWordmark />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.textColor('white'),
                  cm.transition('colors'),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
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
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.transition('colors'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
                  }}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.pointerEvents('none'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary-container'),
              cm.gradientVia('surface'),
              cm.gradientTo('surface'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.when({ from: 'lg' }).sp('py', 32),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(12),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mb', 4),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: 'var(--color-primary-hover)' }}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'Expense reports for finance teams' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight({ ratio: 0.95 }),
                  )}
                >
                  {t('landing.heroTitle', {}, { defaultValue: 'Every receipt, recovered.' })}
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mb', 10),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'Submit, approve, and reimburse business expenses without the spreadsheet ceremony. Receipt OCR, policy checks, and a transparent approval timeline — all in one calm workspace.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('full'),
                      cm.textColor('white'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.transition('colors'),
                      cm.shadow('lg'),
                      cm.shadowColor('primary', 20),
                    )}
                    style={{
                      background:
                        'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
                    }}
                  >
                    {t('common.startFree', {}, { defaultValue: 'Start free' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/login"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 6),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('landing.socialProof', {}, { defaultValue: 'Trusted by finance teams at' })}
                </p>
                <ul
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                    cm.sp('mt', 3),
                  )}
                >
                  {PRESS_LOGOS.map((name) => (
                    <li
                      key={name}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface-variant'),
                        cm.letterSpacing('wide'),
                      )}
                    >
                      {name}
                    </li>
                  ))}
                </ul>
              </div>

              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5))}>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', justify: 'between' }),
                    cm.sp('p', 8),
                    cm.minH({ px: 320 }),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.cornerRadius({ rem: 2 }),
                    cm.textColor('white'),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.shadow('2xl'),
                    cm.shadowColor('primary', 20),
                  )}
                >
                  <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
                    <p
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white', 80),
                        cm.sp('mb', 2),
                      )}
                    >
                      {t(
                        'landing.sampleCardLabel',
                        {},
                        { defaultValue: 'Reimbursement recovered · Q2' },
                      )}
                    </p>
                    <div className={cm.flex({ align: 'baseline', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.textSize('5xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tighter'),
                          cm.tabularNumbers,
                        )}
                      >
                        $48,290.50
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 1),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.bgColor('surface', 20),
                          cm.backdropBlur('md'),
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          aria-hidden="true"
                        >
                          trending_up
                        </span>
                        +$1,240
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('white', 85),
                        cm.sp('mt', 4),
                        cm.maxW('xs'),
                      )}
                    >
                      {t(
                        'landing.sampleCardCaption',
                        {},
                        {
                          defaultValue:
                            'Reimbursement issued in the past 12 weeks across 17 approved reports.',
                        },
                      )}
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.sp('mt', 8),
                      cm.h(20),
                    )}
                  >
                    <svg
                      className={cm.cn(cm.w('full'), cm.h('full'))}
                      viewBox="0 0 400 100"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10 L400,100 L0,100 Z"
                        fill="white"
                        opacity="0.3"
                      />
                      <path
                        d="M0,80 Q50,60 100,70 T200,30 T300,50 T400,10"
                        fill="none"
                        stroke="white"
                        strokeWidth="3"
                      />
                    </svg>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -16),
                      cm.offset('bottom', -16),
                      cm.w(64),
                      cm.h(64),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 10),
                      cm.blur('3xl'),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', 8),
                      cm.offset('top', 8),
                      cm.w(16),
                      cm.h(16),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 15),
                      cm.blur('xl'),
                    )}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 20))}
        >
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Reimbursement, in one calm workspace' },
            )}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
                    color: 'var(--color-surface)',
                  }}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.fontWeight('bold'),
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
                  {t(
                    `landing.feature.${f.key}.body`,
                    { app: APP_NAME },
                    { defaultValue: f.defaultBody },
                  )}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Why finance teams stay — reason cards with stats */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 20))}
          >
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  // primary-hover (#0f766e) not primary: this 12px eyebrow on
                  // white measured 3.74:1 with #0d9488 — axe color-contrast
                  // serious. #0f766e is 5.47:1 on white.
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-hover'),
                  cm.sp('mb', 3),
                )}
              >
                {t(
                  'landing.whyEyebrow',
                  { app: APP_NAME },
                  { defaultValue: 'Why teams choose {{app}}' },
                )}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.whyHeading',
                  {},
                  { defaultValue: 'Reimbursements without the spreadsheet ceremony' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mt', 4),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('2xl'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'landing.whySub',
                  {},
                  {
                    defaultValue:
                      'A calm approval timeline, policy guardrails that explain themselves, and exports your auditors already love.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {[
                {
                  icon: 'schedule',
                  key: 'speed',
                  stat: '2 days',
                  defaultTitle: 'Faster reimbursements',
                  defaultBody:
                    'Two-tier approvals with one-tap marking mean employees see money back in days, not weeks.',
                },
                {
                  icon: 'gpp_good',
                  key: 'policy',
                  stat: '100%',
                  defaultTitle: 'Policy-checked at submission',
                  defaultBody:
                    'Daily caps, per-category limits, and receipt-required thresholds flag problems before approval.',
                },
                {
                  icon: 'inventory',
                  key: 'audit',
                  stat: '1 click',
                  defaultTitle: 'Audit-ready exports',
                  defaultBody:
                    'CSV exports of every report, expense, and approval state — reconciled and ready for accounting.',
                },
              ].map((r) => (
                <article
                  key={r.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.transition('all'),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }), cm.sp('mb', 3))}>
                    <span
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('tight'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(`landing.why.${r.key}.stat`, {}, { defaultValue: r.stat })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('xl'),
                        cm.textColor('primary', 70),
                      )}
                      aria-hidden="true"
                    >
                      {r.icon}
                    </span>
                  </div>
                  <h3 className={cm.cn(cm.textSize('lg'), cm.sp('mb', 2), cm.fontWeight('bold'))}>
                    {t(`landing.why.${r.key}.title`, {}, { defaultValue: r.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.why.${r.key}.body`, {}, { defaultValue: r.defaultBody })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.bgColor('inverse-surface'), cm.textColor('inverse-on-surface'))}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.ctaHeading',
                { tagline: APP_TAGLINE },
                { defaultValue: 'Ready to recover what your team is owed?' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.opacity(80),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free for the first 25 expenses each month. No credit card, no implementation call.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.transition('opacity'),
                cm.shadow('lg'),
                cm.shadowColor('black', 20),
                cm.when({ on: 'hover' }).opacity(90),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
                color: 'var(--color-on-primary, var(--color-surface))',
              }}
            >
              {t('common.startFree', {}, { defaultValue: 'Start free' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textSize('sm'),
          cm.bgColor('surface'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <p>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}.' },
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
      </footer>
    </div>
  )
}
