import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import {
  ACCENT_COLOR,
  APP_NAME,
  APP_TAGLINE,
  BRAND_COLOR,
  SURFACE_DARK,
  SURFACE_PANEL,
} from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { MethodBadge } from '../components/MethodBadge.js'
import { SafeLink } from '../components/SafeLink.js'

const NAV_BG = 'color-mix(in srgb, var(--color-background) 85%, transparent)'
const PANEL_BORDER = 'var(--color-border)'

const FEATURES = [
  {
    key: 'collections',
    defaultTitle: 'Collections & Environments',
    defaultBody:
      'Organise requests into folders and switch contexts with first-class environment variables.',
    icon: 'dataset',
    tint: BRAND_COLOR,
  },
  {
    key: 'tests',
    defaultTitle: 'Automated tests',
    defaultBody:
      'Assert status codes, schema, response time — write expectations in plain JavaScript and run them per request.',
    icon: 'bug_report',
    tint: ACCENT_COLOR,
  },
  {
    key: 'mocks',
    defaultTitle: 'Mock servers',
    defaultBody:
      'Spin up deterministic mocks from any collection in seconds — unblock front-end work and CI runs.',
    icon: 'dns',
    tint: BRAND_COLOR,
  },
  {
    key: 'cli',
    defaultTitle: 'CLI & CI integration',
    defaultBody:
      'Run suites headlessly with the {{app}} runner. Plug it into GitHub Actions, GitLab, CircleCI in one line.',
    icon: 'terminal',
    tint: ACCENT_COLOR,
  },
  {
    key: 'chains',
    defaultTitle: 'Variable chaining',
    defaultBody:
      'Extract values from one response and pipe them into the next. Build complex auth + workflow chains visually.',
    icon: 'link',
    tint: BRAND_COLOR,
  },
  {
    key: 'keyboard',
    defaultTitle: 'Keyboard-native',
    defaultBody:
      'Every action has a shortcut. Open the command palette with ⌘K and never lift your hands.',
    icon: 'keyboard',
    tint: ACCENT_COLOR,
  },
] as const

// Mirrors the real tier ladder in api/src/tiers.ts (Free / Pro / Team) — keep
// the two in sync so the landing page never promises limits the API refuses.
const PRICING = [
  {
    tier: 'free',
    price: '$0',
    defaultLabel: 'Free',
    defaultDesc: 'For solo developers and learning',
    features: [
      { key: 'collections', defaultLabel: '5 collections & 5 saved requests' },
      { key: 'environments', defaultLabel: '5 environments' },
      { key: 'assertions', defaultLabel: 'Built-in test assertions' },
      { key: 'retention', defaultLabel: '90-day history retention' },
    ],
  },
  {
    tier: 'pro',
    price: '$15',
    defaultLabel: 'Pro',
    defaultDesc: 'For engineers shipping every day',
    features: [
      { key: 'collections', defaultLabel: '500 collections & saved requests' },
      { key: 'environments', defaultLabel: '500 environments' },
      { key: 'advanced', defaultLabel: 'Mock servers, tests & monitors' },
      { key: 'export', defaultLabel: 'Data export' },
      { key: 'retention', defaultLabel: '1-year history retention' },
    ],
  },
  {
    tier: 'team',
    price: '$49',
    defaultLabel: 'Team',
    defaultDesc: 'For platform & QA teams',
    features: [
      { key: 'collections', defaultLabel: 'Unlimited collections & requests' },
      { key: 'environments', defaultLabel: 'Unlimited environments' },
      { key: 'advanced', defaultLabel: 'Mock servers, tests & monitors' },
      { key: 'export', defaultLabel: 'Data export' },
      { key: 'retention', defaultLabel: 'Unlimited history retention' },
    ],
  },
] as const

const MOCK_TREE = [
  { key: 'get-user', method: 'GET', tone: 'get', label: 'Get user details', active: true },
  { key: 'post-user', method: 'POST', tone: 'post', label: 'Create user', active: false },
  { key: 'put-user', method: 'PUT', tone: 'put', label: 'Update user', active: false },
  { key: 'del-user', method: 'DELETE', tone: 'delete', label: 'Delete user', active: false },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased, cm.fontFamily('body'))}
      style={{ backgroundColor: SURFACE_DARK, color: 'var(--color-text-primary)' }}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
        )}
        style={{ backgroundColor: NAV_BG, borderColor: PANEL_BORDER }}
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
          <SafeLink to="/">
            <BrandWordmark as="span" />
          </SafeLink>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/workspace"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.shadow('lg'),
                )}
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-on-primary)',
                  boxShadow:
                    '0 8px 24px -8px color-mix(in srgb, var(--color-primary) 40%, transparent)',
                }}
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
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).opacity(90),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontFamily('mono'),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('md'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.shadow('lg'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--color-on-primary)',
                    boxShadow:
                      '0 8px 24px -8px color-mix(in srgb, var(--color-primary) 40%, transparent)',
                  }}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — centered per Stitch design */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, color-mix(in srgb, var(--color-success) 20%, transparent), transparent 50%),' +
                'radial-gradient(circle at 80% 60%, color-mix(in srgb, var(--color-method-patch) 18%, transparent), transparent 45%)',
            }}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.opacity(7),
              cm.pointerEvents('none'),
            )}
            style={{
              backgroundImage:
                'linear-gradient(color-mix(in srgb, var(--color-text) 50%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-text) 50%, transparent) 1px, transparent 1px)',
              backgroundSize: '32px 32px',
            }}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 24),
              cm.when({ from: 'lg' }).sp('py', 28),
            )}
          >
            <div className={cm.cn(cm.maxW('4xl'), cm.sp('mx', 'auto'), cm.textAlign('center'))}>
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 5),
                )}
                style={{ color: 'var(--color-primary)' }}
              >
                {t('landing.kicker', {}, { defaultValue: '$ pylon send --watch' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.sp('mb', 6),
                )}
                style={{ color: 'var(--color-text)' }}
              >
                <span className={cm.cn('glow-text')} style={{ color: 'var(--color-primary)' }}>
                  {t('landing.heroTitleAccent', {}, { defaultValue: 'Fire' })}
                </span>{' '}
                {t('landing.heroTitleRest', {}, { defaultValue: 'requests,' })}
                <br />
                {t('landing.heroTitleLine2', {}, { defaultValue: 'forge confidence.' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.maxW('2xl'),
                  cm.sp('mx', 'auto'),
                  cm.lineHeight('relaxed'),
                  cm.sp('mb', 10),
                  cm.fontWeight('medium'),
                )}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  'landing.heroSubtitle',
                  { tagline: APP_TAGLINE },
                  {
                    defaultValue:
                      'The lightning-fast API testing workbench built for engineers who live in terminals.',
                  },
                )}
              </p>
              <div
                className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap', justify: 'center' })}
              >
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontFamily('mono'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('md'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.shadow('xl'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--color-on-primary)',
                    boxShadow:
                      '0 12px 32px -10px color-mix(in srgb, var(--color-primary) 45%, transparent)',
                  }}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Download free' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.fontFamily('mono'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface', 5),
                  )}
                  style={{
                    borderColor: 'color-mix(in srgb, var(--color-text) 18%, transparent)',
                    color: 'var(--color-text)',
                  }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    sell
                  </span>
                  {t('landing.viewPricing', {}, { defaultValue: 'See plans' })}
                </Link>
              </div>

              {/* Mono usage stats strip */}
              <div
                className={cm.cn(
                  cm.sp('mt', 12),
                  cm.display('inline-flex'),
                  cm.flexWrap('wrap'),
                  cm.justifyContent('center'),
                  cm.alignItems('center'),
                  cm.columnGap(4),
                  cm.rowGap(2),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.sp('py', 4),
                  cm.sp('px', 8),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.w('max'),
                  cm.maxW('full'),
                  cm.sp('mx', 'auto'),
                )}
                style={{
                  borderColor: PANEL_BORDER,
                  color: 'var(--color-text-secondary)',
                  backgroundColor: 'var(--color-background)',
                }}
              >
                <span>
                  {t('landing.stat.requests', {}, { defaultValue: '12M requests fired today' })}
                </span>
                <span style={{ color: 'var(--color-surface-elevated)' }}>•</span>
                <span>{t('landing.stat.teams', {}, { defaultValue: '40k teams' })}</span>
                <span style={{ color: 'var(--color-surface-elevated)' }}>•</span>
                <span style={{ color: 'var(--color-primary)' }}>
                  {t('landing.stat.uptime', {}, { defaultValue: '99.9% uptime' })}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Product demo mockup — workspace window with collections, URL bar, response */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pb', 20))}>
          <div
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.shadow('2xl'),
              cm.overflow('hidden'),
            )}
            style={{
              backgroundColor: 'var(--color-background)',
              borderColor: PANEL_BORDER,
              boxShadow: '0 30px 80px -30px rgba(0,0,0,0.7)',
            }}
          >
            {/* Window title bar */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.h(10),
                cm.sp('px', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.gap(2),
              )}
              style={{
                borderColor: PANEL_BORDER,
                backgroundColor: 'var(--color-surface-secondary)',
              }}
            >
              <span
                className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                style={{ backgroundColor: 'var(--color-method-delete)' }}
                aria-hidden="true"
              />
              <span
                className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                style={{ backgroundColor: 'var(--color-method-put)' }}
                aria-hidden="true"
              />
              <span
                className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                style={{ backgroundColor: 'var(--color-method-get)' }}
                aria-hidden="true"
              />
              <span
                className={cm.cn(cm.sp('mx', 'auto'), cm.fontFamily('mono'), cm.textSize('xs'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t('landing.mock.workspace', {}, { defaultValue: 'workspace / production-api' })}
              </span>
            </div>
            <div className={cm.cn(cm.flex({ align: 'stretch' }), cm.minH({ px: 420 }))}>
              {/* Collections sidebar */}
              <div
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('flex'),
                  cm.flexDirection('col'),
                  cm.w(64),
                  cm.flexShrink(0),
                  cm.borderWidth(undefined, 'right'),
                )}
                style={{
                  borderColor: PANEL_BORDER,
                  backgroundColor: 'var(--color-surface-secondary)',
                }}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('p', 4),
                    cm.borderWidth(undefined, 'bottom'),
                  )}
                  style={{ borderColor: PANEL_BORDER }}
                >
                  <span
                    className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {t('landing.mock.collections', {}, { defaultValue: 'Collections' })}
                  </span>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    style={{ color: 'var(--color-text-secondary)' }}
                    aria-hidden="true"
                  >
                    add
                  </span>
                </div>
                <div className={cm.cn(cm.sp('p', 2), cm.spaceBetween(1, 'vertical'))}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.sp('px', 2),
                      cm.sp('py', 1.5),
                      cm.cornerRadius('default'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      style={{ color: 'var(--color-text-secondary)' }}
                      aria-hidden="true"
                    >
                      folder
                    </span>
                    <span
                      className={cm.cn(cm.textSize('sm'))}
                      style={{ color: 'var(--color-text)' }}
                    >
                      {t('landing.mock.folder', {}, { defaultValue: 'Users API' })}
                    </span>
                  </div>
                  {MOCK_TREE.map((item) => (
                    <div
                      key={item.key}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 2 }),
                        cm.sp('ml', 4),
                        cm.sp('px', 2),
                        cm.sp('py', 1.5),
                        cm.cornerRadius('default'),
                        item.active ? '' : cm.when({ on: 'hover' }).bgColor('surface', 5),
                      )}
                      style={
                        item.active
                          ? { backgroundColor: 'var(--color-surface-elevated)' }
                          : undefined
                      }
                    >
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.fontWeight('bold'),
                          cm.w(8),
                          cm.flexShrink(0),
                        )}
                        style={{ color: `var(--color-method-${item.tone})` }}
                      >
                        {item.method}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('sm'), cm.textTruncate)}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {t(`landing.mock.tree.${item.key}`, {}, { defaultValue: item.label })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {/* Main pane */}
              <div
                className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }), cm.minW(0))}
                style={{ backgroundColor: 'var(--color-surface)' }}
              >
                {/* URL bar */}
                <div
                  className={cm.cn(
                    cm.flex({ gap: 2 }),
                    cm.sp('p', 4),
                    cm.borderWidth(undefined, 'bottom'),
                  )}
                  style={{ borderColor: PANEL_BORDER }}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.flexFactor(1),
                      cm.minW(0),
                      cm.borderWidth(),
                      cm.cornerRadius('default'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-background)',
                      borderColor: PANEL_BORDER,
                    }}
                  >
                    <MethodBadge method="GET" density="default" />
                    <span
                      className={cm.cn(cm.sp('ml', 3), cm.textTruncate)}
                      style={{ color: 'var(--color-text)' }}
                    >
                      https://api.example.com/v1/users/42
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 2),
                      cm.cornerRadius('default'),
                      cm.fontWeight('medium'),
                      cm.textSize('sm'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      color: 'var(--color-on-primary)',
                    }}
                  >
                    {t('landing.mock.send', {}, { defaultValue: 'Send' })}
                  </span>
                </div>
                {/* Split panes */}
                <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }))}>
                  <div
                    className={cm.flex({ gap: 'md', align: 'center', justify: 'between' })}
                    style={{ borderBottom: `1px solid ${PANEL_BORDER}` }}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ gap: 'md' }),
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.sp('pb', 1), cm.borderWidth(2, 'bottom'))}
                        style={{ color: 'var(--color-text)', borderColor: 'var(--color-primary)' }}
                      >
                        {t('landing.mock.tabParams', {}, { defaultValue: 'Params' })}
                      </span>
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        {t('landing.mock.tabHeaders', {}, { defaultValue: 'Headers (2)' })}
                      </span>
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        {t('landing.mock.tabBody', {}, { defaultValue: 'Body' })}
                      </span>
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        {t('landing.mock.tabTests', {}, { defaultValue: 'Tests' })}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.flex({ gap: 3, align: 'center' }),
                        cm.sp('px', 4),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.borderWidth(),
                        )}
                        style={{
                          color: 'var(--color-method-get)',
                          backgroundColor:
                            'color-mix(in srgb, var(--color-method-get) 10%, transparent)',
                          borderColor:
                            'color-mix(in srgb, var(--color-method-get) 20%, transparent)',
                        }}
                      >
                        200 OK
                      </span>
                      <span style={{ color: 'var(--color-method-get)' }}>142ms</span>
                      <span style={{ color: 'var(--color-text-secondary)' }}>1.2 KB</span>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex1,
                      cm.sp('p', 4),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      cm.overflow('auto', 'x'),
                    )}
                    style={{ backgroundColor: 'var(--color-background)' }}
                  >
                    <pre className={cm.cn(cm.sp('m', 0), cm.lineHeight('relaxed'))}>
                      <span style={{ color: 'var(--color-text-secondary)' }}>{'{'}</span>
                      {'\n'} <span style={{ color: 'var(--color-method-get)' }}>"id"</span>:{' '}
                      <span style={{ color: 'var(--color-method-post)' }}>42</span>,{'\n'}{' '}
                      <span style={{ color: 'var(--color-method-get)' }}>"username"</span>:{' '}
                      <span style={{ color: 'var(--color-method-put)' }}>"johndoe"</span>,{'\n'}{' '}
                      <span style={{ color: 'var(--color-method-get)' }}>"email"</span>:{' '}
                      <span style={{ color: 'var(--color-method-put)' }}>"john@example.com"</span>,
                      {'\n'} <span style={{ color: 'var(--color-method-get)' }}>"is_active"</span>:{' '}
                      <span style={{ color: 'var(--color-method-patch)' }}>true</span>,{'\n'}{' '}
                      <span style={{ color: 'var(--color-method-get)' }}>"last_login"</span>:{' '}
                      <span style={{ color: 'var(--color-method-put)' }}>
                        "2026-09-28T14:32:00Z"
                      </span>
                      ,{'\n'} <span style={{ color: 'var(--color-method-get)' }}>"roles"</span>:{' '}
                      <span style={{ color: 'var(--color-text-secondary)' }}>[</span>
                      {'\n'} <span style={{ color: 'var(--color-method-put)' }}>"admin"</span>,
                      {'\n'} <span style={{ color: 'var(--color-method-put)' }}>"developer"</span>
                      {'\n'} <span style={{ color: 'var(--color-text-secondary)' }}>]</span>,{'\n'}{' '}
                      <span style={{ color: 'var(--color-method-get)' }}>"metadata"</span>:{' '}
                      <span style={{ color: 'var(--color-method-delete)' }}>null</span>
                      {'\n'}
                      <span style={{ color: 'var(--color-text-secondary)' }}>{'}'}</span>
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <p
            className={cm.cn(
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 3),
            )}
            style={{ color: 'var(--color-primary)' }}
          >
            {t('landing.featuresEyebrow', {}, { defaultValue: '// engineering grade' })}
          </p>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: 'var(--color-text)' }}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Built for shippers, by shippers' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(6),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  'group',
                  cm.cornerRadius('lg'),
                  cm.sp('p', 6),
                  'card-hover-accent',
                  cm.transition('colors'),
                )}
                style={{
                  backgroundColor: SURFACE_PANEL,
                  border: `1px solid ${PANEL_BORDER}`,
                }}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('3xl'),
                    cm.sp('mb', 4),
                    cm.display('block'),
                  )}
                  style={{ color: f.tint }}
                  aria-hidden="true"
                >
                  {f.icon}
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                  )}
                  style={{ color: 'var(--color-text)' }}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {t(
                    `landing.feature.${f.key}.body`,
                    { app: APP_NAME },
                    { defaultValue: f.defaultBody },
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Code example — tests in JS */}
        <section
          className={cm.cn(cm.maxW('4xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 20))}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 12 }),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('center'),
            )}
          >
            <div className={cm.flex1}>
              <h2
                className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}
                style={{ color: 'var(--color-text)' }}
              >
                {t('landing.codeHeading', {}, { defaultValue: 'Write tests in JS.' })}
              </h2>
              <p
                className={cm.cn(cm.sp('mb', 6), cm.lineHeight('relaxed'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  'landing.codeBody',
                  {},
                  {
                    defaultValue:
                      'Validate responses with familiar syntax. A rich assertion library ships out of the box, so you can test every aspect of your API.',
                  },
                )}
              </p>
              <Link
                to="/about"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                )}
                style={{ color: 'var(--color-primary)' }}
              >
                {t('landing.codeLink', {}, { defaultValue: 'Read the testing docs' })}
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex1,
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.sp('p', 6),
                cm.shadow('xl'),
                cm.overflow('auto', 'x'),
              )}
              style={{ backgroundColor: 'var(--color-background)', borderColor: PANEL_BORDER }}
            >
              <div
                className={cm.cn(
                  cm.flex({ gap: 2 }),
                  cm.sp('mb', 4),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.sp('pb', 2),
                )}
                style={{ borderColor: PANEL_BORDER }}
              >
                <span
                  className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                  style={{ backgroundColor: 'var(--color-surface-elevated)' }}
                />
                <span
                  className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                  style={{ backgroundColor: 'var(--color-surface-elevated)' }}
                />
                <span
                  className={cm.cn(cm.w(3), cm.h(3), cm.cornerRadius('full'))}
                  style={{ backgroundColor: 'var(--color-surface-elevated)' }}
                />
              </div>
              <pre
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                )}
              >
                <span style={{ color: 'var(--color-method-patch)' }}>const</span>
                {' response = pylon.getResponse();'}
                {'\n\n'}
                <span style={{ color: 'var(--color-text-secondary)' }}>{'// Verify status'}</span>
                {'\n'}
                {'expect(response.status).to.equal('}
                <span style={{ color: 'var(--color-method-post)' }}>200</span>
                {');'}
                {'\n\n'}
                <span style={{ color: 'var(--color-text-secondary)' }}>{'// Verify timing'}</span>
                {'\n'}
                {'expect(response.time).to.be.below('}
                <span style={{ color: 'var(--color-method-post)' }}>200</span>
                {');'}
                {'\n\n'}
                <span style={{ color: 'var(--color-text-secondary)' }}>
                  {'// Validate JSON schema'}
                </span>
                {'\n'}
                <span style={{ color: 'var(--color-method-patch)' }}>const</span>
                {' data = response.json();'}
                {'\n'}
                {'expect(data).to.have.property('}
                <span style={{ color: 'var(--color-method-put)' }}>'id'</span>
                {');'}
                {'\n'}
                {'expect(data.is_active).to.be.'}
                <span style={{ color: 'var(--color-method-patch)' }}>true</span>
                {';'}
              </pre>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section
          className={cm.cn(cm.sp('py', 20), cm.borderWidth(undefined, 'top'))}
          style={{ borderColor: PANEL_BORDER, backgroundColor: 'var(--color-background)' }}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.mxAuto)}>
            <p
              className={cm.cn(
                cm.textAlign('center'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-primary)' }}
            >
              {t('landing.pricingEyebrow', {}, { defaultValue: '// $ pricing --plain' })}
            </p>
            <h2
              className={cm.cn(
                cm.textAlign('center'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 12),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t('landing.pricingHeading', {}, { defaultValue: 'Simple, predictable pricing' })}
            </h2>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {PRICING.map((p, i) => {
                const featured = i === 1
                return (
                  <div
                    key={p.tier}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.cornerRadius('2xl'),
                      cm.sp('p', 7),
                    )}
                    style={{
                      backgroundColor: SURFACE_PANEL,
                      border: featured ? `2px solid ${BRAND_COLOR}` : `1px solid ${PANEL_BORDER}`,
                      boxShadow: featured
                        ? `0 18px 50px -20px color-mix(in srgb, ${BRAND_COLOR} 50%, transparent)`
                        : undefined,
                    }}
                  >
                    {featured ? (
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', -3),
                          cm.offset('left', '1/2'),
                          cm.translateX('-1/2'),
                          cm.display('inline-flex'),
                          cm.sp('px', 3),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{
                          backgroundColor: 'var(--color-primary)',
                          color: 'var(--color-on-primary)',
                        }}
                      >
                        {t('status.mostPopular', {}, { defaultValue: 'Most popular' })}
                      </span>
                    ) : null}
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {t(`landing.pricing.${p.tier}.label`, {}, { defaultValue: p.defaultLabel })}
                    </p>
                    <p className={cm.cn(cm.sp('mt', 3), cm.fontFamily('mono'))}>
                      <span
                        className={cm.cn(
                          cm.textSize('5xl'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tighter'),
                        )}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {p.price}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('ml', 1),
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                        )}
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        /mo
                      </span>
                    </p>
                    <p
                      className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'))}
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {t(`landing.pricing.${p.tier}.desc`, {}, { defaultValue: p.defaultDesc })}
                    </p>
                    <ul className={cm.cn(cm.sp('mt', 5), cm.spaceBetween(2.5, 'vertical'))}>
                      {p.features.map((feat) => (
                        <li
                          key={feat.key}
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(2.5),
                            cm.textSize('sm'),
                          )}
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('base'),
                              cm.flexShrink(0),
                            )}
                            style={{ color: 'var(--color-primary)' }}
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span>
                            {t(
                              `landing.pricing.${p.tier}.feature.${feat.key}`,
                              {},
                              { defaultValue: feat.defaultLabel },
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      to="/signup"
                      className={cm.cn(
                        cm.sp('mt', 6),
                        cm.display('block'),
                        cm.w('full'),
                        cm.textAlign('center'),
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.cornerRadius('md'),
                        cm.fontFamily('mono'),
                        cm.fontWeight('semibold'),
                        cm.transition('colors'),
                      )}
                      style={
                        featured
                          ? {
                              backgroundColor: 'var(--color-primary)',
                              color: 'var(--color-on-primary)',
                            }
                          : {
                              border:
                                '1px solid color-mix(in srgb, var(--color-text) 18%, transparent)',
                              color: 'var(--color-text-primary)',
                            }
                      }
                    >
                      {t('landing.choosePlan', {}, { defaultValue: 'Choose plan' })}
                    </Link>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section
          className={cm.cn(cm.borderWidth(undefined, 'top'))}
          style={{ borderColor: PANEL_BORDER }}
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
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Forge confidence.' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'No credit card. No platform engineer required. Open ⌘K and ship your first request in under five minutes.',
                },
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
                cm.fontFamily('mono'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('md'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.shadow('xl'),
              )}
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)',
                boxShadow:
                  '0 12px 32px -10px color-mix(in srgb, var(--color-primary) 45%, transparent)',
              }}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Download free' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 8),
          cm.textAlign('center'),
          cm.borderWidth(undefined, 'top'),
          cm.fontFamily('mono'),
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
        style={{
          borderColor: PANEL_BORDER,
          color: 'var(--color-text-secondary)',
        }}
      >
        <p>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}} Engineering. Forge confidence.' },
          )}
        </p>
      </footer>
    </div>
  )
}
