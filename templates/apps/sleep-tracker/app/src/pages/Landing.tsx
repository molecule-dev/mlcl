import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingNav } from '../components/LandingNav.js'

const FEATURES = [
  {
    key: 'stages',
    defaultTitle: 'Real-time stages',
    defaultBody:
      'Watch deep, light and REM stages stack as you sleep — with a hypnogram for every night.',
    icon: 'graphic_eq',
    tone: 'light' as const,
  },
  {
    key: 'recovery',
    defaultTitle: 'Daily recovery score',
    defaultBody:
      'Heart-rate, HRV, and stage balance roll up into a single 0–100 score every morning.',
    icon: 'favorite',
    tone: 'awake' as const,
  },
  {
    key: 'alarm',
    defaultTitle: 'Smart wake windows',
    defaultBody:
      'Wake during light sleep — never groggy. Custom windows, sounds, and gentle haptics.',
    icon: 'alarm',
    tone: 'rem' as const,
  },
  {
    key: 'coaching',
    defaultTitle: 'Coaching that actually fits',
    defaultBody:
      'Personalized programs adapt to your chronotype and the patterns {{appName}} spots in your data.',
    icon: 'self_improvement',
    tone: 'deep' as const,
  },
]

/* Feature-card icon tone → [glyph color, corner-bloom color]. Stage colors
 * carry the design's per-card accent treatment (icon tile + corner bloom). */
const FEATURE_TONES: Record<string, { glyph: string; bloom: string }> = {
  light: {
    get glyph() {
      return getClassMap().textColor('stage-light')
    },
    get bloom() {
      return getClassMap().bgColor('stage-light', 10)
    },
  },
  awake: {
    get glyph() {
      return getClassMap().textColor('stage-awake')
    },
    get bloom() {
      return getClassMap().bgColor('stage-awake', 10)
    },
  },
  rem: {
    get glyph() {
      return getClassMap().textColor('stage-rem')
    },
    get bloom() {
      return getClassMap().bgColor('stage-rem', 10)
    },
  },
  deep: {
    get glyph() {
      return getClassMap().textColor('stage-deep')
    },
    get bloom() {
      return getClassMap().bgColor('stage-deep', 10)
    },
  },
}

const SCIENCE = [
  { key: 'duration', value: '8.2 hrs', label: 'Avg user duration' },
  { key: 'remAccuracy', value: '92%', label: 'REM stage accuracy' },
  { key: 'nights', value: '3.4M', label: 'Nights logged' },
  { key: 'rating', value: '4.9', label: 'App Store rating', star: true },
]

/* "Tonight's Architecture" hypnogram segments (design hero card). */
const HYPNOGRAM = [
  {
    stage: 'Deep',
    pct: 25,
    get cls() {
      return getClassMap().bgColor('stage-deep')
    },
  },
  {
    stage: 'Light',
    pct: 45,
    get cls() {
      return getClassMap().bgColor('stage-light')
    },
  },
  {
    stage: 'REM',
    pct: 25,
    get cls() {
      return getClassMap().bgColor('stage-rem')
    },
  },
  {
    stage: 'Awake',
    pct: 5,
    get cls() {
      return getClassMap().bgColor('stage-awake')
    },
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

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
        {/* Hero — aurora backdrop, split copy/ring composition */}
        <section
          className={cm.cn('landing-aurora', cm.position('relative'), cm.overflow('hidden'))}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(16),
              cm.alignItems('center'),
              cm.position('relative'),
              cm.zIndex(10),
              cm.when({ from: 'lg' }).sp('pt', 24),
              cm.when({ from: 'lg' }).sp('pb', 28),
              cm.mxAuto,
            )}
          >
            <div className={cm.cn(cm.maxW('2xl'))}>
              <p
                className={cm.cn(
                  cm.sp('mb', 6),
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('accent-amber-text'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.h('px'), cm.w(8), cm.bgColor('accent-amber'))}
                />
                {t('landing.eyebrow', {}, { defaultValue: 'Master your nights' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.sp('mb', 6),
                )}
              >
                {t('landing.heroTitle', {}, { defaultValue: 'Sleep isn’t luck.' })}
                <br />
                <span
                  className={cm.cn(
                    cm.textColor('transparent'),
                    cm.bgClip('text'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('stage-light'),
                    cm.gradientTo('stage-rem'),
                  )}
                >
                  {t('landing.heroTitleAccent', {}, { defaultValue: 'It’s a pattern.' })}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('night-muted'),
                  cm.lineHeight('relaxed'),
                  cm.fontWeight('light'),
                  cm.sp('mb', 10),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Decode your nights with clinical-grade precision. {{app}} syncs your favorite wearables and uncovers the patterns holding back your true restorative rest.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.flexWrap('wrap'),
                  cm.sp('mb', 12),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-cta"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('lg'),
                    cm.whiteSpace('nowrap'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('full'),
                    cm.shadow('lg'),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.transition('all'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start tracking' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('lg'),
                    cm.whiteSpace('nowrap'),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('night-edge'),
                    cm.bgColor('surface', 50),
                    cm.when({ on: 'hover' }).bgColor('surface'),
                    cm.backdropBlur('sm'),
                    cm.transition('colors'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  {t('landing.heroCtaSecondary', {}, { defaultValue: 'See how it works' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg' }),
                  cm.flexWrap('wrap'),
                  cm.textColor('night-muted'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.opacity(80),
                )}
              >
                <span>
                  {t('landing.syncsWith', {}, { defaultValue: 'Syncs seamlessly with:' })}
                </span>
                <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  {['watch', 'smart_toy', 'favorite'].map((icon) => (
                    <span
                      key={icon}
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                    >
                      {icon}
                    </span>
                  ))}
                </span>
              </div>
            </div>

            {/* Sleep score ring + tonight's architecture card */}
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
                cm.when({ from: 'lg' }).alignItems('end'),
              )}
            >
              <div className={cm.cn('sleep-ring', cm.sp('mb', 4))}>
                <div className={cm.cn('sleep-ring-inner', cm.textCenter)}>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('ring-ink'),
                      cm.sp('mb', 1),
                    )}
                  >
                    {t('landing.sleepScore', {}, { defaultValue: 'Sleep Score' })}
                  </span>
                  <div
                    className={cm.cn(cm.textSize('5xl'), cm.fontWeight('bold'), cm.tabularNumbers)}
                  >
                    87
                    <span className={cm.cn(cm.textSize('2xl'), cm.textColor('night-muted'))}>
                      /100
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 4),
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.bgColor('night-deep'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('night-edge'),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.h(2),
                        cm.w(2),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                      )}
                    />
                    <span className={cm.cn(cm.textColor('emerald-300'))}>
                      {t('landing.scoreDelta', {}, { defaultValue: '+4 vs last week' })}
                    </span>
                  </div>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.maxW('md'),
                  cm.bgColor('night-surface'),
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('night-edge'),
                  cm.shadow('2xl'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'end', justify: 'between' }),
                    cm.sp('mb', 4),
                    cm.textSize('sm'),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('medium'))}>
                    {t(
                      'landing.tonightsArchitecture',
                      {},
                      { defaultValue: 'Tonight’s Architecture' },
                    )}
                  </span>
                  <span className={cm.cn(cm.textColor('night-muted'), cm.tabularNumbers)}>
                    7h 42m total
                  </span>
                </div>
                <div className={cm.cn('hypnogram-track', cm.sp('mb', 3))}>
                  {HYPNOGRAM.map((seg) => (
                    <div
                      key={seg.stage}
                      title={`${seg.stage} (${seg.pct}%)`}
                      className={seg.cls}
                      style={{ width: `${seg.pct}%` }}
                    />
                  ))}
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between' }),
                    cm.textSize('xs'),
                    cm.textColor('night-muted'),
                    cm.tabularNumbers,
                  )}
                >
                  <span>11:30 PM</span>
                  <span>3:00 AM</span>
                  <span>7:12 AM</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Science strip — floating stat band overlapping the hero */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.position('relative'),
            cm.zIndex(20),
            cm.when({ from: 'lg' }).sp('mt', -10),
            cm.sp('pb', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('6xl'),
              cm.mxAuto,
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('night-edge'),
              cm.bgColor('night-chart', 80),
              cm.backdropBlur('sm'),
              cm.sp('py', 8),
              cm.shadow('lg'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.gap(6),
                cm.sp('px', 8),
                cm.when({ from: 'md' }).divider('x'),
                cm.dividerColor('night-edge'),
              )}
            >
              {SCIENCE.map((s) => (
                <div key={s.key} className={cm.cn(cm.textCenter, cm.sp('px', 4))}>
                  <div
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                      cm.sp('mb', 1),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    {s.value}
                    {s.star && (
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('stage-awake'),
                          cm.sp('ml', 1),
                          cm.textSize('2xl'),
                        )}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        star
                      </span>
                    )}
                  </div>
                  <div className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                    {t(`landing.science.${s.key}`, {}, { defaultValue: s.label })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features grid — design card treatment (icon tile + corner bloom + lift) */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 24), cm.mxAuto)}>
          <div className={cm.cn(cm.textCenter, cm.maxW('2xl'), cm.mxAuto, cm.sp('mb', 16))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.featuresTitle', {}, { defaultValue: 'Engineered for Rest' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.featuresBody',
                {},
                {
                  defaultValue:
                    'Pro-level metrics distilled into calm, actionable insights that don’t disrupt your wind-down routine.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(8),
            )}
          >
            {FEATURES.map((f) => {
              const tone = FEATURE_TONES[f.tone]
              return (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.bgColor('night-surface'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('night-edge'),
                    cm.shadow('lg'),
                    cm.when({ on: 'hover' }).translateY(-1),
                    cm.transition('transform'),
                    cm.duration(300),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    'group',
                  )}
                >
                  <div
                    aria-hidden="true"
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('right', 0),
                      cm.w(32),
                      cm.h(32),
                      cm.cornerRadius('full', 'bottom-left'),
                      cm.sp('mr', -4),
                      cm.sp('mt', -4),
                      cm.transition('all'),
                      cm.when({ group: 'hover' }).opacity(100),
                      cm.opacity(50),
                      tone.bloom,
                    )}
                  />
                  {/* Icon tile: separate flex tile element — never size/center the
                      glyph span itself (icon-font cascade pins it top-left). */}
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(14),
                      cm.w(14),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('night-deep'),
                      cm.borderWidth(),
                      cm.borderColor('night-edge'),
                      cm.sp('mb', 6),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), tone.glyph)}
                      aria-hidden="true"
                    >
                      {f.icon}
                    </span>
                  </div>
                  <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      `landing.feature.${f.key}.body`,
                      { appName: APP_NAME },
                      { defaultValue: f.defaultBody },
                    )}
                  </p>
                </div>
              )
            })}
          </div>
        </section>

        {/* CTA band — gradient panel with dot texture and amber button */}
        <section className={cm.cn(cm.sp('py', 20), cm.sp('px', 6))}>
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.mxAuto,
              cm.sp('p', 12),
              cm.textCenter,
              cm.cornerRadius('3xl'),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.shadow('2xl'),
              cm.borderWidth(),
              cm.borderColor('night-edge'),
            )}
            style={{
              background:
                'linear-gradient(to right, var(--color-band-from), var(--color-band-via) 50%, var(--color-band-to))',
            }}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                'landing-dots',
                cm.position('absolute'),
                cm.inset(0),
                cm.opacity(50),
              )}
            />
            <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('white'),
                  cm.sp('mb', 6),
                )}
              >
                {t('landing.ctaTitle', {}, { defaultValue: 'Tonight is a chance to recover.' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mb', 10),
                  cm.maxW('2xl'),
                  cm.mxAuto,
                  cm.textColor('white'),
                  cm.fontWeight('light'),
                )}
              >
                {t(
                  'landing.ctaBody',
                  {},
                  {
                    defaultValue:
                      'Join thousands who have unlocked their peak performance by mastering their nighttime patterns. Free for nightly tracking.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                data-mol-id="landing-cta-band-button"
                className={cm.cn(
                  cm.sp('px', 10),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.whiteSpace('nowrap'),
                  cm.cornerRadius('full'),
                  cm.bgColor('stage-awake'),
                  cm.textColor('night-deep'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).brightness(105),
                  cm.transition('all'),
                )}
              >
                {t('landing.ctaButton', {}, { defaultValue: 'Start tracking free' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}
