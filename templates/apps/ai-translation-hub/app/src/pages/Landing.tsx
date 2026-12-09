import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'

const FEATURES = [
  {
    key: 'ai_assist',
    defaultTitle: 'AI-assisted segments',
    defaultBody:
      'AI + DeepL pre-fill every target segment with confidence scores, so reviewers focus on nuance — not boilerplate.',
    icon: 'auto_awesome',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'memory',
    defaultTitle: 'Translation memory',
    defaultBody:
      'Reuse past translations with fuzzy and exact matches, scoped per client and per project — quality compounds.',
    icon: 'storage',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'glossary',
    defaultTitle: 'Domain glossary',
    defaultBody:
      'Lock terminology with approved-term checks and inline popovers — no more diverging product names across markets.',
    icon: 'menu_book',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
  },
  {
    key: 'review',
    defaultTitle: 'Diff-aware review',
    defaultBody:
      'Side-by-side diffs, inline comments, accept/reject — the reviewer flow your linguists already wish they had.',
    icon: 'rate_review',
    get tint() {
      return getClassMap().textColor('on-secondary-container')
    },
  },
] as const

// Mirrors the real tier ladder in api/src/tiers.ts (Free / Pro / Team) so the
// marketing page never promises plans that Billing and /pricing don't sell.
const PRICING = [
  {
    key: 'free',
    defaultName: 'Free',
    price: '$0',
    cadence: '/mo',
    features: ['5 projects', '5 translations', 'Glossary + translation memory', '90-day retention'],
    cta: 'Start for free',
    accent: false,
  },
  {
    key: 'pro',
    defaultName: 'Pro',
    price: '$15',
    cadence: '/mo',
    features: ['500 projects', '500 translations', 'Advanced AI features', 'Export your data'],
    cta: 'Start with Pro',
    accent: true,
  },
  {
    key: 'team',
    defaultName: 'Team',
    price: '$49',
    cadence: '/mo',
    features: [
      'Unlimited projects',
      'Unlimited translations',
      'Reviewer workflow + comments',
      'No retention limit',
    ],
    cta: 'Get started',
    accent: false,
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
      {/* TopNav */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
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
            cm.mxAuto,
          )}
        >
          <SafeLink
            to="/"
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            <BrandWordmark as="span" />
          </SafeLink>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.product', {}, { defaultValue: 'Product' })}
            </a>
            <a
              href="#languages"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.languages', {}, { defaultValue: 'Languages' })}
            </a>
            <a
              href="#pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </a>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="landing-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.textColor('on-primary'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.shadow('sm'),
                  cm.shadowColor('primary', 30),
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
                    cm.when({ on: 'hover' }).textColor('primary-container'),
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
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.textColor('on-primary'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.shadow('sm'),
                    cm.shadowColor('primary', 30),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — centered headline over gradient, per Stitch design */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary-container', 20),
              cm.gradientVia('surface'),
              cm.gradientTo('tertiary-fixed', 20),
              cm.pointerEvents('none'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -40),
              cm.offset('right', -40),
              cm.w({ px: 700 }),
              cm.h({ px: 700 }),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 15),
              cm.blur({ px: 140 }),
            )}
          />
          <div
            className={cm.cn(
              cm.maxW('6xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('pt', 24),
              cm.sp('pb', 20),
              cm.when({ from: 'md' }).sp('pt', 32),
              cm.when({ from: 'md' }).sp('pb', 24),
              cm.position('relative'),
              cm.flex({ direction: 'col', align: 'center' }),
              cm.textCenter,
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 5),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.eyebrow', {}, { defaultValue: 'Localization workspace' })}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mb', 6),
                'font-display-serif',
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize({ rem: 3.5 }),
                cm.fontWeight('semibold'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.letterSpacing('tight'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('tertiary'),
                cm.bgClip('text'),
                cm.textColor('transparent'),
                cm.maxW('3xl'),
              )}
            >
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 10),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.lineHeight('relaxed'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'The translation workspace for high-performing localization teams. Combine AI precision with editorial layout, translation memory, and a reviewer-ready workflow.',
                },
              )}
            </p>
            <div
              className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap', justify: 'center' })}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.textColor('on-primary'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  'shadow-ambient',
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start translating' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.textColor('primary'),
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
                cm.sp('mt', 8),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t(
                'landing.proof',
                {},
                { defaultValue: 'Trusted by 200+ localization teams · 47 supported languages' },
              )}
            </p>
          </div>
        </section>

        {/* Translation bridge demo — source ⇄ target panes with center gutter */}
        <section className={cm.cn(cm.maxW('6xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 24))}>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.cornerRadius({ rem: 1.5 }),
              cm.overflow('hidden'),
              'shadow-ambient',
              cm.bgColor('surface-container-highest'),
            )}
          >
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.bgColor('surface-container-lowest'),
                cm.sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.position('relative'),
                'group',
              )}
            >
              <div
                className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 6))}
              >
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {t('landing.demoSourceLabel', {}, { defaultValue: 'Source · English' })}
                </span>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('outline-variant'),
                    cm.textSize('sm'),
                  )}
                  aria-hidden="true"
                >
                  content_copy
                </span>
              </div>
              <p
                className={cm.cn(
                  'font-display-serif',
                  cm.textSize('2xl'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface'),
                  cm.fontWeight('medium'),
                  cm.borderWidth(4, 'left'),
                  cm.borderColor('transparent'),
                  cm.when({ group: 'focus-within' }).borderColor('tertiary'),
                  cm.sp('pl', 4),
                  cm.outline('none'),
                  cm.transition('colors'),
                )}
              >
                {t(
                  'landing.demoSourceText',
                  {},
                  {
                    defaultValue:
                      'The rapid advancement of artificial intelligence is fundamentally changing how we approach complex problem-solving in software engineering.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.w('full'),
                cm.when({ from: 'md' }).w(2),
                cm.h(2),
                cm.when({ from: 'md' }).h('auto'),
                cm.bgColor('surface-container-highest'),
                cm.position('relative'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.h('full'),
                  cm.w({ px: 2 }),
                  cm.bgColor('primary-fixed-dim'),
                )}
              />
              <div
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-lowest'),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.zIndex(10),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('sm'))}
                  aria-hidden="true"
                >
                  sync_alt
                </span>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.bgColor('surface-container-lowest'),
                cm.sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.position('relative'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                  cm.sp('mb', 6),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textColor('primary'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    {t('landing.demoTargetLabel', {}, { defaultValue: 'Target · Spanish' })} →
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-fixed'),
                      cm.textColor('on-primary-fixed'),
                      cm.fontWeight('medium'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 10 }))}
                      aria-hidden="true"
                    >
                      bolt
                    </span>
                    {t('landing.demoAiChip', {}, { defaultValue: 'AI generated' })}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textColor('tertiary'),
                    cm.fontWeight('semibold'),
                    cm.whiteSpace('nowrap'),
                  )}
                >
                  {t('landing.demoConfidence', {}, { defaultValue: '98% confidence' })}
                </span>
              </div>
              <p
                className={cm.cn(
                  'font-display-serif',
                  cm.textSize('2xl'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface'),
                  cm.fontWeight('medium'),
                  cm.sp('pl', 4),
                  cm.outline('none'),
                )}
              >
                {t(
                  'landing.demoTargetText',
                  {},
                  {
                    defaultValue:
                      'El rápido avance de la inteligencia artificial está cambiando fundamentalmente cómo abordamos la resolución de problemas complejos en la ingeniería de software.',
                  },
                )}
              </p>
            </div>
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 16))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 3),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.featuresEyebrow',
                { app: APP_NAME },
                { defaultValue: `Why teams switch to ${APP_NAME}` },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                'font-display-serif',
                cm.fontWeight('semibold'),
                cm.letterSpacing('tight'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Editorial precision, AI velocity.' },
              )}
            </h2>
          </div>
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
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 5),
                  cm.transition('all'),
                  'group',
                  cm.borderWidth(),
                  cm.borderColor('surface-container', undefined, 50),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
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

        {/* Languages strip */}
        <section
          id="languages"
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 6),
                cm.textCenter,
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.languagesHeading',
                {},
                { defaultValue: '47 supported languages, 12 specialty domains' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm', wrap: 'wrap' }),
              )}
            >
              {[
                'en → es',
                'en → fr',
                'en → de',
                'en → ja',
                'en → ko',
                'en → zh-CN',
                'en → pt-BR',
                'fr → en',
                'es → en',
                'de → en',
              ].map((pair) => (
                <span
                  key={pair}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary-fixed', 50),
                    cm.textColor('on-secondary-fixed'),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                  )}
                >
                  {pair}
                </span>
              ))}
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-fixed'),
                  cm.textColor('on-primary-fixed'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                )}
              >
                +37 more
              </span>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section
          id="pricing"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 16))}>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                'font-display-serif',
                cm.fontWeight('semibold'),
                cm.letterSpacing('tight'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.pricingHeading',
                {},
                { defaultValue: 'Pricing that scales with your locale tree' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mt', 4),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.pricingSubheading',
                {},
                { defaultValue: 'Cancel any time. Two months free on annual billing.' },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.alignItems('stretch'),
            )}
          >
            {PRICING.map((p) => (
              <div
                key={p.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col' }),
                  cm.h('full'),
                  cm.cornerRadius({ rem: 1.5 }),
                  cm.position('relative'),
                  cm.transition('transform'),
                  p.accent
                    ? cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(2),
                        cm.borderColor('primary', undefined, 30),
                        cm.shadow('2xl'),
                        cm.shadowColor('primary', 15),
                        cm.scale(105),
                        cm.zIndex(10),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 15),
                        cm.when({ on: 'hover' }).translateY(-1),
                      ),
                )}
              >
                {p.accent && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('left', '1/2'),
                      cm.translateX('-1/2'),
                      cm.translateY('-1/2'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('primary-container'),
                      cm.textColor('on-primary'),
                    )}
                  >
                    {t('status.mostPopular', {}, { defaultValue: 'Most popular' })}
                  </span>
                )}
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 2))}>
                  {t(`landing.plan.${p.key}.name`, {}, { defaultValue: p.defaultName })}
                </h3>
                <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }), cm.sp('mb', 6))}>
                  <span
                    className={cm.cn(
                      'font-display-serif',
                      cm.textSize({ rem: 2.5 }),
                      cm.fontWeight('semibold'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {p.price}
                  </span>
                  {p.cadence && (
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {p.cadence}
                    </span>
                  )}
                </div>
                <ul
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'sm' }),
                    cm.flex1,
                    cm.sp('mb', 8),
                  )}
                >
                  {p.features.map((f, i) => (
                    <li
                      key={i}
                      className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }), cm.textSize('sm'))}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('primary'),
                          cm.textSize('base'),
                          cm.sp('mt', 0.5),
                        )}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span>
                        {t(`landing.plan.${p.key}.feature.${i}`, {}, { defaultValue: f })}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.textCenter,
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.cornerRadius('full'),
                    cm.transition('all'),
                    p.accent
                      ? cm.cn(
                          cm.textColor('on-primary'),
                          cm.gradientDirection('br'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('primary-container'),
                          cm.when({ on: 'hover' }).opacity(90),
                          cm.shadow('md'),
                          cm.shadowColor('primary', 30),
                        )
                      : cm.cn(
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 30),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
                        ),
                  )}
                >
                  {t(`landing.plan.${p.key}.cta`, {}, { defaultValue: p.cta })}
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* CTA strip */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary-container', 30),
            cm.gradientVia('surface'),
            cm.gradientTo('tertiary-fixed', 20),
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
                'font-display-serif',
                cm.fontWeight('semibold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Translate your first project today' })}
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
                    'Free for 14 days. No credit card. Drop a .docx and start reviewing in minutes.',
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
                cm.textColor('on-primary'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.shadow('lg'),
                cm.shadowColor('primary', 20),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start translating' })}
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
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 10),
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          )}
        >
          <BrandWordmark as="span" footer />
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
            )}
          >
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), app: APP_NAME, tagline: APP_TAGLINE },
              { defaultValue: '© {{year}} {{app}}. {{tagline}}.' },
            )}
          </p>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing as LandingPage }
