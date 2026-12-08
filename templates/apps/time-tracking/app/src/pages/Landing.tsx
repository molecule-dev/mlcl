import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { PublicTopNav } from '../components/PublicTopNav.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'one_click',
    defaultTitle: 'One-click timer',
    defaultBody:
      'Start tracking on any project from any screen — keyboard shortcuts and a sticky timer bar mean you never lose a billable minute.',
    icon: 'timer',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'projects',
    defaultTitle: 'Projects with budgets',
    defaultBody:
      'Color-coded projects, hourly rates, and live budget burn-down so you know the moment a scope creep starts costing you.',
    icon: 'folder_open',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-fixed'),
        getClassMap().textColor('secondary'),
      )
    },
  },
  {
    key: 'reports',
    defaultTitle: 'Reports clients love',
    defaultBody:
      'Drill-down by project, client, or tag. Export CSV in one click. Send a report your client can actually skim.',
    icon: 'analytics',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-fixed-dim'),
        getClassMap().textColor('tertiary-container'),
      )
    },
  },
  {
    key: 'invoices',
    defaultTitle: 'Invoices, automatically',
    defaultBody:
      'Tracked hours roll up into Stripe-backed invoices with one tap. Send, mark paid, and get back to work.',
    icon: 'receipt_long',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('primary'),
      )
    },
  },
] as const

const INTEGRATIONS = ['Slack', 'Trello', 'Jira', 'Asana'] as const

/** Splits the headline so the trailing phrase carries the design's gradient
 * text ("Every second," + "accounted for."). Works for any locale. */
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
  const headline = splitHeadlineAccent(
    t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' }),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <PublicTopNav />

      <main className={cm.cn(cm.sp('pt', 28), cm.sp('pb', 24))}>
        {/* Hero — centered precision statement with the kinetic timer bar */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('mb', 32),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.sp('pt', 12),
            cm.textAlign('center'),
            cm.when({ from: 'lg' }).sp('pt', 24),
          )}
        >
          <h1
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.sp('mb', 6),
              cm.maxW('4xl'),
              cm.textSize('5xl'),
              cm.fontWeight('bold'),
              cm.lineHeight({ ratio: 1.1 }),
              cm.letterSpacing({ em: -0.04 }),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.when({ from: 'lg' }).textSize('7xl'),
            )}
          >
            {headline.lead}{' '}
            {headline.accent && <span className="text-gradient">{headline.accent}</span>}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.sp('mb', 12),
              cm.maxW('2xl'),
              cm.lineHeight('relaxed'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'landing.heroSubtitle',
              {},
              {
                defaultValue:
                  'Track billable hours across clients, watch budgets in real-time, and turn every minute into a Stripe-backed invoice. Built for freelancers, consultants, and agencies.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.sp('mb', 16),
              cm.display('flex'),
              cm.w('full'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(4),
              cm.when({ from: 'sm' }).w('auto'),
              cm.when({ from: 'sm' }).flexDirection('row'),
            )}
          >
            <Link
              to="/signup"
              data-mol-id="landing-hero-cta"
              className={cm.cn(
                'btn-gradient shadow-ambient transition-glide',
                cm.display('inline-flex'),
                cm.w('full'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('xl'),
                cm.sp('px', 8),
                cm.sp('py', 3.5),
                cm.fontWeight('medium'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ from: 'sm' }).w('auto'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start tracking — free' })}
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                'transition-glide',
                cm.display('inline-flex'),
                cm.w('full'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-highest'),
                cm.sp('px', 8),
                cm.sp('py', 3.5),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-variant'),
                cm.when({ from: 'sm' }).w('auto'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xl', wrap: 'wrap' }),
              cm.sp('mb', 20),
              cm.justifyContent('center'),
            )}
          >
            <div className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>check_circle</span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('medium'),
                )}
              >
                {t('landing.proof.freeTier', {}, { defaultValue: 'Free for up to 3 projects' })}
              </span>
            </div>
            <div className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>check_circle</span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('medium'),
                )}
              >
                {t('landing.proof.noCard', {}, { defaultValue: 'No credit card required' })}
              </span>
            </div>
            <div className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>check_circle</span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('medium'),
                )}
              >
                {t('landing.proof.export', {}, { defaultValue: 'CSV export anytime' })}
              </span>
            </div>
          </div>

          {/* Kinetic timer bar preview */}
          <div
            data-testid="landing-timer-bar"
            className={cm.cn(
              'shadow-ambient transition-glide group',
              cm.position('relative'),
              cm.sp('mx', 'auto'),
              cm.display('flex'),
              cm.w('full'),
              cm.maxW('2xl'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 4),
              cm.when({ on: 'hover' }).shadow('lg'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.h(10),
                  cm.w(10),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  play_arrow
                </span>
              </div>
              <div
                className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.textAlign('left'))}
              >
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.timer.project', {}, { defaultValue: 'Website Redesign' })}
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t('landing.timer.phase', {}, { defaultValue: 'Design Phase' })}
                </span>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(6),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('semibold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                02:14:36
              </span>
              <span
                aria-hidden="true"
                className={cm.cn(
                  'transition-glide',
                  cm.display('flex'),
                  cm.h(8),
                  cm.w(8),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-low'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>stop</span>
              </span>
            </div>
            {/* Time-strip progress */}
            <div
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.h(1),
                cm.w({ percent: 45 }),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('tertiary'),
                cm.opacity(70),
                'transition-glide',
                cm.when({ group: 'hover' }).opacity(100),
              )}
            />
          </div>
        </section>

        {/* Integrations row — no opacity on the text: opacity-60 dropped
            text-on-surface-variant to #8e9099 (3.18:1 on white, axe fail).
            The token at full strength (#434655) is 9.4:1. */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('mb', 32))}>
          <p
            className={cm.cn(
              cm.sp('mb', 8),
              cm.textAlign('center'),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('landing.integrations.eyebrow', {}, { defaultValue: 'Works alongside your stack' })}
          </p>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(12),
              cm.when({ from: 'sm' }).gap(24),
            )}
          >
            {INTEGRATIONS.map((name) => (
              <span
                key={name}
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {name}
              </span>
            ))}
          </div>
        </section>

        {/* Feature cards */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('mb', 32))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 4),
              cm.textCenter,
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Built for billable work' })}
          </h2>
          <p
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textCenter,
              cm.textSize('lg'),
              cm.textColor('on-surface-variant'),
              cm.sp('mx', 'auto'),
              cm.maxW('2xl'),
            )}
          >
            {t(
              'landing.featuresBody',
              {},
              {
                defaultValue:
                  'From the first click of the timer to the final invoice — every step is built around the way independents actually work.',
              },
            )}
          </p>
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
                  'shadow-ambient transition-glide',
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor('surface-container-lowest'),
                  cm.sp('p', 8),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.sp('mb', 6),
                    cm.cornerRadius('xl'),
                    f.tile,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.fontWeight('medium'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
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

        {/* Dashboard preview — window-chrome mockup over a skewed wash */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.position('relative'),
            cm.sp('mb', 32),
            cm.overflow('hidden'),
          )}
          aria-hidden="true"
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.zIndex(-10),
              cm.scale(105),
              cm.skewY(-2),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-low'),
            )}
          />
          <div
            className={cm.cn(
              'shadow-ambient',
              cm.overflow('hidden'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.bgColor('surface-container-lowest'),
              cm.sp('p', 4),
            )}
          >
            <div
              className={cm.cn(
                cm.sp('mb', 4),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 15),
                cm.sp('pb', 4),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.gap(2))}>
                <div
                  className={cm.cn(
                    cm.h(3),
                    cm.w(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('error-container'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.h(3),
                    cm.w(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-variant'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.h(3),
                    cm.w(3),
                    cm.cornerRadius('full'),
                    cm.bgColor('tertiary-fixed'),
                  )}
                />
              </div>
              <div
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('landing.mockupTitle', { app: APP_NAME }, { defaultValue: '{{app}}' })}
              </div>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.gap(6),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('hidden'),
                  cm.flexDirection('col'),
                  cm.gap(3),
                  cm.when({ from: 'lg' }).display('flex'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.h(8),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-high'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.h(8),
                    cm.w('3/4'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.h(8),
                    cm.w('5/6'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                  )}
                />
              </div>
              <div
                className={cm.cn(
                  cm.columnSpan(2),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(6),
                )}
              >
                <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(4))}>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(24),
                      cm.flexDirection('col'),
                      cm.justifyContent('between'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                      cm.sp('p', 4),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('landing.preview.totalHours', {}, { defaultValue: 'Total hours' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      42.5h
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(24),
                      cm.flexDirection('col'),
                      cm.justifyContent('between'),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                      cm.sp('p', 4),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('landing.preview.billable', {}, { defaultValue: 'Billable' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('tertiary-container'),
                      )}
                    >
                      $3,400
                    </span>
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.h(48),
                    cm.alignItems('end'),
                    cm.gap(2),
                    cm.overflow('hidden'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.sp('p', 4),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h({ percent: 30 }),
                      cm.w('full'),
                      cm.cornerRadius('sm', 'top'),
                      cm.bgColor('primary-fixed'),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.h({ percent: 60 }),
                      cm.w('full'),
                      cm.cornerRadius('sm', 'top'),
                      cm.bgColor('primary-fixed'),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.h({ percent: 40 }),
                      cm.w('full'),
                      cm.cornerRadius('sm', 'top'),
                      cm.bgColor('primary-fixed'),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.h({ percent: 80 }),
                      cm.w('full'),
                      cm.cornerRadius('sm', 'top'),
                      cm.bgColor('primary-container'),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.h({ percent: 50 }),
                      cm.w('full'),
                      cm.cornerRadius('sm', 'top'),
                      cm.bgColor('primary-fixed'),
                    )}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Social proof — testimonial strip (app-needed; not in the design) */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-low'),
            cm.sp('py', 20),
          )}
        >
          <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.sp('px', 6), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.sp('mb', 6),
              )}
            >
              {t('landing.testimonial.eyebrow', {}, { defaultValue: 'Trusted by independents' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.lineHeight('snug'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.when({ from: 'md' }).textSize('3xl'),
              )}
            >
              {t(
                'landing.testimonial.quote',
                {},
                {
                  defaultValue:
                    "\u201cI moved off Toggl in 30 minutes. The budget burn-down alone has paid for itself \u2014 I've stopped under-quoting two weeks running.\u201d",
                },
              )}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 6),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.testimonial.attribution',
                {},
                { defaultValue: 'Maya R. · Brand strategist, Brooklyn' },
              )}
            </p>
          </div>
        </section>

        {/* CTA strip */}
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
              cm.sp('py', 20),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Start tracking in under a minute' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
                cm.sp('mx', 'auto'),
                cm.maxW('xl'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                { defaultValue: 'Free for up to 3 projects. Upgrade when your client list does.' },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                'btn-gradient shadow-ambient transition-glide',
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('xl'),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('medium'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start tracking — free' })}
              <span
                className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer — tonal shift, no top border */}
      <footer className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('py', 12))}>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 8 }),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div>
            <BrandWordmark as="span" size="sm" footer />
          </div>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
              cm.flexWrap('wrap'),
            )}
          >
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                // inline-flex + min-h-11 keeps the footer links at a 44px tap
                // target on touch viewports without changing their text size.
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.minH(11),
                cm.sp('px', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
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
              { defaultValue: '© {{year}} {{app}}. Every second, accounted for.' },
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

export default Landing
export { Landing as LandingPage }
