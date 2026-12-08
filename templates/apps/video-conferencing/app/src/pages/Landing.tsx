import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { LandingFooter } from '../components/LandingFooter.js'
import { LandingTopNav } from '../components/LandingTopNav.js'
import { MeetingHeroCard } from '../components/MeetingHeroCard.js'

const FEATURES: ReadonlyArray<{
  icon: string
  titleKey: string
  bodyKey: string
  titleDefault: string
  bodyDefault: string
}> = [
  {
    icon: 'high_quality',
    titleKey: 'landing.feature1Title',
    titleDefault: 'Studio-grade media',
    bodyKey: 'landing.feature1Body',
    bodyDefault:
      '4K video and 48 kHz audio with adaptive bitrate so every face stays sharp on flaky Wi-Fi.',
  },
  {
    icon: 'bolt',
    titleKey: 'landing.feature2Title',
    titleDefault: 'Frictionless join',
    bodyKey: 'landing.feature2Body',
    bodyDefault:
      'A single tap from email, Slack, or calendar — no downloads, no PIN codes, no friction.',
  },
  {
    icon: 'auto_stories',
    titleKey: 'landing.feature3Title',
    titleDefault: 'Recordings that talk',
    bodyKey: 'landing.feature3Body',
    bodyDefault:
      'Auto-transcribed, chaptered playback. Skim the meeting in two minutes, jump to the moment that matters.',
  },
  {
    icon: 'forum',
    titleKey: 'landing.feature4Title',
    titleDefault: 'Live collaboration',
    bodyKey: 'landing.feature4Body',
    bodyDefault:
      'Side-by-side chat, reactions, polls, and screen share — without leaving the call.',
  },
]

const TRUST_LOGOS = ['Lattice', 'Ramp', 'Notion', 'Linear', 'Replicate', 'Vercel']

export function Landing() {
  const navigate = useNavigate()
  const cm = getClassMap()
  const { t } = useTranslation()
  const sampleAttendees = [
    { id: '1', name: 'Sarah K' },
    { id: '2', name: 'David P' },
    { id: '3', name: 'Maya R' },
    { id: '4', name: 'Jose L' },
    { id: '5', name: 'Asha B' },
    { id: '6', name: 'Ryan T' },
    { id: '7', name: 'Mei W' },
    { id: '8', name: 'Liam O' },
  ]

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface-container-lowest'),
        cm.textColor('on-surface'),
      )}
    >
      <LandingTopNav showSectionLinks />

      <main>
        <section
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('py', 16),
            cm.sp('mx', 'auto'),
            cm.maxW({ px: 1400 }),
          )}
        >
          <div className={cm.cn(cm.stack(8), cm.textCenter, cm.mxAuto, cm.maxW('3xl'))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.alignSelf('center'),
                cm.bgColor('primary-container', 40),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.animation('pulse'),
                )}
              />
              {t('landing.eyebrow', {}, { defaultValue: 'Distributed teams, end-to-end' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 0.95 }),
              )}
            >
              {t('landing.titleLead', {}, { defaultValue: 'Where teams ' })}
              <span className={cm.textColor('primary')}>
                {t('landing.titleAccent', {}, { defaultValue: 'come alive' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.subtitle',
                {},
                {
                  defaultValue:
                    'Crisp video, pristine audio, and live collaboration surfaces — chat, screen share, and recordings — for every standup, client call, and workshop.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ justify: 'center', gap: 4 }), cm.flexWrap('wrap'))}>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>videocam</span>
                {t('landing.primaryCta', {}, { defaultValue: 'Start a meeting' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(2),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).borderColor('outline'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.secondaryCta', {}, { defaultValue: 'See it in action' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'lg' }),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.flexWrap('wrap'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {['No credit card required', 'Free forever plan'].map((label, i) => (
                <span key={label} className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('success'),
                    )}
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                  {t(`landing.trustCheck${i + 1}`, {}, { defaultValue: label })}
                </span>
              ))}
            </div>
          </div>
          <div className={cm.cn(cm.sp('mt', 16), cm.mxAuto, cm.maxW('5xl'))}>
            <MeetingHeroCard
              title={t(
                'landing.sampleTitle',
                { appName: APP_NAME },
                { defaultValue: 'Today at {{appName}}' },
              )}
              startsAtLabel="Today, 2:00 PM PT — Q4 Strategy Sync"
              startsInLabel="3 min"
              status="starting"
              attendees={sampleAttendees}
              onJoin={() => {
                void navigate('/signup')
              }}
              onDetails={() => {
                void navigate('/login')
              }}
            />
          </div>
        </section>

        <section
          id="trust"
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('py', 16),
            cm.sp('mx', 'auto'),
            cm.maxW({ px: 1400 }),
          )}
        >
          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 8),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('landing.trust', {}, { defaultValue: 'Trusted by teams at' })}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 8 }),
              // no opacity wrapper: it dimmed the logo names to 2.6:1 (axe fail);
              // the muted on-surface-variant token carries the de-emphasis alone
              cm.flexWrap('wrap'),
            )}
          >
            {TRUST_LOGOS.map((logo) => (
              <span
                key={logo}
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {logo}
              </span>
            ))}
          </div>
        </section>
        <section
          id="features"
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('py', 16),
            cm.bgColor('surface'),
            cm.sp('mx', 'auto'),
            cm.maxW({ px: 1400 }),
          )}
        >
          <div
            className={cm.cn(
              cm.stack(4),
              cm.textCenter,
              cm.mxAuto,
              cm.sp('mb', 12),
              cm.maxW('2xl'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.display('inline-block'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.navFeatures', {}, { defaultValue: 'Features' })}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.featuresHeading',
                {},
                { defaultValue: 'Built for the way your team really meets' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((feature) => (
              <div
                key={feature.icon}
                className={cm.cn(
                  cm.sp('p', 8),
                  'group',
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(14),
                    cm.h(14),
                    cm.cornerRadius('xl'),
                    'bg-accent/10 text-accent',
                    cm.sp('mb', 6),
                  )}
                >
                  <span className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}>
                    {feature.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
                  {t(feature.titleKey, {}, { defaultValue: feature.titleDefault })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(feature.bodyKey, {}, { defaultValue: feature.bodyDefault })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))}>
          <div
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.display('grid'),
              cm.maxW({ px: 1400 }),
              cm.gridColumns(2),
              cm.gap(8),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.sp('px', 8),
              cm.sp('py', 16),
              cm.textCenter,
              cm.when({ from: 'lg' }).divider('x'),
              cm.when({ from: 'lg' }).dividerColor('outline-variant', 30),
            )}
          >
            {(
              [
                {
                  value: '500k+',
                  label: t('landing.stat.meetings', {}, { defaultValue: 'Daily meetings' }),
                },
                {
                  value: '99.9%',
                  label: t('landing.stat.uptime', {}, { defaultValue: 'Uptime guarantee' }),
                },
                {
                  value: '52ms',
                  label: t('landing.stat.latency', {}, { defaultValue: 'Median latency' }),
                },
                {
                  value: '2.4M',
                  label: t('landing.stat.users', {}, { defaultValue: 'Active users' }),
                },
              ] as const
            ).map((stat) => (
              <div key={stat.label} className={cm.sp('p', 4)}>
                <p
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('4xl'),
                    cm.letterSpacing('tight'),
                    cm.tabularNumbers,
                    cm.sp('mb', 2),
                  )}
                >
                  {stat.value}
                </p>
                <p className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-primary', 80))}>
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-dark'),
            cm.textColor('on-primary'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('top', -20),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              'bg-accent-hover/30',
              cm.blur('3xl'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -20),
              cm.offset('left', -20),
              cm.h(80),
              cm.w(80),
              cm.cornerRadius('full'),
              cm.bgColor('secondary-container', 40),
              cm.blur('3xl'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.sp('mx', 'auto'),
              cm.maxW('4xl'),
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textCenter,
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 6),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Ready to bring your team to life?' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 10),
                cm.mxAuto,
                cm.maxW('2xl'),
                cm.textColor('on-primary', 90),
              )}
            >
              {t(
                'landing.ctaBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Join thousands of companies using {{appName}} to connect, collaborate, and create together.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="cta-start-free"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.cornerRadius('xl'),
                'bg-accent',
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.textColor('on-accent'),
                cm.shadow('lg'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).translateY(-1),
                'hover:bg-accent-dark',
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Start free today' })}
              <span className={'material-symbols-outlined'} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
            <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 6), cm.textColor('on-primary', 80))}>
              {t(
                'landing.ctaFinePrint',
                {},
                { defaultValue: 'No credit card required. Setup in 2 minutes.' },
              )}
            </p>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}
