/**
 * Landing — Engram marketing home (Stitch design).
 *
 * Flow: top nav → hero with tactile flashcard stack → amber streak banner →
 * "Built for serious learners" bento grid → footer. The flashcard faces and
 * the brand wordmark render in Source Serif 4 (--mol-font-serif).
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { LandingTopNavBar } from '../components/LandingTopNavBar.js'

/** Spaced-repetition grade chips on the card back (design palette). */
const GRADES = [
  { key: 'again', label: 'Again', bg: 'var(--color-error-container)', fg: 'var(--color-error)' },
  {
    key: 'hard',
    label: 'Hard',
    bg: 'var(--color-secondary-container)',
    fg: 'var(--color-secondary)',
  },
  {
    key: 'good',
    label: 'Good',
    bg: 'var(--color-tertiary-container)',
    fg: 'var(--color-tertiary)',
  },
  { key: 'easy', label: 'Easy', bg: 'var(--color-primary-container)', fg: 'var(--color-primary)' },
]

/** 21-day habit heatmap — violet intensity per cell (0 = missed day). */
const HEATMAP: number[] = [
  0, 25, 45, 70, 85, 70, 0, 25, 70, 85, 100, 70, 45, 25, 70, 85, 100, 55, 85, 70, 0,
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  // Squiggle goes under the tagline's last word ("…sticks.").
  const lastSpace = APP_TAGLINE.lastIndexOf(' ')
  const taglineHead = APP_TAGLINE.slice(0, lastSpace + 1)
  const taglineTail = APP_TAGLINE.slice(lastSpace + 1)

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

      <main className={cm.sp('pt', 6)}>
        {/* Hero + flashcard preview */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(16),
            cm.alignItems('center'),
            cm.sp('pt', 12),
            cm.when({ from: 'md' }).sp('pt', 20),
          )}
        >
          <div className={cm.cn(cm.textAlign('center'), cm.when({ from: 'lg' }).textAlign('left'))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs', justify: 'center' }),
                cm.display('inline-flex'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('mb', 6),
                cm.borderWidth(),
                cm.when({ from: 'lg' }).justifyContent('start'),
              )}
              style={{
                backgroundColor: 'var(--color-surface-secondary)',
                color: 'var(--color-primary)',
                borderColor: 'var(--color-primary-container)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                psychology
              </span>
              {t('landing.eyebrow', {}, { defaultValue: 'Master any subject' })}
            </span>
            <h1
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.sp('mb', 6),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.heroTitle', {}, { defaultValue: taglineHead })}
              <span className={cm.cn(cm.position('relative'), cm.display('inline-block'))}>
                {t('landing.heroTitleTail', {}, { defaultValue: taglineTail + '.' })}
                <svg
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', -2),
                    cm.offset('left', 0),
                    cm.w('full'),
                    cm.h(3),
                  )}
                  preserveAspectRatio="none"
                  viewBox="0 0 100 10"
                  aria-hidden="true"
                >
                  <path
                    d="M0 5 Q 50 10 100 5"
                    fill="transparent"
                    stroke="var(--color-streak)"
                    strokeWidth="4"
                    opacity="0.35"
                  />
                </svg>
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 8),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.when({ from: 'lg' }).sp('mx', 0),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'Build an unbreakable memory with optimized spaced repetition. Engram schedules your reviews precisely when your brain is about to forget, saving you hours of study time.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.justifyContent('center'),
                cm.when({ from: 'lg' }).justifyContent('start'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.textAlign('center'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
                data-mol-id="hero-cta-primary"
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start studying free' })}
              </Link>
              <a
                href="#features"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                )}
                style={{ backgroundColor: 'var(--color-surface-container-low)' }}
                data-mol-id="hero-cta-secondary"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                  play_circle
                </span>
                {t('landing.heroSecondary', {}, { defaultValue: 'See how it works' })}
              </a>
            </div>
          </div>

          {/* Tactile flashcard stack */}
          <div
            className={cm.cn(
              cm.w('full'),
              cm.maxW('md'),
              cm.sp('mx', 'auto'),
              cm.position('relative'),
            )}
            aria-hidden="true"
          >
            {/* Back card (answer side) */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.shadow('sm'),
                cm.opacity(60),
                cm.sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('between'),
                cm.rotate(3),
                cm.translateX(4),
                cm.translateY(4),
              )}
              style={{ borderColor: 'var(--color-outline-variant)' }}
            >
              <div className={cm.textAlign('center')}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.sp('mb', 4),
                  )}
                  style={{ color: 'var(--color-text-tertiary)' }}
                >
                  {t('landing.sample.answerLabel', {}, { defaultValue: 'Answer' })}
                </p>
                <h3
                  className={cm.cn(cm.textSize('4xl'), cm.textColor('on-surface'))}
                  style={{ fontFamily: 'var(--mol-font-serif)' }}
                >
                  {t('landing.sample.answer', {}, { defaultValue: 'Paris' })}
                </h3>
                <p
                  className={cm.cn(cm.textSize('lg'), cm.sp('mt', 4), cm.italic)}
                  style={{
                    fontFamily: 'var(--mol-font-serif)',
                    color: 'var(--color-on-surface-variant)',
                  }}
                >
                  {t(
                    'landing.sample.answerHint',
                    {},
                    { defaultValue: 'The city of light, located on the Seine River.' },
                  )}
                </p>
              </div>
              <div className={cm.cn(cm.grid({ cols: 4, gap: 'xs' }), cm.sp('mt', 8))}>
                {GRADES.map((g) => (
                  <div
                    key={g.key}
                    className={cm.cn(
                      cm.h(10),
                      cm.cornerRadius('xl'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                    )}
                    style={{ backgroundColor: g.bg, color: g.fg }}
                  >
                    {t(`landing.sample.grade.${g.key}`, {}, { defaultValue: g.label })}
                  </div>
                ))}
              </div>
            </div>
            {/* Front card (question side) */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.shadow('xl'),
                cm.sp('p', 8),
                cm.aspectRatio([4, 3]),
                cm.zIndex(10),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('center'),
                cm.alignItems('center'),
                cm.textAlign('center'),
                cm.transition('transform'),
                cm.duration(300),
                cm.when({ on: 'hover' }).translateY(-2),
                cm.when({ on: 'hover' }).rotate(1),
              )}
              style={{
                borderColor: 'var(--color-primary-container)',
                backgroundImage:
                  'linear-gradient(to bottom, var(--color-surface), color-mix(in srgb, var(--color-surface-secondary) 30%, var(--color-surface)))',
              }}
              data-mol-id="hero-flashcard"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 4),
                  cm.offset('right', 4),
                  cm.iconGlyphFont,
                )}
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                bookmark_border
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
                style={{ fontFamily: 'var(--mol-font-serif)' }}
              >
                {t(
                  'landing.sample.question',
                  {},
                  { defaultValue: 'What is the capital of France?' },
                )}
              </h2>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.position('absolute'),
                  cm.offset('bottom', 6),
                  cm.textSize('sm'),
                )}
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  touch_app
                </span>
                <span>{t('landing.sample.tapToFlip', {}, { defaultValue: 'Tap to flip' })}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Streak banner */}
        <section
          className={cm.cn(cm.sp('mt', 24), cm.w('full'))}
          style={{ backgroundColor: 'var(--color-secondary)' }}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 4),
              cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
              cm.textColor('white'),
              cm.fontWeight('medium'),
              cm.textSize('base'),
              cm.when({ from: 'md' }).textSize('lg'),
            )}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              local_fire_department
            </span>
            <span>
              {t(
                'landing.streakBanner',
                { days: 340 },
                { defaultValue: 'Students review {{days}} days in a row on average' },
              )}
            </span>
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              local_fire_department
            </span>
          </div>
        </section>

        {/* Features bento */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: 'Built for serious learners' })}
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
                'landing.featuresSubheading',
                {},
                {
                  defaultValue:
                    'Everything you need to memorize facts, languages, and concepts effectively, packaged in a beautifully calm interface.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
              cm.when({ from: 'md' }).gridAutoTracks({ px: 280 }),
            )}
          >
            {/* Spaced repetition — large card */}
            <div
              className={cm.cn(
                cm.when({ from: 'md' }).columnSpan(2),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('between'),
                cm.position('relative'),
                cm.overflow('hidden'),
                'group',
              )}
              style={{
                borderColor: 'var(--color-outline-variant)',
                backgroundImage:
                  'linear-gradient(to bottom right, var(--color-surface-container-low), var(--color-surface-secondary))',
              }}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', 0),
                  cm.offset('top', 0),
                  cm.w(64),
                  cm.h(64),
                  cm.cornerRadius('full'),
                  cm.blur('3xl'),
                  cm.sp('mr', -16),
                  cm.sp('mt', -16),
                )}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 5%, transparent)',
                }}
                aria-hidden="true"
              />
              <div className={cm.position('relative')}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                    cm.borderWidth(),
                    cm.sp('mb', 6),
                  )}
                  style={{ borderColor: 'var(--color-outline-variant)' }}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    update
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
                  {t('landing.feature.spaced.title', {}, { defaultValue: 'Spaced repetition' })}
                </h3>
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.maxW('md'))}>
                  {t(
                    'landing.feature.spaced.body',
                    {},
                    {
                      defaultValue:
                        "Our algorithm predicts exactly when you'll forget a card and prompts you to review it just in time. Maximum retention, minimum effort.",
                    },
                  )}
                </p>
              </div>
              {/* Decorative review-load graphic */}
              <div
                className={cm.cn(
                  cm.alignSelf('end'),
                  cm.w('3/4'),
                  cm.h(24),
                  cm.cornerRadius('xl', 'top'),
                  cm.borderWidth(),
                  cm.borderWidth(0, 'bottom'),
                  cm.shadow('sm'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.sp('mt', 6),
                )}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-surface) 50%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--color-surface) 60%, transparent)',
                  backdropFilter: 'blur(4px)',
                }}
                aria-hidden="true"
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', 0),
                    cm.offset('left', 0),
                    cm.w('full'),
                    cm.h(1),
                  )}
                  style={{ backgroundColor: 'var(--color-surface-container-high)' }}
                />
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', 0),
                    cm.offset('left', 0),
                    cm.w('1/3'),
                    cm.h(1),
                  )}
                  style={{ backgroundColor: 'var(--color-primary)' }}
                />
              </div>
            </div>

            {/* Deck sharing */}
            <div
              className={cm.cn(
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.shadow('sm'),
                cm.cornerRadius('xl'),
                cm.sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.position('relative'),
                'group',
                cm.transition('colors'),
                cm.when({ on: 'hover' }).borderColor('primary'),
              )}
              style={{ borderColor: 'var(--color-outline-variant)' }}
            >
              <div
                className={
                  cm.flex({
                    align: 'center',
                    justify: 'center',
                  }) +
                  ' ' +
                  cm.cn(cm.w(12), cm.h(12), cm.cornerRadius('xl'), cm.sp('mb', 6))
                }
                style={{ backgroundColor: 'var(--color-primary-container)' }}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>
                  folder_shared
                </span>
              </div>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.feature.sharing.title', {}, { defaultValue: 'Deck sharing' })}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.feature.sharing.body',
                  {},
                  {
                    defaultValue:
                      'Collaborate with classmates or download pre-made decks from top students worldwide. Import Anki .apkg or CSV anytime — your data, no lock-in.',
                  },
                )}
              </p>
            </div>

            {/* Study anywhere */}
            <div
              className={cm.cn(
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.shadow('sm'),
                cm.cornerRadius('xl'),
                cm.sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.position('relative'),
                'group',
                cm.transition('colors'),
                cm.when({ on: 'hover' }).borderColor('secondary'),
              )}
              style={{ borderColor: 'var(--color-outline-variant)' }}
            >
              <div
                className={
                  cm.flex({
                    align: 'center',
                    justify: 'center',
                  }) +
                  ' ' +
                  cm.cn(cm.w(12), cm.h(12), cm.cornerRadius('xl'), cm.sp('mb', 6))
                }
                style={{ backgroundColor: 'var(--color-secondary-container)' }}
                aria-hidden="true"
              >
                <span
                  className="material-symbols-outlined"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  devices
                </span>
              </div>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 2),
                )}
              >
                {t('landing.feature.anywhere.title', {}, { defaultValue: 'Study anywhere' })}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.feature.anywhere.body',
                  {},
                  {
                    defaultValue:
                      'Seamlessly sync across all your devices. Review on your phone while commuting, create on your laptop.',
                  },
                )}
              </p>
            </div>

            {/* Habit heatmap — dark card */}
            <div
              className={cm.cn(
                cm.when({ from: 'md' }).columnSpan(2),
                cm.cornerRadius('xl'),
                cm.sp('p', 8),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('center'),
                cm.position('relative'),
                cm.overflow('hidden'),
              )}
              style={{
                backgroundColor: 'var(--color-inverse-surface)',
                color: 'var(--color-inverse-on-surface)',
              }}
            >
              <div
                className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(20))}
                style={{
                  backgroundImage: 'radial-gradient(var(--color-primary) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
                aria-hidden="true"
              />
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.when({ from: 'md' }).flexDirection('row'),
                )}
              >
                <div className={cm.flexFactor(1)}>
                  <h3 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
                    {t(
                      'landing.feature.habit.title',
                      {},
                      { defaultValue: 'Build a resilient habit' },
                    )}
                  </h3>
                  <p className={cm.cn(cm.textSize('sm'), cm.opacity(70))}>
                    {t(
                      'landing.feature.habit.body',
                      {},
                      {
                        defaultValue:
                          'Visualizing your daily progress turns studying into an addictive game. Never break the chain.',
                      },
                    )}
                  </p>
                </div>
                {/* Abstract heatmap */}
                <div
                  className={cm.cn(
                    cm.grid({ gap: 'xs' }),
                    cm.gridColumns(7),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.flexShrink(0),
                  )}
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-inverse-on-surface) 6%, transparent)',
                    borderColor:
                      'color-mix(in srgb, var(--color-inverse-on-surface) 15%, transparent)',
                  }}
                  aria-hidden="true"
                >
                  {HEATMAP.map((level, i) => (
                    <span
                      key={i}
                      className={cm.cn(cm.w(4), cm.h(4), cm.cornerRadius('sm'))}
                      style={
                        level === 100
                          ? {
                              backgroundColor: 'var(--color-primary)',
                              boxShadow:
                                '0 0 8px color-mix(in srgb, var(--color-primary) 80%, transparent)',
                            }
                          : level === 0
                            ? {
                                backgroundColor:
                                  'color-mix(in srgb, var(--color-inverse-on-surface) 15%, transparent)',
                              }
                            : {
                                backgroundColor: `color-mix(in srgb, var(--color-primary) ${level}%, var(--color-inverse-surface))`,
                              }
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
