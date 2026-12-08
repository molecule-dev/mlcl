import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'reminders',
    icon: 'notifications_active',
    defaultTitle: 'Reminders that respect you',
    defaultBody:
      'Push, text, or quiet — your choice. Snoozable, escalatable to caregivers if missed.',
  },
  {
    key: 'refills',
    icon: 'inventory_2',
    defaultTitle: 'Never out of meds',
    defaultBody:
      'Pill counts tracked in real time. Refill warnings fire 5 days before you run out.',
  },
  {
    key: 'adherence',
    icon: 'insights',
    defaultTitle: 'Adherence that proves it',
    defaultBody: 'Weekly + monthly charts you can share with your care team. Dose-by-dose history.',
  },
  {
    key: 'caregivers',
    icon: 'group',
    defaultTitle: 'Family loop, no app required',
    defaultBody: 'Email/SMS digest to caregivers. Read-only view; you control what they see.',
  },
] as const

const PROOF = [
  { key: 'doses', defaultLabel: 'Doses tracked', value: '8,341' },
  { key: 'adherence', defaultLabel: 'Avg adherence', value: '94%' },
  { key: 'streak', defaultLabel: 'Longest streak', value: '187 days' },
  { key: 'refills', defaultLabel: 'Stockouts avoided', value: '23' },
]

/** Static hero card — adherence ring + today's schedule (Stitch design). */
function HeroAdherenceCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const schedule = [
    {
      key: 'taken',
      icon: 'check_circle',
      tone: 'var(--color-success)',
      time: '8:00 AM',
      name: 'Levothyroxine 50mcg',
      detail: 'Taken · 7:42 AM',
    },
    {
      key: 'upcoming',
      icon: 'schedule',
      tone: 'var(--color-primary)',
      time: '1:00 PM',
      name: 'Metformin 850mg',
      detail: 'Upcoming · with lunch',
    },
    {
      key: 'missed',
      icon: 'error',
      tone: 'var(--color-dose-missed)',
      time: '9:00 AM',
      name: 'Vitamin D 1000 IU',
      detail: 'Snoozed · escalate at noon',
    },
  ] as const
  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.position('relative'),
        cm.zIndex(10),
        cm.bgColor('surface'),
        cm.cornerRadius('3xl'),
        cm.shadow('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 60),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.gap(8),
      )}
    >
      {/* Adherence ring */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-low'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.w(24),
            cm.h(24),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.flexShrink(0),
          )}
        >
          <svg
            className={cm.cn(cm.w('full'), cm.h('full'), cm.rotate(-90))}
            viewBox="0 0 36 36"
            aria-hidden="true"
          >
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="var(--color-outline-variant)"
              strokeDasharray="100, 100"
              strokeWidth="4"
            />
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="var(--color-primary)"
              strokeDasharray="92, 100"
              strokeLinecap="round"
              strokeWidth="4"
            />
          </svg>
          <div className={cm.cn(cm.position('absolute'), cm.textAlign('center'))}>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.display('block'),
                cm.textColor('on-surface'),
              )}
            >
              92%
            </span>
          </div>
        </div>
        <div>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('landing.ringTitle', {}, { defaultValue: 'Weekly Adherence' })}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('landing.ringBody', {}, { defaultValue: 'Great job staying on track!' })}
          </p>
          <span
            className={cm.cn(
              cm.sp('mt', 2),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('accent'),
              cm.textColor('on-accent'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              local_fire_department
            </span>
            {t('landing.streakPill', {}, { defaultValue: '23 day streak' })}
          </span>
        </div>
      </div>
      {/* Today's schedule */}
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <h4
          className={cm.cn(cm.fontWeight('semibold'), cm.sp('px', 2), cm.textColor('on-surface'))}
        >
          {t('landing.scheduleTitle', {}, { defaultValue: "Today's Schedule" })}
        </h4>
        {schedule.map((row) => (
          <div
            key={row.key}
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.sp('p', 4),
              cm.accentCard({ tone: 'custom' }),
              cm.bgColor('surface'),
              cm.cornerRadius('xl'),
              cm.shadow('sm'),
            )}
            style={{ ['--mol-accent' as string]: row.tone }}
          >
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.gap(2))}>
              <span
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                )}
              >
                {row.name}
              </span>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {row.time}
              </span>
            </div>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(`landing.schedule.${row.key}`, {}, { defaultValue: row.detail })}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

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
      {/* §14.1 Top nav bar */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur(),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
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
          <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            <BrandWordmark as="span" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.bgColor('accent'),
                  cm.textColor('on-accent'),
                  cm.when({ on: 'hover' }).bgColor('accent-hover'),
                  cm.transition('colors'),
                  cm.shadow('sm'),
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
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.bgColor('accent'),
                    cm.textColor('on-accent'),
                    cm.when({ on: 'hover' }).bgColor('accent-hover'),
                    cm.transition('colors'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* §1.2 Marketing hero — left copy, right adherence card (Stitch design) */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('pt', 20),
            cm.sp('pb', 16),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('right', 0),
              cm.zIndex(-10),
              cm.w({ px: 800 }),
              cm.h({ px: 800 }),
              'bg-accent-light',
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.opacity(50),
              cm.translateY('-1/4'),
              cm.translateX('1/4'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('px', 6),
              cm.mxAuto,
              cm.display('grid'),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(12),
              cm.when({ from: 'lg' }).gap(16),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-dark'),
                  cm.when({ dark: true }).textColor('primary'),
                )}
              >
                {t('landing.eyebrow', {}, { defaultValue: 'Medication adherence, made caring' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.lineHeight({ ratio: 1.1 }),
                )}
              >
                {t('landing.heroTitle', {}, { defaultValue: 'Every dose,' })}
                <br />
                <span className={cm.textColor('primary')}>
                  {t('landing.heroTitleAccent', {}, { defaultValue: 'on time' })}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.maxW('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'A caring, reliable medication reminder for peace of mind. Manage complex schedules effortlessly, track adherence, and share updates with loved ones.',
                  },
                )}
              </p>
              {/* §14.3 Hero CTA buttons */}
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.sp('pt', 2),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('lg'),
                    cm.cornerRadius('full'),
                    cm.bgColor('accent'),
                    cm.textColor('on-accent'),
                    cm.when({ on: 'hover' }).bgColor('accent-hover'),
                    cm.transition('colors'),
                    cm.shadow('md'),
                    cm.textAlign('center'),
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start free' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('lg'),
                    cm.cornerRadius('full'),
                    cm.borderWidth(2),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).borderColor('outline'),
                    cm.textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    play_circle
                  </span>
                  {t(
                    'landing.heroSecondary',
                    { appName: APP_NAME },
                    { defaultValue: 'I already use {{appName}}' },
                  )}
                </Link>
              </div>
              {/* §14.4 Hero social proof bar */}
              <p
                className={cm.cn(
                  cm.sp('pt', 6),
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 60),
                )}
              >
                {t(
                  'landing.heroProof',
                  {},
                  {
                    defaultValue:
                      'Trusted by patients, caregivers, and care teams in 40+ countries',
                  },
                )}
              </p>
            </div>
            <div className={cm.position('relative')}>
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.gradientDirection('tr'),
                  cm.gradientFrom('primary', 10),
                  cm.gradientTo('transparent'),
                  cm.cornerRadius('3xl'),
                  cm.rotate(-3),
                  cm.scale(105),
                  cm.pointerEvents('none'),
                )}
              />
              <HeroAdherenceCard />
            </div>
          </div>
        </section>

        {/* Social proof stats */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {PROOF.map((s) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textCenter,
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 2),
                    cm.fontWeight('bold'),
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

        {/* §14.2 Feature quad */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto)}>
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
                cm.when({ dark: true }).textColor('primary'),
              )}
            >
              {t('landing.featureEyebrow', {}, { defaultValue: 'What you get' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.featureHeading',
                {},
                { defaultValue: 'Everything you need to never miss another dose' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 4),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{f.icon}</span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.letterSpacing('tight'),
                  )}
                >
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
              </article>
            ))}
          </div>
        </section>

        {/* §14.3 Caregivers */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 16), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.grid({ cols: 2 }),
              cm.gap(10),
              cm.when({ from: 'lg' }).gap(16),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.order(2), cm.when({ from: 'lg' }).order(1))}>
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.position('relative'),
                  cm.cornerRadius('3xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('lg'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.sp('mb', 4),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface-container'),
                    cm.sp('p', 4),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.roundedFull,
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.flexShrink(0),
                    )}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      group
                    </span>
                  </div>
                  <div>
                    <p className={cm.cn(cm.fontWeight('bold'))}>
                      {t('landing.caregiver.sharedTitle', {}, { defaultValue: 'Shared schedule' })}
                    </p>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t('landing.caregiver.sharedFor', {}, { defaultValue: "Mom's medications" })}
                    </p>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('px', 2),
                    cm.textSize('sm'),
                  )}
                >
                  <span className={cm.cn(cm.textColor('on-surface-variant'))}>
                    {t('landing.caregiver.routine', {}, { defaultValue: 'Morning routine' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.fontWeight('medium'),
                      // text-success-text, not text-success: raw success green
                      // on the page surface measures 2.27:1 (axe serious);
                      // the *-text token mixes toward the foreground for AA.
                      cm.textColor('success-text'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      check_circle
                    </span>
                    {t('landing.caregiver.completed', {}, { defaultValue: 'Completed' })}
                  </span>
                </div>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.order(1),
                cm.when({ from: 'lg' }).order(2),
                cm.spaceBetween(5, 'vertical'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.caregiver.title', {}, { defaultValue: 'Caring is easier together.' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.caregiver.body',
                  {},
                  {
                    defaultValue:
                      'Supporting a loved one? Capsiva lets you link accounts so you can stay informed without having to constantly ask “Did you take your pills?”',
                  },
                )}
              </p>
              <ul className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.sp('pt', 2))}>
                {(
                  [
                    {
                      key: 'realtime',
                      defaultLabel: 'Real-time adherence updates',
                    },
                    {
                      key: 'missedAlerts',
                      defaultLabel: 'Missed dose alerts sent to caregivers',
                    },
                    {
                      key: 'multipleMembers',
                      defaultLabel: 'Manage multiple family members from one app',
                    },
                  ] as const
                ).map((item) => (
                  <li key={item.key} className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.sp('mt', 0.5))}
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    <span className={cm.cn(cm.fontWeight('medium'))}>
                      {t(
                        `landing.caregiver.point.${item.key}`,
                        {},
                        { defaultValue: item.defaultLabel },
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <div className={cm.cn(cm.sp('pt', 4))}>
                <Link
                  to="/caregivers"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('semibold'),
                    // text-primary-text, not text-primary: raw primary teal on
                    // the section surface measures 3.53:1 (axe serious); the
                    // *-text token mixes toward the foreground for AA.
                    cm.textColor('primary-text'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                  data-mol-id="landing-caregiver-link"
                >
                  {t(
                    'landing.caregiver.learnMore',
                    {},
                    { defaultValue: 'Learn more about caregiver features' },
                  )}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className={cm.cn(cm.maxW('5xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.cornerRadius({ rem: 2 }),
              cm.gradientDirection('br'),
              cm.gradientFrom({ var: '--color-cta-gradient-from' }),
              cm.gradientTo({ var: '--color-cta-gradient-to' }),
              cm.textColor('white'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t(
                'landing.ctaTitle',
                {},
                { defaultValue: 'Set up your first reminder in two minutes' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.maxW('2xl'),
                cm.mxAuto,
                cm.textColor('white', 90),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t(
                'landing.ctaSubtitle',
                {},
                { defaultValue: 'Free to start. Add caregivers anytime. Cancel from settings.' },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.sp('mt', 8),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('accent'),
                cm.textColor('on-accent'),
                cm.when({ on: 'hover' }).bgColor('accent-hover'),
                cm.transition('colors'),
                cm.display('inline-block'),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Get started — it\u2019s free' })}
            </Link>
            <div
              className={cm.cn(
                cm.w(80),
                cm.h(80),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('bottom', -20),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.w(20),
                cm.h(20),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('right', 10),
                cm.offset('top', 10),
                cm.bgColor('surface', 15),
                cm.blur('xl'),
              )}
              aria-hidden="true"
            />
          </div>
        </section>
      </main>

      {/* §14.5 Marketing footer */}
      <footer
        className={cm.cn(
          cm.sp('py', 10),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.mxAuto,
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.gap(4),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '\u00a9 {{year}} {{app}}. Caring for your routine.' },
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
          <Link
            to="/about"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            {t('landing.about', { app: APP_NAME }, { defaultValue: 'About {{app}}' })}
          </Link>
        </div>
      </footer>
    </div>
  )
}
