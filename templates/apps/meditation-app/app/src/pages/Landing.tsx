import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingNav } from '../components/LandingNav.js'
import { type CategoryTone, getCategoryAccent } from '../lib/categoryTone.js'

interface PracticeCard {
  tone: CategoryTone
  key: string
  defaultLabel: string
  sessions: number
  description: string
}

/**
 * "Find your practice" cards — Stitch landing design: tall bottom-aligned
 * cards with a soft quarter-circle wash in the category color and an
 * "Explore <category> →" affordance.
 */
const PRACTICE: PracticeCard[] = [
  {
    tone: 'sleep',
    key: 'sleep',
    defaultLabel: 'Sleep',
    sessions: 86,
    description: 'Drift off naturally with soundscapes and gentle guidance.',
  },
  {
    tone: 'focus',
    key: 'focus',
    defaultLabel: 'Focus',
    sessions: 58,
    description: 'Sharpen your mind and stay present in your daily tasks.',
  },
  {
    tone: 'stress',
    key: 'stress',
    defaultLabel: 'Stress',
    sessions: 72,
    description: 'Find relief through breathing exercises and letting go.',
  },
  {
    tone: 'mindfulness',
    key: 'mindfulness',
    defaultLabel: 'Mindfulness',
    sessions: 124,
    description: 'Stay present, one breath at a time.',
  },
]

const STATS: { value: string; key: string; defaultLabel: string }[] = [
  { value: '320,000+', key: 'users', defaultLabel: 'mindful members' },
  { value: '8.6M+', key: 'minutes', defaultLabel: 'minutes meditated' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const mindfulness = getCategoryAccent('mindfulness')

  return (
    <div
      className={cm.cn(
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.when({ part: 'selection' }).bgColor('primary'),
        cm.when({ part: 'selection' }).textColor('on-primary'),
      )}
    >
      <LandingNav />

      <main className={cm.cn(cm.sp('pb', 16))}>
        {/* Hero — centered over a soft radial wash, concentric rings and a
           floating glass session card (Stitch landing design). */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.sp('pt', 20),
            cm.sp('pb', 24),
            cm.when({ from: 'md' }).sp('pt', 28),
            cm.when({ from: 'md' }).sp('pb', 28),
            cm.overflow('hidden'),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.textAlign('center'),
            cm.bgGradient({
              angle: 160,
              stops: [
                { color: 'background', at: 0 },
                { color: 'accent', alpha: 8, at: 100 },
              ],
            }),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('3xl'),
              cm.zIndex(10),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.gap(6),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('inline-flex'),
                cm.w('fit'),
                cm.cornerRadius('full'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                spa
              </span>
              {t(
                'stillpoint.landing.hero.eyebrow',
                {},
                { defaultValue: 'A calmer 10 minutes a day' },
              )}
            </span>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.lineHeight({ ratio: 0.98 }),
                cm.fontFamily('headline'),
              )}
            >
              {t('stillpoint.landing.hero.title1', {}, { defaultValue: 'Find your' })}{' '}
              {t('stillpoint.landing.hero.title2', {}, { defaultValue: 'still center.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'stillpoint.landing.hero.body',
                {},
                {
                  defaultValue:
                    'Daily guided meditations, breathwork, and sleep stories — paced by teachers who feel like a friend, not a coach.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.when({ from: 'sm' }).alignItems('center'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-start-free"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.cornerRadius('full'),
                  cm.transition('all'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                {t(
                  'stillpoint.landing.hero.primary',
                  {},
                  { defaultValue: 'Start free — 7-day trial' },
                )}
              </Link>
              <a
                href="#featured"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                  cm.cornerRadius('full'),
                  cm.textColor('primary'),
                  cm.bgColor('surface', 60),
                  cm.borderWidth(),
                  cm.borderColor('primary', undefined, 20),
                  cm.when({ on: 'hover' }).bgColor('surface'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn('material-symbols-outlined')}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  play_arrow
                </span>
                {t('stillpoint.landing.hero.secondary', {}, { defaultValue: 'See how it works' })}
              </a>
            </div>
          </div>

          {/* Concentric rings + floating glass session card. */}
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('relative'),
              cm.sp('mt', 16),
              cm.w('full'),
              cm.maxW('4xl'),
              cm.h(64),
              cm.display('flex'),
              cm.justifyContent('center'),
              cm.zIndex(0),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', '1/2'),
                cm.offset('left', '1/2'),
                cm.translateX('-1/2'),
                cm.translateY('-1/2'),
                cm.w(96),
                cm.h(96),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 10),
                cm.cornerRadius('full'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', '1/2'),
                cm.offset('left', '1/2'),
                cm.translateX('-1/2'),
                cm.translateY('-1/2'),
                cm.w({ rem: 32 }),
                cm.h({ rem: 32 }),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 5),
                cm.cornerRadius('full'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 8),
                cm.cornerRadius('xl'),
                cm.sp('p', 4),
                cm.shadow('xl'),
                cm.display('flex'),
                cm.gap(4),
                cm.alignItems('center'),
                cm.w(80),
                cm.textAlign('left'),
                cm.rotate(-2),
                cm.when({ on: 'hover' }).rotate(0),
                cm.transition('transform'),
                cm.duration(500),
                cm.bgColor('surface', 70),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface-bright'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(20),
                  cm.h(20),
                  cm.cornerRadius('default'),
                  cm.flexShrink(0),
                  cm.textColor('white'),
                )}
                style={{ backgroundColor: 'var(--color-cat-mindfulness)' }}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.opacity(90))}
                >
                  self_improvement
                </span>
              </div>
              <div className={cm.cn(cm.minW(0))}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.sp('mb', 1),
                    cm.display('inline-block'),
                    cm.cornerRadius('full'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                  style={{
                    color: mindfulness.fg,
                    backgroundColor: mindfulness.softBg,
                  }}
                >
                  {t('stillpoint.landing.sample.category', {}, { defaultValue: 'Stress relief' })}
                </span>
                <h3
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('headline'),
                  )}
                >
                  {t(
                    'stillpoint.landing.sample.title',
                    {},
                    { defaultValue: 'Letting go of tension' },
                  )}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('stillpoint.landing.sample.duration', {}, { defaultValue: '12 min' })}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Find your practice (Browse by mood) */}
        <section
          id="practice"
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 20), cm.bgColor('surface'))}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textAlign('center'),
                cm.textColor('on-surface'),
                cm.sp('mb', 14),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('stillpoint.landing.categories.heading', {}, { defaultValue: 'Browse by mood' })}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
                cm.gap(8),
              )}
            >
              {PRACTICE.map((c) => {
                const accent = getCategoryAccent(c.tone)
                return (
                  <Link
                    key={c.key}
                    to={`/library?category=${c.tone}`}
                    data-mol-id={`landing-practice-${c.key}`}
                    className={cm.cn(
                      'group',
                      cm.display('block'),
                      cm.position('relative'),
                      cm.overflow('hidden'),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('background'),
                      cm.shadow('sm'),
                      cm.when({ on: 'hover' }).shadow('lg'),
                      cm.transition('shadow'),
                      cm.duration(300),
                      cm.sp('p', 8),
                      cm.h(80),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.justifyContent('end'),
                      cm.borderWidth(),
                      cm.borderColor('outline', undefined, 20),
                    )}
                  >
                    <div
                      aria-hidden="true"
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 0),
                        cm.offset('right', 0),
                        cm.w(48),
                        cm.h(48),
                        cm.cornerRadius({ px: 100 }, 'bottom-left'),
                        cm.transition('transform'),
                        cm.duration(500),
                        cm.when({ group: 'hover' }).scale(110),
                        cm.transformOrigin('top-right'),
                      )}
                      style={{
                        backgroundColor: `color-mix(in oklab, ${accent.fg} 10%, transparent)`,
                      }}
                    />
                    <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('4xl'),
                          cm.sp('mb', 4),
                          cm.display('inline-block'),
                        )}
                        style={{
                          color: accent.fg,
                          fontVariationSettings: "'FILL' 1",
                        }}
                      >
                        {accent.icon}
                      </span>
                      <h3
                        className={cm.cn(
                          cm.textSize('2xl'),
                          cm.fontWeight('bold'),
                          cm.fontFamily('headline'),
                          cm.textColor('on-surface'),
                          cm.sp('mb', 2),
                        )}
                      >
                        {t(
                          `stillpoint.landing.categories.${c.key}`,
                          {},
                          { defaultValue: c.defaultLabel },
                        )}
                      </h3>
                      <p className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mb', 6))}>
                        {t(
                          `stillpoint.landing.categoryBody.${c.key}`,
                          {},
                          { defaultValue: c.description },
                        )}
                      </p>
                      <span
                        className={cm.cn(
                          cm.fontWeight('medium'),
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.when({ group: 'hover' }).gap(2),
                          cm.transition('all'),
                        )}
                        style={{ color: accent.fg }}
                      >
                        {t(
                          `stillpoint.landing.practice.explore.${c.key}`,
                          {
                            category: t(
                              `stillpoint.landing.categories.${c.key}`,
                              {},
                              { defaultValue: c.defaultLabel },
                            ),
                          },
                          { defaultValue: 'Explore {{category}}' },
                        )}
                        <span
                          aria-hidden="true"
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                        >
                          arrow_forward
                        </span>
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* Today's featured session */}
        <section
          id="featured"
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 20), cm.bgColor('surface-secondary'))}
        >
          <div className={cm.cn(cm.maxW('4xl'), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.sp('mb', 8),
                cm.textAlign('center'),
                cm.when({ from: 'md' }).textAlign('left'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.textColor('on-surface'),
                  cm.fontFamily('headline'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'stillpoint.landing.featured.heading',
                  {},
                  { defaultValue: "Today's featured session" },
                )}
              </h2>
              <p className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mt', 2))}>
                {t(
                  'stillpoint.landing.featured.sub',
                  {},
                  { defaultValue: 'A hand-picked meditation to start your day.' },
                )}
              </p>
            </div>
            <Link
              to="/library"
              data-mol-id="landing-featured-card"
              className={cm.cn(
                'group',
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.overflow('hidden'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.transition('shadow'),
                cm.duration(300),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'md' }).flexDirection('row'),
                cm.when({ from: 'md' }).h(64),
                cm.borderWidth(),
                cm.borderColor('outline', undefined, 20),
              )}
            >
              {/* CSS artwork (no photo assets in the template) — sunrise-wash
                 gradient stand-in for the design's photograph. */}
              <div
                className={cm.cn(
                  cm.when({ from: 'md' }).w('1/2'),
                  cm.h(48),
                  cm.when({ from: 'md' }).h('full'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.appStyle('hero-sanctuary-gradient'),
                )}
              >
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.opacity(90),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('white'), cm.textSize('7xl'))}
                    style={{ fontVariationSettings: "'FILL' 0" }}
                  >
                    wb_twilight
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.bgColor('black', 20),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.opacity(0),
                    cm.when({ group: 'hover' }).opacity(100),
                    cm.transition('opacity'),
                    cm.duration(300),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(16),
                      cm.h(16),
                      cm.bgColor('white', 30),
                      cm.backdropBlur('sm'),
                      cm.cornerRadius('full'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('white'), cm.textSize('3xl'))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      play_arrow
                    </span>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 4),
                    cm.offset('left', 4),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.bgColor('accent'),
                      cm.textColor('on-accent'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.cornerRadius('full'),
                      cm.letterSpacing('wider'),
                      cm.textTransform('uppercase'),
                      cm.shadow('sm'),
                    )}
                  >
                    {t('stillpoint.landing.featured.badge', {}, { defaultValue: 'Body' })}
                  </span>
                </div>
              </div>
              {/* Content */}
              <div
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.when({ from: 'md' }).w('1/2'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('center'),
                  cm.textAlign('left'),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.fontFamily('headline'),
                    cm.textColor('on-surface'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t(
                    'stillpoint.landing.featured.title',
                    {},
                    { defaultValue: 'Morning grounding' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 6),
                    cm.flexGrow(),
                  )}
                >
                  {t(
                    'stillpoint.landing.featured.body',
                    {},
                    {
                      defaultValue:
                        'Set a calm, intentional tone for your day with this gentle body scan.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mt', 'auto'),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        /* text-on-primary-container, not text-primary: brand violet on
                           primary-container was 3.93:1 at 12px bold (axe serious);
                           the M3 on-container pairing is 8.60:1 light / 10.06:1 dark. */
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary-container'),
                        cm.textColor('on-primary-container'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.flexShrink(0),
                      )}
                    >
                      MI
                    </div>
                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t(
                          'stillpoint.landing.sample.with',
                          {},
                          { defaultValue: 'with Maya Iyer' },
                        )}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'stillpoint.landing.featured.instructor',
                          {},
                          { defaultValue: 'Instructor' },
                        )}
                      </p>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                      cm.bgColor('background'),
                      cm.cornerRadius('full'),
                    )}
                  >
                    <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                      schedule
                    </span>
                    {t('stillpoint.landing.featured.duration', {}, { defaultValue: '10 min' })}
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </section>

        {/* Stats band */}
        <section
          className={cm.cn(
            cm.bgColor('primary'),
            cm.textColor('white'),
            cm.sp('py', 14),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('white', undefined, 10),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('px', 6),
              cm.maxW('5xl'),
              cm.sp('mx', 'auto'),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
              cm.textAlign('center'),
              cm.when({ from: 'md' }).divider('x'),
              cm.dividerColor('white', 30),
            )}
          >
            {STATS.map((s) => (
              <div
                key={s.key}
                className={cm.cn(cm.sp('py', 4), cm.when({ from: 'md' }).sp('py', 0))}
              >
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                    cm.fontFamily('headline'),
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textColor('white', 85),
                    cm.fontWeight('medium'),
                    cm.textSize('lg'),
                    cm.sp('mt', 2),
                  )}
                >
                  {t(`stillpoint.landing.stats.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
            <div
              className={cm.cn(
                cm.sp('py', 4),
                cm.when({ from: 'md' }).sp('py', 0),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textColor('accent'),
                  cm.sp('mb', 2),
                )}
              >
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                ))}
              </div>
              <p
                className={cm.cn(
                  cm.textColor('white', 85),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                )}
              >
                {t('stillpoint.landing.stats.rating', {}, { defaultValue: 'App Store rating' })}
              </p>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 24),
            cm.bgColor('surface'),
            cm.textAlign('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.bgColor('background'),
              cm.cornerRadius({ rem: 2 }),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 5),
              cm.shadow('sm'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.w(64),
                cm.h(64),
                cm.bgColor('primary', 5),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.w(64),
                cm.h(64),
                cm.bgColor('accent', 5),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'lg' }),
                cm.position('relative'),
                cm.zIndex(10),
                cm.alignItems('center'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                  cm.fontFamily('headline'),
                )}
              >
                {t(
                  'stillpoint.landing.cta.title',
                  {},
                  { defaultValue: 'Begin your stillness today' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'stillpoint.landing.cta.body',
                  { app: APP_NAME, tagline: APP_TAGLINE },
                  {
                    defaultValue:
                      'Start with a 7-day free trial — no credit card needed. {{app}}: {{tagline}}.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ justify: 'center', gap: 'sm' }))}>
                <Link
                  to="/signup"
                  data-mol-id="landing-cta-signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                    cm.sp('px', 10),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.bgColor('accent'),
                    cm.textColor('on-accent'),
                    cm.cornerRadius('full'),
                    cm.transition('all'),
                    cm.shadow('md'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t(
                    'stillpoint.landing.cta.primary',
                    {},
                    { defaultValue: 'Create your free account' },
                  )}
                  <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                    arrow_forward
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}
