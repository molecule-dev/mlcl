import { useEffect } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

/**
 * Public landing page (Stitch design: design-construction-management-landing).
 * Industrial "jobsite OS" flow: sticky app bar → field-telemetry ticker →
 * centered hero with CAD terminal mockup → ENR contractor social proof →
 * three module pillars with check lists → quantified-ROI metrics →
 * superintendent testimonial → conversion CTA → industrial footer.
 * The mockup, ticker and stats are presentational (design content); every
 * interactive element routes to a real page.
 */

const PILLARS = [
  {
    module: 'MODULE 01 // REPORTING',
    icon: 'event_available',
    get tone() {
      return getClassMap().textColor('primary')
    },
    get hover() {
      return getClassMap().when({ on: 'hover' }).borderColor('primary')
    },
    titleKey: 'landing.pillar.dailyLogs.title',
    titleDefault: 'Automated Daily Logs & Weather Sync',
    bodyKey: 'landing.pillar.dailyLogs.body',
    bodyDefault:
      'Track subcontractor headcount, trade hours, weather records, and equipment runtime automatically. Foremen speak notes into voice-to-text with auto-GPS pins.',
    checks: [
      'Hourly wind & temperature integration',
      'Automatic subcontractor roll call',
      'One-click owner PDF daily exports',
    ],
  },
  {
    module: 'MODULE 02 // CAD ENGINE',
    icon: 'layers',
    get tone() {
      return getClassMap().textColor('secondary')
    },
    get hover() {
      return getClassMap().when({ on: 'hover' }).borderColor('secondary')
    },
    titleKey: 'landing.pillar.rfis.title',
    titleDefault: 'Sub-Second Vector Sheets & Hyperlinked RFIs',
    bodyKey: 'landing.pillar.rfis.body',
    bodyDefault:
      'Open 1,200-sheet architectural drawing sets instantly with zero lag. Tap detail callouts to leap directly to referenced sheets, RFIs, and submittals.',
    checks: [
      'Offline native vector caching',
      'Auto-hyperlinked detail callout numbers',
      'Visual CAD revision slip-sheet differencing',
    ],
  },
  {
    module: 'MODULE 03 // QUALITY & SAFETY',
    icon: 'verified_user',
    get tone() {
      return getClassMap().textColor('tertiary')
    },
    get hover() {
      return getClassMap().when({ on: 'hover' }).borderColor('tertiary')
    },
    titleKey: 'landing.pillar.punch.title',
    titleDefault: 'Punch Lists & Safety Audits with Zero Friction',
    bodyKey: 'landing.pillar.punch.body',
    bodyDefault:
      'Pin photos directly to exact drawing coordinates. Alert trade foremen instantly. Close out issues with digital contractor verification sign-offs.',
    checks: [
      'OSHA inspection form templates',
      'Direct trade foreman mobile push alerts',
      'Photographic before/after audit trails',
    ],
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  useEffect(() => {
    document.title = `${APP_NAME} — ${APP_TAGLINE}`
  }, [])

  const streams = [
    {
      label: t('landing.stream1Label', {}, { defaultValue: 'RFI #142' }),
      when: t('landing.stream1When', {}, { defaultValue: '3m ago' }),
      title: t('landing.stream1Title', {}, { defaultValue: 'Shear Wall Rebar Clearance' }),
      body: t(
        'landing.stream1Body',
        {},
        { defaultValue: 'Structural Eng: Approved as noted. Proceed with pour.' },
      ),
      accent: 'var(--color-primary)',
    },
    {
      label: t('landing.stream2Label', {}, { defaultValue: 'SUB CLOCK-IN LOG' }),
      when: t('landing.stream2When', {}, { defaultValue: '07:15 AM' }),
      title: t('landing.stream2Title', {}, { defaultValue: 'Pacific Steel Trades' }),
      body: t(
        'landing.stream2Body',
        {},
        { defaultValue: '18 Ironworkers, 2 Foremen logged onsite.' },
      ),
      accent: 'var(--color-secondary)',
    },
    {
      label: t('landing.stream3Label', {}, { defaultValue: 'OSHA PRE-TASK PLAN' }),
      when: t('landing.stream3When', {}, { defaultValue: 'Daily' }),
      title: t('landing.stream3Title', {}, { defaultValue: 'Rigging & Crane Protocol' }),
      body: t('landing.stream3Body', {}, { defaultValue: 'Signed by Supt. J. Kowalski' }),
      accent: 'var(--color-tertiary)',
    },
  ]

  const stats = [
    {
      value: '4.2 hrs',
      tone: cm.textColor('primary'),
      title: t('landing.stat1Title', {}, { defaultValue: 'Saved Per Super Weekly' }),
      body: t(
        'landing.stat1Body',
        {},
        {
          defaultValue:
            'Eliminating double-entry between job trailer paper logs and spreadsheet schedules.',
        },
      ),
    },
    {
      value: '68%',
      tone: cm.textColor('secondary'),
      title: t('landing.stat2Title', {}, { defaultValue: 'Faster RFI Resolution' }),
      body: t(
        'landing.stat2Body',
        {},
        {
          defaultValue:
            'Direct architect linking cuts pending field clarifications from 9.4 days to under 72 hours.',
        },
      ),
    },
    {
      value: '$0',
      tone: cm.textColor('tertiary'),
      title: t('landing.stat3Title', {}, { defaultValue: 'Rework on Outdated Sets' }),
      body: t(
        'landing.stat3Body',
        {},
        {
          defaultValue:
            'Instant plan syncing prevents subs from roughing-in off superseded architectural sets.',
        },
      ),
    },
  ]

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.bgColor('background'), cm.textColor('on-background'))}
    >
      {/* Top app bar */}
      <header
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface'),
          cm.shadow('sm'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.w('full'),
            cm.sp('px', 4),
            cm.when({ from: 'md' }).sp('px', 8),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.h(16),
          )}
        >
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/"
              data-mol-id="landing-brand"
              className={cm.flex({ align: 'center', gap: 'xs' })}
            >
              <BrandWordmark as="span" withTagline />
            </Link>
            <nav
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
                cm.alignItems('center'),
                cm.sp('ml', 6),
                cm.sp('pl', 6),
                cm.borderWidth(undefined, 'left'),
                cm.borderColor('outline-variant'),
              )}
              aria-label={t('landing.navLabel', {}, { defaultValue: 'Main menu' })}
            >
              <a
                href="#product"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.navProduct', {}, { defaultValue: 'Product' })}
              </a>
              <a
                href="#features"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.navFieldTools', {}, { defaultValue: 'Field Tools' })}
              </a>
              <a
                href="#metrics"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.navProof', {}, { defaultValue: 'Field Proof' })}
              </a>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
            </nav>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/login"
              data-mol-id="landing-login-link"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline-flex'),
                cm.alignItems('center'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
            </Link>
            <Link
              to="/signup"
              data-mol-id="landing-signup-link"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.cornerRadius('lg'),
                'brand-gradient',
                cm.textColor('on-primary'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('transform'),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                construction
              </span>
              <span>{t('landing.bookDemo', {}, { defaultValue: 'Book Demo' })}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Field telemetry ticker */}
      <section
        className={cm.cn(
          cm.bgColor('surface-container'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.sp('py', 1.5),
          cm.sp('px', 4),
          cm.when({ from: 'md' }).sp('px', 8),
        )}
        data-mol-id="landing-telemetry"
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.gap(4),
            cm.whiteSpace('nowrap'),
          )}
          style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.05em' }}
        >
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.gap(1.5),
                cm.textColor('on-tertiary-container'),
                cm.fontWeight('bold'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('tertiary'),
                  cm.animation('pulse'),
                )}
                aria-hidden="true"
              />
              {t('landing.telemetryConnected', {}, { defaultValue: 'FIELD TELEMETRY CONNECTED' })}
            </span>
            <span className={cm.textColor('outline')} aria-hidden="true">
              |
            </span>
            <span
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.gap(1),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                wb_sunny
              </span>
              <span>
                {t(
                  'landing.telemetryWeather',
                  {},
                  { defaultValue: 'PACIFIC NW SITES: 64°F HUMIDITY 42%' },
                )}
              </span>
            </span>
            <span
              className={cm.cn(
                cm.textColor('outline'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
              )}
              aria-hidden="true"
            >
              |
            </span>
            <span
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.gap(1),
                cm.textColor('on-surface-variant'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                air
              </span>
              <span>
                {t(
                  'landing.telemetryWind',
                  {},
                  { defaultValue: 'WIND: 6 MPH NNE (CRANE RATED: CLEAR)' },
                )}
              </span>
            </span>
          </div>
          <div
            className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3), cm.fontWeight('semibold'))}
          >
            <span
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.telemetryLatency', {}, { defaultValue: 'SYS LATENCY: 18ms' })}
            </span>
            <span
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
              )}
            >
              {t('landing.telemetryCache', {}, { defaultValue: 'OFFLINE CACHE: ACTIVE' })}
            </span>
          </div>
        </div>
      </section>

      <main
        className={cm.cn(
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.sp('px', 4),
          cm.when({ from: 'md' }).sp('px', 8),
        )}
      >
        {/* Hero */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.sp('pt', 12),
            cm.sp('pb', 20),
            cm.overflow('hidden'),
          )}
          id="product"
        >
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
              cm.sp('mb', 12),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-high'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.sp('mb', 6),
                cm.shadow('sm'),
              )}
            >
              <span
                className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'), cm.bgColor('tertiary'))}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('wider'),
                )}
                style={{ fontSize: '11px' }}
              >
                {t(
                  'landing.releaseBadge',
                  {},
                  { defaultValue: 'FIELD-READY CONSTRUCTION SAAS • RELEASE 4.2' },
                )}
              </span>
            </div>
            <h1
              data-mol-id="landing-headline"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mb', 6),
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
              )}
            >
              {t('landing.headlineLead', {}, { defaultValue: 'Run the job from ' })}
              <span
                className={cm.cn(
                  cm.textColor('primary'),
                  cm.textDecoration('underline'),
                  cm.decorationColor('outline-variant'),
                  cm.decorationThickness(4),
                  cm.underlineOffset(8),
                )}
              >
                {t('landing.headlineAccent', {}, { defaultValue: 'groundbreaking' })}
              </span>
              {t('landing.headlineTail', {}, { defaultValue: ' to closeout.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.subheadline',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Connect field superintendents, project engineers, and trade subcontractors on one ruggedized jobsite platform. Zero drawing lag, instant RFIs, and automated daily logs — {{appName}} keeps the whole crew on one record.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-cta-signup"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('lg'),
                  'brand-gradient',
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  electric_bolt
                </span>
                <span>
                  {t('landing.ctaPrimary', {}, { defaultValue: 'Start 14-Day Free Trial' })}
                </span>
              </Link>
              <Link
                to="/pricing"
                data-mol-id="landing-cta-pricing"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-lowest'),
                  cm.textColor('secondary'),
                  cm.borderWidth(),
                  cm.borderColor('secondary'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  calendar_today
                </span>
                <span>
                  {t('landing.ctaSecondary', {}, { defaultValue: 'Schedule Field Demo' })}
                </span>
              </Link>
            </div>
          </div>

          {/* CAD field terminal mockup */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.maxW('5xl'),
              cm.sp('mx', 'auto'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('xl'),
              cm.shadow('md'),
              cm.overflow('hidden'),
            )}
            data-mol-id="landing-terminal"
          >
            {/* Titlebar */}
            <div
              className={cm.cn(
                cm.bgColor('surface-container-high'),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(2),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span className={cm.flex({ gap: 'xs' })} aria-hidden="true">
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('error'),
                      cm.display('inline-block'),
                    )}
                  />
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('secondary-container'),
                      cm.display('inline-block'),
                    )}
                  />
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('tertiary'),
                      cm.display('inline-block'),
                    )}
                  />
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.terminalJob',
                    {},
                    { defaultValue: 'JOB: 740 Pacific Tower — Phase 2 Substructure' },
                  )}
                </span>
                <span
                  className={cm.cn(
                    cm.bgColor('secondary-container'),
                    cm.textColor('on-surface'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('secondary'),
                    cm.fontWeight('semibold'),
                  )}
                  style={{ fontSize: '11px' }}
                >
                  {t('landing.terminalRev', {}, { defaultValue: 'REV 3.12 CAD' })}
                </span>
              </div>
              <div
                className={cm.flex({ align: 'center', gap: 'sm' })}
                style={{ fontSize: '11px', fontWeight: 600 }}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(1),
                    cm.textColor('on-tertiary-container'),
                    cm.fontWeight('bold'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    check_circle
                  </span>
                  {t('landing.terminalClockedIn', {}, { defaultValue: '42 TRADES CLOCKED IN' })}
                </span>
                <span
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('inline'),
                  )}
                >
                  {t('landing.terminalSync', {}, { defaultValue: 'SYNC: 100% REAL-TIME' })}
                </span>
              </div>
            </div>

            {/* Split workspace */}
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 0 }),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.minH({ px: 460 }),
              )}
            >
              {/* Drawing canvas */}
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.when({ from: 'lg' }).columnSpan(8),
                  cm.bgColor('surface-container-low'),
                  cm.position('relative'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.when({ from: 'lg' }).borderWidth(0, 'bottom'),
                  cm.when({ from: 'lg' }).borderWidth(undefined, 'right'),
                  cm.borderColor('outline-variant'),
                )}
              >
                <div
                  aria-hidden="true"
                  className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
                  style={{
                    opacity: 0.2,
                    backgroundImage:
                      'radial-gradient(color-mix(in srgb, var(--color-outline) 60%, transparent) 1px, transparent 1px)',
                    backgroundSize: '16px 16px',
                  }}
                />
                {/* CAD toolbar */}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.bgColor('surface-container-lowest', 90),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.sp('p', 2),
                    cm.cornerRadius('lg'),
                    cm.shadow('sm'),
                  )}
                  style={{ fontSize: '11px', fontWeight: 600 }}
                >
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.bgColor('surface-container'),
                        cm.cornerRadius('default'),
                        cm.textColor('on-surface'),
                        cm.fontWeight('bold'),
                      )}
                    >
                      {t('landing.sheetChip', {}, { defaultValue: 'SHEET A-402' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.display('hidden'),
                        cm.when({ from: 'sm' }).display('inline'),
                      )}
                    >
                      {t('landing.sheetName', {}, { defaultValue: 'FOUNDATION ANCHOR DETAILS' })}
                    </span>
                  </div>
                  <div
                    className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.sp('p', 1),
                        cm.cornerRadius('default'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>pan_tool</span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('p', 1),
                        cm.cornerRadius('default'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                        straighten
                      </span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('p', 1),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.cornerRadius('default'),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>push_pin</span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('p', 1),
                        cm.cornerRadius('default'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>layers</span>
                    </span>
                  </div>
                </div>
                {/* Canvas + annotation pins */}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.position('relative'),
                    cm.sp('my', 8),
                    cm.h(64),
                    cm.borderWidth(),
                    cm.borderStyle('dashed'),
                    cm.borderColor('outline'),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface-container-lowest', 60),
                  )}
                >
                  <div className={cm.cn(cm.textCenter, cm.textColor('on-surface-variant'))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('4xl'),
                        cm.textColor('outline'),
                        cm.sp('mb', 1),
                      )}
                      aria-hidden="true"
                    >
                      architecture
                    </span>
                    <p style={{ fontSize: '11px', fontWeight: 600 }}>
                      {t(
                        'landing.canvasEngine',
                        {},
                        { defaultValue: 'VECTOR SHEET RENDERING ENGINE • ZERO LATENCY' },
                      )}
                    </p>
                    <p className={cm.textColor('outline')} style={{ fontSize: '10px' }}>
                      {t(
                        'landing.canvasAxis',
                        {},
                        { defaultValue: 'GRID AXIS: B-14 / WALL ELEVATION 104\'-6"' },
                      )}
                    </p>
                  </div>
                  {/* Annotation pin 1 */}
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 12),
                      cm.offset('left', '1/4'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      'group',
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(7),
                        cm.h(7),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.shadow('md'),
                        cm.borderWidth(2),
                        cm.borderColor('surface'),
                        cm.fontWeight('bold'),
                      )}
                      style={{ fontSize: '12px' }}
                    >
                      14
                    </span>
                    <span
                      className={cm.cn(
                        cm.display('hidden'),
                        cm.when({ group: 'hover' }).display('flex'),
                        cm.flexDirection('col'),
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.sp('p', 2),
                        cm.cornerRadius('default'),
                        cm.shadow('lg'),
                      )}
                      style={{ fontSize: '11px' }}
                    >
                      <span className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
                        {t('landing.pin1Label', {}, { defaultValue: 'RFI #142 LINKED' })}
                      </span>
                      <span className={cm.textColor('on-surface')}>
                        {t('landing.pin1Body', {}, { defaultValue: 'Shear Wall Rebar Offset' })}
                      </span>
                    </span>
                  </div>
                  {/* Annotation pin 2 */}
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', 10),
                      cm.offset('right', '1/3'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(7),
                        cm.h(7),
                        cm.cornerRadius('full'),
                        cm.bgColor('tertiary'),
                        cm.textColor('on-tertiary'),
                        cm.shadow('md'),
                        cm.borderWidth(2),
                        cm.borderColor('surface'),
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>check</span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.bgColor('surface-container-lowest', 90),
                        cm.sp('px', 1.5),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.fontWeight('semibold'),
                      )}
                      style={{ fontSize: '10px' }}
                    >
                      {t('landing.pin2Chip', {}, { defaultValue: 'POUR CLEARED' })}
                    </span>
                  </div>
                </div>
                {/* Canvas status footer */}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.textColor('on-surface-variant'),
                    cm.bgColor('surface-container-lowest', 80),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                  )}
                  style={{ fontSize: '11px', fontWeight: 600 }}
                >
                  <span>
                    {t('landing.canvasScale', {}, { defaultValue: 'SCALE: 1/4" = 1\'-0"' })}
                  </span>
                  <span className={cm.cn(cm.textColor('tertiary'), cm.fontWeight('bold'))}>
                    {t(
                      'landing.canvasSynced',
                      {},
                      { defaultValue: '● CLOUD SYNCED (LOCAL CACHE VERIFIED)' },
                    )}
                  </span>
                </div>
              </div>

              {/* Live field streams */}
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.when({ from: 'lg' }).columnSpan(4),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
                  cm.bgColor('surface-container-lowest'),
                )}
              >
                <div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('pb', 3),
                      cm.sp('mb', 3),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t('landing.streamsTitle', {}, { defaultValue: 'ACTIVE FIELD STREAMS' })}
                    </span>
                    <span
                      className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}
                      style={{ fontSize: '11px' }}
                    >
                      {t('landing.streamsLive', {}, { defaultValue: 'LIVE FEED' })}
                    </span>
                  </div>
                  {streams.map((s) => (
                    <div
                      key={s.label}
                      data-mol-id="landing-stream-card"
                      className={cm.cn(
                        cm.accentCard({ tone: 'custom' }),
                        cm.sp('mb', 3),
                        cm.sp('p', 3),
                        cm.bgColor('surface-container'),
                        cm.cornerRadius('default'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.when({ last: true }).sp('mb', 0),
                      )}
                      style={{ ['--mol-accent' as string]: s.accent }}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.sp('mb', 1),
                        )}
                        style={{ fontSize: '11px', fontWeight: 600 }}
                      >
                        <span className={cm.cn(cm.textColor('secondary'), cm.fontWeight('bold'))}>
                          {s.label}
                        </span>
                        <span className={cm.textColor('on-surface-variant')}>{s.when}</span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.sp('mb', 1),
                        )}
                      >
                        {s.title}
                      </div>
                      <div
                        className={cm.textColor('on-surface-variant')}
                        style={{ fontSize: '11px' }}
                      >
                        {s.body}
                      </div>
                    </div>
                  ))}
                </div>
                {/* Quick action tray */}
                <div
                  className={cm.cn(
                    cm.sp('pt', 4),
                    cm.sp('mt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant'),
                    cm.display('flex'),
                    cm.gap(2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                      cm.flexFactor(1),
                      cm.sp('py', 2),
                      cm.bgColor('surface-container-high'),
                      cm.textColor('on-surface'),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.fontWeight('semibold'),
                    )}
                    style={{ fontSize: '11px' }}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      mic
                    </span>
                    {t('landing.actionAudioLog', {}, { defaultValue: 'Audio Log' })}
                  </span>
                  <Link
                    to="/login"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                      cm.flexFactor(1),
                      cm.sp('py', 2),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.cornerRadius('default'),
                      cm.fontWeight('semibold'),
                      cm.shadow('sm'),
                    )}
                    style={{ fontSize: '11px' }}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                      add
                    </span>
                    {t('landing.actionCreateRfi', {}, { defaultValue: 'Create RFI' })}
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Social proof: ENR contractors */}
          <div
            className={cm.cn(
              cm.sp('mt', 16),
              cm.sp('pt', 10),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant'),
              cm.textAlign('center'),
            )}
          >
            <p
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.sp('mb', 6),
              )}
              style={{ fontSize: '11px' }}
            >
              {t(
                'landing.socialProof',
                {},
                {
                  defaultValue: 'TRUSTED ON 12,000+ ACTIVE JOBSITES BY LEADING ENR 400 CONTRACTORS',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(8),
                cm.when({ from: 'md' }).gap(16),
                cm.opacity(75),
                cm.grayscale(),
              )}
            >
              {[
                { glyph: 'domain', name: 'APEX COMMERCIAL', tone: cm.textColor('primary') },
                { glyph: 'foundation', name: 'TURNER-VANCE', tone: cm.textColor('secondary') },
                { glyph: 'apartment', name: 'SKYLINE BUILDERS', tone: cm.textColor('primary') },
                {
                  glyph: 'precision_manufacturing',
                  name: 'BUILDCORE GROUP',
                  tone: cm.textColor('tertiary'),
                },
              ].map((logo) => (
                <span
                  key={logo.name}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.textColor('on-surface'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', logo.tone)}
                    aria-hidden="true"
                  >
                    {logo.glyph}
                  </span>
                  {logo.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Module pillars */}
        <section
          className={cm.cn(
            cm.sp('py', 20),
            cm.sp('mx', -4),
            cm.when({ from: 'md' }).sp('mx', -8),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant'),
          )}
          id="features"
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 4),
              cm.when({ from: 'md' }).sp('px', 8),
            )}
          >
            <div className={cm.cn(cm.maxW('3xl'), cm.sp('mb', 12))}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
                style={{ fontSize: '11px' }}
              >
                {t('landing.pillarsEyebrow', {}, { defaultValue: 'BUILT FOR RUGGEDIZED MOBILITY' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mt', 2),
                  cm.sp('mb', 4),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.pillarsTitle',
                  {},
                  { defaultValue: 'Engineered for the job trailer, hardened for the mud.' },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.pillarsBody',
                  {},
                  {
                    defaultValue:
                      'No complex desktop bloat. Every module is stripped of friction so foremen and trade supers input clean data in under 15 seconds.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'lg' }),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {PILLARS.map((p) => (
                <article
                  key={p.module}
                  data-mol-id="landing-pillar"
                  className={cm.cn(
                    cm.flex({ direction: 'col', justify: 'between' }),
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.shadow('sm'),
                    cm.transition('all'),
                    p.hover,
                  )}
                >
                  <div>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(12),
                        cm.h(12),
                        cm.cornerRadius('lg'),
                        cm.bgColor('surface-container'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.sp('mb', 6),
                        p.tone,
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>{p.icon}</span>
                    </span>
                    <div
                      className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mb', 1))}
                      style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.05em' }}
                    >
                      {p.module}
                    </div>
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                        cm.sp('mb', 3),
                      )}
                    >
                      {t(p.titleKey, {}, { defaultValue: p.titleDefault })}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mb', 6),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {t(p.bodyKey, {}, { defaultValue: p.bodyDefault })}
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant'),
                      cm.sp('pt', 4),
                    )}
                  >
                    <ul
                      className={cm.cn(cm.stack(2), cm.textColor('on-surface'))}
                      style={{ fontSize: '11px', fontWeight: 600 }}
                    >
                      {p.checks.map((check) => (
                        <li key={check} className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('sm'),
                              cm.textColor('tertiary'),
                            )}
                            aria-hidden="true"
                          >
                            check
                          </span>
                          {check}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Quantified ROI metrics */}
        <section className={cm.cn(cm.sp('py', 16), cm.bgColor('background'))} id="metrics">
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.sp('p', 8),
                cm.when({ from: 'lg' }).sp('p', 12),
              )}
            >
              <div
                className={cm.cn(
                  cm.grid({ cols: 1, gap: 'lg' }),
                  cm.when({ from: 'lg' }).gridColumns(4),
                  cm.alignItems('center'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.when({ from: 'lg' }).borderWidth(0, 'bottom'),
                    cm.when({ from: 'lg' }).borderWidth(undefined, 'right'),
                    cm.borderColor('outline-variant'),
                    cm.sp('pb', 6),
                    cm.when({ from: 'lg' }).sp('pb', 0),
                    cm.when({ from: 'lg' }).sp('pr', 6),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                    style={{ fontSize: '11px' }}
                  >
                    {t('landing.metricsEyebrow', {}, { defaultValue: 'VERIFIED FIELD DATA' })}
                  </span>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t(
                      'landing.metricsTitle',
                      {},
                      { defaultValue: 'Measured Impact on Commercial Sites' },
                    )}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 2),
                    )}
                  >
                    {t(
                      'landing.metricsBody',
                      {},
                      {
                        defaultValue:
                          'Aggregate metrics recorded across 2.4M sq.ft of cast-in-place and steel framing.',
                      },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.grid({ cols: 1, gap: 'md' }),
                    cm.when({ from: 'lg' }).columnSpan(3),
                    cm.when({ from: 'sm' }).gridColumns(3),
                  )}
                >
                  {stats.map((s) => (
                    <div
                      key={s.value}
                      data-mol-id="landing-stat"
                      className={cm.cn(
                        cm.sp('p', 4),
                        cm.bgColor('surface-container-lowest'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.textSize('4xl'),
                          cm.fontWeight('bold'),
                          cm.letterSpacing('tight'),
                          s.tone,
                        )}
                      >
                        {s.value}
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('base'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.sp('mt', 1),
                        )}
                      >
                        {s.title}
                      </div>
                      <div
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mt', 1),
                        )}
                      >
                        {s.body}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Superintendent testimonial */}
        <section
          className={cm.cn(
            cm.sp('py', 16),
            cm.sp('mx', -4),
            cm.when({ from: 'md' }).sp('mx', -8),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 4),
              cm.when({ from: 'md' }).sp('px', 8),
            )}
          >
            <div
              className={cm.cn(
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.sp('p', 8),
                cm.when({ from: 'md' }).sp('p', 10),
                cm.shadow('sm'),
                cm.position('relative'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('5xl'),
                  cm.textColor('outline-variant'),
                  cm.position('absolute'),
                  cm.offset('top', 6),
                  cm.offset('right', 6),
                )}
                aria-hidden="true"
              >
                format_quote
              </span>
              <div className={cm.cn(cm.maxW('3xl'))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.gap(1),
                    cm.textColor('primary'),
                    cm.sp('mb', 4),
                  )}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span
                      key={star}
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                      aria-hidden="true"
                    >
                      star
                    </span>
                  ))}
                  <span
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('ml', 2),
                    )}
                    style={{ fontSize: '11px' }}
                  >
                    {t('landing.ratingLabel', {}, { defaultValue: 'JOB-TESTED RATING' })}
                  </span>
                </div>
                <blockquote
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t(
                    'landing.quote',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        '"Most construction software is created by people who have never worn work boots. {{appName}} is the first tool where my drywall, electrical, and concrete foremen actually picked it up without a four-hour training class in the trailer. We cut our punch turnaround time by half."',
                    },
                  )}
                </blockquote>
                <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    MV
                  </span>
                  <div>
                    <div className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                      {t('landing.quoteName', {}, { defaultValue: 'Marcus Vance' })}
                    </div>
                    <div
                      className={cm.textColor('on-surface-variant')}
                      style={{ fontSize: '11px' }}
                    >
                      {t(
                        'landing.quoteRole',
                        {},
                        { defaultValue: 'Senior General Superintendent — Apex Built' },
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom conversion CTA */}
        <section className={cm.cn(cm.sp('py', 20), cm.bgColor('background'))} id="demo">
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.bgColor('surface-container-high'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('2xl'),
                cm.sp('p', 8),
                cm.when({ from: 'lg' }).sp('p', 16),
                cm.textAlign('center'),
                cm.maxW('4xl'),
                cm.sp('mx', 'auto'),
                cm.shadow('sm'),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary-container'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                style={{ fontSize: '11px' }}
              >
                {t('landing.ctaEyebrow', {}, { defaultValue: 'DEPLOY IN UNDER 20 MINUTES' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mt', 2),
                  cm.sp('mb', 4),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.ctaTitle', {}, { defaultValue: 'Ready to modernize your jobsites?' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                  cm.sp('mx', 'auto'),
                  cm.sp('mb', 8),
                )}
              >
                {t(
                  'landing.ctaBody',
                  {},
                  {
                    defaultValue:
                      'Upload your existing PDF drawing sets, invite your trade partners, and start managing daily logs immediately.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.gap(3),
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                  cm.sp('mb', 8),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex1,
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.textAlign('left'),
                  )}
                >
                  {t(
                    'landing.ctaEmailPlaceholder',
                    {},
                    { defaultValue: 'Enter your jobsite or company email...' },
                  )}
                </span>
                <Link
                  to="/signup"
                  data-mol-id="landing-cta-signup-bottom"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.fontWeight('bold'),
                    cm.shadow('sm'),
                    cm.whiteSpace('nowrap'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('all'),
                    cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  )}
                >
                  {t('landing.ctaButton', {}, { defaultValue: 'Get Started Free' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.flexWrap('wrap'),
                  cm.gap(6),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('semibold'),
                )}
                style={{ fontSize: '11px' }}
              >
                {[
                  t('landing.trust1', {}, { defaultValue: 'No credit card required' }),
                  t('landing.trust2', {}, { defaultValue: 'Instant mobile setup & PDF import' }),
                  t('landing.trust3', {}, { defaultValue: 'Dedicated onboarding engineer' }),
                ].map((line) => (
                  <span key={line} className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('tertiary'),
                      )}
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    {line}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Industrial footer */}
      <footer
        className={cm.cn(
          cm.bgColor('surface-container-high'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.w('full'),
          cm.sp('px', 4),
          cm.when({ from: 'md' }).sp('px', 8),
          cm.sp('py', 12),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.when({ from: 'md' }).gridColumns(5),
            cm.sp('pb', 8),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant'),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(2))}>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mb', 3))}>
              <BrandWordmark as="span" invert footer />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('sm'),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'landing.footerBlurb',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Field-first construction management built for zero drawing lag, instant RFI workflows, and jobsite precision.',
                },
              )}
            </p>
            <div
              className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3))}
              style={{ fontSize: '11px', fontWeight: 600 }}
            >
              {['OSHA 1926', 'ISO 19650 BIM', 'SOC 2 TYPE II'].map((badge) => (
                <span
                  key={badge}
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface-container'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface'),
                    cm.fontWeight('bold'),
                  )}
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t('landing.footerProduct', {}, { defaultValue: 'Product' })}
            </div>
            <ul
              className={cm.cn(cm.stack(2), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link
                  to="/dashboard"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerDailyLogs', {}, { defaultValue: 'Daily Field Logs' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerBlueprints', {}, { defaultValue: 'Blueprints & RFIs' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerPunch', {}, { defaultValue: 'Punch Lists' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerPricing', {}, { defaultValue: 'Pricing Plans' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t('landing.footerCompany', {}, { defaultValue: 'Company' })}
            </div>
            <ul
              className={cm.cn(cm.stack(2), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footerAbout', {}, { defaultValue: 'About' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Get started free' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-primary-container'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t('landing.footerLegal', {}, { defaultValue: 'Legal & Standards' })}
            </div>
            <ul
              className={cm.cn(cm.stack(2), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.flexDirection('col'),
            cm.when({ from: 'sm' }).flexDirection('row'),
            cm.gap(4),
            cm.textColor('on-surface-variant'),
            cm.sp('pt', 6),
          )}
          style={{ fontSize: '13px' }}
        >
          <div>
            {t(
              'footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              {
                defaultValue:
                  '© {{year}} {{appName}} Technologies Inc. Built for jobsite precision.',
              },
            )}
          </div>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
            <span>
              {t('landing.footerStatus', {}, { defaultValue: 'STATUS: ALL CLOUD SYSTEMS NORMAL' })}
            </span>
            <span className={cm.textColor('outline')} aria-hidden="true">
              •
            </span>
            <span>{t('landing.footerLatency', {}, { defaultValue: 'LATENCY: 18ms' })}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
