import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'

const FEATURES = [
  {
    key: 'daily_lessons',
    defaultTitle: 'Daily lessons',
    defaultBody:
      'Five-minute drills built around your goal — spaced repetition keeps every word in earshot.',
    icon: 'today',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'speaking',
    defaultTitle: 'Speaking practice',
    defaultBody:
      'Native-quality TTS plus speech-recognition pronunciation checks for every new phrase.',
    icon: 'mic',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'vocabulary',
    defaultTitle: 'Living vocabulary',
    defaultBody:
      'Words you stumble on come back tomorrow, then next week, then never — until you choose them.',
    icon: 'menu_book',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
  },
  {
    key: 'community',
    defaultTitle: 'Friends leaderboard',
    defaultBody:
      'Weekly XP race with the people you care about. Streaks reward consistency, not cramming.',
    icon: 'emoji_events',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
] as const

const LANGUAGES = [
  { code: 'es', flag: '🇪🇸', name: 'Spanish' },
  { code: 'fr', flag: '🇫🇷', name: 'French' },
  { code: 'ja', flag: '🇯🇵', name: 'Japanese' },
  { code: 'ko', flag: '🇰🇷', name: 'Korean' },
  { code: 'de', flag: '🇩🇪', name: 'German' },
  { code: 'it', flag: '🇮🇹', name: 'Italian' },
  { code: 'pt', flag: '🇵🇹', name: 'Portuguese' },
  { code: 'zh', flag: '🇨🇳', name: 'Mandarin' },
  { code: 'ru', flag: '🇷🇺', name: 'Russian' },
  { code: 'ar', flag: '🇸🇦', name: 'Arabic' },
  { code: 'hi', flag: '🇮🇳', name: 'Hindi' },
  { code: 'nl', flag: '🇳🇱', name: 'Dutch' },
  { code: 'sv', flag: '🇸🇪', name: 'Swedish' },
  { code: 'tr', flag: '🇹🇷', name: 'Turkish' },
] as const

const STATS = [
  { key: 'learners', value: '2M+', defaultLabel: 'Active learners' },
  { key: 'languages', value: '50+', defaultLabel: 'Languages' },
  { key: 'improvement', value: '98%', defaultLabel: 'See improvement' },
  { key: 'minutes', value: '15m', defaultLabel: 'A day needed' },
] as const

// Quiz-card answer options for the hero composition (design copy). The
// second option renders in the "correct" state with a check badge.
const QUIZ_OPTIONS = [
  { key: 'perro', label: 'El perro', correct: false },
  { key: 'gato', label: 'El gato', correct: true },
  { key: 'bebe', label: 'bebe', correct: false },
  { key: 'leche', label: 'leche', correct: false },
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
      {/* Top navigation — frosted bar (design: white/80 blur, h-16) */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('mx', 'auto'),
            cm.h(16),
          )}
        >
          <BrandWordmark size="md" />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ from: 'sm' }).display('inline-flex'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('full'),
                  cm.shadow('sm'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.when({ on: 'hover' }).shadow('md'),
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
                    cm.display('hidden'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ from: 'sm' }).display('inline-flex'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-start-free"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('full'),
                    cm.shadow('sm'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className={cm.sp('pb', 16)}>
        {/* Hero split — headline with squiggle accent + floating quiz card */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.when({ from: 'md' }).sp('py', 20),
            cm.when({ from: 'lg' }).sp('py', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
              cm.when({ from: 'lg' }).flexDirection('row'),
              cm.when({ from: 'lg' }).alignItems('center'),
              cm.when({ from: 'lg' }).gap(16),
            )}
          >
            {/* Left content — 55% */}
            <div
              className={cm.cn(
                cm.stack(8),
                cm.position('relative'),
                cm.zIndex(10),
                cm.w('full'),
                cm.textAlign('center'),
                cm.when({ from: 'lg' }).w({ percent: 55 }),
                cm.when({ from: 'lg' }).textAlign('left'),
              )}
            >
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                )}
              >
                {t('landing.heroTitleLeading', {}, { defaultValue: 'Speak the world' })}{' '}
                <span
                  className={cm.cn(
                    cm.position('relative'),
                    cm.display('inline-block'),
                    cm.textColor('primary'),
                  )}
                >
                  {t('landing.heroTitleAccent', {}, { defaultValue: 'fluently' })}
                  <svg
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', -2),
                      cm.offset('left', 0),
                      cm.h(3),
                      cm.w('full'),
                      cm.textColor('secondary'),
                      cm.when({ from: 'md' }).offset('bottom', -4),
                      cm.when({ from: 'md' }).h(5),
                    )}
                    preserveAspectRatio="none"
                    viewBox="0 0 200 20"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,10 Q100,20 200,0"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeWidth="8"
                    />
                  </svg>
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.mxAuto,
                  cm.maxW('2xl'),
                  cm.textSize('lg'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ from: 'md' }).textSize('xl'),
                  cm.when({ from: 'lg' }).sp('mx', 0),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'Playful, encouraging, and rhythmic language learning. Master a new language in just 15 minutes a day with our proven, gamified method.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.when({ from: 'lg' }).justifyContent('start'),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="hero-start-learning"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.display('inline-flex'),
                    cm.w('full'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-primary'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 30),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'active' }).scale(95),
                    cm.when({ from: 'sm' }).w('auto'),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start a 7-day streak' })}
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('xl'),
                      cm.transition('transform'),
                      cm.when({ group: 'hover' }).rotate(12),
                    )}
                    aria-hidden="true"
                  >
                    auto_awesome
                  </span>
                </Link>
                <a
                  href="#how-it-works"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.display('inline-flex'),
                    cm.w('full'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-lowest'),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'active' }).scale(95),
                    cm.when({ from: 'sm' }).w('auto'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                    play_circle
                  </span>
                  {t('landing.heroHow', {}, { defaultValue: 'See how it works' })}
                </a>
              </div>
              {/* Social proof — learner stack + rating */}
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
                  cm.sp('pt', 6),
                  cm.when({ from: 'lg' }).justifyContent('start'),
                )}
              >
                <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
                  {/* Deliberate non-replication: the design hotlinks portrait
                      photos; we render initial tiles instead. */}
                  {['AM', 'JK', 'RS'].map((initials) => (
                    <span
                      key={initials}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(10),
                        cm.w(10),
                        cm.cornerRadius('full'),
                        cm.borderWidth(2),
                        cm.borderColor('surface'),
                        cm.bgColor('primary-container'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('bold'),
                        cm.textColor('on-primary-container'),
                        cm.shadow('sm'),
                      )}
                      aria-hidden="true"
                    >
                      {initials}
                    </span>
                  ))}
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(10),
                      cm.w(10),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface'),
                      cm.bgColor('surface-secondary'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.shadow('sm'),
                    )}
                    aria-hidden="true"
                  >
                    2M+
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.textSize('sm'))}>
                  <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.textColor('secondary'))}>
                    {['star', 'star', 'star', 'star', 'star_half'].map((icon, i) => (
                      <span
                        key={i}
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        {icon}
                      </span>
                    ))}
                  </div>
                  <span
                    className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface-variant'))}
                  >
                    {t(
                      'landing.proof.stars',
                      { rating: '4.9' },
                      { defaultValue: '{{rating}} stars from learners' },
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Right content — floating quiz composition */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.display('flex'),
                cm.h({ px: 400 }),
                cm.w('full'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.when({ from: 'md' }).h({ px: 500 }),
                cm.when({ from: 'lg' }).h({ px: 600 }),
                cm.when({ from: 'lg' }).w({ percent: 45 }),
              )}
              aria-hidden="true"
            >
              {/* Background blobs */}
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('tr'),
                  cm.gradientFrom('surface-secondary'),
                  cm.gradientTo('primary-light'),
                  cm.opacity(40),
                  cm.blur('3xl'),
                )}
              />
              {/* Main floating quiz card */}
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.position('relative'),
                  cm.zIndex(20),
                  cm.w(72),
                  cm.rotate(-2),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface'),
                  cm.shadow('2xl'),
                  cm.transition('transform'),
                  cm.duration(500),
                  cm.when({ on: 'hover' }).rotate(0),
                  cm.when({ from: 'md' }).w(80),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.flex({ justify: 'between', align: 'center' }),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.h(2),
                      cm.w(8),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-high'),
                    )}
                  />
                  <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                    close
                  </span>
                </div>
                <div className={cm.cn(cm.textCenter, cm.sp('mb', 6))}>
                  <h3 className={cm.cn(cm.sp('mb', 2), cm.textSize('xl'), cm.fontWeight('bold'))}>
                    {t('landing.quiz.prompt', {}, { defaultValue: 'Translate this sentence' })}
                  </h3>
                  <div
                    className={cm.cn(
                      cm.sp('p', 4),
                      cm.display('inline-block'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-secondary'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('medium'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t('landing.quiz.sentence', {}, { defaultValue: '“The cat drinks milk”' })}
                    </span>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.display('grid'),
                    cm.gridColumns(2),
                    cm.gap(3),
                  )}
                >
                  {QUIZ_OPTIONS.map((option) =>
                    option.correct ? (
                      <span
                        key={option.key}
                        className={cm.cn(
                          cm.sp('p', 3),
                          cm.textCenter,
                          cm.position('relative'),
                          cm.translateY(-0.5),
                          cm.cornerRadius('xl'),
                          cm.borderWidth(2),
                          cm.borderColor('success'),
                          cm.bgColor('success', 10),
                          cm.fontWeight('bold'),
                          cm.textColor('success'),
                          cm.shadow({
                            x: 0,
                            y: 4,
                            blur: 0,
                            spread: 0,
                            color: { var: '--mol-color-success' },
                          }),
                        )}
                      >
                        {t(`landing.quiz.option.${option.key}`, {}, { defaultValue: option.label })}
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.position('absolute'),
                            cm.offset('top', -3),
                            cm.offset('right', -3),
                            cm.h(6),
                            cm.w(6),
                            cm.cornerRadius('full'),
                            cm.bgColor('success'),
                            cm.textColor('surface'),
                            cm.shadow('md'),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('sm'),
                              cm.fontWeight('bold'),
                            )}
                          >
                            check
                          </span>
                        </span>
                      </span>
                    ) : (
                      <span
                        key={option.key}
                        className={cm.cn(
                          cm.sp('p', 3),
                          cm.textCenter,
                          cm.fontWeight('medium'),
                          cm.cornerRadius('xl'),
                          cm.borderWidth(2),
                          cm.borderColor('outline-variant', undefined, 40),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(`landing.quiz.option.${option.key}`, {}, { defaultValue: option.label })}
                      </span>
                    ),
                  )}
                </div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.w('full'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h('full'),
                      cm.w('3/4'),
                      cm.cornerRadius('full'),
                      cm.bgColor('success'),
                    )}
                  />
                </div>
              </div>
              {/* Floating decorative elements */}
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.position('absolute'),
                  cm.offset('top', '1/4'),
                  cm.offset('left', -2),
                  cm.zIndex(30),
                  cm.animation('bounce'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.shadow('lg'),
                  cm.when({ from: 'md' }).offset('left', -6),
                  '[animation-duration:3s]',
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--parlance-xp' }))}>
                  bolt
                </span>
                <span
                  className={cm.cn(cm.fontWeight('bold'), cm.textColor({ var: '--parlance-xp' }))}
                >
                  {t('landing.quiz.xpPill', {}, { defaultValue: '+10 XP' })}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', '1/4'),
                  cm.offset('right', -2),
                  cm.zIndex(10),
                  cm.animation('pulse'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface'),
                  cm.sp('p', 3),
                  cm.textSize('2xl'),
                  cm.shadow('xl'),
                  cm.when({ from: 'md' }).offset('right', -4),
                  '[animation-duration:4s]',
                )}
              >
                🇪🇸
              </div>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', '1/3'),
                  cm.offset('right', 0),
                  cm.h(12),
                  cm.w(12),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary'),
                  cm.opacity(20),
                  cm.blur('xl'),
                  cm.when({ from: 'md' }).offset('right', 8),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', '1/3'),
                  cm.offset('left', 4),
                  cm.h(16),
                  cm.w(16),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.opacity(20),
                  cm.blur('xl'),
                  cm.when({ from: 'md' }).offset('left', 12),
                )}
              />
            </div>
          </div>
        </section>

        {/* Stats band — purple gradient strip with white numerals */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-light'),
            cm.sp('py', 12),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.gap(8),
                cm.textAlign('center'),
                cm.textColor('on-primary'),
                cm.when({ from: 'md' }).gridColumns(4),
              )}
            >
              {STATS.map((stat) => (
                <div key={stat.key}>
                  <div
                    className={cm.cn(
                      cm.sp('mb', 2),
                      cm.textSize('4xl'),
                      cm.fontWeight('black'),
                      cm.letterSpacing('tight'),
                      cm.when({ from: 'md' }).textSize('5xl'),
                    )}
                  >
                    {stat.value}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('primary-fixed'),
                    )}
                  >
                    {t(`landing.stat.${stat.key}`, {}, { defaultValue: stat.defaultLabel })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Languages strip — kept from the app surface (e2e-covered) */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              cm.sp('mb', 8),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.languagesEyebrow', {}, { defaultValue: 'Pick a language' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.textCenter,
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.languagesHeading',
                {},
                { defaultValue: 'Fourteen languages, one daily habit' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'sm' }),
              cm.gridColumns(2),
              cm.when({ from: 'sm' }).gridColumns(4),
              cm.when({ from: 'lg' }).gridColumns(7),
            )}
          >
            {LANGUAGES.map((lang) => (
              <div
                key={lang.code}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                )}
              >
                <span className={cm.cn(cm.textSize('3xl'))} aria-hidden="true">
                  {lang.flag}
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {t(`landing.language.${lang.code}`, {}, { defaultValue: lang.name })}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Feature grid — kept from the app surface; anchors the hero's
            "See how it works" CTA. */}
        <section
          id="how-it-works"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
        >
          <h2
            className={cm.cn(
              cm.sp('mb', 4),
              cm.textCenter,
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.when({ from: 'md' }).textSize('4xl'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'A practice loop that respects your time' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.textCenter,
              cm.sp('mb', 12),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            {t(
              'landing.featuresSubheading',
              {},
              {
                defaultValue:
                  'Designed for adults with thirty minutes a day, not thirty hours a week.',
              },
            )}
          </p>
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
                  'group',
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface'),
                    cm.shadow('sm'),
                    cm.transition('transform'),
                    cm.when({ group: 'hover' }).scale(110),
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
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA strip */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.gradientDirection('br'),
            cm.gradientFrom('surface'),
            cm.gradientTo('primary-container', 40),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('4xl'),
                cm.sp('mb', 4),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Ready to find your accent?' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('lg'),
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
                  defaultValue: 'No card needed. Drop your email, pick a language, start tomorrow.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="cta-start-streak"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.fontWeight('semibold'),
                cm.textColor('on-primary'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 30),
                cm.transition('all'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start a 7-day streak' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer — rounded-top tinted panel (design: rounded-t-[32px] #f5f3ff) */}
      <footer
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.cornerRadius({ rem: 2 }, 'top'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-secondary'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pt', 8))}>
          <div className={cm.cn(cm.sp('pb', 6), cm.flex({ justify: 'center' }))}>
            <BrandWordmark footer />
          </div>
          <Footer className={cm.when({ important: true }).bgColor('surface-secondary')} />
          <p className={cm.cn(cm.sp('mt', 4), cm.sp('pb', 8), cm.textCenter, cm.textSize('sm'))}>
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}. Built for adult learners.' },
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
