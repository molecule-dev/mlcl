import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { LexletLogo } from '../components/LexletLogo.js'
import { type BoardGuess, PuzzleBoard } from '../components/PuzzleBoard.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

/** Static demo board — landing never calls /api (asserted by its spec). */
const DEMO_GUESSES: BoardGuess[] = [
  { word: 'slate', feedback: ['absent', 'present', 'absent', 'correct', 'absent'] },
  { word: 'clout', feedback: ['absent', 'correct', 'absent', 'absent', 'correct'] },
  { word: 'flint', feedback: ['absent', 'correct', 'absent', 'present', 'correct'] },
  { word: 'plant', feedback: ['correct', 'correct', 'correct', 'correct', 'correct'] },
]

/** Color-coded QWERTY preview under the demo board (design: tactile keys). */
const KEYBOARD_ROWS = [
  'Q:absent W:none E:absent R:none T:correct Y:none U:absent I:absent O:absent P:correct',
  'A:correct S:absent D:none F:absent G:none H:none J:none K:none L:correct',
] as const

const KEY_STYLES: Record<string, string> = {
  get correct() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get present() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary'),
      getClassMap().textColor('on-secondary'),
    )
  },
  get absent() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--puzzle-tile-absent' }),
      getClassMap().textColor('white'),
    )
  },
  get none() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface'),
    )
  },
}

const SHARE_PREVIEW = ['⬛⬛⬛🟩🟩', '⬛⬛⬛🟩🟩', '⬛⬛🟩⬛🟩', '🟩🟩🟩🟩🟩']

/** Guess distribution bars (design: mini chart in the stats card). */
const GUESS_DISTRIBUTION = [
  { tries: 1, count: 1, pct: 4 },
  { tries: 2, count: 6, pct: 18 },
  { tries: 3, count: 15, pct: 45 },
  { tries: 4, count: 28, pct: 85, today: true },
  { tries: 5, count: 9, pct: 28 },
  { tries: 6, count: 2, pct: 8 },
]

const RULE_CARDS = [
  {
    letter: 'W',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary'),
        getClassMap().textColor('on-primary'),
      )
    },
    get dot() {
      return getClassMap().bgColor('primary')
    },
    key: 'landing.rules.correct',
    title: 'Green means spot on',
    body: 'The letter is in the secret word and in the exact right coordinate. Keep it locked for your next guess.',
  },
  {
    letter: 'I',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary'),
        getClassMap().textColor('on-secondary'),
      )
    },
    get dot() {
      return getClassMap().bgColor('secondary')
    },
    key: 'landing.rules.present',
    title: 'Amber means close',
    body: 'The letter belongs in today’s word, but in a different position. Try shifting it into a new tile coordinate next turn.',
  },
  {
    letter: 'N',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--puzzle-tile-absent' }),
        getClassMap().textColor('white'),
      )
    },
    get dot() {
      return getClassMap().bgColor({ var: '--puzzle-tile-absent' })
    },
    key: 'landing.rules.absent',
    title: 'Gray means let it go',
    body: 'The letter is absent from today’s secret word entirely. It will automatically dim on your keyboard to preserve focus.',
  },
] as const

const TESTIMONIALS = [
  {
    key: 'landing.community.one',
    quote:
      'My wife and I do Lexlet together before turning on any morning news. It has completely replaced frantic social media scrolling with a calm, tactile puzzle ritual.',
    name: 'Marcus & Rebecca',
    place: 'Portland, OR',
    streak: '82 Days',
  },
  {
    key: 'landing.community.two',
    quote:
      'The physical button feel on mobile keyboards is astonishingly good. It feels like pressing real keys on a portable typewriter during my morning metro ride.',
    name: 'Sarah Lin',
    place: 'Architect, Toronto',
    streak: '45 Days',
  },
  {
    key: 'landing.community.three',
    quote:
      'Our engineering team has a daily Slack thread for the grid emojis. Nobody spoils the letters, but the friendly breakfast rivalry is fiercely competitive.',
    name: 'David Kim',
    place: 'Tech Lead, London',
    streak: '120 Days',
  },
] as const

/** Shared tactile keycap affordance — hard bottom shadow that presses down. */
const KEY_TACTILE = { boxShadow: '0 2px 0 0 var(--color-outline-variant)' } as const
const TILE_SHADOW = { boxShadow: 'inset 0 -2px 0 0 rgba(0, 0, 0, 0.08)' } as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const playToday = t('landing.nav.playToday', {}, { defaultValue: 'Play Today’s Puzzle' })
  const navPlayButtonClass = cm.cn(
    cm.flex({ align: 'center', justify: 'center' }),
    cm.sp('px', 4),
    cm.sp('py', 2),
    cm.textSize('xs'),
    cm.fontWeight('bold'),
    cm.display('hidden'),
    cm.when({ from: 'sm' }).display('inline-flex'),
    cm.bgColor('primary'),
    cm.textColor('on-primary'),
    cm.when({ on: 'hover' }).bgColor({ var: '--puzzle-primary-hover' }),
    cm.cornerRadius('lg'),
    cm.shadow('sm'),
    cm.transition(),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.w('full'),
          cm.bgColor('surface', 95),
          cm.backdropBlur('sm'),
          cm.shadow('sm'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.sp('px', 4),
          cm.when({ from: 'md' }).sp('px', 4),
          cm.sp('py', 3),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
        )}
      >
        <Link to="/" aria-label={`${APP_NAME} home`} className={cm.cn('group')}>
          <LexletLogo size="md" />
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 5 }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          {/* Section anchors — the icon actions to the right cover the routes
              (/how-to-play, /leaderboard, /settings). */}
          <a
            href="#how"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.nav.how', {}, { defaultValue: 'How it works' })}
          </a>
          <a
            href="#streaks"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.nav.streaks', {}, { defaultValue: 'Streaks & stats' })}
          </a>
          <a
            href="#community"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.nav.community', {}, { defaultValue: 'Leaderboard' })}
          </a>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          {/* Live streak pill */}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1.5 }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.bgColor({ var: '--color-error-container' }),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
              cm.cornerRadius('full'),
              cm.textColor('on-error-container'),
            )}
            title={t(
              'landing.streakPill.title',
              {},
              { defaultValue: '14-Day Consecutive Daily Streak' },
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.textSize('sm'), cm.userSelect('none'))}>
              🔥
            </span>
            <span
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.letterSpacing('wide'))}
            >
              {t('landing.streakPill.label', { count: 14 }, { defaultValue: 'STREAK 14' })}
            </span>
          </div>
          {/* Trailing icon actions */}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.borderWidth(undefined, 'left'),
              cm.borderColor('outline-variant'),
              cm.sp('pl', 2),
              cm.sp('ml', 1),
            )}
          >
            <Link
              to="/leaderboard"
              aria-label={t(
                'landing.icon.leaderboard',
                {},
                { defaultValue: 'Leaderboard & Statistics' },
              )}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(9),
                cm.h(9),
                cm.cornerRadius('default'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition(),
              )}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                leaderboard
              </span>
            </Link>
            <Link
              to="/how-to-play"
              aria-label={t('landing.icon.help', {}, { defaultValue: 'Help and Rules' })}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(9),
                cm.h(9),
                cm.cornerRadius('default'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition(),
              )}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                help_outline
              </span>
            </Link>
            <Link
              to="/settings"
              aria-label={t('landing.icon.settings', {}, { defaultValue: 'Game Settings' })}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(9),
                cm.h(9),
                cm.cornerRadius('default'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition(),
              )}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                settings
              </span>
            </Link>
          </div>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link to="/play" className={navPlayButtonClass} data-mol-id="landing-nav-play">
              {playToday}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('inline-flex'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                data-mol-id="landing-nav-signin"
              >
                {t('nav.signIn', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link to="/signup" className={navPlayButtonClass} data-mol-id="landing-nav-play">
                {t('nav.getStarted', {}, { defaultValue: 'Get started' })}
              </Link>
            </>
          )}
        </div>
      </header>

      <main className={cm.cn(cm.flexGrow())}>
        {/* Hero — 12-col split: value copy left, tactile demo board right */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 4),
            cm.sp('py', 8),
            cm.when({ from: 'lg' }).sp('py', 16),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(8),
              cm.alignItems('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'start', gap: 5 }),
                cm.when({ from: 'lg' }).columnSpan(6),
              )}
            >
              {/* Live indicator pill */}
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.display('inline-flex'),
                  cm.sp('px', 3.5),
                  cm.sp('py', 1.5),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('full'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(2),
                    cm.h(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.animation('pulse'),
                  )}
                  aria-hidden="true"
                />
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.hero.live',
                    { number: 428 },
                    { defaultValue: "TODAY'S PUZZLE #428 IS LIVE" },
                  )}
                </span>
                <span aria-hidden="true" className={cm.cn(cm.textColor('outline'))}>
                  •
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.fontWeight('medium'),
                  )}
                >
                  {t('landing.hero.nextIn', {}, { defaultValue: 'Next in 14h 22m' })}
                </span>
              </div>
              {/* Headline */}
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 1 }))}>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.fontWeight('extrabold'),
                    cm.textColor('on-surface'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('tight'),
                  )}
                >
                  {t('landing.hero.headline.a', {}, { defaultValue: 'One word. Every day.' })}
                  <br />
                  <span
                    className={cm.cn(
                      cm.textColor('primary'),
                      cm.textDecoration('underline'),
                      cm.decorationThickness({ px: 4 }),
                      cm.underlineOffset(6),
                      cm.decorationColor('primary-container'),
                    )}
                  >
                    {t('landing.hero.headline.b', {}, { defaultValue: 'Six tries.' })}
                  </span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('pt', 2),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.hero.subhead',
                    {},
                    {
                      defaultValue:
                        'A clean two-minute word ritual crafted for morning coffee, daily commutes, and friendly breakfast rivalries. Completely spoiler-free.',
                    },
                  )}
                </p>
              </div>
              {/* Actions */}
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'stretch', gap: 3 }),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.when({ from: 'sm' }).alignItems('center'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                )}
              >
                <Link
                  to={isAuthenticated ? '/play' : '/signup'}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                    cm.sp('px', 6),
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor({ var: '--puzzle-primary-hover' }),
                    cm.cornerRadius('lg'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('all'),
                    cm.sp('py', 3.5),
                  )}
                  data-mol-id="landing-hero-cta"
                >
                  <span>
                    {isAuthenticated
                      ? t('landing.hero.cta.play', {}, { defaultValue: 'Play Today’s Puzzle' })
                      : t('landing.hero.cta.start', {}, { defaultValue: 'Start playing free' })}
                  </span>
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/how-to-play"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.cornerRadius('lg'),
                    cm.transition('colors'),
                    cm.sp('py', 3.5),
                  )}
                  data-mol-id="landing-hero-how"
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                    style={{ fontSize: 20 }}
                  >
                    play_circle
                  </span>
                  {t('landing.hero.cta.how', {}, { defaultValue: 'How to play' })}
                </Link>
              </div>
              {/* Micro-copy */}
              <p
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.textSize('xs'),
                  cm.textColor('outline'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('wide'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  style={{ fontSize: 16 }}
                >
                  check_circle
                </span>
                {t(
                  'landing.hero.microcopy',
                  {},
                  { defaultValue: 'No account required. Free forever in your browser.' },
                )}
              </p>
              {/* Social proof grid */}
              <div
                className={cm.cn(
                  cm.sp('pt', 5),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant'),
                  cm.w('full'),
                  cm.display('grid'),
                  cm.gridColumns(3),
                  cm.gap(4),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.textColor('warning'),
                      cm.sp('mb', 0.5),
                    )}
                  >
                    {[0, 1, 2, 3, 4].map((star) => (
                      <span
                        key={star}
                        className="material-symbols-outlined"
                        style={{ fontSize: 14, fontVariationSettings: "'FILL' 1" }}
                      >
                        star
                      </span>
                    ))}
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.proof.rating', {}, { defaultValue: '4.9 / 5' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.proof.thinkers', {}, { defaultValue: '85k+ thinkers' })}
                  </p>
                </div>
                <div>
                  <div className={cm.cn(cm.textSize('sm'), cm.sp('mb', 0.5))} aria-hidden="true">
                    🔥
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.proof.streaks', {}, { defaultValue: '1.2M+' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.proof.streaksLabel', {}, { defaultValue: 'Active streaks' })}
                  </p>
                </div>
                <div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.textColor('primary'),
                      cm.sp('mb', 0.5),
                    )}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                      block
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('landing.proof.noAds', {}, { defaultValue: 'Zero Ads' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.proof.focus', {}, { defaultValue: 'Pure mental focus' })}
                  </p>
                </div>
              </div>
            </div>

            {/* Tactile demo board card */}
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(6),
                cm.display('flex'),
                cm.justifyContent('center'),
              )}
              id="game-demo"
            >
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.maxW({ px: 480 }),
                  cm.bgColor('surface'),
                  cm.borderWidth(2),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 5),
                  cm.shadow('lg'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                )}
              >
                {/* Masthead */}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('pb', 3),
                    cm.sp('mb', 4),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant'),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                    <span
                      className={cm.cn(
                        cm.w(2.5),
                        cm.h(2.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.animation('pulse'),
                      )}
                      aria-hidden="true"
                    />
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface'),
                        cm.textTransform('uppercase'),
                      )}
                    >
                      {t(
                        'landing.demo.masthead',
                        { number: 428 },
                        { defaultValue: 'Daily Lexlet #428' },
                      )}
                    </span>
                  </div>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.bgColor('primary-container', 15),
                        cm.textColor('primary'),
                        cm.cornerRadius('default'),
                      )}
                    >
                      {t('landing.demo.solvedIn', { tries: 4 }, { defaultValue: 'SOLVED IN 4' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                      )}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                        timer
                      </span>
                      01:42
                    </span>
                  </div>
                </div>
                {/* Board */}
                <div className={cm.cn(cm.maxW({ px: 320 }), cm.sp('mx', 'auto'), cm.sp('mb', 4))}>
                  <PuzzleBoard guesses={DEMO_GUESSES} animate={false} />
                </div>
                {/* Victory bar */}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 4),
                    cm.bgColor('primary-container', 30),
                    cm.borderWidth(),
                    cm.borderColor('primary', undefined, 20),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 3),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                    <span className={cm.cn(cm.textSize('lg'))} aria-hidden="true">
                      🎉
                    </span>
                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                        )}
                      >
                        {t('landing.demo.victory', {}, { defaultValue: 'Splendid! Solved in 4/6' })}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t('landing.demo.secret.before', {}, { defaultValue: 'Today’s secret:' })}{' '}
                        <strong className={cm.cn(cm.textColor('on-surface'))}>
                          {t('landing.demo.secret.word', {}, { defaultValue: 'PLANT' })}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <Link
                    to={isAuthenticated ? '/play' : '/signup'}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 1 }),
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).bgColor('primary-container'),
                      cm.cornerRadius('default'),
                      cm.shadow('sm'),
                      cm.transition(),
                    )}
                    data-mol-id="landing-demo-share"
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                      share
                    </span>
                    {t('landing.demo.share', {}, { defaultValue: 'Share Grid' })}
                  </Link>
                </div>
                {/* Color-coded keyboard preview */}
                <div
                  aria-label={t(
                    'landing.demo.keyboard',
                    {},
                    { defaultValue: 'Simulated tactile keyboard' },
                  )}
                  className={cm.cn(cm.sp('pt', 1), cm.userSelect('none'))}
                >
                  {KEYBOARD_ROWS.map((row, rowIndex) => (
                    <div
                      key={rowIndex}
                      className={cm.cn(cm.flex({ justify: 'center', gap: 1 }), cm.sp('mb', 1))}
                    >
                      {row.split(' ').map((entry) => {
                        const [letter, state] = entry.split(':')
                        return (
                          <span
                            key={letter}
                            style={KEY_TACTILE}
                            className={cm.cn(
                              cm.flex({ align: 'center', justify: 'center' }),
                              cm.w(7),
                              cm.h(9),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.cornerRadius('sm'),
                              KEY_STYLES[state] ?? KEY_STYLES.none,
                            )}
                          >
                            {letter}
                          </span>
                        )
                      })}
                    </div>
                  ))}
                  <div className={cm.cn(cm.flex({ justify: 'center', gap: 1 }))}>
                    <span
                      style={KEY_TACTILE}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.sp('px', 2),
                        cm.h(9),
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('wider'),
                        cm.cornerRadius('sm'),
                      )}
                    >
                      {t('landing.demo.enter', {}, { defaultValue: 'ENTER' })}
                    </span>
                    {['Z', 'X', 'C', 'V', 'B', 'N', 'M'].map((letter) => {
                      const state = letter === 'C' ? 'absent' : letter === 'N' ? 'correct' : 'none'
                      return (
                        <span
                          key={letter}
                          style={KEY_TACTILE}
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w(7),
                            cm.h(9),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('sm'),
                            KEY_STYLES[state],
                          )}
                        >
                          {letter}
                        </span>
                      )
                    })}
                    <span
                      role="img"
                      aria-label={t('landing.demo.backspace', {}, { defaultValue: 'Backspace' })}
                      style={KEY_TACTILE}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.sp('px', 2),
                        cm.h(9),
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface'),
                        cm.cornerRadius('sm'),
                      )}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                        backspace
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Rules — three letter-tile mechanic cards on a banded strip */}
        <section
          id="how"
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant'),
            cm.sp('py', 16),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 4))}>
            <div
              className={cm.cn(
                cm.textAlign('center'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 12),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.rules.eyebrow', {}, { defaultValue: 'Tactile Feedback' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.how.title', {}, { defaultValue: 'A tiny daily ritual' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 2),
                )}
              >
                {t(
                  'landing.rules.subtitle',
                  {},
                  {
                    defaultValue:
                      'Every guess must be a valid 5-letter word. After submitting, each tile flips to reveal how close your intuition was.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 6 }),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {RULE_CARDS.map((rule) => (
                <div
                  key={rule.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'start' }),
                    cm.bgColor('surface'),
                    cm.sp('p', 6),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.shadow('sm'),
                  )}
                >
                  <div
                    style={TILE_SHADOW}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(14),
                      cm.h(14),
                      cm.cornerRadius('lg'),
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.shadow('sm'),
                      cm.sp('mb', 4),
                      rule.tile,
                    )}
                    aria-hidden="true"
                  >
                    {rule.letter}
                  </div>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 2))}>
                    <span
                      className={cm.cn(cm.w(2.5), cm.h(2.5), cm.cornerRadius('full'), rule.dot)}
                      aria-hidden="true"
                    />
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(rule.key, {}, { defaultValue: rule.title })}
                    </h3>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`${rule.key}Body`, {}, { defaultValue: rule.body })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature bento — 4 rich cards (share, streaks, stats, offline) */}
        <section
          id="streaks"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 4),
            cm.sp('py', 16),
            cm.when({ from: 'lg' }).sp('py', 24),
          )}
        >
          <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.features.eyebrow', {}, { defaultValue: 'Thoughtful Craft' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.features.title',
                {},
                { defaultValue: 'Everything you want. Nothing to distract you.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
            >
              {t(
                'landing.features.subtitle',
                {},
                {
                  defaultValue:
                    'Designed with newspaper editorial purity. No paywalls, no pop-up video interruptions, and no algorithmic rabbit holes.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(12),
              cm.gap(6),
            )}
          >
            {/* Spoiler-free share grids */}
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', justify: 'between' }),
                cm.when({ from: 'md' }).columnSpan(6),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.shadow('sm'),
              )}
            >
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                    cm.textColor('primary'),
                    cm.sp('mb', 4),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                    share
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t(
                    'landing.features.share.title',
                    {},
                    { defaultValue: 'Spoiler-Free Share Grids' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t(
                    'landing.features.share.body',
                    {},
                    {
                      defaultValue:
                        'Brag with dignity. Your morning victory copies as pure emoji color blocks with zero leaked letters, preserving the puzzle for friends who haven’t had their coffee yet.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('pb', 2),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.sp('mb', 1),
                  )}
                >
                  <span>
                    {t(
                      'landing.features.share.previewTitle',
                      {},
                      { defaultValue: 'Lexlet #428 4/6' },
                    )}
                  </span>
                  <span
                    className={cm.cn(cm.flex({ align: 'center', gap: 1 }), cm.textColor('primary'))}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 12 }}>
                      content_copy
                    </span>
                    {t('landing.features.share.copy', {}, { defaultValue: 'Tap to copy result' })}
                  </span>
                </div>
                {SHARE_PREVIEW.map((line, i) => (
                  <p key={`${i}-${line}`} className={cm.cn(cm.textSize('base'), cm.sp('pt', 1))}>
                    {line}
                  </p>
                ))}
                <p className={cm.cn(cm.textSize('sm'), cm.sp('pt', 1))}>
                  🔥 {t('landing.features.share.streak', { count: 12 }, { defaultValue: '12' })}
                </p>
              </div>
            </div>
            {/* Streaks that matter */}
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', justify: 'between' }),
                cm.when({ from: 'md' }).columnSpan(6),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.shadow('sm'),
              )}
            >
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.bgColor({ var: '--color-error-container' }),
                    cm.textColor('error'),
                    cm.sp('mb', 4),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.textSize('xl'))}>🔥</span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t('landing.streaks.title', {}, { defaultValue: 'Streaks you hate to break' })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t(
                    'landing.features.streaks.body',
                    {},
                    {
                      defaultValue:
                        'Consecutive days build habits. With smart local time zone detection and a compassionate 24-hour buffer, an unexpected late flight won’t shatter your hard-earned pride.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('p', 4),
                  cm.bgColor({ var: '--color-error-container' }),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 30),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.bgColor('surface'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('error', undefined, 30),
                      cm.textSize('2xl'),
                      cm.shadow('sm'),
                    )}
                    aria-hidden="true"
                  >
                    🔥
                  </div>
                  <div>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-error-container'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {t(
                        'landing.features.streaks.current',
                        {},
                        { defaultValue: 'Current Streak' },
                      )}
                    </span>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(
                        'landing.features.streaks.days',
                        { count: 14 },
                        { defaultValue: '14 Days Clean' },
                      )}
                    </p>
                  </div>
                </div>
                <div className={cm.cn(cm.textAlign('right'))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 1 }),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('error'),
                      cm.bgColor('surface'),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('error', undefined, 30),
                      cm.display('inline-flex'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(1.5),
                        cm.h(1.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                      )}
                      aria-hidden="true"
                    />
                    {t('landing.features.streaks.protected', {}, { defaultValue: 'Protected 18h' })}
                  </span>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t(
                      'landing.features.streaks.best',
                      { count: 42 },
                      { defaultValue: 'Best: 42 Days' },
                    )}
                  </p>
                </div>
              </div>
            </div>
            {/* Deep performance stats */}
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', justify: 'between' }),
                cm.when({ from: 'md' }).columnSpan(7),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.shadow('sm'),
              )}
            >
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                    cm.textColor('primary'),
                    cm.sp('mb', 4),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                    bar_chart
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t(
                    'landing.features.stats.title',
                    {},
                    { defaultValue: 'Deep Performance Statistics' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t(
                    'landing.features.stats.body',
                    {},
                    {
                      defaultValue:
                        'Track your cognitive growth across weeks and seasons. Analyze your guess distribution curve, win percentage, and average solve time without logging into any third-party network.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.bgColor('surface-container-low'),
                  cm.sp('p', 4),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.sp('pb', 1),
                  )}
                >
                  {t(
                    'landing.features.stats.distribution',
                    {},
                    { defaultValue: 'Guess Distribution' },
                  )}
                </div>
                {GUESS_DISTRIBUTION.map((row) => (
                  <div
                    key={row.tries}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.sp('mt', 2),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(3),
                        row.today
                          ? cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))
                          : cm.textColor('on-surface-variant'),
                      )}
                    >
                      {row.tries}
                    </span>
                    <div
                      style={{ width: `${row.pct}%` }}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'end' }),
                        cm.h(5),
                        cm.cornerRadius('sm'),
                        cm.sp('px', 1.5),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.minW({ px: 20 }),
                        row.today
                          ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                          : cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface')),
                      )}
                    >
                      {row.today
                        ? t(
                            'landing.features.stats.today',
                            { count: row.count },
                            { defaultValue: `${row.count} (Today)` },
                          )
                        : row.count}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/* Commuter & offline ready */}
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', justify: 'between' }),
                cm.when({ from: 'md' }).columnSpan(5),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.shadow('sm'),
              )}
            >
              <div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                    cm.textColor('primary'),
                    cm.sp('mb', 4),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                    subway
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t(
                    'landing.features.offline.title',
                    {},
                    { defaultValue: 'Commuter & Offline Ready' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t(
                    'landing.features.offline.body',
                    {},
                    {
                      defaultValue:
                        'Subway tunnels, airplane cabins, or countryside retreats. Lexlet caches each day’s challenge seamlessly. Play with zero cellular bars—it syncs when you reconnect.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('p', 4),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 2.5 }))}>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                    style={{ fontSize: 20 }}
                  >
                    wifi_off
                  </span>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(
                        'landing.features.offline.engine',
                        {},
                        { defaultValue: 'Offline PWA Engine' },
                      )}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'landing.features.offline.footprint',
                        {},
                        { defaultValue: 'Under 250kb footprint' },
                      )}
                    </p>
                  </div>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                    cm.bgColor('primary-container', 30),
                    cm.borderWidth(),
                    cm.borderColor('primary', undefined, 20),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.cornerRadius('default'),
                  )}
                >
                  {t('landing.features.offline.instant', {}, { defaultValue: 'Instant' })}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Community — testimonials with streak chips */}
        <section
          id="community"
          className={cm.cn(
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.sp('py', 16),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 4))}>
            <div
              className={cm.cn(
                cm.textAlign('center'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 12),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.community.eyebrow', {}, { defaultValue: 'Morning Society' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.community.title',
                  {},
                  { defaultValue: 'Loved by breakfast thinkers everywhere.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 2),
                )}
              >
                {t(
                  'landing.community.subtitle',
                  {},
                  {
                    defaultValue:
                      'Because everyone plays the same word, the leaderboard is a daily group portrait: how many solved it, in how many guesses, and which streaks are still standing. Over one million daily solvers start their morning mental gears turning with Lexlet.',
                  },
                )}
              </p>
            </div>
            <div className={cm.cn(cm.flex({ justify: 'center' }), cm.sp('mb', 10))}>
              <Link
                to={isAuthenticated ? '/leaderboard' : '/signup'}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--puzzle-primary-hover' }),
                  cm.cornerRadius('lg'),
                  cm.shadow('sm'),
                  cm.transition(),
                )}
                data-mol-id="landing-community-cta"
              >
                {t('landing.community.cta', {}, { defaultValue: 'See the leaderboard' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 6 }),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {TESTIMONIALS.map((item) => (
                <div
                  key={item.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col', justify: 'between' }),
                    cm.bgColor('surface'),
                    cm.sp('p', 6),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.shadow('sm'),
                  )}
                >
                  <blockquote
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('relaxed'),
                      cm.sp('mb', 6),
                    )}
                  >
                    “{t(item.key, {}, { defaultValue: item.quote })}”
                  </blockquote>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.sp('pt', 4),
                    )}
                  >
                    <div>
                      <h4
                        className={cm.cn(
                          cm.textSize('lg'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {item.name}
                      </h4>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {item.place}
                      </p>
                    </div>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.bgColor({ var: '--color-error-container' }),
                        cm.borderWidth(),
                        cm.borderColor('error', undefined, 30),
                        cm.cornerRadius('default'),
                        cm.textColor('on-error-container'),
                      )}
                    >
                      🔥 {item.streak}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA — dark rounded band with glow blobs */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 4), cm.sp('py', 16))}
        >
          <div
            className={cm.cn(
              cm.bgColor('inverse-surface'),
              cm.textColor('inverse-on-surface'),
              cm.cornerRadius('2xl'),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 14),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.shadow('xl'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('top', -20),
                cm.w(80),
                cm.h(80),
                cm.bgColor('primary', 20),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -20),
                cm.offset('bottom', -20),
                cm.w(80),
                cm.h(80),
                cm.bgColor('secondary', 15),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center' }),
                cm.position('relative'),
                cm.zIndex(10),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.textAlign('center'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('white', 10),
                  cm.textColor('primary-container'),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 15),
                  cm.sp('mb', 6),
                )}
              >
                <span aria-hidden="true">🔥</span>
                <span>
                  {t('landing.cta.reset', {}, { defaultValue: 'DAILY RESET IN 14H 22M' })}
                </span>
              </div>
              <h2
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 4),
                  cm.textColor('white'),
                )}
              >
                {t('landing.cta.title', {}, { defaultValue: 'Ready for today’s mystery?' })}
                <br />
                <span className={cm.cn(cm.textColor('primary-container'))}>
                  {t(
                    'landing.cta.subtitle',
                    { number: 428 },
                    { defaultValue: 'Puzzle #428 is waiting.' },
                  )}
                </span>
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('surface-dim'),
                  cm.maxW('lg'),
                  cm.sp('mb', 8),
                )}
              >
                {t(
                  'landing.cta.body',
                  {},
                  {
                    defaultValue:
                      'Join 85,000+ minds solving right now. Six rows, five letters, infinite fun. No sign-up barrier. Six tries. No spoilers. See you tomorrow.',
                  },
                )}
              </p>
              <Link
                to={isAuthenticated ? '/play' : '/signup'}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 3 }),
                  cm.sp('px', 8),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--puzzle-primary-hover' }),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.transition('all'),
                  cm.sp('py', 4),
                )}
                data-mol-id="landing-bottom-cta"
              >
                <span>
                  {isAuthenticated
                    ? t('landing.cta.play', {}, { defaultValue: 'Start Playing Now — Free' })
                    : t('landing.cta.start', {}, { defaultValue: 'Play your first word' })}
                </span>
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Landing
