import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { AmbientOrbs } from '../components/AmbientOrbs.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ChatBubble } from '../components/ChatBubble.js'
import { SafeLink } from '../components/SafeLink.js'
import { WaveformBars } from '../components/WaveformBars.js'

interface Feature {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
  /** Which brand hue drives the icon tile — alternates like the design. */
  accent: 'primary' | 'secondary'
}

const FEATURES: ReadonlyArray<Feature> = [
  {
    icon: 'record_voice_over',
    titleKey: 'features.voice.title',
    defaultTitle: 'Voice-first conversation',
    bodyKey: 'features.voice.body',
    defaultBody: 'Engage in fluid back-and-forth without touching a screen or a keyboard.',
    accent: 'primary',
  },
  {
    icon: 'transcribe',
    titleKey: 'features.transcribe.title',
    defaultTitle: 'Real-time transcription',
    bodyKey: 'features.transcribe.body',
    defaultBody:
      'Watch your thoughts turn into perfectly formatted text as you speak — zero latency.',
    accent: 'secondary',
  },
  {
    icon: 'psychology',
    titleKey: 'features.personas.title',
    defaultTitle: 'Multi-agent personas',
    bodyKey: 'features.personas.body',
    defaultBody:
      'Switch between a creative brainstormer, a strict editor, or a technical advisor seamlessly.',
    accent: 'primary',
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
      { key: 'plans.free.perks.conversations', defaultLabel: '5 conversations' },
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
      { key: 'plans.pro.perks.conversations', defaultLabel: '500 conversations' },
      { key: 'plans.pro.perks.voices', defaultLabel: 'HD voice models' },
      { key: 'plans.pro.perks.history', defaultLabel: '1-year history' },
      { key: 'plans.pro.perks.personas', defaultLabel: 'Custom personas' },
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
      { key: 'plans.team.perks.workspace', defaultLabel: 'Shared workspace' },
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
    // The Stitch design is a dark neon page — pin the landing stage to the
    // dark token set (scoped to this subtree) so the glow/glass treatment
    // reads as designed in either app mode.
    <div
      data-mol-mode="dark"
      className={cm.cn(
        'landing-stage',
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
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.h(20),
          cm.bgColor('background', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('white', undefined, 5),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 10),
        )}
      >
        <SafeLink to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.roundedFull,
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(8),
              cm.w(8),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
            )}
            style={{
              boxShadow: '0 0 18px color-mix(in srgb, var(--mol-color-primary) 50%, transparent)',
            }}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              graphic_eq
            </span>
          </span>
          <BrandWordmark as="span" />
        </SafeLink>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          {isAuthenticated ? (
            <Link
              to="/conversation"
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
        {/* Hero — gradient headline, glowing mic orb, single bold CTA */}
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 12),
            cm.textCenter,
            cm.mxAuto,
            cm.maxW({ px: 1280 }),
            cm.minH({ px: 716 }),
          )}
        >
          <h1
            className={cm.cn(
              cm.sp('mb', 6),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize({ px: 72 }),
              cm.fontWeight('black'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
              'gradient-text',
              cm.maxW('4xl'),
            )}
          >
            {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('xl'),
              cm.when({ from: 'md' }).textSize('2xl'),
              cm.textMuted,
              cm.fontWeight('medium'),
              cm.sp('mb', 12),
              cm.mxAuto,
              cm.maxW('2xl'),
            )}
          >
            {t(
              'landing.heroSubtitle',
              {},
              {
                defaultValue:
                  'The AI voice assistant that understands your natural flow. Converse, ideate, and command — seamlessly.',
              },
            )}
          </p>

          {/* Glowing orb — radial cyan→violet halo with a glass mic core */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('mb', 16),
              cm.w({ px: 240 }),
              cm.h({ px: 240 }),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.inset0,
                cm.roundedFull,
                'glow-orb',
                cm.animation('pulse'),
                cm.opacity(80),
              )}
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.w(24),
                cm.h(24),
                cm.cornerRadius('full'),
                cm.bgColor('white', 10),
                cm.backdropBlur('sm'),
                cm.borderWidth(),
                cm.borderColor('white', undefined, 20),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(cm.iconGlyphFont, cm.textColor('white'), cm.textSize('4xl'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                mic
              </span>
            </div>
            <span className={cm.srOnly}>
              {t('voiceOrb.state.idle', {}, { defaultValue: 'Idle' })}
            </span>
          </div>

          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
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
                cm.when({ on: 'hover' }).scale(105),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
                cm.flex({ align: 'center', gap: 'xs' }),
              )}
            >
              {t('landing.tryDemo', {}, { defaultValue: 'Try the demo' })}
              <span className="material-symbols-outlined" aria-hidden="true">
                arrow_forward
              </span>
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

        {/* Waveform band — full-width gradient bar strip between sections */}
        <section
          className={cm.cn(
            cm.w('full'),
            cm.h(24),
            cm.bgColor('surface-container-high', 20),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('white', undefined, 5),
            cm.sp('my', 24),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.overflow('hidden'),
          )}
        >
          <WaveformBars count={32} variant="tall" className={cm.opacity(60)} />
        </section>

        {/* Features — glass cards with glowing icon tiles */}
        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('mb', 32), cm.mxAuto, cm.maxW({ px: 1280 }))}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 16))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.featuresTitle', {}, { defaultValue: 'Intelligence that speaks.' })}
            </h2>
            <p className={cm.cn(cm.textCenter, cm.textMuted, cm.mxAuto, cm.maxW('2xl'))}>
              {t(
                'landing.featuresSubtitle',
                {},
                {
                  defaultValue:
                    'Built for natural dialogue — adapts to your speed, tone, and context.',
                },
              )}
            </p>
          </div>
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
                  'glass-card',
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('transform'),
                  cm.duration(300),
                )}
              >
                <span
                  className={cm.cn(
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(12),
                    cm.w(12),
                    cm.borderWidth(),
                    f.accent === 'primary'
                      ? cm.cn(
                          cm.bgColor('primary', 20),
                          cm.borderColor('primary', undefined, 30),
                          cm.textColor('secondary'),
                        )
                      : cm.cn(
                          cm.bgColor('secondary', 20),
                          cm.borderColor('secondary', undefined, 30),
                          cm.textColor('primary'),
                        ),
                  )}
                  style={{
                    boxShadow:
                      f.accent === 'primary'
                        ? '0 0 15px color-mix(in srgb, var(--mol-color-primary) 30%, transparent)'
                        : '0 0 15px color-mix(in srgb, var(--mol-color-secondary) 30%, transparent)',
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

        {/* Live demo split — chat mockup + "speak naturally" callout */}
        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('mb', 32), cm.mxAuto, cm.maxW({ px: 1280 }))}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              'glass-card',
              cm.cornerRadius('2xl'),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 12),
              cm.borderWidth(),
              cm.borderColor('white', undefined, 10),
              cm.shadow('2xl'),
              cm.overflow('hidden'),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.roundedFull,
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.w(64),
                cm.h(64),
                cm.bgColor('secondary', 10),
                cm.blur({ px: 80 }),
                cm.pointerEvents('none'),
              )}
            />
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'lg' }),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.alignItems('center'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {/* Chat UI mockup */}
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.bgColor('background'),
                  cm.cornerRadius({ px: 24 }),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 10),
                  cm.shadow('xl'),
                  cm.maxW({ px: 320 }),
                  cm.sp('mx', 'auto'),
                  cm.w('full'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 6),
                    cm.sp('pb', 4),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('white', undefined, 5),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.roundedFull,
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(8),
                        cm.w(8),
                        cm.bgColor('primary', 30),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('xs'),
                          cm.textColor('white'),
                        )}
                      >
                        robot_2
                      </span>
                    </span>
                    <span className={cm.cn(cm.fontWeight('medium'), cm.textSize('sm'))}>
                      {t(
                        'landing.demo.assistantName',
                        { appName: APP_NAME },
                        { defaultValue: '{{appName}}' },
                      )}
                    </span>
                  </div>
                  <span
                    className={cm.cn(cm.iconGlyphFont, 'text-muted', cm.textSize('sm'))}
                    aria-hidden="true"
                  >
                    more_horiz
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
                  <ChatBubble speaker="assistant">
                    {t(
                      'landing.demoMessage1',
                      {},
                      { defaultValue: 'Hi Sarah — ready to brainstorm the new campaign?' },
                    )}
                  </ChatBubble>
                  <ChatBubble speaker="user" source="voice">
                    {t(
                      'landing.demoMessage2',
                      {},
                      { defaultValue: "Yes — let's focus on organic growth strategies for Q3." },
                    )}
                  </ChatBubble>
                  <ChatBubble speaker="assistant">
                    {t(
                      'landing.demoMessage3',
                      {},
                      {
                        defaultValue:
                          "Great. I'd start with a community-led initiative. Want me to outline the phases?",
                      },
                    )}
                  </ChatBubble>
                </div>
              </div>
              {/* Callout */}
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
                  {t('landing.naturallyTitle', {}, { defaultValue: 'Speak naturally.' })}
                </h2>
                <p className={cm.cn(cm.textMuted, cm.lineHeight('relaxed'))}>
                  {t(
                    'landing.naturallyBody',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'No trigger words. No rigid commands. {{appName}} understands context, interruptions, and the nuance of human speech — like chatting with a colleague.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-high', 50),
                    cm.borderWidth(),
                    cm.borderColor('white', undefined, 5),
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
                    <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                      {t('landing.listening', {}, { defaultValue: 'Listening…' })}
                    </span>
                    <WaveformBars
                      count={20}
                      className={cm.cn(cm.sp('mt', 1), cm.opacity(70))}
                      active
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing — glass cards, highlighted Pro with glow + scale */}
        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('mb', 24), cm.mxAuto, cm.maxW({ px: 1280 }))}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.textCenter,
              cm.sp('mb', 16),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.pricingTitle', {}, { defaultValue: 'Simple, transparent pricing' })}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.alignItems('center'),
            )}
          >
            {PLANS.map((p) => (
              <article
                key={p.key}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.position('relative'),
                  cm.sp('p', 8),
                  p.highlighted
                    ? cm.cn(
                        'glass-card',
                        cm.cornerRadius('xl'),
                        cm.borderWidth(2),
                        cm.borderColor('primary', undefined, 50),
                        cm.when({ from: 'md' }).scale(105),
                        cm.zIndex(10),
                        cm.bgColor('surface-container-high', 80),
                      )
                    : cm.cn(
                        'glass-card',
                        cm.cornerRadius('xl'),
                        cm.borderWidth(),
                        cm.borderColor('white', undefined, 5),
                      ),
                  p.highlighted
                    ? cm.shadow({
                        x: 0,
                        y: 0,
                        blur: 30,
                        color: { var: '--mol-color-primary' },
                        alpha: 15,
                      })
                    : '',
                )}
              >
                {p.highlighted ? (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('right', 0),
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('lg', 'bottom-left'),
                      cm.cornerRadius({ px: 10 }, 'top-right'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('landing.popular', {}, { defaultValue: 'Popular' })}
                  </span>
                ) : null}
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    p.highlighted ? cm.fontWeight('bold') : cm.fontWeight('medium'),
                  )}
                >
                  {t(`plans.${p.key}.name`, {}, { defaultValue: p.defaultName })}
                </h3>
                <p>
                  <span
                    className={cm.cn(cm.textSize('4xl'), cm.fontWeight('bold'), cm.tabularNumbers)}
                  >
                    {p.price}
                  </span>
                  <span className={cm.cn(cm.textMuted, cm.fontWeight('normal'), cm.textSize('lg'))}>
                    {p.unit}
                  </span>
                </p>
                <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }), cm.sp('mb', 8))}>
                  {p.perks.map((perk) => (
                    <li
                      key={perk.key}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textSize('sm'),
                        cm.textMuted,
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('secondary'),
                          cm.textSize('sm'),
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
                    cm.sp('py', 3),
                    cm.textCenter,
                    cm.cornerRadius('lg'),
                    cm.fontWeight(p.highlighted ? 'bold' : 'medium'),
                    p.highlighted
                      ? cm.cn(
                          cm.gradientDirection('r'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('secondary'),
                          cm.textColor('white'),
                          cm.shadow('lg'),
                          cm.shadowColor('primary', 20),
                          cm.when({ on: 'hover' }).opacity(90),
                        )
                      : cm.cn(
                          cm.bgColor('surface-container-high'),
                          cm.textColor('foreground'),
                          cm.borderWidth(),
                          cm.borderColor('white', undefined, 10),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.transition('colors'),
                        ),
                    cm.transition('all'),
                    cm.w('full'),
                    cm.display('block'),
                  )}
                >
                  {t(p.ctaKey, {}, { defaultValue: p.defaultCta })}
                </Link>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Footer — brand block + two link groups, hairline top border */}
      <footer
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.position('relative'),
          cm.zIndex(10),
          cm.w('full'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('white', undefined, 5),
          cm.bgColor('background'),
        )}
      >
        <div
          className={cm.cn(
            cm.mxAuto,
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.maxW({ px: 1280 }),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div className={cm.when({ from: 'md' }).columnSpan(2)}>
            <div className={cm.cn(cm.sp('mb', 4))}>
              <BrandWordmark as="span" footer size="sm" />
            </div>
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), brand: APP_NAME },
                { defaultValue: '© {{year}} {{brand}}. Think out loud.' },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textMuted,
                cm.when({ on: 'hover' }).textColor('foreground'),
                cm.transition('colors'),
                cm.w('fit'),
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
                cm.w('fit'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textMuted,
                cm.when({ on: 'hover' }).textColor('foreground'),
                cm.transition('colors'),
                cm.w('fit'),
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
                cm.w('fit'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing, Landing as LandingPage }
