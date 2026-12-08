import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CairnTrailHero } from '../components/CairnTrailHero.js'

const FEATURES = [
  {
    key: 'spaces',
    icon: 'folder_special',
    defaultTitle: 'Spaces for every team',
    defaultBody:
      'Engineering, People Ops, Legal — each team gets a curated space with custom permissions and a navigable hierarchy.',
  },
  {
    key: 'search',
    icon: 'search',
    defaultTitle: 'Find before you forget',
    defaultBody:
      'Type ⌘K from anywhere. Full-text search across every article, with filters for space, status, and recency.',
  },
  {
    key: 'editor',
    icon: 'edit_note',
    defaultTitle: 'A block editor that just writes',
    defaultBody:
      'Editing that respects writers — a calm, distraction-free surface for long-form thought. Slash-command for tables, callouts, code, and embeds. Markdown-friendly. Ships with sane defaults so you write, not configure.',
  },
  {
    key: 'durable',
    icon: 'history',
    defaultTitle: 'Durable, not disposable',
    defaultBody:
      'Versioned history, restore, and review requests. Articles outlive the Slack thread that spawned them.',
  },
] as const

const PROOF = [
  { key: 'engineering', defaultLabel: 'Platform Engineering' },
  { key: 'peopleOps', defaultLabel: 'People Operations' },
  { key: 'legal', defaultLabel: 'Legal & Compliance' },
  { key: 'support', defaultLabel: 'Customer Support' },
]

const STATS = [
  { key: 'pages', value: '10k+', defaultLabel: 'Pages created' },
  { key: 'teams', value: '30+', defaultLabel: 'Studious teams' },
  { key: 'uptime', value: '99.9%', defaultLabel: 'Uptime' },
  { key: 'answers', value: '0', defaultLabel: 'Lost answers' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface', 90),
          cm.backdropBlur(),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between', gap: 'sm', wrap: 'wrap' }),
            cm.sp('mx', 'auto'),
          )}
        >
          <BrandWordmark />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {/* Compact screens reach Pricing via the page footer — the inline
                link only fits from `sm` up. */}
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('hidden'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ from: 'sm' }).display('block'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/home"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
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
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start a workspace' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('left', '1/2'),
              cm.offset('top', 0),
              cm.h(96),
              cm.w('full'),
              cm.translateX('-1/2'),
              cm.gradientDirection('b'),
              cm.gradientFrom('primary', 10),
              cm.gradientTo('transparent'),
              cm.blur('3xl'),
            )}
          />

          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('px', 6),
              cm.sp('pt', 24),
              cm.sp('pb', 16),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('semibold'),
                cm.display('inline-block'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 20),
                cm.bgColor('primary-light', 20),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.eyebrow', {}, { defaultValue: 'For ops, engineering, and people teams' })}
            </span>
            <h1
              className={cm.cn(
                cm.sp('mt', 5),
                cm.fontWeight('extrabold'),
                cm.maxW('4xl'),
                cm.sp('mx', 'auto'),
                cm.whiteSpace('pre-line'),
                cm.textSize('5xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {t('landing.heroTitle', {}, { defaultValue: 'Stack knowledge.\nFind your way.' })}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 6),
                cm.textSize('xl'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                { tagline: APP_TAGLINE },
                {
                  defaultValue:
                    'A durable internal knowledge base for runbooks, policies, decision records, and onboarding — with a search bar that actually finds things.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 10),
                cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-start-workspace"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start a workspace' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).borderColor('outline'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'), cm.textColor('primary'))}
                  aria-hidden="true"
                >
                  play_circle
                </span>
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>

            <div
              className={cm.cn(
                cm.sp('mt', 12),
                cm.sp('pt', 8),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.proofHeading',
                  {},
                  { defaultValue: 'Trusted by teams that write things down' },
                )}
              </p>
              <ul
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.flex({ wrap: 'wrap', gap: 'md', justify: 'center' }),
                )}
              >
                {PROOF.map((p) => (
                  <li
                    key={p.key}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`landing.proof.${p.key}`, {}, { defaultValue: p.defaultLabel })}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Product preview — the design frames the app home in browser
            chrome below the hero; the CairnTrailHero stat card stands in
            for the mockup's "Recent updates" pane. */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.maxW('6xl'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('mx', 'auto'),
            cm.sp('mb', 24),
            cm.sp('mt', -4),
          )}
        >
          <div
            className={cm.cn(
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
              cm.shadow('2xl'),
              cm.shadowColor('primary', 10),
              cm.ring(1),
              cm.ringColor('on-surface', 5),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
                cm.sp('px', 4),
                cm.sp('py', 3),
              )}
            >
              <div className={cm.cn(cm.flex({ gap: 'xs' }))} aria-hidden="true">
                <span
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.roundedFull,
                    cm.bgColor('outline-variant', 50),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.roundedFull,
                    cm.bgColor('outline-variant', 50),
                  )}
                />
                <span
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.roundedFull,
                    cm.bgColor('outline-variant', 50),
                  )}
                />
              </div>
              <div
                className={cm.cn(
                  cm.sp('mx', 'auto'),
                  cm.w('1/3'),
                  cm.textTruncate,
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textAlign('center'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                app.cairn.so/acme/home
              </div>
              <span className={cm.cn(cm.w(10), cm.flexShrink(0))} aria-hidden="true" />
            </div>
            <CairnTrailHero articlesUpdatedToday={12} readersToday={486} draftsInFlight={4} />
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div
            className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 20), cm.sp('mx', 'auto'))}
          >
            <div className={cm.cn(cm.maxW('2xl'), cm.sp('mx', 'auto'), cm.textAlign('center'))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('secondary'),
                )}
              >
                {t('landing.featuresEyebrow', {}, { defaultValue: 'What you get' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.featuresHeading', {}, { defaultValue: 'A library, not a chat log.' })}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.featuresSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is built around the article — versioned, searchable, and durable past the next reorg.',
                  },
                )}
              </p>
            </div>

            <div className={cm.cn(cm.sp('mt', 12), cm.grid({ cols: 4, gap: 'md' }))}>
              {FEATURES.map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.display('flex'),
                    cm.h('full'),
                    cm.flexDirection('col'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.bgColor('surface'),
                    cm.shadow('sm'),
                    cm.transition('shadow'),
                    cm.when({ on: 'hover' }).shadow('md'),
                  )}
                >
                  {/* Tile is a separate flex box — sizing/centering on the glyph span
                      loses the cascade to the icon class's display:inline-block. */}
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h(12),
                      cm.w(12),
                      cm.flexShrink(0),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('primary', undefined, 20),
                      cm.bgColor('primary-light', 30),
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                      style={{ fontSize: '1.5rem' }}
                    >
                      {f.icon}
                    </span>
                  </span>
                  <h3
                    className={cm.cn(cm.sp('mt', 4), cm.textSize('lg'), cm.fontWeight('extrabold'))}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.sp('mb', 3),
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
          </div>
        </section>

        {/* Stats strip — four bordered stat cards (design: pages created /
            teams / uptime / lost answers). */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 12), cm.sp('mx', 'auto'))}
          >
            <div className={cm.cn(cm.grid({ cols: 4, gap: 'md' }))}>
              {STATS.map((s) => (
                <div
                  key={s.key}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.bgColor('surface'),
                    cm.textAlign('center'),
                    cm.shadow('sm'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {s.value}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('primary', undefined, 20),
            cm.bgColor('primary-light', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.sp('px', 6),
              cm.sp('py', 24),
              cm.sp('mx', 'auto'),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Stack the first stone today.' })}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free for solo authors. Team plans for distributed teams that ship runbooks, decisions, and onboarding.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 8),
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-final-cta"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.display('inline-block'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('md'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                )}
              >
                {t('landing.ctaPrimary', {}, { defaultValue: 'Start a workspace' })}
              </Link>
            </div>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                // Full primary, not /80: the 80% alpha blends to #3d918a over
                // the section's bg-primary-light/20 → 3.64:1 on #f5fefc (axe
                // serious at 14px). #0f766e is 5.34:1 there; dark mode also
                // improves (2.34 → 2.91 on the darkened primary-light wash).
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.ctaNote',
                {},
                { defaultValue: 'No credit card required. Free for solo authors.' },
              )}
            </p>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface-container-low'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 8),
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.sp('mx', 'auto'),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '\u00a9 {{year}} {{app}}' },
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
          <ul
            className={cm.cn(
              cm.flex({ gap: 'md', align: 'center', wrap: 'wrap' }),
              cm.textSize('sm'),
            )}
          >
            <li>
              <Link
                to="/about"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
            </li>
            <li>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
            </li>
            <li>
              <Link
                to="/terms"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('nav.terms', {}, { defaultValue: 'Terms' })}
              </Link>
            </li>
            <li>
              <Link
                to="/privacy"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              </Link>
            </li>
            <li>
              <Link
                to="/login"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </li>
            <li>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
              </Link>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  )
}

export default Landing
