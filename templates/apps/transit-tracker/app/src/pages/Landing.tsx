import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { type Arrival, ArrivalRow } from '../components/ArrivalRow.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingTopNav } from '../components/LandingTopNav.js'
import { StopSearchCard } from '../components/StopSearchCard.js'

const FEATURE_CARDS = [
  {
    id: 'boards',
    icon: 'schedule',
    eyebrow: 'Boards',
    title: 'Every stop is a departures board',
    body: 'Countdowns for every line serving the stop — metro, tram, and bus together, sorted by what arrives next.',
  },
  {
    id: 'alerts',
    icon: 'notifications_active',
    eyebrow: 'Alerts',
    title: 'Know before you leave',
    body: 'Detours, single-tracking, and holiday schedules sit right on the board — not buried in a service-status PDF.',
  },
  {
    id: 'planner',
    icon: 'route',
    eyebrow: 'Plan',
    title: 'Trips that transfer',
    body: 'Pick origin and destination; {{app}} threads the fastest, fewest-transfer, and direct options across every line.',
  },
] as const

/** Static preview board — the same row shape the live API returns. */
const PREVIEW_ARRIVALS: ReadonlyArray<Arrival> = [
  {
    lineCode: 'M1',
    direction: 1,
    destinationStop: 'NOR',
    destinationName: 'Northgate',
    arrivalEpochMs: Date.now() + 2 * 60_000,
    secondsUntil: 120,
    line: { code: 'M1', name: 'Red Line', kind: 'metro', color: '#d32f2f' },
  },
  {
    lineCode: 'T1',
    direction: 0,
    destinationStop: 'LAK',
    destinationName: 'Lakeview Terrace',
    arrivalEpochMs: Date.now() + 5 * 60_000,
    secondsUntil: 300,
    line: { code: 'T1', name: 'Green Line', kind: 'tram', color: '#2e7d32' },
  },
  {
    lineCode: 'B2',
    direction: 0,
    destinationStop: 'HOS',
    destinationName: 'City Hospital',
    arrivalEpochMs: Date.now() + 9 * 60_000,
    secondsUntil: 540,
    line: { code: 'B2', name: 'Purple Line', kind: 'bus', color: '#6d28d9' },
  },
]

const SOCIAL_PROOF = [
  { count: '6', label: 'lines covered' },
  { count: '36', label: 'stops with live boards' },
  { count: '24/7', label: 'schedule simulation' },
  { count: '3', label: 'itinerary options per trip' },
] as const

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
      {/* Top nav */}
      <LandingTopNav />

      <main>
        {/* Hero */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('pt', 10),
            cm.sp('pb', 16),
            cm.mxAuto,
          )}
        >
          <div className={cm.cn(cm.maxW('3xl'), cm.sp('mb', 8))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                cm.textColor('primary'),
              )}
            >
              {t('landing.hero.eyebrow', {}, { defaultValue: 'City transit, live' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 3),
                cm.lineHeight({ ratio: 0.95 }),
                cm.letterSpacing('tight'),
                cm.fontFamily('headline'),
              )}
            >
              {t(
                'landing.hero.heading',
                { app: APP_NAME },
                { defaultValue: '{{app}} — every line, every stop, live.' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.subheading',
                {},
                {
                  defaultValue:
                    'Search a stop to see its departures board, plan a trip across lines, and never wonder "did I just miss it?" again.',
                },
              )}
            </p>
          </div>
          <StopSearchCard />
        </section>

        {/* Feature triad */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('pb', 20), cm.mxAuto)}>
          {/* Section heading — NOT a <header>: the app shell topbar is the one
              true header; extra <header> elements flag duplicate-brand audits. */}
          <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 8))}>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.features.eyebrow', { app: APP_NAME }, { defaultValue: 'Why {{app}}' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 2),
                  cm.lineHeight('tight'),
                  cm.letterSpacing('tight'),
                  cm.fontFamily('headline'),
                )}
              >
                {t(
                  'landing.features.heading',
                  {},
                  { defaultValue: 'Built for people who ride every day' },
                )}
              </h2>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(5),
            )}
          >
            {FEATURE_CARDS.map((feature) => (
              <article
                key={feature.id}
                className={cm.cn(
                  cm.sp('p', 6),
                  'group',
                  cm.position('relative'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                  cm.ring(1),
                  cm.ringColor('outline-variant', 40),
                  cm.overflow('hidden'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(12),
                    cm.w(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.ring(1),
                    cm.ringColor('primary', 20),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>
                    {feature.icon}
                  </span>
                </span>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 4),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    'text-accent-dark',
                  )}
                >
                  {t(
                    `landing.features.${feature.id}.eyebrow`,
                    {},
                    { defaultValue: feature.eyebrow },
                  )}
                </p>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 2),
                    cm.lineHeight('tight'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(`landing.features.${feature.id}.title`, {}, { defaultValue: feature.title })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 3),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    `landing.features.${feature.id}.body`,
                    { app: APP_NAME },
                    { defaultValue: feature.body },
                  )}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Inside-the-app preview */}
        <section className={cm.cn(cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
            <div
              className={cm.cn(
                cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
                cm.sp('mb', 8),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    cm.textColor('primary'),
                  )}
                >
                  {t('landing.preview.eyebrow', {}, { defaultValue: 'A peek inside' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 2),
                    cm.lineHeight('tight'),
                    cm.letterSpacing('tight'),
                    cm.fontFamily('headline'),
                  )}
                >
                  {t(
                    'landing.preview.heading',
                    {},
                    { defaultValue: 'The board, as it lives in the app' },
                  )}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.sp('mt', 2),
                    cm.maxW('xl'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.preview.subheading',
                    { app: APP_NAME },
                    {
                      defaultValue:
                        'Route badge, destination, minutes-until, and clock time — this is exactly how every stop board on {{app}} reads.',
                    },
                  )}
                </p>
              </div>
              <Link
                to="/nearby"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                )}
              >
                {t('landing.preview.nearbyCta', {}, { defaultValue: 'Browse every stop' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
            <div className={cm.cn(cm.maxW('3xl'))}>
              <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
                {PREVIEW_ARRIVALS.map((arrival, index) => (
                  <ArrivalRow key={index} arrival={arrival} />
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Social proof */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {SOCIAL_PROOF.map((stat) => (
              <div key={stat.label} className={cm.textCenter}>
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                  )}
                >
                  {stat.count}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 2),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    `landing.proof.${stat.label.replace(/\s+/g, '_')}`,
                    {},
                    { defaultValue: stat.label },
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA band */}
        <section
          className={cm.cn(
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.w(96),
              cm.h(96),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', -24),
              cm.offset('bottom', -24),
              cm.bgColor('accent', 30),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('left', -20),
              cm.offset('top', -20),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textCenter,
              cm.mxAuto,
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                'text-accent-dark',
              )}
            >
              {t('landing.cta.eyebrow', { app: APP_NAME }, { defaultValue: '{{app}} Pro' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 3),
                cm.lineHeight({ ratio: 0.95 }),
                cm.letterSpacing('tight'),
                cm.fontFamily('headline'),
              )}
            >
              {t('landing.cta.heading', {}, { defaultValue: 'Stop waiting. Start timing.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 4),
                cm.maxW('2xl'),
                cm.mxAuto,
                cm.textColor('white', 85),
              )}
            >
              {t(
                'landing.cta.subheading',
                {},
                {
                  defaultValue:
                    'Boards and the trip planner are free forever. Pro adds unlimited saved stops, alert subscriptions, and frequency history — $5/month.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md', justify: 'center' }),
                cm.sp('mt', 8),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('accent'),
                  cm.textColor('on-accent'),
                  cm.when({ on: 'hover' }).bgColor('accent', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                )}
              >
                {t('landing.cta.signup', {}, { defaultValue: 'Create a free account' })}
              </Link>
              <Link
                to="/plan"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 40),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.transition('colors'),
                )}
              >
                {t('landing.cta.explore', {}, { defaultValue: 'Plan a trip' })}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  )
}
