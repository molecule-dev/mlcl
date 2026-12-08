import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'
import { SafeLink } from '../components/SafeLink.js'
import { StreakBadge } from '../components/StreakBadge.js'

interface FeatureSpec {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
  tone: 'primary' | 'secondary'
}

const FEATURES: ReadonlyArray<FeatureSpec> = [
  {
    icon: 'school',
    titleKey: 'landing.feature.tutor.title',
    defaultTitle: 'AI Tutor',
    bodyKey: 'landing.feature.tutor.body',
    defaultBody: 'Ask any question about any subject. Get patient, tailored explanations.',
    tone: 'primary',
  },
  {
    icon: 'style',
    titleKey: 'landing.feature.flashcards.title',
    defaultTitle: 'Smart Flashcards',
    bodyKey: 'landing.feature.flashcards.body',
    defaultBody: 'Spaced repetition that adapts to your pace for optimal memory retention.',
    tone: 'primary',
  },
  {
    icon: 'quiz',
    titleKey: 'landing.feature.quiz.title',
    defaultTitle: 'Practice Quizzes',
    bodyKey: 'landing.feature.quiz.body',
    defaultBody: 'Instant feedback with detailed explanations to correct misconceptions early.',
    tone: 'primary',
  },
  {
    icon: 'timeline',
    titleKey: 'landing.feature.progress.title',
    defaultTitle: 'Progress Tracking',
    bodyKey: 'landing.feature.progress.body',
    defaultBody: 'See your mastery grow over time with detailed, visual insights.',
    tone: 'secondary',
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  return (
    <div
      data-mol-id="page-landing"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top nav */}
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.w('full'),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface-container-low', 90),
          cm.backdropBlur('md'),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'lg' })}>
          <SafeLink
            to="/"
            data-mol-id="landing-logo"
            className={cm.flex({ align: 'center', gap: 'xs' })}
          >
            <BrandWordmark as="span" />
          </SafeLink>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.hiddenBelow('md'))}>
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container-lowest', 60),
                cm.transition('all'),
                cm.cornerRadius('lg'),
                cm.sp('px', 3),
                cm.sp('py', 2),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <SafeLink
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container-lowest', 60),
                cm.transition('all'),
                cm.cornerRadius('lg'),
                cm.sp('px', 3),
                cm.sp('py', 2),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </SafeLink>
            <SafeLink
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container-lowest', 60),
                cm.transition('all'),
                cm.cornerRadius('lg'),
                cm.sp('px', 3),
                cm.sp('py', 2),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </SafeLink>
          </div>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="landing-go-to-dashboard"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('px', 6),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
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
                data-mol-id="landing-signin"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-signup"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('landing.startLearning', {}, { defaultValue: 'Start learning free' })}
              </Link>
            </>
          )}
        </div>
      </nav>

      <main className={cm.flex1}>
        {/* Hero */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('pt', 20),
            cm.sp('pb', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.alignItems('center'),
              cm.gap(16),
              cm.when({ from: 'lg' }).gridColumns(2),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.lineHeight('tight'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.heroLead', {}, { defaultValue: 'Question everything,' })}
                <br />
                <span
                  className={cm.cn(
                    cm.textColor('transparent'),
                    cm.bgClip('text'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                  )}
                >
                  {t('landing.heroAccent', {}, { defaultValue: 'master anything' })}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.maxW('xl'),
                  'serif-text',
                  cm.textSize({ rem: 1.375 }),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.heroBody',
                  { tagline: APP_TAGLINE },
                  {
                    defaultValue:
                      'Your patient, highly knowledgeable AI tutor. Build deep understanding through Socratic dialogue, spaced repetition, and adaptive practice.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.sp('pt', 2),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="landing-cta-primary"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('lg'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.textColor('on-primary'),
                    cm.textAlign('center'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.shadow({ x: 0, y: 12, blur: 40, color: { rgb: [0, 106, 97], alpha: 0.15 } }),
                  )}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                </Link>
                <Link
                  to="/dashboard"
                  data-mol-id="landing-cta-secondary"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                  )}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    play_circle
                  </span>
                  {t('landing.heroCtaSecondary', {}, { defaultValue: 'Watch demo' })}
                </Link>
              </div>
              <div className={cm.sp('pt', 4)}>
                <StreakBadge days={42} active />
              </div>
            </div>

            {/* Hero card — white bordered frame, editorial visual, floating tutor bubble */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.display('hidden'),
                cm.when({ from: 'lg' }).display('block'),
              )}
            >
              <div
                className={cm.cn(
                  cm.aspectRatio('square'),
                  cm.w('full'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.sp('p', 6),
                  'shadow-ambient',
                  cm.position('relative'),
                  cm.overflow('visible'),
                )}
              >
                {/* Editorial visual area (stands in for the design's photo) */}
                <div
                  className={cm.cn(
                    cm.h('full'),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary-container', 20),
                    cm.gradientVia('surface-container-low'),
                    cm.gradientTo('secondary-fixed', 30),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                  )}
                >
                  {/* Decorative orbs inside the visual */}
                  <div
                    className={cm.cn(
                      cm.pointerEvents('none'),
                      cm.position('absolute'),
                      cm.offset('right', -12),
                      cm.offset('bottom', -16),
                      cm.w(72),
                      cm.h(72),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container', 30),
                      cm.blur('3xl'),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.pointerEvents('none'),
                      cm.position('absolute'),
                      cm.offset('left', -10),
                      cm.offset('top', -8),
                      cm.w(40),
                      cm.h(40),
                      cm.cornerRadius('full'),
                      cm.bgColor('secondary-fixed', 40),
                      cm.blur('2xl'),
                    )}
                    aria-hidden="true"
                  />
                </div>

                {/* Floating tutor bubble — overlaps the card's left edge */}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('left', -12),
                    cm.offset('top', '1/4'),
                    cm.bgColor('surface-container-lowest', 90),
                    cm.backdropBlur({ px: 24 }),
                    cm.sp('p', 4),
                    cm.cornerRadius('lg'),
                    cm.shadow({ x: 0, y: 12, blur: 40, color: { rgb: [0, 106, 97], alpha: 0.1 } }),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.display('flex'),
                    cm.alignItems('start'),
                    cm.gap(4),
                    cm.maxW('xs'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.roundedFull,
                      cm.bgColor('primary-container', 20),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.flexShrink(0),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                      aria-hidden="true"
                    >
                      auto_awesome
                    </span>
                  </div>
                  <div>
                    <p
                      className={cm.cn(
                        'serif-text',
                        cm.textSize('sm'),
                        cm.lineHeight('relaxed'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'landing.heroCardQuote',
                        {},
                        {
                          defaultValue:
                            '"Let\'s break down that formula again — think about what happens when x approaches zero."',
                        },
                      )}
                    </p>
                  </div>
                </div>

                {/* Glass mastery card */}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(6, 'x'),
                    cm.offset('bottom', 6),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-lowest', 90),
                    cm.backdropBlur({ px: 24 }),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.sp('p', 4),
                    cm.shadow('sm'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('mb', 2),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontWeight('bold'),
                        cm.textColor('secondary'),
                      )}
                    >
                      {t('landing.heroCardMastery', {}, { defaultValue: 'Calculus II — mastery' })}
                    </p>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.textColor('primary'),
                      )}
                    >
                      72%
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.w('full'),
                      cm.overflow('hidden'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-highest'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.w({ percent: 72 }),
                        cm.cornerRadius('full'),
                        cm.gradientDirection('r'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('inverse-primary'),
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.sp('mt', -40),
              cm.sp('mr', -40),
              cm.offset('top', 0),
              cm.offset('right', 0),
              cm.zIndex(0),
              cm.w({ px: 800 }),
              cm.h({ px: 800 }),
              cm.cornerRadius('full'),
              cm.bgColor('primary-container', 5),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
        </section>

        {/* Streak banner */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 20),
            cm.bgColor('secondary-fixed-dim', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              local_fire_department
            </span>
            <p
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.letterSpacing('wide'),
                cm.textAlign('center'),
              )}
            >
              {t(
                'landing.streakBannerLead',
                {},
                {
                  defaultValue: 'Join 50,000+ students on a streak — average ',
                },
              )}
              <span
                className={[
                  cm.textColor('secondary'),
                  cm.fontWeight('extrabold'),
                  'text-glow-secondary',
                ].join(' ')}
              >
                {t('landing.streakBannerMid', {}, { defaultValue: '42-day' })}
              </span>
              {t('landing.streakBannerTail', {}, { defaultValue: ' streak' })}
            </p>
          </div>
        </section>

        {/* Feature cards */}
        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 24), cm.bgColor('surface-container-low'))}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
            <div
              className={cm.cn(
                cm.textCenter,
                cm.sp('mb', 16),
                cm.flex({ direction: 'col', gap: 'md' }),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.featuresHeading', {}, { defaultValue: 'Deep focus, better results' })}
              </h2>
              <p
                className={cm.cn(
                  cm.maxW('2xl'),
                  cm.mxAuto,
                  'serif-text',
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.featuresBody',
                  {},
                  {
                    defaultValue:
                      'Tools designed to eliminate distraction and build lasting comprehension.',
                  },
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
              {FEATURES.map((f) => (
                <article
                  key={f.titleKey}
                  className={cm.cn(
                    cm.sp('p', 8),
                    'group',
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                    cm.transition('shadow'),
                    cm.when({ on: 'hover' }).shadow('md'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 6),
                      cm.cornerRadius('lg'),
                      cm.transition('colors'),
                      f.tone === 'secondary'
                        ? cm.cn(
                            cm.bgColor('secondary-container', 10),
                            cm.textColor('secondary-container'),
                            cm.when({ group: 'hover' }).bgColor('secondary-container', 20),
                          )
                        : cm.cn(
                            cm.bgColor('primary-container', 10),
                            cm.textColor('primary'),
                            cm.when({ group: 'hover' }).bgColor('primary-container', 20),
                          ),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                    >
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 3),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      'serif-text',
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(f.bodyKey, {}, { defaultValue: f.defaultBody })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
