import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { LandingNav } from '../components/LandingNav.js'
import { StreakHeroCard } from '../components/StreakHeroCard.js'

const FEATURES = [
  {
    key: 'streaks',
    defaultTitle: 'Streaks that motivate',
    defaultBody: 'Daily fire counters that reset on miss. Loss aversion is a hell of a teacher.',
    icon: 'local_fire_department',
  },
  {
    key: 'heatmap',
    defaultTitle: 'Year-at-a-glance heatmap',
    defaultBody: 'GitHub-style consistency grid. Watch your year fill in green, one day at a time.',
    icon: 'grid_on',
  },
  {
    key: 'achievements',
    defaultTitle: 'Milestone trophies',
    defaultBody: '7, 30, 90, 180, 365-day badges. Unlock new ones; never lose what you’ve earned.',
    icon: 'emoji_events',
  },
  {
    key: 'recover',
    defaultTitle: 'Streak freezes',
    defaultBody:
      'One free freeze per week. Life happens. Habits don’t need to be perfect — only persistent.',
    icon: 'ac_unit',
  },
] as const

const STATS = [
  { key: 'avgStreak', defaultLabel: 'Average streak', value: '47 days' },
  { key: 'completion', defaultLabel: 'Daily completion', value: '78%' },
  { key: 'unlocked', defaultLabel: 'Achievements held', value: '14' },
  { key: 'best', defaultLabel: 'Best streak ever', value: '189 days' },
]

const SOCIAL_PROOF = [
  { value: '47k+', label: 'Streaks alive today', icon: 'task_alt' },
  { value: '4.8★', label: 'iOS App Store rating', icon: 'star' },
  { value: '92%', label: 'Renew month-over-month', icon: 'trending_up' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  // Design composition: the headline splits over two lines and the FINAL word
  // carries the momentum gradient (the design accents "rhythm."). Splitting the
  // translated tagline at its last space keeps any locale whole — the accent is
  // always the payoff word.
  const tagline = t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })
  const splitAt = tagline.lastIndexOf(' ')
  const headlineHead = splitAt === -1 ? tagline : tagline.slice(0, splitAt)
  const headlineAccent = splitAt === -1 ? '' : tagline.slice(splitAt + 1)

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <LandingNav />

      <main>
        {/* Hero — design: surface-container-low band, two-column grid, copy left
            and the giant streak-count momentum card right. */}
        <section
          className={cm.cn(
            cm.sp('pt', 20),
            cm.sp('pb', 32),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('px', 6),
              cm.mxAuto,
              cm.display('grid'),
              cm.alignItems('center'),
              cm.gap(16),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            {/* Left — headline, subtitle, CTAs, trust row */}
            <div className={cm.cn(cm.sp('py', 10), cm.spaceBetween(10, 'vertical'))}>
              <div className={cm.spaceBetween(6, 'vertical')}>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight({ ratio: 1.1 }),
                  )}
                >
                  {headlineHead} <br />
                  <span className="text-momentum">{headlineAccent}</span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('lg'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'Daily habits, visible streaks, lasting change. Small commitments, kept one day at a time.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.gap(4),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-cta-primary"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    'bg-momentum text-on-gradient',
                    cm.cornerRadius('xl'),
                    cm.shadow({ x: 0, y: 4, blur: 24, spread: -8 }),
                    cm.shadowColor('primary', 40),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                    cm.duration(300),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start your first streak' })}
                  <span className="material-symbols-outlined">arrow_forward</span>
                </Link>
                <Link
                  to="/login"
                  data-mol-id="landing-hero-cta-secondary"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.textColor('on-surface'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                    cm.transition('colors'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  {t('landing.heroCtaSecondary', {}, { defaultValue: 'See it live' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('pt', 4),
                  cm.flexWrap('wrap'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {SOCIAL_PROOF.map((s, i) => (
                  <div
                    key={s.label}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      i > 0 && cm.sp('ml', 1),
                    )}
                  >
                    {i > 0 && (
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.sp('mx', 3),
                          cm.w(1),
                          cm.h(1),
                          cm.cornerRadius('full'),
                          cm.bgColor('outline-variant'),
                        )}
                      />
                    )}
                    <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('lg'),
                          cm.textColor('tertiary'),
                        )}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {s.icon}
                      </span>
                      <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                        {s.value}
                      </span>
                      <span>{t(`landing.proof.${s.label}`, {}, { defaultValue: s.label })}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right — the streak hero banner: flame badge, giant count, label,
                progress rail, over a frosted-glass backdrop */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.w('full'),
                cm.maxW('md'),
                cm.sp('mx', 'auto'),
                cm.when({ from: 'lg' }).sp('ml', 'auto'),
              )}
            >
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(-4),
                  cm.bgColor('surface', 40),
                  cm.cornerRadius({ rem: 2 }),
                  cm.blur('xl'),
                  cm.zIndex(0),
                )}
              />
              <div
                data-mol-id="landing-hero-streak-banner"
                className={cm.cn(
                  'bg-momentum',
                  cm.cornerRadius('3xl'),
                  cm.position('relative'),
                  cm.zIndex(10),
                  'text-on-gradient',
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.spaceBetween(6, 'vertical'),
                  cm.aspectRatio([4, 5]),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                  cm.duration(500),
                  cm.sp('p', 10),
                  cm.shadow({ x: 0, y: 20, blur: 40, spread: -15 }),
                  cm.shadowColor('primary', 30),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(20),
                    cm.h(20),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.backdropBlur('md'),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.when({ important: true }).textSize('5xl'),
                    )}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    local_fire_department
                  </span>
                </div>
                <div className={cm.cn(cm.textCenter)}>
                  <div
                    className={cm.cn(
                      cm.textSize('8xl'),
                      cm.when({ from: 'md' }).textSize({ rem: 8 }),
                      cm.fontWeight('black'),
                      cm.lineHeight('none'),
                      cm.letterSpacing('tighter'),
                      cm.tabularNumbers,
                      cm.dropShadow('lg'),
                    )}
                  >
                    127
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('medium'),
                      cm.sp('mt', 2),
                      cm.letterSpacing('widest'),
                      cm.textTransform('uppercase'),
                      cm.opacity(90),
                    )}
                  >
                    {t('landing.heroStreakLabel', {}, { defaultValue: 'Days streak' })}
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor('surface', 20),
                    cm.h(2),
                    cm.cornerRadius('full'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.bgColor('surface'),
                      cm.w('11/12'),
                      cm.h('full'),
                      cm.cornerRadius('full'),
                    )}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sample auth'd hero — mirrors the Dashboard StreakHeroCard */}
        <section
          id="how-it-works"
          className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto)}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 3),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.textAlign('center'),
            )}
          >
            {t(
              'landing.previewLabel',
              { appName: APP_NAME },
              { defaultValue: 'A peek inside {{appName}}' },
            )}
          </p>
          <StreakHeroCard
            longestActive={47}
            activeStreaks={9}
            freezesAvailable={1}
            motivationalMessage={t(
              'landing.previewMotivation',
              {},
              { defaultValue: 'Nine streaks alive. Keep them all warm.' },
            )}
          />
        </section>

        <section
          id="stats"
          className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}
        >
          <div className={cm.grid({ cols: 4, gap: 'md' })}>
            {STATS.map((s) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.accentCard({ tone: 'primary' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.textAlign('center'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                  style={{ color: 'var(--color-primary)' }}
                >
                  {s.value}
                </p>
                <p className={cm.cn(cm.sp('mt', 2), cm.accentCardLabel({ tone: 'primary' }))}>
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto)}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.featuresTitle', {}, { defaultValue: 'Designed to make you finish' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 3),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.mxAuto,
              )}
            >
              {t(
                'landing.featuresBody',
                {},
                {
                  defaultValue:
                    'Streaks, freezes, and milestones — engineered to keep one more day on the chain.',
                },
              )}
            </p>
          </div>
          <div className={cm.grid({ cols: 4, gap: 'md' })}>
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(4, 'top'),
                  cm.borderColor('secondary'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('secondary-container'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('2xl'),
                      cm.textColor('on-secondary-container'),
                    )}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {f.icon}
                  </span>
                </span>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 3))}>
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              'bg-momentum',
              cm.cornerRadius({ rem: 2 }),
              'text-on-gradient',
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.shadow({ x: 0, y: 20, blur: 40, spread: -15 }),
              cm.shadowColor('primary', 30),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('top', -20),
                cm.w(64),
                cm.h(64),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
              )}
            />
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -20),
                cm.offset('bottom', -20),
                cm.w(64),
                cm.h(64),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
              )}
              style={{ background: 'color-mix(in oklab, var(--color-tertiary) 30%, transparent)' }}
            />
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t('landing.ctaTitle', {}, { defaultValue: 'One day at a time. Every day.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                'text-on-gradient/85',
                cm.position('relative'),
                cm.zIndex(10),
                cm.maxW('xl'),
                cm.mxAuto,
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free forever for up to five habits. Pro unlocks unlimited streaks, advanced stats, and freezes.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-footer-cta"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.sp('mt', 8),
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.transition('shadow'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Start your first streak' })}
              <span className="material-symbols-outlined">arrow_forward</span>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
