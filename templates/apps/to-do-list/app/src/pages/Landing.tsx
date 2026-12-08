import { Link, Navigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'today',
    defaultTitle: 'Quick capture',
    defaultBody: 'Never lose a thought. Use global shortcuts to capture tasks instantly, anywhere.',
    icon: 'keyboard',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-light'),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'projects',
    defaultTitle: 'Projects + sections',
    defaultBody: 'Group tasks under projects and sections. Drag to reorder; nothing gets lost.',
    icon: 'layers',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container'),
        getClassMap().textColor('on-tertiary-container'),
      )
    },
  },
  {
    key: 'recurring',
    defaultTitle: 'Recurring & reminders',
    defaultBody:
      'Daily, weekly, monthly — or natural-language ("every Tue at 3pm"). Push reminders.',
    icon: 'calendar_today',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
  {
    key: 'labels',
    defaultTitle: 'Labels & priorities',
    defaultBody:
      'Three priority tiers, unlimited labels. Filter by combinations across all projects.',
    icon: 'label',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
  },
] as const

/** The design's stylized task-list window — priority dots, badges, a nested
 * subtask, and the completed divider. Decorative: one image role. */
interface MockTask {
  title: string
  dot: string
  badge?: string
  tone?: string
  label?: string
  labelTone?: string
}
const MOCK_TASKS: MockTask[] = [
  {
    title: 'Finalize Q3 Marketing Strategy',
    get dot() {
      return getClassMap().borderColor('error')
    },
    badge: 'landing.mock.overdue',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('error-container'),
        getClassMap().textColor('on-error-container'),
      )
    },
  },
  {
    title: 'Review legal contracts',
    get dot() {
      return getClassMap().borderColor('error')
    },
    badge: 'landing.mock.today',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
  },
  {
    title: 'Design new onboarding flow',
    get dot() {
      return getClassMap().borderColor('warning')
    },
    badge: 'landing.mock.tomorrow',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
    label: 'Design',
    get labelTone() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container'),
        getClassMap().textColor('on-tertiary-container'),
      )
    },
  },
  {
    title: 'Read "Deep Work" chapter 4',
    get dot() {
      return getClassMap().borderColor('primary')
    },
  },
  {
    title: 'Weekly team sync',
    get dot() {
      return getClassMap().borderColor('outline-variant')
    },
    label: 'Review',
    get labelTone() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
]

interface WeekDay {
  day: string
  date: number
  tasks: number
  done?: boolean
  active?: boolean
}
const BADGE_DEFAULTS: Record<string, string> = {
  'landing.mock.overdue': 'Overdue',
  'landing.mock.today': 'Today',
  'landing.mock.tomorrow': 'Tomorrow',
}

const DAY_DEFAULTS: Record<string, string> = {
  'landing.mock.mon': 'Mon',
  'landing.mock.tue': 'Tue',
  'landing.mock.wed': 'Wed',
  'landing.mock.thu': 'Thu',
  'landing.mock.fri': 'Fri',
}

const WEEK_DAYS: WeekDay[] = [
  { day: 'landing.mock.mon', date: 12, tasks: 8, done: true },
  { day: 'landing.mock.tue', date: 13, tasks: 5 },
  { day: 'landing.mock.wed', date: 14, tasks: 12, active: true },
  { day: 'landing.mock.thu', date: 15, tasks: 3 },
  { day: 'landing.mock.fri', date: 16, tasks: 6 },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { isAuthenticated, state } = useAuth()

  // Once auth has hydrated, signed-in visitors land in the app, not the
  // marketing page. Without this, post-signup/login navigations to "/"
  // dump authenticated users back into the public landing instead of
  // /today, making the product feel broken.
  if (state.initialized && isAuthenticated) {
    return <Navigate to="/today" replace />
  }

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
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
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
          <BrandWordmark size="lg" />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
              )}
            >
              {t('common.getStarted', {}, { defaultValue: 'Get Started' })}
            </Link>
          </div>
        </div>
      </nav>

      <main className={cm.cn(cm.sp('pt', 20), cm.sp('pb', 16))}>
        {/* Hero — headline left, stylized task-list window right */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.alignItems('center'),
            cm.gap(12),
            cm.sp('py', 16),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'md' }).sp('py', 24),
          )}
        >
          <div className={cm.spaceBetween(8, 'vertical')}>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.lineHeight('tight'),
                cm.letterSpacing('tight'),
                cm.when({ from: 'md' }).textSize('6xl'),
              )}
            >
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}{' '}
              <span className={cm.textColor('primary')}>
                {t('landing.heroTitleAccent', {}, { defaultValue: '— one task at a time' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.maxW('lg'),
                cm.textSize('lg'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
                cm.when({ from: 'md' }).textSize('xl'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'Capture thoughts, plan your day, and track progress across projects. The pragmatic, focused to-do list for high achievers.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(4),
                cm.sp('pt', 4),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-cta"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.textColor('on-primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  play_circle
                </span>
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))} aria-hidden="true">
                check_circle
              </span>
              {t('landing.proof', {}, { defaultValue: 'No credit card required. Cancel anytime.' })}
            </div>
          </div>

          {/* Stylized mock window — the design's task list */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.sp('mx', 'auto'),
              cm.w('full'),
              cm.maxW({ px: 520 }),
            )}
          >
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.zIndex(-10),
                cm.rotate(1),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary-light'),
                cm.gradientTo('success-light'),
                cm.shadow('lg'),
              )}
            />
            <div
              role="img"
              aria-label={t(
                'landing.mock.label',
                {},
                { defaultValue: 'Preview of a task list with priorities and completed items' },
              )}
              data-testid="landing-task-mock"
              className={cm.cn(
                cm.overflow('hidden'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.shadow('md'),
              )}
            >
              {/* Quick add bar */}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.h(12),
                  cm.alignItems('center'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface-container-low'),
                  cm.sp('px', 4),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.sp('mr', 3),
                    cm.textSize('xl'),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  add
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('landing.mock.quickAdd', {}, { defaultValue: 'Add a task...' })}
                </span>
              </div>
              {/* Task list */}
              <div className={cm.sp('p', 2)}>
                {MOCK_TASKS.map((task) => (
                  <div
                    key={task.title}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.cornerRadius('md'),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant', undefined, 25),
                      cm.sp('p', 2),
                      cm.when({ last: true }).borderWidth(0),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={[
                        cm.h(5),
                        cm.w(5),
                        cm.flexShrink(0),
                        cm.cornerRadius('full'),
                        cm.borderWidth(2),
                        cm.bgColor('surface'),
                        task.dot,
                      ].join(' ')}
                    />
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.flexGrow(),
                        cm.alignItems('center'),
                        cm.justifyContent('between'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}
                      >
                        <span className={cm.cn(cm.textSize('base'), cm.textColor('on-surface'))}>
                          {task.title}
                        </span>
                        {task.label && (
                          <span
                            className={[
                              cm.cornerRadius('default'),
                              cm.sp('px', 1.5),
                              cm.sp('py', 0.5),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('semibold'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              task.labelTone,
                            ].join(' ')}
                          >
                            {task.label}
                          </span>
                        )}
                      </div>
                      {task.badge && (
                        <span
                          className={[
                            cm.sp('ml', 4),
                            cm.cornerRadius('default'),
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.textSize('xs'),
                            cm.fontWeight('medium'),
                            task.tone,
                          ].join(' ')}
                        >
                          {t(
                            task.badge,
                            {},
                            { defaultValue: BADGE_DEFAULTS[task.badge] ?? task.badge },
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {/* Subtask */}
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.sp('p', 2),
                    cm.sp('pl', 8),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', '1/2'),
                      cm.offset('left', 4),
                      cm.offset('top', 0),
                      cm.w('px'),
                      cm.bgColor('outline-variant', 50),
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 4),
                      cm.offset('top', '1/2'),
                      cm.h('px'),
                      cm.w(4),
                      cm.bgColor('outline-variant', 50),
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.sp('mr', 3),
                      cm.h(5),
                      cm.w(5),
                      cm.flexShrink(0),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('warning'),
                      cm.bgColor('surface'),
                    )}
                  />
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t('landing.mock.subtask', {}, { defaultValue: 'Wireframe initial screens' })}
                  </span>
                </div>
                {/* Completed */}
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.sp('my', 3),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                />
                {(['Prepare monthly report', 'Reply to client emails'] as const).map((title) => (
                  <div
                    key={title}
                    className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.sp('p', 2))}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('mr', 3),
                        cm.display('flex'),
                        cm.h(5),
                        cm.w(5),
                        cm.flexShrink(0),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.cornerRadius('full'),
                        cm.bgColor('outline-variant'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 14 }),
                          cm.textColor('on-primary'),
                        )}
                        aria-hidden="true"
                      >
                        check
                      </span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.textColor('on-surface-variant'),
                        cm.textDecoration('line-through'),
                      )}
                    >
                      {title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Value row */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('py', 16),
          )}
        >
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
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface'),
                  cm.sp('p', 6),
                  cm.shadow('sm'),
                  cm.transition('shadow'),
                  cm.when({ on: 'hover' }).shadow('md'),
                )}
              >
                <div
                  className={[
                    cm.sp('mb', 4),
                    cm.display('flex'),
                    cm.h(12),
                    cm.w(12),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('lg'),
                    f.tile,
                  ].join(' ')}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.sp('mb', 2),
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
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

        {/* Week showcase — the design's dark "see your week at a glance" band */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor('inverse-surface'),
            cm.sp('py', 24),
            cm.textColor('inverse-on-surface'),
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
            <div className={cm.cn(cm.sp('mb', 16), cm.textAlign('center'))}>
              <h2
                className={cm.cn(
                  cm.sp('mb', 4),
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                )}
              >
                {t('landing.week.heading', {}, { defaultValue: 'See your week at a glance' })}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mx', 'auto'),
                  cm.maxW('2xl'),
                  cm.textColor('inverse-primary'),
                )}
              >
                {t(
                  'landing.week.body',
                  {},
                  {
                    defaultValue:
                      'Plan your capacity and distribute workload evenly across the week.',
                  },
                )}
              </p>
            </div>
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.display('flex'),
                cm.snapType('x'),
                cm.gap(4),
                cm.overflow('auto', 'x'),
                cm.sp('pb', 8),
              )}
            >
              {WEEK_DAYS.map((d) => (
                <div
                  key={d.date}
                  className={[
                    cm.minW({ px: 140 }),
                    cm.flexFactor(1),
                    cm.snapAlign('center'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.sp('p', 4),
                    d.active
                      ? cm.cn(
                          cm.zIndex(10),
                          cm.scale(105),
                          cm.borderColor('primary'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.shadow('lg'),
                        )
                      : cm.cn(cm.borderColor('white', undefined, 10), cm.bgColor('white', 5)),
                  ].join(' ')}
                >
                  <div
                    className={cm.cn(
                      cm.sp('mb', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t(d.day, {}, { defaultValue: DAY_DEFAULTS[d.day] ?? d.day })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('mb', 4),
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {d.date}
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.textSize('sm'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                      {d.done ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span>
                      {t(
                        'landing.mock.taskCount',
                        { count: d.tasks },
                        { defaultValue: '{{count}} tasks' },
                      )}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Stats band — indigo, per the design */}
        <section
          className={cm.cn(cm.bgColor('primary'), cm.sp('py', 12), cm.textColor('on-primary'))}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.textAlign('center'))}>
            <div
              className={cm.cn(
                cm.sp('mb', 2),
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.tabularNumbers,
                cm.when({ from: 'md' }).textSize('5xl'),
              )}
            >
              {t('landing.stats.value', {}, { defaultValue: '2,419,082' })}
            </div>
            <div className={cm.cn(cm.textSize('lg'), cm.fontWeight('medium'), cm.opacity(90))}>
              {t(
                'landing.stats.caption',
                { app: APP_NAME },
                { defaultValue: 'tasks completed this week by {{app}} users' },
              )}
            </div>
          </div>
        </section>

        {/* Download CTA (design) has no analog — this is a web app; keep the
            signup CTA strip in its place. */}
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
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Master your momentum' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                { defaultValue: 'Free forever for personal use. Pro plan when you grow.' },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('medium'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
              )}
            >
              {t('common.startFree', {}, { defaultValue: 'Start free' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.w('full'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-low'),
          cm.sp('py', 12),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 8 }),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <BrandWordmark as="span" footer />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 6 }),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
            )}
          >
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.underlineOffset(4),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.underlineOffset(4),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.underlineOffset(4),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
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
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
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
