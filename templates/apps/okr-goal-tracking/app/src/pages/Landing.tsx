import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ObjectiveCard, type ObjectiveCardData } from '../components/ObjectiveCard.js'
import { ProgressRing } from '../components/ProgressRing.js'

const HERO_OBJECTIVE: ObjectiveCardData = {
  id: 'sample',
  title: 'Launch Q2 customer onboarding revamp',
  ownerName: 'Avery Chen',
  period: 'Q2 2026',
  progress: 68,
  status: 'on-track',
  keyResultCount: 4,
  keyResultsCompleted: 2,
  description: 'Cut activation time in half and ship the new welcome flow to every plan tier.',
}

const HERO_KEY_RESULTS = [
  { label: 'Launch onboarding revamp', progress: 80, status: 'on-track' as const },
  { label: 'Expand self-serve tier', progress: 45, status: 'at-risk' as const },
]

const TRUSTED_BY = [
  { icon: 'hexagon', name: 'Acorn' },
  { icon: 'change_history', name: 'Zenith' },
  { icon: 'radio_button_unchecked', name: 'O-Ring' },
  { icon: 'polyline', name: 'Vertex' },
]

const FEATURES = [
  {
    icon: 'account_tree',
    tint: 'primary',
    titleKey: 'feature1Title',
    titleDefault: 'Goal-tree hierarchy',
    bodyKey: 'feature1Body',
    bodyDefault:
      'Cascade company-level OKRs into team and individual key results without losing context.',
  },
  {
    icon: 'event_available',
    tint: 'accent',
    titleKey: 'feature2Title',
    titleDefault: 'Weekly check-ins',
    bodyKey: 'feature2Body',
    bodyDefault:
      'Score progress, log confidence, and surface blockers in a five-minute Friday ritual.',
  },
  {
    icon: 'donut_large',
    tint: 'success',
    titleKey: 'feature5Title',
    titleDefault: 'Real-time progress',
    bodyKey: 'feature5Body',
    bodyDefault:
      'Key-result progress rolls up the moment check-ins land — no manual data entry, no stale dashboards.',
  },
  {
    icon: 'summarize',
    tint: 'primary',
    titleKey: 'feature3Title',
    titleDefault: 'Quarterly reviews',
    bodyKey: 'feature3Body',
    bodyDefault:
      'Roll-up scorecards, reflection prompts, and grades make the next quarter sharper than the last.',
  },
  {
    icon: 'cycle',
    tint: 'accent',
    titleKey: 'feature6Title',
    titleDefault: 'Cadence automations',
    bodyKey: 'feature6Body',
    bodyDefault:
      'Set your OKR rhythm — monthly, quarterly, annual — and drafting and review cycles run themselves.',
  },
  {
    icon: 'hub',
    tint: 'primary',
    titleKey: 'feature4Title',
    titleDefault: 'Coaching nudges',
    bodyKey: 'feature4Body',
    bodyDefault: "{{appName}} flags drift early so you're recalibrating midweek, not midquarter.",
  },
]

const SOCIAL_PROOF = [
  { count: '12,400+', labelKey: 'objectivesTracked', labelDefault: 'objectives tracked' },
  { count: '94%', labelKey: 'checkInRate', labelDefault: 'weekly check-in rate' },
  { count: '4.8 / 5', labelKey: 'teamRating', labelDefault: 'team coach rating' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const chipTint: Record<string, string> = {
    primary: cm.cn(cm.bgColor('primary-fixed'), cm.textColor('primary')),
    accent: cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container')),
    success: cm.cn(cm.bgColor('success', 10), cm.textColor('success')),
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
        )}
      >
        <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <BrandWordmark as="span" />
        </Link>
        <nav className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <a
            href="#features"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              // Hidden below `sm`: at 390px the logo + both links + CTA
              // over-run the row and the wordmark collides with "Features"
              // (fleet-qa 2026-09-22). The page footer carries the same links.
              // inline-flex + py keeps the 20px text at the tap-target floor.
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline-flex'),
              cm.when({ from: 'sm' }).alignItems('center'),
              cm.when({ from: 'sm' }).sp('py', 2),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline-flex'),
              cm.when({ from: 'sm' }).alignItems('center'),
              cm.when({ from: 'sm' }).sp('py', 2),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.whiteSpace('nowrap'),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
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
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.sp('py', 2),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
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
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.whiteSpace('nowrap'),
                  cm.cornerRadius('lg'),
                  cm.textColor('white'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <section
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('pt', 16),
          cm.sp('pb', 16),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.bgColor('background'),
        )}
      >
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -32),
            cm.offset('right', -40),
            cm.w({ rem: 36 }),
            cm.h({ rem: 36 }),
            cm.cornerRadius('full'),
            cm.gradientDirection('tr'),
            cm.gradientFrom('primary-light'),
            cm.gradientTo('secondary-container'),
            cm.blur('3xl'),
            cm.opacity(50),
          )}
        />
        <div
          className={cm.cn(
            cm.maxW({ px: 1200 }),
            cm.sp('mx', 'auto'),
            cm.grid({ cols: 12, gap: 'xl' }),
            cm.position('relative'),
            cm.alignItems('center'),
          )}
        >
          <div
            className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(7), cm.stack(6))}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.alignSelf('start'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('full'),
                cm.bgColor('secondary-container', 60),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 50),
                cm.textColor('on-secondary-container'),
                cm.letterSpacing('wide'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden>
                rocket_launch
              </span>
              {t('landing.eyebrow', {}, { defaultValue: 'Built for teams who set and hit goals' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.heroTitleLeading', {}, { defaultValue: 'Climb toward' })}
              <br />
              <span
                className={cm.cn(
                  cm.textColor('transparent'),
                  cm.bgClip('text'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                )}
              >
                {t('landing.heroTitleAccent', {}, { defaultValue: 'what matters.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.maxW('2xl'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.heroBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Set objectives, track key results, and keep every team aligned on the only metrics that move the business forward.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-primary-cta"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.textColor('white'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t('landing.ctaPrimary', {}, { defaultValue: 'Start free for 14 days' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  chevron_right
                </span>
              </Link>
              <a
                href="#features"
                data-mol-id="landing-hero-secondary-cta"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-lowest'),
                  cm.textColor('on-surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 18 }),
                    cm.textColor('primary'),
                  )}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  play_circle
                </span>
                {t('landing.ctaSecondary', {}, { defaultValue: 'See how it works' })}
              </a>
            </div>
            <div className={cm.sp('pt', 6)}>
              <p
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 4),
                )}
              >
                {t('landing.trustedBy', {}, { defaultValue: 'Trusted by 1,200+ modern teams' })}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', wrap: 'wrap', gap: 'lg' }),
                  cm.opacity(60),
                  cm.grayscale(),
                )}
              >
                {TRUSTED_BY.map((b) => (
                  <div
                    key={b.name}
                    className={
                      cm.flex({ align: 'center', gap: 'xs' }) +
                      ' ' +
                      cm.cn(cm.fontWeight('bold'), cm.textSize('lg'))
                    }
                  >
                    <span className="material-symbols-outlined" aria-hidden>
                      {b.icon}
                    </span>
                    {b.name}
                  </div>
                ))}
              </div>
            </div>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.sp('pt', 2))}>
              {SOCIAL_PROOF.map((p) => (
                <div key={p.labelKey} className={cm.stack(1)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                    )}
                  >
                    {p.count}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      `landing.${p.labelKey}` as 'landing.objectivesTracked',
                      {},
                      { defaultValue: p.labelDefault },
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div
            className={cm.cn(
              cm.columnSpan(12),
              cm.when({ from: 'lg' }).columnSpan(5),
              cm.stack(4),
              cm.position('relative'),
            )}
          >
            {/* Stylized product mockup (design: rotated white card, progress
                ring, KR bars, floating context chip) */}
            <div
              data-mol-id="landing-hero-mockup"
              className={cm.cn(
                cm.position('relative'),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.sp('p', 6),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(6),
                cm.when({ from: 'lg' }).rotate(2),
                cm.when({ on: 'hover' }).rotate(0),
                cm.transition('transform'),
                cm.duration(500),
              )}
            >
              <div
                className={
                  cm.flex({ justify: 'between', align: 'center' }) +
                  ' ' +
                  cm.cn(
                    cm.sp('pb', 4),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )
                }
              >
                <div>
                  <h3 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                    {t('landing.mock.title', {}, { defaultValue: 'Q3 Objectives' })}
                  </h3>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t('landing.mock.subtitle', {}, { defaultValue: 'Company-wide progress' })}
                  </p>
                </div>
                <ProgressRing value={75} size={56} stroke={5} status="on-track" />
              </div>
              <div className={cm.stack(4)}>
                {HERO_KEY_RESULTS.map((kr) => (
                  <div
                    key={kr.label}
                    className={cm.cn(
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('xl'),
                      cm.sp('p', 4),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                    )}
                  >
                    <div
                      className={
                        cm.flex({ justify: 'between', align: 'center' }) +
                        ' ' +
                        cm.cn(cm.sp('mb', 2), cm.gap(2))
                      }
                    >
                      <div className={cm.flex({ align: 'center', gap: 'xs' }) + ' ' + cm.minW(0)}>
                        <span
                          className={cm.cn(
                            cm.w(2),
                            cm.h(2),
                            cm.cornerRadius('full'),
                            cm.flexShrink(0),
                            kr.status === 'on-track'
                              ? cm.bgColor('success')
                              : cm.bgColor('warning'),
                          )}
                          aria-hidden
                        />
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                            cm.textTruncate,
                          )}
                        >
                          {kr.label}
                        </span>
                      </div>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.flexShrink(0),
                        )}
                      >
                        {kr.progress}%
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.h(2),
                        cm.bgColor('surface-container-highest'),
                        cm.cornerRadius('full'),
                        cm.overflow('hidden'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.h('full'),
                          cm.cornerRadius('full'),
                          kr.status === 'on-track' ? cm.bgColor('success') : cm.bgColor('warning'),
                        )}
                        style={{ width: `${kr.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {/* Floating context card */}
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', -4),
                  cm.offset('bottom', -8),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 4),
                  cm.cornerRadius('xl'),
                  cm.shadow('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(4),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.bgColor('primary-fixed'),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('primary'),
                  )}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden
                  >
                    trending_up
                  </span>
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    {t('landing.mock.alignmentLabel', {}, { defaultValue: 'Team alignment' })}
                  </p>
                  <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>+12%</p>
                </div>
              </div>
            </div>
            <ObjectiveCard objective={HERO_OBJECTIVE} className={cm.bgColor('surface')} />
          </div>
        </div>
      </section>

      <section
        id="features"
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.bgColor('surface-container-low'))}
      >
        <div className={cm.cn(cm.maxW({ px: 1200 }), cm.sp('mx', 'auto'))}>
          <div className={cm.cn(cm.stack(4), cm.textCenter, cm.sp('mb', 12))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.maxW('3xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.featuresTitle',
                {},
                { defaultValue: 'Everything your team needs to align and deliver.' },
              )}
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
                'landing.featuresBody',
                {},
                {
                  defaultValue:
                    'A comprehensive suite designed to turn strategy into measurable execution.',
                },
              )}
            </p>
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
            {FEATURES.map((f) => (
              <div
                key={f.titleKey}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.stack(3),
                  'group',
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('lg'),
                    chipTint[f.tint],
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))} aria-hidden>
                    {f.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    `landing.${f.titleKey}` as 'landing.feature1Title',
                    {},
                    { defaultValue: f.titleDefault },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    `landing.${f.bodyKey}` as 'landing.feature1Body',
                    { appName: APP_NAME },
                    { defaultValue: f.bodyDefault },
                  )}
                </p>
                <Link
                  to="/about"
                  className={
                    cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.textColor('primary'),
                      cm.when({ group: 'hover' }).textColor('primary-hover'),
                      cm.transition('colors'),
                    ) +
                    ' ' +
                    cm.sp('mt', 'auto')
                  }
                >
                  {t('landing.learnMore', {}, { defaultValue: 'Learn more' })}
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('sm'),
                      cm.sp('ml', 1),
                      cm.when({ group: 'hover' }).translateX(1),
                      cm.transition('transform'),
                    )}
                    aria-hidden
                  >
                    arrow_forward
                  </span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA band — full-bleed primary→accent gradient (design: CTA band) */}
      <section
        className={
          cm.sp('px', 8) +
          ' ' +
          cm.cn(
            cm.sp('py', 24),
            cm.bgGradient({
              angle: 90,
              stops: [
                { color: { var: '--color-cta-grad-from' } },
                { color: { var: '--color-cta-grad-to' } },
              ],
            }),
          )
        }
      >
        <div className={cm.cn(cm.maxW('4xl'), cm.sp('mx', 'auto'), cm.textAlign('center'))}>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('white'),
              cm.sp('mb', 8),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
            )}
          >
            {t('landing.ctaTitle', {}, { defaultValue: 'Start your next quarter with clarity.' })}
          </h2>
          <Link
            to="/signup"
            data-mol-id="landing-footer-cta"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.display('inline-flex'),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.shadow('lg'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.when({ on: 'active' }).scale(95),
              cm.transition('all'),
            )}
          >
            {t('landing.ctaButton', {}, { defaultValue: 'Create my workspace' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden>
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      <footer
        className={cm.cn(cm.w('full'), cm.bgColor({ var: '--color-nav-bg' }), cm.sp('py', 12))}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('px', 8),
            cm.maxW({ px: 1200 }),
            cm.sp('mx', 'auto'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.gap(8),
          )}
        >
          <BrandWordmark as="span" size="sm" invert footer />
          {/* flex-wrap: at 390px the six links + gaps over-run one row and the
              row (unclipped, outside every overflow-hidden section) pushed the
              document to 485px scroll width (fleet-qa 2026-09-22). py on each
              link lifts the 16px text to a ~36px tap target. */}
          <div
            className={cm.cn(
              cm.flex({ gap: 'md', wrap: 'wrap' }),
              cm.rowGap(2),
              cm.justifyContent('center'),
              cm.when({ from: 'md' }).justifyContent('end'),
              cm.flexFactor(1),
              cm.minW(0),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.18 }),
                cm.textColor('white', 60),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.18 }),
                cm.textColor('white', 60),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.18 }),
                cm.textColor('white', 60),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.18 }),
                cm.textColor('white', 60),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.18 }),
                cm.textColor('white', 60),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <a
              href="https://www.molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.sp('py', 2),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.18 }),
                cm.textColor('white', 60),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footerBuiltOn', {}, { defaultValue: 'Built on Molecule.dev' })}
            </a>
          </div>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.18 }),
              cm.textColor('white', 60),
            )}
          >
            {t(
              'landing.footerCopyright',
              { year: new Date().getFullYear(), name: APP_NAME, tagline: APP_TAGLINE },
              { defaultValue: '© {{year}} {{name}} — {{tagline}}' },
            )}
          </span>
        </div>
      </footer>
    </div>
  )
}

export default Landing
