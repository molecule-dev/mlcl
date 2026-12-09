import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BoxThemeCard } from '../components/BoxThemeCard.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { LandingTopNavBar } from '../components/LandingTopNavBar.js'
import { NextBoxHeroCard } from '../components/NextBoxHeroCard.js'
import type { TierPlanCardCadence } from '../components/TierPlanCard.js'
import { TierPlanCard } from '../components/TierPlanCard.js'
import { boxThemes, currentSubscription, tierPlans } from '../lib/demoData.js'

/**
 * Marketing landing — mirrors design-subscription-box-landing.html:
 * terracotta/mint Material-3 surface, "Unbox the unexpected." gradient
 * headline, tilted next-box hero card with floating curation badge, a
 * three-step "Curation Process" band, "Current Curations" cards, and the
 * tier/pricing band. All copy stays in t(); all colors resolve through
 * theme tokens (no raw hex/rgba in JSX — gradients/shadows live in
 * index.css as .btn-gradient/.text-gradient/.ambient-shadow).
 */

const PROCESS_STEPS = [
  {
    key: 'feature1',
    icon: 'palette',
    get tint() {
      return getClassMap().textColor('primary')
    },
    get tileHover() {
      return getClassMap().when({ group: 'hover' }).bgColor('primary-fixed', 40)
    },
    titleDefault: 'Curated by makers, not algorithms',
    bodyDefault:
      'Every {{appName}} edition is hand-picked by a working artist or chef who tells you the story behind each piece.',
  },
  {
    key: 'feature2',
    icon: 'tune',
    get tint() {
      return getClassMap().textColor('secondary')
    },
    get tileHover() {
      return getClassMap().when({ group: 'hover' }).bgColor('secondary-container', 40)
    },
    titleDefault: 'Customize without the friction',
    bodyDefault:
      'Swap items, exclude what you do not want, or skip a box outright. No retention scripts, ever.',
  },
  {
    key: 'feature3',
    icon: 'local_shipping',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
    get tileHover() {
      return getClassMap().when({ group: 'hover' }).bgColor('tertiary-container', 40)
    },
    titleDefault: 'Tracked end-to-end',
    bodyDefault:
      'Every shipment ships in plastic-free packaging with a hand-written note and live tracking from pickup to porch.',
  },
] as const

const EYEBROW = () =>
  getClassMap().cn(
    getClassMap().textSize('xs'),
    getClassMap().fontWeight('bold'),
    getClassMap().textTransform('uppercase'),
    getClassMap().letterSpacing('widest'),
    getClassMap().textColor('primary'),
  )

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [cadence, setCadence] = useState<TierPlanCardCadence>('monthly')

  const featuredThemes = boxThemes.slice(0, 3)
  // Marketing landing page is unauthenticated — featured-edition cards
  // and tier CTAs cannot deep-link to `/boxes/:id` (those are auth-
  // gated and the demo IDs don't match real plans). Funnel everything
  // through /signup so users actually convert.
  const goToSignup = () => navigate('/signup')

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <LandingTopNavBar />

      {/* Hero — copy left, tilted next-box card + floating badge right */}
      <section
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('pt', 12),
          cm.sp('pb', 24),
          cm.position('relative'),
          cm.overflow('clip', 'x'),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ gap: 'xl' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.position('relative'))}>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', -12),
                cm.offset('left', -12),
                cm.w(24),
                cm.h(24),
                cm.bgColor('secondary-container'),
                cm.cornerRadius('full'),
                cm.opacity(50),
                cm.blur('2xl'),
              )}
              aria-hidden="true"
            />
            <h1
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.fontFamily('headline'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.lineHeight({ ratio: 1.1 }),
              )}
            >
              {t('landing.hero.headlinePrefix', {}, { defaultValue: 'Unbox the' })}
              <br />
              <span className={cm.cn('text-gradient', cm.italic)}>
                {t('landing.hero.headlineAccent', {}, { defaultValue: 'unexpected.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.textSize('lg'),
                cm.when({ from: 'md' }).textSize('xl'),
                cm.textColor('on-surface-variant'),
                cm.maxW('md'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.subhead',
                { tagline: APP_TAGLINE, appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} sends you a hand-picked, small-batch box of joy from independent makers. Pause anytime. Swap what you want. Keep what you love.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', gap: 'md' }),
                cm.sp('pt', 4),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-cta"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  'btn-gradient ambient-shadow',
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('transform'),
                )}
              >
                {t('landing.hero.ctaPrimary', {}, { defaultValue: 'Start Your Box' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <a
                href="#features"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.textColor('on-surface'),
                  'ambient-shadow',
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.hero.ctaSecondary', {}, { defaultValue: 'How It Works' })}
              </a>
            </div>
            {/* Social proof row */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
                {[1, 2, 3, 4].map((i) => (
                  <img
                    key={i}
                    src={`https://i.pravatar.cc/64?img=${30 + i}`}
                    alt=""
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface-container-lowest'),
                      cm.objectFit('cover'),
                    )}
                  />
                ))}
              </div>
              <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.hero.social.count',
                    { count: '24,300' },
                    { defaultValue: 'Loved by {{count}}+ subscribers' },
                  )}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  ★★★★★{' '}
                  {t(
                    'landing.hero.social.rating',
                    { rating: '4.9' },
                    { defaultValue: '{{rating}} avg. unboxing rating' },
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Hero side: the member-dashboard next-box card, presented like the
              design's tilted product shot — coral halo, -2° tilt, floating
              curation badge. */}
          <div className={cm.cn(cm.position('relative'))}>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.bgColor('primary-container', 20),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.translateX('1/4'),
                cm.translateY('1/4'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.rotate(-2),
                cm.when({ on: 'hover' }).rotate(0),
                cm.transition('transform'),
                cm.duration(500),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.overflow('hidden'),
              )}
            >
              <NextBoxHeroCard
                boxTitle={currentSubscription.nextBoxTitle}
                boxTagline={currentSubscription.nextBoxTagline}
                shipsInDays={currentSubscription.shipsInDays}
                shipDate={currentSubscription.shipDate}
                status={currentSubscription.status}
                itemCount={currentSubscription.itemCount}
              />
            </div>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', -6),
                cm.offset('left', -2),
                cm.when({ from: 'md' }).offset('left', -6),
                cm.bgColor('surface-container-lowest'),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                'ambient-shadow',
                cm.zIndex(20),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.w(12),
                  cm.h(12),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary-container'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('on-secondary-container'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  star
                </span>
              </div>
              <div>
                <p
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.hero.badgeTitle', {}, { defaultValue: 'Curated Monthly' })}
                </p>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('landing.hero.badgeSub', {}, { defaultValue: '4-6 premium items' })}
                </p>
              </div>
            </div>
            <p
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(20),
                cm.sp('mt', 16),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
              )}
            >
              {t(
                'landing.hero.previewCaption',
                {},
                {
                  defaultValue:
                    'A peek at the member dashboard — countdown, contents, and tracking.',
                },
              )}
            </p>
          </div>
        </div>
      </section>

      {/* The Curation Process — the design's three-step band */}
      <section
        id="features"
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.sp('py', 24),
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 12),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.scrollMargin(20, 'top'),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.sp('mb', 16),
              cm.textCenter,
            )}
          >
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.process.heading', {}, { defaultValue: 'The Curation Process' })}
            </h2>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.maxW('xl'))}>
              {t(
                'landing.process.sub',
                {},
                {
                  defaultValue:
                    'We scour the globe for the finest crafted goods, so you don’t have to.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            {PROCESS_STEPS.map((step) => (
              <div
                key={step.key}
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center' }),
                  cm.textCenter,
                  cm.sp('p', 8),
                  'group',
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  'ambient-shadow',
                  cm.when({ on: 'hover' }).translateY(-2),
                  cm.transition('transform'),
                  cm.duration(300),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(20),
                    cm.h(20),
                    cm.bgColor('surface'),
                    cm.cornerRadius('full'),
                    cm.sp('mb', 6),
                    cm.transition('colors'),
                    step.tileHover,
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'), step.tint)}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    {step.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 3),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    `landing.${step.key}.title`,
                    { appName: APP_NAME },
                    { defaultValue: step.titleDefault },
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
                    `landing.${step.key}.body`,
                    { appName: APP_NAME },
                    { defaultValue: step.bodyDefault },
                  )}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Current Curations — featured editions */}
      <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.sp('mb', 12),
          )}
        >
          <div>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.editions.heading', {}, { defaultValue: 'Current Curations' })}
            </h2>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mt', 2))}>
              {t(
                'landing.editions.sub',
                {},
                { defaultValue: 'A glimpse into what’s shipping this season.' },
              )}
            </p>
          </div>
          <Link
            to="/boxes"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
            )}
          >
            {t('landing.editions.viewAll', {}, { defaultValue: 'View all past boxes' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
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
          {featuredThemes.map((theme) => (
            <BoxThemeCard key={theme.id} box={theme} to="/signup" />
          ))}
        </div>
      </section>

      {/* Tier selector — the design's "Commit to Curiosity" pricing band */}
      <section
        id="tiers"
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.sp('py', 24),
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 12),
          cm.scrollMargin(20, 'top'),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.sp('mb', 12),
            )}
          >
            <span className={EYEBROW()}>
              {t('landing.tiers.eyebrow', {}, { defaultValue: 'Pick your cadence' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textAlign('center'),
                cm.textColor('on-surface'),
                cm.maxW('3xl'),
              )}
            >
              {t('landing.tiers.heading', {}, { defaultValue: 'Commit to curiosity' })}
            </h2>
            <p
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.textAlign('center'),
              )}
            >
              {t(
                'landing.tiers.sub',
                {},
                { defaultValue: 'Choose how often you want to be surprised. Cancel anytime.' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('p', 1),
                cm.roundedFull,
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.sp('mt', 2),
              )}
            >
              {(['monthly', 'annual'] as TierPlanCardCadence[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCadence(mode)}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.transition('all'),
                    cm.duration(200),
                    cadence === mode
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('md'))
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  {t(
                    `landing.tiers.cadence.${mode}`,
                    {},
                    { defaultValue: mode === 'monthly' ? 'Monthly' : 'Annual · save 17%' },
                  )}
                </button>
              ))}
            </div>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.alignItems('stretch'),
            )}
          >
            {tierPlans.map((plan) => (
              <TierPlanCard key={plan.id} plan={plan} cadence={cadence} onSelect={goToSignup} />
            ))}
          </div>
        </div>
      </section>

      {/* Footer — wordmark, uppercase links, credit line */}
      <footer
        className={cm.cn(
          cm.bgColor('surface-container'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.sp('mt', 12),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).justifyContent('between'),
            cm.when({ from: 'md' }).alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <BrandWordmark as="span" size="sm" footer />
            <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.footer.tagline',
                { tagline: APP_TAGLINE },
                { defaultValue: '{{tagline}}.' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', wrap: 'wrap', gap: 'lg' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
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
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
            </Link>
            <a
              href="mailto:hello@crate.example"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.contact', {}, { defaultValue: 'Talk to a curator' })}
            </a>
          </div>
          <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textColor('primary'))}>
            {t(
              'landing.copyright',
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
      </footer>
    </div>
  )
}

export default Landing
