import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'visits',
    defaultTitle: 'Virtual visits in minutes',
    defaultBody:
      'Connect with a board-certified clinician without scheduling, transit, or waiting-room time.',
    icon: 'videocam',
  },
  {
    key: 'records',
    defaultTitle: 'Records in one place',
    defaultBody:
      'Lab results, prescriptions, visit notes, vitals — all merged into a single chronological timeline.',
    icon: 'folder_shared',
  },
  {
    key: 'rx',
    defaultTitle: 'Send prescriptions same-day',
    defaultBody:
      'E-prescriptions delivered to the pharmacy of your choice. Refills resolve in under 60 seconds.',
    icon: 'medication',
  },
  {
    key: 'continuity',
    defaultTitle: 'Continuity of care',
    defaultBody:
      'Build a longitudinal relationship with your provider. They see your history; nothing repeats.',
    icon: 'chronic',
  },
] as const

const TRUST_STATS = [
  { key: 'visits', defaultLabel: 'Visits this year', value: '4.2M' },
  { key: 'wait', defaultLabel: 'Avg wait time', value: '4 min' },
  { key: 'satisfied', defaultLabel: 'Member satisfied', value: '97%' },
  { key: 'states', defaultLabel: 'Licensed in', value: '50 states' },
]

/** Design's trust avatars — initials on token-tinted circles (no external images). */
const TRUST_AVATARS = [
  {
    initials: 'MC',
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('on-primary-fixed'),
      )
    },
  },
  {
    initials: 'JO',
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-fixed'),
        getClassMap().textColor('on-secondary-fixed'),
      )
    },
  },
  {
    initials: 'AS',
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-fixed'),
        getClassMap().textColor('on-tertiary-fixed'),
      )
    },
  },
]

/** Splits the headline so the last word carries the design's gradient text
 * ("Care without the" + "commute."). Works for any locale's translation. */
function splitHeadlineAccent(title: string): { lead: string; accent: string } {
  // Prefer the full trailing phrase after the last comma ("Every second," +
  // "accounted for."); fall back to the final word.
  const comma = title.lastIndexOf(',')
  if (comma >= 0 && comma < title.length - 1) {
    return { lead: title.slice(0, comma + 1), accent: title.slice(comma + 1).trim() }
  }
  const idx = title.lastIndexOf(' ')
  if (idx <= 0) return { lead: title, accent: '' }
  return { lead: title.slice(0, idx), accent: title.slice(idx + 1) }
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const headline = splitHeadlineAccent(
    t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' }),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('fixed'),
          cm.inset(0, 'x'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 70),
          cm.backdropBlur('xl'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <Link to="/">
            <BrandWordmark as="span" />
          </Link>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 8 }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <Link
              to="/providers"
              className={cm.cn(
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.providers', {}, { defaultValue: 'For Providers' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.flex({ align: 'center', gap: 4 })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: 18 }}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('primary'),
                    cm.transition('opacity'),
                    cm.when({ on: 'hover' }).opacity(80),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-cta"
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('landing.navCta', {}, { defaultValue: 'Get Care Now' })}
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: 18 }}
                    aria-hidden="true"
                  >
                    arrow_forward
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className={cm.cn(cm.sp('pt', 24), cm.sp('pb', 20))}>
        {/* Hero — 60/40 asymmetry: calm copy left, care card right */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.position('relative'),
            cm.sp('mb', 32),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(12),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.when({ from: 'lg' }).alignItems('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(7),
                cm.when({ from: 'lg' }).sp('pr', 12),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('mb', 6),
                  cm.w('fit'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-high'),
                  cm.sp('px', 4),
                  cm.sp('py', 1.5),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.h(2),
                    cm.w(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'Available 24/7 nationwide' })}
                </span>
              </div>
              <h1
                className={cm.cn(
                  cm.sp('mb', 6),
                  cm.textSize('5xl'),
                  cm.fontWeight('bold'),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.letterSpacing('tight'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                )}
              >
                {headline.lead}{' '}
                {headline.accent && <span className="gradient-text">{headline.accent}</span>}
              </h1>
              <p
                className={cm.cn(
                  cm.sp('mb', 10),
                  cm.maxW('2xl'),
                  cm.textSize('xl'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'Experience compassionate, high-quality healthcare from the comfort of your home. Connect with board-certified doctors in minutes, not days.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(4),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                )}
              >
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-cta"
                  className={cm.cn(
                    'ambient-shadow hero-gradient',
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.cornerRadius('xl'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-primary'),
                    cm.transition('opacity'),
                    cm.when({ on: 'hover' }).opacity(90),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start a visit now' })}
                  <span className="material-symbols-outlined" aria-hidden="true">
                    video_call
                  </span>
                </Link>
                <Link
                  to="/providers"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  )}
                >
                  {t('landing.heroCtaSecondary', {}, { defaultValue: 'Meet our doctors' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 4 }),
                  cm.sp('mt', 8),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <div
                  className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(-2, 'horizontal'))}
                >
                  {TRUST_AVATARS.map((a) => (
                    <span
                      key={a.initials}
                      aria-hidden="true"
                      className={
                        cm.cn(
                          cm.display('flex'),
                          cm.h(8),
                          cm.w(8),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.cornerRadius('full'),
                          cm.borderWidth(2),
                          cm.borderColor('surface'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                        ) +
                        ' ' +
                        a.className
                      }
                    >
                      {a.initials}
                    </span>
                  ))}
                </div>
                <p>{t('landing.trust', {}, { defaultValue: 'Trusted by 10,000+ patients' })}</p>
              </div>
            </div>

            {/* Care card — gradient panel with the live provider card + glass
                status chip standing in for the design's photo */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.when({ from: 'lg' }).columnSpan(5),
              )}
            >
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', -10),
                  cm.offset('top', -10),
                  cm.zIndex(-10),
                  cm.h(64),
                  cm.w(64),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-fixed', 30),
                  cm.blur('3xl'),
                )}
              />
              <div
                className={cm.cn(
                  'hero-gradient',
                  cm.position('relative'),
                  cm.display('flex'),
                  cm.minH({ px: 420 }),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  'ambient-shadow',
                )}
              >
                <svg
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('left', 0),
                    cm.offset('right', 0),
                    cm.offset('top', 10),
                    cm.w('full'),
                    cm.textColor('primary-fixed'),
                    cm.opacity(40),
                  )}
                  height="60"
                  viewBox="0 0 600 60"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0,30 L150,30 L160,15 L170,45 L180,5 L190,45 L200,30 L350,30 L360,15 L370,45 L380,5 L390,45 L400,30 L600,30"
                    stroke="currentColor"
                    strokeWidth="2"
                    fill="none"
                  />
                </svg>

                <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.sp('my', 'auto'))}>
                  <div
                    className={cm.cn(
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface'),
                      cm.sp('p', 4),
                      cm.textColor('on-surface'),
                      cm.shadow('2xl'),
                      cm.shadowColor('black', 20),
                    )}
                  >
                    <div className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3))}>
                      <div
                        className={cm.cn(
                          cm.display('flex'),
                          cm.h(14),
                          cm.w(14),
                          cm.flexShrink(0),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary-fixed'),
                          cm.textColor('on-primary-fixed'),
                          cm.fontWeight('bold'),
                        )}
                        aria-hidden="true"
                      >
                        MC
                      </div>
                      <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('landing.card.specialty', {}, { defaultValue: 'Internal medicine' })}
                        </p>
                        <h3
                          className={cm.cn(
                            cm.textSize('base'),
                            cm.fontWeight('bold'),
                            cm.letterSpacing('tight'),
                          )}
                        >
                          {t('landing.card.doctor', {}, { defaultValue: 'Dr. Mira Chen' })}
                        </h3>
                        <p
                          className={cm.cn(
                            cm.sp('mt', 1),
                            cm.textSize({ px: 11 }),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(
                            'landing.card.credLine',
                            {},
                            { defaultValue: '12 yrs · 1,800+ visits · 4.9 ★' },
                          )}
                        </p>
                      </div>
                      <span
                        className={cm.cn(
                          cm.flexShrink(0),
                          cm.cornerRadius('full'),
                          cm.bgColor('success', 10),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.textSize({ px: 9 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('success'),
                        )}
                      >
                        {t('landing.card.inNetwork', {}, { defaultValue: 'In network' })}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.sp('mt', 3),
                        cm.display('grid'),
                        cm.gridColumns(3),
                        cm.gap(2),
                        cm.textAlign('center'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.cornerRadius('lg'),
                          cm.bgColor('success', 10),
                          cm.sp('p', 2),
                        )}
                      >
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 9 }),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('landing.card.bp', {}, { defaultValue: 'BP' })}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.tabularNumbers,
                            cm.textColor('success'),
                          )}
                        >
                          118/76
                        </p>
                      </div>
                      <div
                        className={cm.cn(
                          cm.cornerRadius('lg'),
                          cm.bgColor('success', 10),
                          cm.sp('p', 2),
                        )}
                      >
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 9 }),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('landing.card.hr', {}, { defaultValue: 'HR' })}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.tabularNumbers,
                            cm.textColor('success'),
                          )}
                        >
                          68
                        </p>
                      </div>
                      <div
                        className={cm.cn(
                          cm.cornerRadius('lg'),
                          cm.bgColor('success', 10),
                          cm.sp('p', 2),
                        )}
                      >
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 9 }),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('landing.card.spo2', {}, { defaultValue: 'SpO2' })}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.tabularNumbers,
                            cm.textColor('success'),
                          )}
                        >
                          98%
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating glass element — vital chip */}
                <div
                  className={cm.cn(
                    'glass-panel',
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.sp('p', 4),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(12),
                      cm.w(12),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('full'),
                      cm.bgColor('secondary-fixed'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary'))}
                      aria-hidden="true"
                    >
                      favorite
                    </span>
                  </div>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('landing.card.statusLabel', {}, { defaultValue: 'Current status' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(
                        'landing.card.statusValue',
                        {},
                        { defaultValue: 'Dr. Sarah Jenkins is available' },
                      )}
                    </p>
                  </div>
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.sp('ml', 'auto'),
                      cm.h(3),
                      cm.w(3),
                      cm.animation('pulse'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                    )}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats (app-needed; the design has no stats band) */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
            )}
          >
            {TRUST_STATS.map((s) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 6),
                  cm.textAlign('center'),
                  cm.transition('shadow'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                    cm.tabularNumbers,
                    cm.when({ from: 'md' }).textSize('4xl'),
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Features — calm bento cards with mint icon tiles */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <div
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.sp('mb', 16),
              cm.maxW('2xl'),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.sp('mb', 4),
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.when({ from: 'md' }).textSize('4xl'),
              )}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Comprehensive care, simplified.' },
              )}
            </h2>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.featuresSubheading',
                {},
                {
                  defaultValue:
                    'Everything you need to manage your health, seamlessly integrated into one calm experience.',
                },
              )}
            </p>
          </div>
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
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor('surface-container-low'),
                  cm.sp('p', 8),
                  cm.transition('colors'),
                  cm.duration(300),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.display('flex'),
                    cm.h(14),
                    cm.w(14),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary-fixed'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('2xl'),
                      cm.textColor('on-primary-fixed'),
                    )}
                    aria-hidden="true"
                  >
                    {f.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.sp('mb', 3), cm.textSize('xl'), cm.fontWeight('medium'))}>
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.lineHeight('relaxed'), cm.textColor('on-surface-variant'))}>
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.sp('mb', 4),
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Visit a doctor today' })}
            </h3>
            <p
              className={cm.cn(
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
                cm.maxW('xl'),
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'No commute. No waiting room. Most insurance accepted; cash visits start at $59.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                'hero-gradient',
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('xl'),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('semibold'),
                cm.textColor('on-primary'),
                cm.transition('opacity'),
                cm.when({ on: 'hover' }).opacity(90),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start a visit now' })}
              <span className="material-symbols-outlined" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('py', 12))}>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ direction: 'col', gap: 8 }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).alignItems('start'),
            cm.when({ from: 'md' }).justifyContent('between'),
          )}
        >
          <div>
            <div className={cm.sp('mb', 4)}>
              <BrandWordmark as="span" size="sm" footer />
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.lineHeight('relaxed'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}' },
              )}
              {' — Built with '}
              <a
                href="https://molecule.dev"
                target="_blank"
                rel="noopener noreferrer"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                Molecule.dev
              </a>
            </p>
          </div>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 6 }),
              cm.textSize('xs'),
              cm.lineHeight('relaxed'),
              cm.letterSpacing('wide'),
              cm.textColor('on-surface-variant'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).justifyContent('end'),
            )}
          >
            <Link
              to="/privacy"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/providers"
              className={cm.cn(
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.providers', {}, { defaultValue: 'For Providers' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
