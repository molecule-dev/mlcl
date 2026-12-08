import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { SafeLink } from '../components/SafeLink.js'

const FEATURES = [
  {
    key: 'openapi',
    defaultTitle: 'OpenAPI-driven',
    defaultBody:
      'Drop in your OpenAPI 3 spec — {{appName}} generates a navigable docs site, SDK matrix, and try-it console.',
    icon: 'description',
    get tint() {
      return getClassMap().textColor('emerald-400')
    },
  },
  {
    key: 'tryit',
    defaultTitle: 'Try it from the browser',
    defaultBody:
      'Method, headers, body, environment selector. See real responses with status + timing.',
    icon: 'play_arrow',
    get tint() {
      return getClassMap().textColor('blue-400')
    },
  },
  {
    key: 'examples',
    defaultTitle: 'Code samples in 6 langs',
    defaultBody:
      'Curl, Node, Python, Go, Ruby, PHP — copy-paste-ready, always in sync with the spec.',
    icon: 'code',
    get tint() {
      return getClassMap().textColor('violet-400')
    },
  },
  {
    key: 'changelog',
    defaultTitle: 'Changelog & status',
    defaultBody:
      'Versioned release notes plus a public uptime page. Subscribe to webhooks on breaking changes.',
    icon: 'history',
    get tint() {
      return getClassMap().textColor('amber-400')
    },
  },
] as const

/* Social-proof stat cards — verbatim structure of the Stitch hero band. */
const STATS = [
  { key: 'apis', value: '10k+', defaultLabel: 'APIs Documented' },
  { key: 'developers', value: '2M', defaultLabel: 'Developers Served' },
  { key: 'uptime', value: '99.9%', defaultLabel: 'Global Uptime' },
  { key: 'integrations', value: '50+', defaultLabel: 'Integrations' },
] as const

const METHOD_TINT = {
  GET: {
    bg: 'color-mix(in srgb, var(--color-method-get) 20%, transparent)',
    text: 'var(--color-method-get)',
  },
  POST: {
    bg: 'color-mix(in srgb, var(--color-method-post) 20%, transparent)',
    text: 'var(--color-method-post)',
  },
  PUT: {
    bg: 'color-mix(in srgb, var(--color-method-put) 20%, transparent)',
    text: 'var(--color-method-put)',
  },
  DELETE: {
    bg: 'color-mix(in srgb, var(--color-method-delete) 20%, transparent)',
    text: 'var(--color-method-delete)',
  },
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  /* Gradient-accent the final word of the (translated) headline, per the
     Stitch design — works for any locale without new i18n keys. */
  const heroTitle = t(
    'landing.heroTitle',
    { tagline: APP_TAGLINE },
    { defaultValue: '{{tagline}}' },
  )
  const lastSpace = heroTitle.lastIndexOf(' ')
  const heroHead = lastSpace === -1 ? heroTitle : heroTitle.slice(0, lastSpace)
  const heroAccent = lastSpace === -1 ? '' : heroTitle.slice(lastSpace + 1)

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased)}
      style={{
        backgroundColor: 'var(--mol-color-secondary)',
        color: 'var(--mol-color-background-secondary)',
      }}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface', undefined, 10),
        )}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--mol-color-secondary) 85%, transparent)',
        }}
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
          <div className={cm.cn(cm.flex({ align: 'center', gap: 8 }))}>
            <SafeLink
              to="/"
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('white'),
              )}
            >
              <BrandWordmark as="span" invert />
            </SafeLink>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }), cm.hiddenBelow('md'))}>
              <a
                href="#features"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('white', 60),
                  cm.when({ on: 'hover' }).textColor('emerald-400'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.product', {}, { defaultValue: 'Product' })}
              </a>
              <SafeLink
                to="/pricing"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('white', 60),
                  cm.when({ on: 'hover' }).textColor('emerald-400'),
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
                  cm.textColor('white', 60),
                  cm.when({ on: 'hover' }).textColor('emerald-400'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </SafeLink>
            </div>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/docs"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.bgColor('emerald-500'),
                  cm.textColor('on-surface'),
                  cm.cornerRadius('default'),
                  cm.when({ on: 'hover' }).bgColor('emerald-400'),
                  cm.transition('colors'),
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
                    cm.textColor('white', 70),
                    cm.when({ on: 'hover' }).textColor('white'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.bgColor('emerald-500'),
                    cm.textColor('on-surface'),
                    cm.cornerRadius('default'),
                    cm.when({ on: 'hover' }).bgColor('emerald-400'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Get Started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — centered per the Stitch design: glow blobs, gradient word,
            email capture, stat band */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--color-method-get) 8%, transparent), transparent 45%),' +
                'radial-gradient(circle at 85% 8%, color-mix(in srgb, var(--color-method-patch) 7%, transparent), transparent 40%)',
            }}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.opacity(15),
              cm.pointerEvents('none'),
            )}
            style={{
              backgroundImage:
                'radial-gradient(circle, color-mix(in srgb, var(--color-method-get) 60%, transparent) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.sp('pt', 32),
              cm.sp('pb', 20),
              cm.when({ from: 'md' }).sp('pb', 24),
            )}
          >
            <div className={cm.cn(cm.maxW('3xl'), cm.mxAuto, cm.textCenter)}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('emerald-400'),
                  cm.sp('mb', 8),
                  cm.fontFamily('mono'),
                )}
              >
                {t('landing.eyebrow', {}, { defaultValue: 'API documentation · OpenAPI 3.1' })}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('7xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.textColor('white'),
                  cm.sp('mb', 8),
                )}
              >
                {heroHead}
                {heroAccent ? (
                  <>
                    {' '}
                    <span className="text-gradient">{heroAccent}</span>
                  </>
                ) : null}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.when({ from: 'md' }).textSize('xl'),
                  cm.textColor('white', 60),
                  cm.lineHeight('relaxed'),
                  cm.maxW('2xl'),
                  cm.sp('mx', 'auto'),
                  cm.sp('mb', 10),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'Drop in your OpenAPI spec — get a navigable docs site, SDK matrix, and try-it console. Code samples always in sync.',
                  },
                )}
              </p>
              {/* Email capture row (decorative input + CTA, per the design) */}
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 3 }),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.when({ from: 'sm' }).alignItems('center'),
                  cm.when({ from: 'sm' }).justifyContent('center'),
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                )}
              >
                <input
                  type="email"
                  aria-label={t('landing.emailPlaceholder', {}, { defaultValue: 'Email address' })}
                  placeholder={t(
                    'landing.emailPlaceholder',
                    {},
                    { defaultValue: 'developer@company.com' },
                  )}
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.bgColor('surface', 5),
                    cm.borderWidth(),
                    cm.borderColor('surface', undefined, 10),
                    cm.when({ on: 'focus' }).borderColor('emerald-400', undefined, 50),
                    cm.cornerRadius('default'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textColor('white'),
                    cm.when({ part: 'placeholder' }).textColor('white', 40),
                    cm.when({ on: 'focus' }).ring(1),
                    cm.when({ on: 'focus' }).ringColor('emerald-400', 50),
                    cm.transition('all'),
                    cm.outline('none'),
                    cm.textSize('sm'),
                  )}
                />
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.bgColor('emerald-500'),
                    cm.textColor('on-surface'),
                    cm.cornerRadius('default'),
                    cm.transition('colors'),
                    'glow-emerald',
                  )}
                >
                  {t('landing.heroCta', {}, { defaultValue: 'Start Free' })}
                </Link>
              </div>
            </div>

            {/* Stat band */}
            <div
              className={cm.cn(
                cm.grid({ cols: 2, gap: 'md' }),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.sp('mt', 20),
                cm.position('relative'),
              )}
            >
              {STATS.map((s) => (
                <div
                  key={s.key}
                  className={cm.cn(
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('surface', undefined, 10),
                    cm.sp('p', 6),
                    cm.position('relative'),
                    'group',
                    cm.overflow('hidden'),
                    cm.backdropBlur(),
                  )}
                  style={{
                    backgroundColor: 'color-mix(in srgb, white 4%, transparent)',
                  }}
                >
                  <div
                    aria-hidden="true"
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.opacity(0),
                      cm.when({ group: 'hover' }).opacity(100),
                      cm.transition('opacity'),
                    )}
                    style={{
                      backgroundImage:
                        'linear-gradient(135deg, color-mix(in srgb, var(--color-method-get) 10%, transparent), transparent)',
                    }}
                  />
                  <div
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('white'),
                      cm.sp('mb', 1),
                      cm.position('relative'),
                    )}
                  >
                    {s.value}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textColor('white', 60),
                      cm.fontWeight('medium'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textSize('xs'),
                      cm.position('relative'),
                    )}
                  >
                    {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                  </div>
                </div>
              ))}
            </div>

            {/* Sample terminal — kept from the previous landing, now centered
                under the stat band */}
            <div
              className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.sp('mt', 16), cm.position('relative'))}
            >
              <div
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.shadow('2xl'),
                  cm.shadowColor('black', 40),
                  cm.overflow('hidden'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 10),
                  cm.textAlign('left'),
                )}
                style={{ backgroundColor: 'var(--mol-color-secondary)' }}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('surface', undefined, 10),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('red-400', 70),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('amber-400', 70),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.w(3),
                      cm.h(3),
                      cm.cornerRadius('full'),
                      cm.bgColor('emerald-400', 70),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.sp('ml', 3),
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textColor('white', 50),
                    )}
                  >
                    {t(
                      'landing.mockup.label',
                      { appName: APP_NAME },
                      { defaultValue: '{{appName}} · docs sample' },
                    )}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 12 }),
                    cm.lineHeight('relaxed'),
                    cm.spaceBetween(2.5, 'vertical'),
                  )}
                >
                  {/* GET */}
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ backgroundColor: METHOD_TINT.GET.bg, color: METHOD_TINT.GET.text }}
                    >
                      GET
                    </span>
                    <span className={cm.textColor('white', 90)}>/v3/accounts</span>
                  </div>
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{
                        backgroundColor: METHOD_TINT.POST.bg,
                        color: METHOD_TINT.POST.text,
                      }}
                    >
                      POST
                    </span>
                    <span className={cm.textColor('white', 90)}>/v3/transactions</span>
                  </div>
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ backgroundColor: METHOD_TINT.PUT.bg, color: METHOD_TINT.PUT.text }}
                    >
                      PUT
                    </span>
                    <span className={cm.textColor('white', 90)}>/v3/accounts/&#123;id&#125;</span>
                  </div>
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{
                        backgroundColor: METHOD_TINT.DELETE.bg,
                        color: METHOD_TINT.DELETE.text,
                      }}
                    >
                      DEL
                    </span>
                    <span className={cm.textColor('white', 90)}>/v3/webhooks/&#123;id&#125;</span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('surface', undefined, 10),
                      cm.sp('my', 2.5),
                    )}
                  />
                  <p className={cm.textColor('emerald-400')}>
                    200 OK{' '}
                    <span className={cm.cn(cm.textColor('white', 70), cm.sp('ml', 2))}>
                      · 47ms · 2.3 KB
                    </span>
                  </p>
                  <pre className={cm.cn(cm.textColor('white', 85), cm.overflow('auto', 'x'))}>
                    {`{
  "data": [
    { "id": "acc_8w2j", "currency": "USD",
      "balance_cents": 142090 },
    { "id": "acc_b1nr", "currency": "EUR",
      "balance_cents": 87410 }
  ],
  "next_cursor": "Y3Jzcj0xMA"
}`}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
          id="features"
        >
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('white'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Built for developers, by developers' },
            )}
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
                  cm.cornerRadius('lg'),
                  cm.sp('p', 6),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('emerald-500', 5),
                  cm.transition('all'),
                  'group',
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 10),
                )}
                style={{
                  /* Elevated dark card on the section's dark canvas (same
                     inverted-token scheme as the hero terminal below) — NOT
                     `--mol-color-surface`, which is #ffffff in light mode and
                     rendered these cards white-on-white under the hardcoded
                     white feature text. */
                  backgroundColor: 'color-mix(in srgb, white 4%, var(--mol-color-secondary))',
                }}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 3),
                    cm.cornerRadius('lg'),
                    cm.shadow('sm'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                  style={{ backgroundColor: 'var(--mol-color-background-secondary)' }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.textColor('white'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('white', 70),
                    cm.lineHeight('relaxed'),
                  )}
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
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface', undefined, 10),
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
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
                cm.textColor('white'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Ship docs your developers will use' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('white', 70),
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
                    'Free tier for public APIs. Pro for teams. Enterprise for self-hosted.',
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
                cm.fontWeight('semibold'),
                cm.bgColor('emerald-500'),
                cm.textColor('on-surface'),
                cm.cornerRadius('default'),
                cm.when({ on: 'hover' }).bgColor('emerald-400'),
                cm.transition('colors'),
                'glow-emerald',
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Try free' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface', undefined, 10),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.grid({ cols: 2, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.textSize('sm'),
          )}
        >
          <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
            <div className={cm.cn(cm.sp('mb', 4))}>
              <BrandWordmark as="span" invert footer size="sm" />
            </div>
            <p className={cm.cn(cm.textColor('white', 60))}>
              {t(
                'landing.footerTagline',
                { tagline: APP_TAGLINE },
                { defaultValue: '{{tagline}}.' },
              )}
            </p>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('white'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textSize('xs'),
                cm.sp('mb', 4),
              )}
            >
              {t('footer.product', {}, { defaultValue: 'Product' })}
            </h4>
            <ul className={cm.stack(2)}>
              <li>
                <SafeLink
                  to="/pricing"
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.when({ on: 'hover' }).textColor('violet-400'),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </SafeLink>
              </li>
              <li>
                <SafeLink
                  to="/about"
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.when({ on: 'hover' }).textColor('violet-400'),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.about', {}, { defaultValue: 'About' })}
                </SafeLink>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('white'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textSize('xs'),
                cm.sp('mb', 4),
              )}
            >
              {t('footer.legal', {}, { defaultValue: 'Legal' })}
            </h4>
            <ul className={cm.stack(2)}>
              <li>
                <SafeLink
                  to="/privacy"
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.when({ on: 'hover' }).textColor('violet-400'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
                </SafeLink>
              </li>
              <li>
                <SafeLink
                  to="/terms"
                  className={cm.cn(
                    cm.textColor('white', 60),
                    cm.when({ on: 'hover' }).textColor('violet-400'),
                    cm.transition('colors'),
                  )}
                >
                  {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
                </SafeLink>
              </li>
            </ul>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('surface', undefined, 10),
            cm.sp('py', 6),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('white', 60),
          )}
        >
          <p>
            {t(
              'common.copyrightBuiltWithMolecule',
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
