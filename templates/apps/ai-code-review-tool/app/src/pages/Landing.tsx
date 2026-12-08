import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'

const FEATURES = [
  {
    key: 'ai',
    defaultTitle: 'Smart Bug Detection',
    defaultBody:
      'Every PR gets a quality score — logical flaws and edge cases flagged before they hit production, with cite-back to the offending line.',
    icon: 'bug_report',
  },
  {
    key: 'security',
    defaultTitle: 'Security Audits',
    defaultBody:
      'Catch OWASP top 10 vulnerabilities, hardcoded secrets, and unsafe dependencies in real-time.',
    icon: 'shield',
  },
  {
    key: 'perf',
    defaultTitle: 'Performance Insights',
    defaultBody:
      'Flag n+1 queries, memory leaks, and inefficient algorithms with actionable optimization suggestions.',
    icon: 'speed',
  },
  {
    key: 'style',
    defaultTitle: 'Style Consistency',
    defaultBody:
      'Enforce your formatting and convention rules on every diff, so style debates end at the review gate — not in the comments.',
    icon: 'palette',
  },
  {
    key: 'rules',
    defaultTitle: 'Team Rules',
    defaultBody:
      'Tune severities per category, add team-specific lint rules, and pin "must-fix-before-merge" guardrails on every single pull request.',
    icon: 'rule',
  },
  {
    key: 'reports',
    defaultTitle: 'Reports your team reads',
    defaultBody:
      'Trend charts on quality, hotspots by file/contributor, weekly digests delivered to Slack — without dashboards nobody opens.',
    icon: 'analytics',
  },
  {
    key: 'github',
    defaultTitle: 'GitHub Native',
    defaultBody:
      'Connect a repo in 30 seconds. {{appName}} reviews every push and comments directly on your PR lines — no new dashboards to check.',
    icon: 'hub',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      // .landing-scope re-pins the Stitch LIGHT palette inside this wrapper so
      // the landing matches the design regardless of the app's dark default
      // (see the .landing-scope block in index.css).
      className={cm.cn(
        'landing-scope',
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.fontFamily('sans'),
        cm.antialiased,
      )}
    >
      {/* TopNavBar */}
      <nav
        className={cm.cn(
          'lp-nav',
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.w('full'),
          cm.zIndex(50),
          cm.backdropBlur('xl'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.h(20),
          )}
        >
          <SafeLink to="/" className={cm.cn(cm.flexShrink(0))} aria-label={APP_NAME}>
            <BrandWordmark as="span" size="lg" />
          </SafeLink>
          <nav
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.gap(8),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <SafeLink
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </SafeLink>
            <SafeLink
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.docs', {}, { defaultValue: 'Docs' })}
            </SafeLink>
            <SafeLink
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.changelog', {}, { defaultValue: 'Changelog' })}
            </SafeLink>
          </nav>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  'lp-btn-gradient',
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('lg'),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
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
                    cm.fontWeight('medium'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    'lp-btn-gradient',
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('lg'),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'active' }).scale(95),
                    cm.transition('all'),
                  )}
                >
                  {t('landing.navCta', {}, { defaultValue: 'Connect with GitHub' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.sp('pt', 24),
            cm.sp('pb', 32),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn('lp-hero-glow', cm.position('absolute'), cm.inset(0), cm.zIndex(0))}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(16),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.maxW('2xl'))}>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('7xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-surface'),
                  cm.lineHeight('tight'),
                  cm.sp('mb', 6),
                )}
              >
                {t(
                  'landing.heroTitleLine1',
                  { tagline: APP_TAGLINE },
                  { defaultValue: 'Code in a' },
                )}
                <br />
                <span className={cm.cn('gradient-text')}>
                  {t('landing.heroTitleLine2', {}, { defaultValue: 'new light' })}
                </span>
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 10),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'AI code review that catches bugs before they ship. Maintain high standards, enforce team rules, and speed up your workflow with surgical precision.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.gap(4),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.justifyContent('center'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.bgColor('on-surface'),
                    cm.textColor('surface'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('lg'),
                    cm.fontWeight('semibold'),
                    cm.textSize('base'),
                    cm.when({ on: 'hover' }).bgColor('inverse-surface'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                    code
                  </span>
                  {t('landing.heroCta', {}, { defaultValue: 'Connect GitHub' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.justifyContent('center'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('lg'),
                    cm.fontWeight('semibold'),
                    cm.textSize('base'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                    play_circle
                  </span>
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
                </Link>
              </div>
              <p
                className={cm.cn(
                  cm.sp('mt', 8),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                  cm.flex({ align: 'center', gap: 'sm' }),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 14 }),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  verified
                </span>
                {t(
                  'landing.heroProof',
                  {},
                  {
                    defaultValue:
                      '12k+ pull requests reviewed · SOC2 in progress · zero source code stored',
                  },
                )}
              </p>
            </div>

            {/* Hero visual — the reviewer window */}
            <div
              className={cm.cn(
                'lp-visual-shadow',
                cm.position('relative'),
                cm.w('full'),
                cm.aspectRatio([4, 3]),
                cm.cornerRadius('xl'),
                cm.overflow('hidden'),
                cm.borderWidth(),
                cm.borderColor('surface-variant', undefined, 10),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'var(--color-code-window)',
                color: 'var(--color-code-text)',
              }}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.borderWidth(undefined, 'bottom'),
                )}
                style={{
                  backgroundColor: 'var(--color-code-header)',
                  borderColor: 'var(--color-code-border)',
                }}
              >
                <span
                  className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                  style={{ backgroundColor: 'var(--color-code-rose)' }}
                  aria-hidden="true"
                />
                <span
                  className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                  style={{ backgroundColor: 'var(--color-code-peach)' }}
                  aria-hidden="true"
                />
                <span
                  className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                  style={{ backgroundColor: 'var(--color-code-green)' }}
                  aria-hidden="true"
                />
                <span
                  className={cm.cn(cm.sp('ml', 4), cm.fontFamily('mono'), cm.textSize('xs'))}
                  style={{ color: 'var(--color-code-lavender)' }}
                >
                  {t('landing.windowTitle', {}, { defaultValue: 'auth.ts — PR #492' })}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.fontFamily('mono'),
                  cm.lineHeight('relaxed'),
                  cm.overflow('hidden'),
                )}
              >
                <div className={cm.cn(cm.display('flex'), cm.opacity(50))}>
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.textAlign('right'),
                      cm.sp('mr', 4),
                      cm.userSelect('none'),
                    )}
                    style={{ color: 'var(--color-code-dim)' }}
                  >
                    12
                  </span>
                  <span>function validateUser(token: string) {'{'}</span>
                </div>
                <div
                  className={cm.cn(cm.display('flex'))}
                  style={{ backgroundColor: 'rgba(243, 138, 168, 0.1)' }}
                >
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.textAlign('right'),
                      cm.sp('mr', 4),
                      cm.userSelect('none'),
                    )}
                    style={{ color: 'var(--color-code-rose)' }}
                  >
                    13
                  </span>
                  <span style={{ color: 'var(--color-code-rose)' }}>
                    - const decoded = jwt.decode(token);
                  </span>
                </div>
                <div
                  className={cm.cn(cm.display('flex'))}
                  style={{ backgroundColor: 'rgba(166, 227, 161, 0.1)' }}
                >
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.textAlign('right'),
                      cm.sp('mr', 4),
                      cm.userSelect('none'),
                    )}
                    style={{ color: 'var(--color-code-green)' }}
                  >
                    13
                  </span>
                  <span style={{ color: 'var(--color-code-green)' }}>
                    + const decoded = jwt.verify(token, process.env.SECRET);
                  </span>
                </div>
                <div className={cm.cn(cm.display('flex'), cm.opacity(50))}>
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.textAlign('right'),
                      cm.sp('mr', 4),
                      cm.userSelect('none'),
                    )}
                    style={{ color: 'var(--color-code-dim)' }}
                  >
                    14
                  </span>
                  <span>{'  '}return decoded;</span>
                </div>
                <div className={cm.cn(cm.display('flex'), cm.opacity(50))}>
                  <span
                    className={cm.cn(
                      cm.w(8),
                      cm.textAlign('right'),
                      cm.sp('mr', 4),
                      cm.userSelect('none'),
                    )}
                    style={{ color: 'var(--color-code-dim)' }}
                  >
                    15
                  </span>
                  <span>{'}'}</span>
                </div>
                {/* AI comment bubble */}
                <div
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.sp('ml', 12),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 4),
                    cm.borderWidth(),
                    cm.display('flex'),
                    cm.gap(4),
                    cm.alignItems('start'),
                    cm.position('relative'),
                  )}
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    borderColor: 'rgba(203, 166, 247, 0.3)',
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', -3),
                      cm.offset('left', -3),
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.shadow('lg'),
                    )}
                    style={{ backgroundColor: 'var(--color-code-mauve)' }}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        'fill',
                        cm.textColor('white'),
                        cm.textSize('sm'),
                      )}
                      aria-hidden="true"
                    >
                      auto_awesome
                    </span>
                  </div>
                  <div className={cm.cn(cm.flexFactor(1))}>
                    <p
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.sp('mb', 1),
                      )}
                      style={{ color: 'var(--color-code-mauve)' }}
                    >
                      {t('landing.insightLabel', {}, { defaultValue: `${APP_NAME} Insight` })}
                    </p>
                    <p
                      className={cm.cn(cm.textSize('sm'))}
                      style={{ color: 'var(--color-code-subtext)' }}
                    >
                      {t(
                        'landing.insightBody',
                        {},
                        {
                          defaultValue:
                            'Critical Security Issue: using `jwt.decode` without verification allows spoofed tokens. Suggesting `jwt.verify` instead.',
                        },
                      )}
                    </p>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.w(12),
                      cm.h(12),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.flexShrink(0),
                    )}
                  >
                    <svg
                      className={cm.cn(cm.w('full'), cm.h('full'), cm.rotate(-90))}
                      viewBox="0 0 36 36"
                    >
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="var(--color-code-border)"
                        strokeWidth="3"
                      />
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="var(--color-code-green)"
                        strokeDasharray="87, 100"
                        strokeLinecap="round"
                        strokeWidth="3"
                      />
                    </svg>
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                      )}
                      style={{ color: 'var(--color-code-green)' }}
                    >
                      87
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features grid */}
        <section
          className={cm.cn(cm.sp('py', 24), cm.bgColor('surface-container-low'))}
          id="features"
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.textAlign('center'),
                cm.sp('mb', 16),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 4),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.featuresHeading',
                  {},
                  { defaultValue: 'Review faster. Merge with confidence.' },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.featuresSubheading',
                  {},
                  { defaultValue: 'Automated insights tailored to your codebase context.' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              {FEATURES.map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.transition('transform'),
                    cm.duration(300),
                    cm.when({ on: 'hover' }).translateY(-1),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary-fixed'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.sp('mb', 6),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        'fill',
                        cm.textColor('primary'),
                        cm.textSize('2xl'),
                      )}
                      aria-hidden="true"
                    >
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 3),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}
                  >
                    {t(
                      `landing.feature.${f.key}.body`,
                      { appName: APP_NAME },
                      { defaultValue: f.defaultBody },
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pillars — the four promises every surface of the product is held to */}
        <section
          className={cm.cn(
            cm.sp('py', 20),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface-variant', undefined, 60),
          )}
          id="pillars"
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.when({ from: 'md' }).textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textAlign('center'),
                cm.sp('mb', 12),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.pillarsHeading', {}, { defaultValue: 'Built to be trusted on main' })}
            </h2>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
              )}
            >
              {(
                [
                  {
                    key: 'scoring',
                    icon: 'fact_check',
                    title: 'AI quality scoring on every PR',
                    body: 'A 0–10 score per pull request, with findings cited to the exact offending line.',
                  },
                  {
                    key: 'flow',
                    icon: 'account_tree',
                    title: 'GitHub-native flow',
                    body: 'Reviews land as inline PR comments on every push — no new dashboard to babysit.',
                  },
                  {
                    key: 'rules',
                    icon: 'rule',
                    title: 'Bring your rules',
                    body: 'Team conventions and severity tuning, enforced automatically on every diff.',
                  },
                  {
                    key: 'reports',
                    icon: 'analytics',
                    title: 'Reports your team reads',
                    body: 'Weekly digests and trend charts people open — not another wall of graphs.',
                  },
                ] as const
              ).map((p) => (
                <div
                  key={p.key}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.gap(3),
                    cm.textAlign('center'),
                    cm.when({ from: 'sm' }).textAlign('left'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary-fixed'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.sp('mx', 'auto'),
                      cm.when({ from: 'sm' }).sp('mx', 0),
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        'fill',
                        cm.textColor('primary'),
                        cm.textSize('xl'),
                      )}
                    >
                      {p.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('snug'),
                    )}
                  >
                    {t(`landing.pillar.${p.key}`, {}, { defaultValue: p.title })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.pillar.${p.key}.body`, {}, { defaultValue: p.body })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className={cm.cn(cm.sp('py', 24))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.textAlign('center'))}>
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Stop merging the bug-prone diff' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 10),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free for solo devs and OSS. Pro for teams. Self-hosted for the paranoid.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                'lp-btn-gradient',
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.cornerRadius('lg'),
                cm.fontWeight('semibold'),
                cm.textSize('base'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Connect GitHub' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface-variant'),
          cm.bgColor('surface'),
          cm.sp('py', 16),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div>
            <div className={cm.cn(cm.sp('mb', 6))}>
              <BrandWordmark as="span" size="sm" footer />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'common.copyrightBuiltWithMolecule',
                { year: new Date().getFullYear(), app: `${APP_NAME} Logic` },
                { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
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
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {t('landing.footer.product', {}, { defaultValue: 'Product' })}
            </h4>
            <SafeLink
              to="/"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </SafeLink>
            <SafeLink
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </SafeLink>
            <SafeLink
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.changelog', {}, { defaultValue: 'Changelog' })}
            </SafeLink>
          </div>
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {t('landing.footer.company', {}, { defaultValue: 'Company' })}
            </h4>
            <SafeLink
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.aboutUs', {}, { defaultValue: 'About Us' })}
            </SafeLink>
            <SafeLink
              to="/privacy"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </SafeLink>
            <SafeLink
              to="/terms"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </SafeLink>
          </div>
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}>
            <h4 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {t('landing.footer.resources', {}, { defaultValue: 'Resources' })}
            </h4>
            <SafeLink
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.docs', {}, { defaultValue: 'Documentation' })}
            </SafeLink>
            <SafeLink
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign In' })}
            </SafeLink>
            <SafeLink
              to="/signup"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navCta', {}, { defaultValue: 'Connect with GitHub' })}
            </SafeLink>
          </div>
        </div>
      </footer>
    </div>
  )
}
