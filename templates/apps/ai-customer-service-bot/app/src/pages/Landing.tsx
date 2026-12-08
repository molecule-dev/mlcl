/**
 * Landing — public marketing home for Rapport.
 * Top nav strip, editorial hero with text-7xl headline + dual CTA,
 * embedded LandingHeroChat preview (signature signature), feature triad,
 * social proof strip, footer.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingHeroChat } from '../components/LandingHeroChat.js'
import { LandingTopNavBar } from '../components/LandingTopNavBar.js'

const FEATURES = [
  {
    icon: 'auto_awesome',
    titleKey: 'landing.feature1.title',
    titleDefault: 'AI-first triage',
    bodyKey: 'landing.feature1.body',
    bodyDefault:
      '{{appName}} classifies intent, surfaces knowledge, and drafts a response before your team sees the ticket.',
  },
  {
    icon: 'support_agent',
    titleKey: 'landing.feature2.title',
    titleDefault: 'Warm handoff to humans',
    bodyKey: 'landing.feature2.body',
    bodyDefault:
      'When a conversation needs human empathy, {{appName}} hands off mid-thread with full context — no awkward restarts.',
  },
  {
    icon: 'insights',
    titleKey: 'landing.feature3.title',
    titleDefault: 'Honest analytics',
    bodyKey: 'landing.feature3.body',
    bodyDefault:
      'See what your bot resolves, what it punts, and what it misreads — in plain English, not vanity charts.',
  },
]

const PROOF_LOGOS = ['Velora', 'Northwind', 'Atlasware', 'Lumencove', 'Bywater']

const STATS = [
  {
    key: 'resolution',
    valueKey: 'landing.stats.resolution.value',
    defaultValue: '94%',
    labelKey: 'landing.stats.resolution.label',
    defaultLabel: 'Resolution Rate',
  },
  {
    key: 'response',
    valueKey: 'landing.stats.response.value',
    defaultValue: '2.3s',
    labelKey: 'landing.stats.response.label',
    defaultLabel: 'Avg Response Time',
  },
  {
    key: 'cost',
    valueKey: 'landing.stats.cost.value',
    defaultValue: '60%',
    labelKey: 'landing.stats.cost.label',
    defaultLabel: 'Cost Reduction',
  },
] as const

function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      data-mol-id="page-landing"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-background'),
        cm.antialiased,
      )}
    >
      <LandingTopNavBar />

      {/* Hero */}
      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 12),
          cm.when({ from: 'lg' }).sp('px', 16),
        )}
      >
        <section
          className={cm.cn(
            cm.maxW('[1200px]'),
            cm.mxAuto,
            cm.sp('py', 16),
            cm.grid({ cols: 1, gap: 12 }),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.when({ from: 'lg' }).gap(20),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 6 }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.fontWeight('bold'),
                cm.alignSelf('start'),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize({ px: 10 }),
                cm.letterSpacing('widest'),
                cm.textTransform('uppercase'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>spa</span>
              {t('landing.hero.eyebrow', {}, { defaultValue: 'Every conversation matters' })}
            </span>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 0.95 }),
                cm.textColor('on-background'),
              )}
            >
              {t('landing.hero.headlineLine1', {}, { defaultValue: 'Customer support' })}
              <br />
              <span className={cm.textColor('primary')}>
                {t('landing.hero.headlineLine2', {}, { defaultValue: 'with rapport.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('md'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.subhead',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} is an AI-first support console that resolves the routine, escalates the nuanced, and never loses the human thread.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ gap: 3, align: 'center' }), cm.flexWrap('wrap'))}>
              <Link
                data-mol-id="landing-cta-primary"
                to="/signup"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  'btn-gradient',
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.03 }),
                  cm.transition('transform'),
                  cm.duration(300),
                  cm.ease('out'),
                  'shadow-ambient',
                )}
              >
                {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
              </Link>
              <a
                href="#features"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('colors'),
                  cm.duration(300),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>play_circle</span>
                {t('landing.hero.ctaSecondary', {}, { defaultValue: 'See how it works' })}
              </a>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 4 }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.flex({ align: 'center', gap: 1 })}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('base'),
                    cm.textColor({ var: '--color-status-resolved-accent' }),
                  )}
                >
                  check_circle
                </span>
                {t('landing.hero.trustNoCard', {}, { defaultValue: 'No credit card' })}
              </span>
              <span className={cm.flex({ align: 'center', gap: 1 })}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('base'),
                    cm.textColor({ var: '--color-status-resolved-accent' }),
                  )}
                >
                  check_circle
                </span>
                {t('landing.hero.trustGdpr', {}, { defaultValue: 'GDPR + SOC 2' })}
              </span>
            </div>
          </div>
          <LandingHeroChat />
        </section>

        {/* Social proof */}
        <section
          id="testimonials"
          className={cm.cn(cm.maxW('[1200px]'), cm.mxAuto, cm.sp('py', 8))}
        >
          <p
            className={cm.cn(
              cm.textCenter,
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 6),
            )}
          >
            {t('landing.proof.label', {}, { defaultValue: 'Trusted by support teams at' })}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 8 }),
              cm.flexWrap('wrap'),
            )}
          >
            {PROOF_LOGOS.map((logo) => (
              <span
                key={logo}
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {logo}
              </span>
            ))}
          </div>
        </section>

        {/* Feature triad — Stitch wraps the cards in a rounded tonal band */}
        <section
          id="features"
          className={cm.cn(
            cm.maxW('[1200px]'),
            cm.mxAuto,
            cm.sp('my', 16),
            cm.sp('py', 24),
            cm.cornerRadius({ rem: 2 }),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div className={cm.cn(cm.sp('px', 8), cm.when({ from: 'md' }).sp('px', 16))}>
            <div
              className={cm.cn(
                cm.textCenter,
                cm.sp('mb', 16),
                cm.flex({ direction: 'col', gap: 3 }),
              )}
            >
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.features.title', {}, { defaultValue: 'Built for the messy middle' })}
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
                  'landing.features.subtitle',
                  {},
                  {
                    defaultValue:
                      'A console for teams who refuse to choose between fast and human.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 8 }),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {FEATURES.map((f) => (
                <div
                  key={f.icon}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.flex({ direction: 'col', gap: 3 }),
                    cm.cornerRadius({ rem: 1.5 }),
                    cm.bgColor('surface-container-lowest'),
                    'shadow-ambient',
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.transition('transform'),
                    cm.duration(300),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.sp('mb', 3),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{f.icon}</span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('xl'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(f.titleKey, {}, { defaultValue: f.titleDefault })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(f.bodyKey, { appName: APP_NAME }, { defaultValue: f.bodyDefault })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Stats band — Stitch's resolution / response / cost strip */}
        <section
          className={cm.cn(cm.sp('py', 16), cm.maxW('[1200px]'), cm.mxAuto, cm.sp('px', 6))}
          aria-label={t('landing.stats.label', {}, { defaultValue: 'Rapport in numbers' })}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius({ rem: 2 }),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              'shadow-ambient',
              cm.sp('p', 12),
              cm.when({ from: 'md' }).sp('p', 20),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('top', -16),
                cm.offset('right', -16),
                cm.w(64),
                cm.h(64),
                cm.bgColor('primary-container'),
                cm.blur('3xl'),
                cm.opacity(50),
                cm.pointerEvents('none'),
              )}
            />
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('bottom', -16),
                cm.offset('left', -16),
                cm.w(64),
                cm.h(64),
                cm.bgColor('tertiary-container'),
                cm.blur('3xl'),
                cm.opacity(50),
                cm.pointerEvents('none'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(12),
                cm.textAlign('center'),
                cm.when({ from: 'md' }).textAlign('left'),
                cm.when({ from: 'md' }).divider('x'),
                cm.dividerColor('primary-container', 30),
              )}
            >
              {STATS.map((s) => (
                <div
                  key={s.key}
                  className={cm.cn(cm.when({ from: 'md' }).sp('px', 8), cm.stack(1))}
                >
                  <div
                    className={cm.cn(
                      cm.textSize('5xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t(s.valueKey, {}, { defaultValue: s.defaultValue })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textColor('on-primary', 80),
                      cm.fontWeight('medium'),
                      cm.textSize('sm'),
                      cm.letterSpacing('wide'),
                      cm.textTransform('uppercase'),
                    )}
                  >
                    {t(s.labelKey, {}, { defaultValue: s.defaultLabel })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing CTA */}
        <section id="pricing" className={cm.cn(cm.maxW('[900px]'), cm.mxAuto, cm.sp('py', 16))}>
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.flex({ direction: 'col', gap: 6 }),
              cm.cornerRadius({ rem: 2 }),
              'btn-gradient',
              cm.textColor('on-primary'),
              'shadow-ambient',
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
              )}
            >
              {t(
                'landing.cta2.title',
                {},
                { defaultValue: 'Start your first conversation in under 5 minutes.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.opacity(90),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.cta2.subtitle',
                {},
                { defaultValue: '14-day free trial. No credit card. Cancel anytime.' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 3 }),
                cm.flexWrap('wrap'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.bgColor('on-primary'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                )}
              >
                {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 40),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}

export default Landing
export { Landing, Landing as LandingPage }
