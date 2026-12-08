import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { QuizCard } from '../components/QuizCard.js'
import { SparqLogo } from '../components/SparqLogo.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const SAMPLE_QUIZZES = [
  {
    id: 'sample-1',
    title: 'World Capitals: Sprint Edition',
    category: 'Geography',
    questions: 12,
    plays: 4280,
    durationMinutes: 5,
    difficulty: 'easy' as const,
    iconGlyph: 'public',
    hue: 'sky' as const,
    authorName: 'Maya Pereira',
    authorAvatarSeed: 'maya',
  },
  {
    id: 'sample-2',
    title: 'Music Theory: Chords & Cadences',
    category: 'Music',
    questions: 20,
    plays: 1890,
    durationMinutes: 9,
    difficulty: 'medium' as const,
    iconGlyph: 'music_note',
    hue: 'rose' as const,
    authorName: 'Jules Okafor',
    authorAvatarSeed: 'jules',
  },
  {
    id: 'sample-3',
    title: 'Periodic Table Speed Drill',
    category: 'Science',
    questions: 30,
    plays: 9120,
    durationMinutes: 12,
    difficulty: 'hard' as const,
    iconGlyph: 'science',
    hue: 'emerald' as const,
    authorName: 'Dr. Lin Tao',
    authorAvatarSeed: 'lintao',
  },
]

const FEATURE_TILES = [
  {
    glyph: 'bolt',
    title: 'Live multiplayer',
    body: 'Spin up a lobby, share a 6-letter code, and watch the leaderboard ignite in real time.',
  },
  {
    glyph: 'auto_awesome',
    title: 'AI quiz builder',
    body: 'Paste your notes — {{appName}} drafts question banks with answer keys you can edit in seconds.',
  },
  {
    glyph: 'local_fire_department',
    title: 'Streaks & badges',
    body: 'Earn streak multipliers, claim daily flames, and chase achievements across every category.',
  },
]

const CATEGORY_CHIPS = [
  'Science',
  'History',
  'Pop Culture',
  'Geography',
  'Sports',
  'Art',
  'Tech',
  'Literature',
]

const HERO_MOCKUP_ANSWERS = [
  {
    letter: 'A',
    label: 'Sydney',
    get bar() {
      return getClassMap().bgColor('primary')
    },
    get letter_text() {
      return getClassMap().textColor('primary')
    },
    get hover() {
      return getClassMap().when({ group: 'hover' }).textColor('primary')
    },
  },
  {
    letter: 'B',
    label: 'Melbourne',
    get bar() {
      return getClassMap().bgColor('blue-500')
    },
    get letter_text() {
      return getClassMap().textColor('blue-600')
    },
    get hover() {
      return getClassMap().when({ group: 'hover' }).textColor('blue-600')
    },
  },
  {
    letter: 'C',
    label: 'Canberra',
    get bar() {
      return getClassMap().bgColor('amber-400')
    },
    get letter_text() {
      return getClassMap().textColor('amber-700')
    },
    get hover() {
      return getClassMap().when({ group: 'hover' }).textColor('amber-700')
    },
  },
  {
    letter: 'D',
    label: 'Brisbane',
    get bar() {
      return getClassMap().bgColor('emerald-500')
    },
    get letter_text() {
      return getClassMap().textColor('emerald-600')
    },
    get hover() {
      return getClassMap().when({ group: 'hover' }).textColor('emerald-600')
    },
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
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 4),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <Link to="/" aria-label={`${APP_NAME} home`}>
          <SparqLogo size="md" />
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 6 }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#popular"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.nav.popular', {}, { defaultValue: 'Popular quizzes' })}
          </a>
          <a
            href="#hosts"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.nav.hosts', {}, { defaultValue: 'For hosts' })}
          </a>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/discover"
              data-mol-id="landing-go-to-dashboard"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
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
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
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
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('colors'),
                )}
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('px', 8),
            cm.sp('pt', 16),
            cm.sp('pb', 12),
          )}
        >
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -32),
              cm.offset('right', -24),
              cm.w({ px: 480 }),
              cm.h({ px: 480 }),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 30),
              cm.gradientTo('amber-400', 20),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -24),
              cm.offset('left', -32),
              cm.w({ px: 420 }),
              cm.h({ px: 420 }),
              cm.cornerRadius('full'),
              cm.bgColor('tertiary', 30),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.sp('mx', 'auto'),
              cm.display('grid'),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(12),
              cm.when({ from: 'lg' }).gap(16),
              cm.alignItems('center'),
              cm.maxW('7xl'),
            )}
          >
            <div>
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 4),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary-container', 40),
                  cm.textColor('primary'),
                  cm.borderWidth(),
                  cm.borderColor('primary', undefined, 20),
                  cm.sp('mb', 6),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  aria-hidden="true"
                >
                  bolt
                </span>
                {t('landing.eyebrow', {}, { defaultValue: 'Ignite every answer' })}
              </span>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('headline'),
                  cm.sp('mb', 6),
                  cm.textColor('on-background'),
                )}
              >
                {t('landing.hero.line1', {}, { defaultValue: 'Quizzes that actually' })}
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('primary'),
                    cm.gradientVia('tertiary'),
                    cm.gradientTo('amber-500'),
                    cm.bgClip('text'),
                    cm.textColor('transparent'),
                  )}
                >
                  {t('landing.hero.line2', {}, { defaultValue: 'spark the room.' })}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('2xl'),
                  cm.sp('mb', 8),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.hero.subhead',
                  {},
                  {
                    defaultValue:
                      'Build playful question packs, host live games with a join code, and watch your classroom or game night light up with streaks, badges, and leaderboards.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 3 }),
                  cm.flexWrap('wrap'),
                  cm.sp('pt', 2),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 8),
                    cm.sp('py', 3.5),
                    cm.cornerRadius('xl'),
                    cm.textSize('lg'),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-primary'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-dark'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 30),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'hover' }).shadowColor('primary', 40),
                    cm.transition('shadow'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                    play_arrow
                  </span>
                  {t('landing.hero.ctaPrimary', {}, { defaultValue: 'Start hosting free' })}
                </Link>
                <Link
                  to="/discover"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.sp('px', 8),
                    cm.sp('py', 3.5),
                    cm.cornerRadius('xl'),
                    cm.textSize('lg'),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    // text-primary-dark, NOT text-primary — #7c3aed on
                    // bg-surface-container-highest #e9d5ff is 4.18:1 (axe
                    // serious, ≥4.5:1 at 18px); #5b21b6 = 6.60:1.
                    cm.bgColor('surface-container-highest'),
                    cm.textColor('primary-dark'),
                    cm.when({ on: 'hover' }).bgColor('surface-variant'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.hero.ctaSecondary', {}, { defaultValue: 'Try a sample quiz' })}
                </Link>
              </div>
              <div className={cm.sp('pt', 8)}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.letterSpacing('wide'),
                    cm.textTransform('uppercase'),
                  )}
                >
                  {t(
                    'landing.hero.proofUsers',
                    { count: '50,000' },
                    { defaultValue: '{{count}}+ quizzes played daily' },
                  )}
                </p>
              </div>
            </div>

            {/* Game board mockup */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.sp('px', 4),
                cm.when({ from: 'lg' }).sp('px', 0),
              )}
            >
              <div
                className={cm.cn(
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-dark'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 8),
                  cm.shadow('2xl'),
                  cm.shadowColor('primary', 25),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                )}
                data-mol-id="hero-game-board"
              >
                {/* Timer bar */}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 0),
                    cm.offset('left', 0),
                    cm.w('full'),
                    cm.h(1.5),
                    cm.bgColor('surface', 20),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h('full'),
                      cm.bgColor('amber-400'),
                      cm.w('3/4'),
                      cm.cornerRadius('full', 'right'),
                    )}
                  />
                </div>
                <div
                  className={cm.cn(
                    cm.bgColor('surface', 70),
                    cm.backdropBlur('xl'),
                    cm.sp('p', 6),
                    cm.cornerRadius('xl'),
                    cm.sp('mt', 4),
                    cm.sp('mb', 8),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.fontFamily('headline'),
                      cm.fontWeight('bold'),
                      cm.textSize('xl'),
                      cm.textColor('on-background'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t(
                      'landing.mockup.question',
                      {},
                      { defaultValue: 'What is the capital of Australia?' },
                    )}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'landing.mockup.meta',
                      {
                        category: t('landing.mockup.category', {}, { defaultValue: 'Geography' }),
                        difficulty: t('landing.mockup.difficulty', {}, { defaultValue: 'Medium' }),
                      },
                      { defaultValue: '{{category}} • {{difficulty}}' },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.grid({ cols: 1, gap: 3 }),
                    cm.when({ from: 'sm' }).gridColumns(2),
                    cm.when({ from: 'sm' }).gap(4),
                  )}
                >
                  {HERO_MOCKUP_ANSWERS.map((answer) => (
                    <div
                      key={answer.letter}
                      className={cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.sp('p', 4),
                        cm.cornerRadius('xl'),
                        cm.shadow('sm'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.position('relative'),
                        cm.overflow('hidden'),
                        'group',
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('left', 0),
                          cm.offset('top', 0),
                          cm.offset('bottom', 0),
                          cm.w(1.5),
                          answer.bar,
                        )}
                      />
                      <span
                        className={cm.cn(
                          cm.w(8),
                          cm.h(8),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface-container'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.fontFamily('headline'),
                          cm.fontWeight('bold'),
                          cm.flexShrink(0),
                          answer.letter_text,
                        )}
                      >
                        {answer.letter}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontWeight('medium'),
                          answer.hover,
                          cm.transition('colors'),
                        )}
                      >
                        {t(
                          `landing.mockup.answer${answer.letter}`,
                          {},
                          { defaultValue: answer.label },
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Floating XP badge */}
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', -2),
                  cm.when({ from: 'lg' }).offset('right', -4),
                  cm.offset('top', -4),
                  cm.when({ from: 'lg' }).offset('top', -6),
                  cm.bgColor('amber-400'),
                  cm.textColor('amber-950'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.rotate(6),
                  cm.shadow('lg'),
                )}
              >
                {t('landing.mockup.xp', { xp: 150 }, { defaultValue: '+{{xp}} XP' })}
              </div>
            </div>
          </div>
        </section>

        {/* Categories row */}
        <section
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 12), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
        >
          <div className={cm.cn(cm.flex({ justify: 'center', wrap: 'wrap', gap: 3 }))}>
            {CATEGORY_CHIPS.map((chip) => (
              <Link
                key={chip}
                to="/discover"
                className={cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.textColor('primary'),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.fontFamily('headline'),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
                  cm.when({ on: 'hover' }).textColor('on-primary-container'),
                  cm.transition('colors'),
                )}
              >
                {t(`landing.category.${chip}`, {}, { defaultValue: chip })}
              </Link>
            ))}
          </div>
        </section>

        <section
          id="features"
          className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
        >
          <div className={cm.sp('mb', 10)}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('black'),
                cm.textColor('primary'),
              )}
            >
              {t('common.whatYouGet', {}, { defaultValue: 'What you get' })}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.sp('mt', 2),
              )}
            >
              {t(
                'landing.features.heading',
                {},
                { defaultValue: 'A quiz studio that fits the way you teach and play.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {FEATURE_TILES.map((tile) => (
              <div
                key={tile.glyph}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('3xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.bgColor('surface-container-lowest'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('2xl'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('tertiary'),
                    cm.textColor('white'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 20),
                    cm.sp('mb', 4),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{tile.glyph}</span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t(`landing.features.${tile.glyph}.title`, {}, { defaultValue: tile.title })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    `landing.features.${tile.glyph}.body`,
                    { appName: APP_NAME },
                    { defaultValue: tile.body },
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="popular"
          className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'end', justify: 'between' }),
              cm.sp('mb', 8),
              cm.flexWrap('wrap'),
              cm.gap(4),
            )}
          >
            <div>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.popular.eyebrow', {}, { defaultValue: 'Popular this week' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('headline'),
                  cm.letterSpacing('tight'),
                  cm.sp('mt', 2),
                )}
              >
                {t(
                  'landing.popular.heading',
                  {},
                  { defaultValue: 'Drop into a quiz hosts are running today.' },
                )}
              </h2>
            </div>
            <Link
              to="/discover"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('landing.popular.viewAll', {}, { defaultValue: 'Browse all categories →' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {SAMPLE_QUIZZES.map((q) => (
              <QuizCard key={q.id} {...q} ctaTo="/login" />
            ))}
          </div>
        </section>

        <section
          id="hosts"
          className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('7xl'), cm.sp('mx', 'auto'))}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('r'),
              cm.gradientFrom('amber-300'),
              cm.gradientTo('amber-400'),
              cm.sp('p', 10),
              cm.when({ from: 'md' }).sp('p', 12),
              cm.shadow('xl'),
              cm.shadowColor('amber-400', 25),
            )}
          >
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.w(64),
                cm.h(64),
                cm.cornerRadius('full'),
                cm.bgColor('white', 20),
                cm.blur('3xl'),
                cm.translateX('1/2'),
                cm.translateY('-1/2'),
              )}
              aria-hidden="true"
            />
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.w(48),
                cm.h(48),
                cm.cornerRadius('full'),
                cm.bgColor('white', 20),
                cm.blur('3xl'),
                cm.translateX('-1/2'),
                cm.translateY('1/2'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.textAlign('center'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('headline'),
                  cm.textColor('amber-900'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 6),
                )}
              >
                {t(
                  'landing.cta.heading',
                  {},
                  { defaultValue: 'Create your first quiz — free forever' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.textColor('amber-900', 80),
                  cm.sp('mb', 8),
                )}
              >
                {t(
                  'landing.cta.subhead',
                  {},
                  {
                    defaultValue:
                      'Join thousands of creators building engaging trivia experiences.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 8),
                  cm.sp('py', 3.5),
                  cm.cornerRadius('xl'),
                  cm.textSize('lg'),
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.bgColor('amber-950'),
                  cm.textColor('amber-200'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('landing.cta.button', {}, { defaultValue: 'Create your first quiz' })}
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
