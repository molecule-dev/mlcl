import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { loadContent } from '../config.js'

/**
 * Marketing landing — mirrors design-student-portal-landing.html:
 * indigo + amber Material-3 surface, "Your academic day, decoded." hero
 * beside a schedule-card interface mock, a bento feature grid, and a GPA
 * focus section with the progress-arc card. All copy stays in t(); all
 * colors resolve through theme tokens (no raw hex/rgba in JSX).
 */

const GRADIENT_CTA =
  'bg-gradient-to-r from-primary to-primary-container text-on-primary shadow-landing-cta'

const FEATURES = [
  {
    key: 'schedule',
    icon: 'calendar_month',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-container'),
        getClassMap().textColor('on-primary-container'),
      )
    },
    defaultTitle: 'Smart Schedule',
    defaultBody:
      'Visualize your day with intuitive subject chips and contextual reminders that respect your time.',
  },
  {
    key: 'grades',
    icon: 'analytics',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-container'),
        getClassMap().textColor('on-secondary-container'),
      )
    },
    defaultTitle: 'Live Grades',
    defaultBody:
      'Track your academic standing with elegant progress arcs instead of clinical, stressful bar charts.',
  },
  {
    key: 'assignments',
    icon: 'checklist',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container'),
        getClassMap().textColor('on-tertiary-container'),
      )
    },
    defaultTitle: 'Assignment Tracker',
    defaultBody:
      'Prioritize tasks naturally with smart sorting and unobtrusive nudges for upcoming deadlines.',
  },
  {
    key: 'family',
    icon: 'family_restroom',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container-high'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    defaultTitle: 'Built for families too',
    defaultBody:
      'Parents share a single dashboard with attendance, messages, and tier-controlled visibility.',
  },
] as const

const HERO_CHIPS = [
  {
    key: 'math',
    icon: 'calculate',
    accent: 'var(--color-info)',
    get tileTint() {
      return getClassMap().textColor('info')
    },
    defaultTitle: 'Calculus II',
    defaultTime: '09:00 AM — Room 302',
  },
  {
    key: 'science',
    icon: 'science',
    accent: 'var(--color-success)',
    get tileTint() {
      return getClassMap().textColor('success')
    },
    defaultTitle: 'Biology Lab',
    defaultTime: '11:30 AM — Science Wing',
  },
  {
    key: 'history',
    icon: 'history_edu',
    accent: 'var(--color-warning)',
    get tileTint() {
      return getClassMap().textColor('warning')
    },
    defaultTitle: 'World History',
    defaultTime: '02:00 PM — Room 104',
  },
] as const

const GPA_POINTS = [
  'Real-time GPA calculation based on live syllabus weighting.',
  'Historical trends to visualize academic improvement over terms.',
  'Goal setting tools to map out required grades for target GPAs.',
] as const

const GPA_SUBJECTS = [
  { key: 'math', defaultName: 'Mathematics', defaultGrade: 'A-' },
  { key: 'science', defaultName: 'Science', defaultGrade: 'B+' },
  { key: 'english', defaultName: 'English', defaultGrade: 'A' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const legalLinkClass = cm.cn(
    cm.textSize('sm'),
    cm.fontWeight('semibold'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('primary'),
    cm.transition('colors'),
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
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface-container-low', 60),
          cm.backdropBlur('md'),
          'shadow-landing-nav',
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
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
            <Link
              to="/"
              className={cm.cn(
                cm.scale(95),
                cm.when({ on: 'active' }).scale(90),
                cm.transition('transform'),
                cm.cornerRadius('default'),
              )}
            >
              <BrandWordmark as="span" />
            </Link>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              <a
                href="#features"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('secondary'),
                  cm.sp('pb', 1),
                  cm.when({ on: 'hover' }).opacity(80),
                  cm.transition('all'),
                  cm.duration(300),
                )}
              >
                {t('landing.nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('all'),
                  cm.duration(300),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <Link
                to="/about"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('all'),
                  cm.duration(300),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.fontFamily('headline'),
                  GRADIENT_CTA,
                  cm.when({ on: 'hover' }).opacity(80),
                  cm.transition('all'),
                  cm.duration(300),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="landing-nav-signin"
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).opacity(80),
                    cm.transition('all'),
                    cm.duration(300),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-cta"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    GRADIENT_CTA,
                    cm.when({ on: 'hover' }).opacity(80),
                    cm.transition('all'),
                    cm.duration(300),
                    cm.scale(95),
                    cm.when({ on: 'active' }).scale(90),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get Started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — copy left, interface-mock card right, soft color blobs behind */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pt', 16),
            cm.sp('pb', 24),
            cm.when({ from: 'lg' }).sp('pt', 24),
            cm.overflow('clip', 'x'),
          )}
        >
          <div
            className={cm.cn(
              cm.grid({ gap: 'xl' }),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.when({ from: 'lg' }).alignItems('center'),
            )}
          >
            <div
              className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.alignItems('start'))}
            >
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('secondary'),
                )}
              >
                {t('landing.eyebrow', {}, { defaultValue: 'For middle & high schoolers' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('extrabold'),
                  cm.fontFamily('headline'),
                  cm.letterSpacing({ em: -0.02 }),
                  cm.lineHeight({ ratio: 1.1 }),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.heroTitlePrefix', {}, { defaultValue: 'Your academic day,' })}{' '}
                <span className={cm.textColor('primary')}>
                  {t('landing.heroTitleAccent', {}, { defaultValue: 'decoded.' })}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.maxW('lg'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} pulls every class, grade, assignment, and message into one calm sanctuary so you can stay organized and visualize progress without the clinical dashboard feel.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}>
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-cta"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.cornerRadius('lg'),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.fontFamily('headline'),
                    GRADIENT_CTA,
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                >
                  {t('common.startFreeTrial', {}, { defaultValue: 'Sign up for free' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.cornerRadius('lg'),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.fontFamily('headline'),
                    cm.textColor('primary'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                  cm.sp('mt', 4),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                    aria-hidden="true"
                  >
                    verified_user
                  </span>
                  {t('landing.proof.privacy', {}, { defaultValue: 'FERPA-compliant by default' })}
                </span>
                <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('warning'))}
                    aria-hidden="true"
                  >
                    star
                  </span>
                  {t('landing.proof.rating', {}, { defaultValue: '4.8 across 12k families' })}
                </span>
              </div>
            </div>

            {/* Interface mock — the design's abstract schedule card */}
            <div className={cm.cn(cm.position('relative'), cm.w('full'))}>
              <div
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  'shadow-landing-card',
                  cm.sp('p', 6),
                  cm.w('full'),
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.borderWidth(),
                  cm.borderColor('surface-container-low'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 8),
                  )}
                >
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface-variant'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      {t('landing.mock.greeting', {}, { defaultValue: 'Good Morning' })}
                    </p>
                    <h3
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t('landing.mock.studentName', {}, { defaultValue: 'Alex' })}
                    </h3>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(10),
                      cm.w(10),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('primary'))}>A</span>
                  </div>
                </div>
                <div className={cm.spaceBetween(4, 'vertical')}>
                  {HERO_CHIPS.map((chip) => (
                    <div
                      key={chip.key}
                      className={cm.cn(
                        cm.accentCard({ tone: 'custom' }),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('lg'),
                        cm.sp('p', 4),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(4),
                      )}
                      style={{ ['--mol-accent' as string]: chip.accent }}
                    >
                      <div
                        className={cm.cn(
                          cm.bgColor('surface-container-lowest'),
                          cm.sp('p', 2),
                          cm.cornerRadius('lg'),
                          cm.shadow('sm'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          chip.tileTint,
                        )}
                      >
                        <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                          {chip.icon}
                        </span>
                      </div>
                      <div>
                        <h4 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                          {t(
                            `landing.mock.chip.${chip.key}.title`,
                            {},
                            { defaultValue: chip.defaultTitle },
                          )}
                        </h4>
                        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                          {t(
                            `landing.mock.chip.${chip.key}.time`,
                            {},
                            { defaultValue: chip.defaultTime },
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', -10),
                  cm.offset('right', -10),
                  cm.w(64),
                  cm.h(64),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container', 20),
                  cm.blur('3xl'),
                  cm.zIndex(0),
                )}
                aria-hidden="true"
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', -10),
                  cm.offset('left', -10),
                  cm.w(48),
                  cm.h(48),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary-container', 20),
                  cm.blur('2xl'),
                  cm.zIndex(0),
                )}
                aria-hidden="true"
              />
            </div>
          </div>
        </section>

        {/* Feature grid — bento cards with container-tinted icon tiles */}
        <section
          id="features"
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('pb', 24),
            cm.scrollMargin(24, 'top'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
              cm.textAlign('center'),
            )}
          >
            {t('landing.featuresEyebrow', {}, { defaultValue: 'Core Features' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.fontFamily('headline'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mb', 12),
              cm.textAlign('center'),
            )}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Tools for deeper focus' })}
          </h2>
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
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 8),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(6),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.transition('transform'),
                  cm.duration(300),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.h(12),
                    cm.w(12),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('xl'),
                    f.tile,
                  )}
                >
                  <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <div>
                  <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Feature focus — GPA progress-arc card + supportive copy */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 24))}>
          <div
            className={cm.cn(
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('3xl'),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 12),
              cm.when({ from: 'lg' }).sp('p', 20),
              cm.overflow('hidden'),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.grid({ gap: 'xl' }),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.when({ from: 'lg' }).alignItems('center'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <div className={cm.cn(cm.w('full'), cm.display('flex'), cm.justifyContent('center'))}>
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    'shadow-landing-soft',
                    cm.sp('p', 8),
                    cm.w('full'),
                    cm.maxW('sm'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.alignItems('center'),
                    cm.gap(6),
                  )}
                >
                  <h4
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('landing.gpa.label', {}, { defaultValue: 'Cumulative GPA' })}
                  </h4>
                  {/* Progress arc mock — track + clipped amber sweep. The
                      clip-path is geometry only; colors are tokens. */}
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.w(48),
                      cm.h(24),
                      cm.overflow('hidden'),
                      cm.sp('mb', 4),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.cornerRadius('full', 'top'),
                        cm.borderWidth(8),
                        cm.borderColor('surface-container-high'),
                        cm.borderWidth(0, 'bottom'),
                      )}
                    />
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.cornerRadius('full', 'top'),
                        cm.borderWidth(8),
                        cm.borderColor('secondary'),
                        cm.borderWidth(0, 'bottom'),
                      )}
                      style={{ clipPath: 'polygon(0 0, 80% 0, 80% 100%, 0 100%)' }}
                    />
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('bottom', 0),
                        cm.offset('left', 0),
                        cm.w('full'),
                        cm.textAlign('center'),
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.sp('pb', 2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('5xl'),
                          cm.fontWeight('black'),
                          cm.fontFamily('headline'),
                          cm.textColor('on-surface'),
                          cm.letterSpacing({ em: -0.02 }),
                        )}
                      >
                        3.8
                      </span>
                    </div>
                  </div>
                  <div className={cm.cn(cm.w('full'), cm.spaceBetween(3, 'vertical'))}>
                    {GPA_SUBJECTS.map((s) => (
                      <div
                        key={s.key}
                        className={cm.cn(
                          cm.display('flex'),
                          cm.justifyContent('between'),
                          cm.textSize('sm'),
                        )}
                      >
                        <span className={cm.textColor('on-surface-variant')}>
                          {t(`landing.gpa.subject.${s.key}`, {}, { defaultValue: s.defaultName })}
                        </span>
                        <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                          {s.defaultGrade}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
                <h3
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'lg' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.fontFamily('headline'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('tight'),
                  )}
                >
                  {t(
                    'landing.gpa.heading',
                    {},
                    { defaultValue: 'Know exactly where you stand, without the anxiety.' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.gpa.body',
                    {},
                    {
                      defaultValue:
                        'We replaced the anxiety-inducing gradebook with a supportive academic overview. See your progress through soft arcs and gentle trends that focus on growth, not just numbers.',
                    },
                  )}
                </p>
                <ul className={cm.spaceBetween(4, 'vertical')}>
                  {GPA_POINTS.map((point, i) => (
                    <li
                      key={i}
                      className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3))}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.sp('mt', 1))}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
                        {t(`landing.gpa.point${i + 1}`, {}, { defaultValue: point })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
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
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('extrabold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.ctaHeading',
                {},
                { defaultValue: 'A calmer school day starts in minutes' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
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
                  defaultValue:
                    'Free for the first 30 days, no credit card required. Districts can roll out a school-wide tier in a single afternoon.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-cta-signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('lg'),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.fontFamily('headline'),
                GRADIENT_CTA,
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Create your portal' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.justifyContent('between'),
            cm.alignItems('center'),
            cm.gap(6),
          )}
        >
          <div>
            <BrandWordmark as="span" footer />
          </div>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
            )}
          >
            <Link to="/about" className={legalLinkClass}>
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            {/* Privacy/Terms open IN-PLACE modals instead of navigating away — the
                standalone /privacy and /terms routes still exist for deep links. */}
            <LegalModalLinks
              linkClassName={legalLinkClass}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </nav>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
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
