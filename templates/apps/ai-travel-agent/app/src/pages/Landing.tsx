import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { AmbientOrbs } from '../components/AmbientOrbs.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ChatBubble } from '../components/ChatBubble.js'
import { SafeLink } from '../components/SafeLink.js'
import { VoiceOrb } from '../components/VoiceOrb.js'
import { WaveformBars } from '../components/WaveformBars.js'

interface Feature {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
}

const FEATURES: ReadonlyArray<Feature> = [
  {
    icon: 'record_voice_over',
    titleKey: 'features.voice.title',
    defaultTitle: 'Book by voice',
    bodyKey: 'features.voice.body',
    defaultBody:
      'Say where and when. The agent searches, reads back the options and books the one you pick.',
  },
  {
    icon: 'swap_horiz',
    titleKey: 'features.rebook.title',
    defaultTitle: 'Rebooked when delayed',
    bodyKey: 'features.rebook.body',
    defaultBody:
      'A delay of an hour or more moves you to the next flight on the route, and you get a text with the new details.',
  },
  {
    icon: 'call_split',
    titleKey: 'features.split.title',
    defaultTitle: 'Split the bill',
    bodyKey: 'features.split.body',
    defaultBody: 'Name who is flying and everyone gets an even share and a pay link by text.',
  },
]

interface PlanPerk {
  key: string
  defaultLabel: string
}

interface Plan {
  key: string
  defaultName: string
  price: string
  unit: string
  perks: ReadonlyArray<PlanPerk>
  highlighted?: boolean
  ctaKey: string
  defaultCta: string
}

// Prices/limits mirror the API tier ladder (api/src/tiers.ts) so the
// marketing block never contradicts the real /pricing + /settings/billing
// surfaces.
const PLANS: ReadonlyArray<Plan> = [
  {
    key: 'free',
    defaultName: 'Free',
    price: '$0',
    unit: '/mo',
    perks: [
      { key: 'plans.free.perks.bookings', defaultLabel: '3 bookings' },
      { key: 'plans.free.perks.voices', defaultLabel: 'Standard voices' },
      { key: 'plans.free.perks.history', defaultLabel: '90-day history' },
    ],
    ctaKey: 'plans.free.cta',
    defaultCta: 'Get Started',
  },
  {
    key: 'pro',
    defaultName: 'Pro',
    price: '$15',
    unit: '/mo',
    perks: [
      { key: 'plans.pro.perks.bookings', defaultLabel: '200 bookings' },
      { key: 'plans.pro.perks.voices', defaultLabel: 'HD voices' },
      { key: 'plans.pro.perks.history', defaultLabel: '1-year history' },
      { key: 'plans.pro.perks.splits', defaultLabel: 'Bill splitting by text' },
    ],
    highlighted: true,
    ctaKey: 'plans.pro.cta',
    defaultCta: 'Upgrade to Pro',
  },
  {
    key: 'team',
    defaultName: 'Team',
    price: '$49',
    unit: '/mo',
    perks: [
      { key: 'plans.team.perks.everything', defaultLabel: 'Everything in Pro' },
      { key: 'plans.team.perks.workspace', defaultLabel: 'Shared trips' },
      { key: 'plans.team.perks.admin', defaultLabel: 'Admin controls' },
    ],
    ctaKey: 'plans.team.cta',
    defaultCta: 'Contact Sales',
  },
]

function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col' }),
        cm.bgColor('background'),
        cm.textColor('foreground'),
        cm.antialiased,
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <AmbientOrbs />
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('background', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
        )}
      >
        <SafeLink to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <BrandWordmark as="span" />
        </SafeLink>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          {isAuthenticated ? (
            <Link
              to="/talk"
              data-mol-id="landing-go-to-dashboard"
              className={cm.cn(
                cm.roundedFull,
                cm.fontWeight('semibold'),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.textMuted,
                  cm.when({ on: 'hover' }).textColor('foreground'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.roundedFull,
                  cm.fontWeight('semibold'),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('white'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
              </Link>
            </>
          )}
        </div>
      </nav>

      <main className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.flexFactor(1))}>
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 12),
            cm.textCenter,
            cm.mxAuto,
            cm.maxW({ px: 1024 }),
          )}
        >
          <span
            className={cm.cn(
              cm.roundedFull,
              cm.fontWeight('semibold'),
              cm.sp('mb', 6),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('primary', 15),
              cm.textColor('primary'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 30),
            )}
          >
            {t('landing.eyebrow', {}, { defaultValue: 'Your AI travel agent' })}
          </span>
          <h1
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 6),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.when({ from: 'lg' }).textSize('7xl'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.gradientDirection('br'),
              cm.gradientFrom('foreground'),
              cm.gradientVia('foreground'),
              cm.gradientTo('secondary'),
              cm.bgClip('text'),
              cm.textColor('transparent'),
            )}
          >
            {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('xl'),
              cm.textMuted,
              cm.sp('mb', 10),
              cm.mxAuto,
              cm.maxW('2xl'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'landing.heroSubtitle',
              {},
              {
                defaultValue:
                  'Say where you are going. The agent finds the flight, books it, moves you when it is delayed, and splits the bill with whoever is coming.',
              },
            )}
          </p>
          <VoiceOrb size="lg" />
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 8))}>
            <Link
              to="/signup"
              className={cm.cn(
                cm.roundedFull,
                cm.fontWeight('bold'),
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.textSize('lg'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('xl'),
                cm.shadowColor('primary', 40),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
              )}
            >
              {t('landing.tryDemo', {}, { defaultValue: 'Try the demo' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.roundedFull,
                cm.fontWeight('semibold'),
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.textSize('base'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.textColor('foreground'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('py', 12),
            cm.flex({ direction: 'col', align: 'center' }),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('border'),
            cm.bgColor('surface', 30),
          )}
        >
          <WaveformBars count={48} variant="tall" />
        </section>

        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto, cm.maxW({ px: 1200 }))}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.textCenter,
              cm.sp('mb', 4),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.featuresTitle', {}, { defaultValue: 'One conversation, start to finish.' })}
          </h2>
          <p
            className={cm.cn(
              cm.textCenter,
              cm.textMuted,
              cm.mxAuto,
              cm.sp('mb', 12),
              cm.maxW('2xl'),
            )}
          >
            {t(
              'landing.featuresSubtitle',
              {},
              {
                defaultValue: 'Search, booking, delays and money, handled in the same voice.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.titleKey}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.sp('p', 8),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  cm.transition('all'),
                  cm.duration(200),
                  cm.shadow('sm'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(12),
                    cm.w(12),
                    cm.bgColor('primary', 15),
                    cm.borderWidth(),
                    cm.borderColor('primary', undefined, 30),
                    cm.textColor('secondary'),
                  )}
                  style={{
                    boxShadow:
                      '0 0 18px color-mix(in srgb, var(--mol-color-primary) 25%, transparent)',
                  }}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{f.icon}</span>
                </span>
                <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
                  {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.lineHeight('relaxed'))}>
                  {t(f.bodyKey, {}, { defaultValue: f.defaultBody })}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto, cm.maxW({ px: 1200 }))}
        >
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.sp('p', 10),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.roundedFull,
                cm.offset('top', { percent: -30 }),
                cm.offset('right', { percent: -15 }),
                cm.w({ rem: 24 }),
                cm.h({ rem: 24 }),
                cm.bgColor('secondary', 15),
                cm.blur({ px: 100 }),
                cm.pointerEvents('none'),
              )}
            />
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.sp('p', 4),
                cm.cornerRadius('2xl'),
                cm.bgColor('background'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <ChatBubble speaker="user" source="voice">
                {t(
                  'landing.demoMessage1',
                  {},
                  {
                    defaultValue: 'Get me to London on the 10th, two of us, and split it with Ana.',
                  },
                )}
              </ChatBubble>
              <ChatBubble speaker="assistant">
                {t(
                  'landing.demoMessage2',
                  {},
                  {
                    defaultValue:
                      'NS 101 leaves JFK at 7am, $489 each. Book it and text Ana her half?',
                  },
                )}
              </ChatBubble>
              <ChatBubble speaker="user" source="voice">
                {t('landing.demoMessage3', {}, { defaultValue: 'Yes.' })}
              </ChatBubble>
              <ChatBubble speaker="assistant">
                {t(
                  'landing.demoMessage4',
                  {},
                  {
                    defaultValue:
                      'Booked, confirmation KX7P2QM4. Ana has her pay link. I will move you if it is delayed.',
                  },
                )}
              </ChatBubble>
            </div>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md', justify: 'center' }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.naturallyTitle', {}, { defaultValue: 'Just say it.' })}
              </h2>
              <p className={cm.cn(cm.textMuted, cm.lineHeight('relaxed'))}>
                {t(
                  'landing.naturallyBody',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'No forms, no filters. {{appName}} confirms the flight and the total before it books, and every booking, move and payment shows up in your trips.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('p', 4),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-secondary'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(10),
                    cm.w(10),
                    cm.bgColor('secondary', 20),
                    cm.textColor('secondary'),
                  )}
                >
                  <span className="material-symbols-outlined">graphic_eq</span>
                </span>
                <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {t('landing.listening', {}, { defaultValue: 'Listening…' })}
                  </span>
                  <WaveformBars count={20} className={cm.cn(cm.sp('mt', 1))} active />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto, cm.maxW({ px: 1200 }))}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.textCenter,
              cm.sp('mb', 12),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.pricingTitle', {}, { defaultValue: 'Simple, transparent pricing' })}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {PLANS.map((p) => (
              <article
                key={p.key}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.sp('p', 8),
                  p.highlighted
                    ? cm.cn(
                        cm.cornerRadius('2xl'),
                        cm.bgColor('surface'),
                        cm.borderWidth(2),
                        cm.borderColor('primary', undefined, 60),
                        cm.shadow('2xl'),
                        cm.shadowColor('primary', 30),
                        cm.when({ from: 'md' }).scale({ ratio: 1.03 }),
                      )
                    : cm.cn(
                        cm.cornerRadius('2xl'),
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('border'),
                      ),
                )}
              >
                {p.highlighted ? (
                  <span
                    className={cm.cn(
                      cm.roundedFull,
                      cm.fontWeight('bold'),
                      cm.alignSelf('start'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('secondary'),
                      cm.textColor('white'),
                    )}
                  >
                    {t('landing.popular', {}, { defaultValue: 'Most Popular' })}
                  </span>
                ) : null}
                <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
                  {t(`plans.${p.key}.name`, {}, { defaultValue: p.defaultName })}
                </h3>
                <p>
                  <span
                    className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'), cm.tabularNumbers)}
                  >
                    {p.price}
                  </span>
                  <span className={cm.cn(cm.textMuted)}>{p.unit}</span>
                </p>
                <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
                  {p.perks.map((perk) => (
                    <li
                      key={perk.key}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.textSize('sm'),
                        cm.textMuted,
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('secondary'),
                          cm.textSize('base'),
                        )}
                      >
                        check
                      </span>
                      <span>{t(perk.key, {}, { defaultValue: perk.defaultLabel })}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.sp('py', 3),
                    cm.textCenter,
                    p.highlighted
                      ? cm.cn(
                          cm.gradientDirection('r'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('secondary'),
                          cm.textColor('white'),
                          cm.shadow('lg'),
                          cm.shadowColor('primary', 30),
                          cm.when({ on: 'hover' }).opacity(90),
                        )
                      : cm.cn(
                          cm.bgColor('surface-secondary'),
                          cm.textColor('foreground'),
                          cm.borderWidth(),
                          cm.borderColor('border'),
                          cm.when({ on: 'hover' }).bgColor('background-tertiary'),
                        ),
                    cm.transition('all'),
                  )}
                >
                  {t(p.ctaKey, {}, { defaultValue: p.defaultCta })}
                </Link>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('border'),
          cm.bgColor('background', 80),
          cm.backdropBlur('md'),
        )}
      >
        <span className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), brand: APP_NAME },
            { defaultValue: '© {{year}} {{brand}}.' },
          )}
        </span>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <Link
            to="/about"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textMuted,
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('colors'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textMuted,
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <Link
            to="/privacy"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textMuted,
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('colors'),
            )}
          >
            {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          </Link>
          <Link
            to="/terms"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textMuted,
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('colors'),
            )}
          >
            {t('nav.terms', {}, { defaultValue: 'Terms' })}
          </Link>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing, Landing as LandingPage }
