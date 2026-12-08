import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BoardHeroCard } from '../components/BoardHeroCard.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CollaboratorStack } from '../components/CollaboratorStack.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const FEATURES = [
  {
    icon: 'pinch',
    titleKey: 'landing.features.canvas.title',
    titleDefault: 'Infinite canvas',
    bodyKey: 'landing.features.canvas.body',
    bodyDefault:
      'Pan, zoom, and drop sticky notes across an unbounded surface. Your ideas never need a margin.',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-light'),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    icon: 'arrow_selector_tool',
    titleKey: 'landing.features.cursors.title',
    titleDefault: 'Live multiplayer cursors',
    bodyKey: 'landing.features.cursors.body',
    bodyDefault:
      'Watch teammates think in real time. Six distinct cursor colors keep every voice visible.',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor('canvas-accent', 10),
        getClassMap().textColor('canvas-accent'),
      )
    },
  },
  {
    icon: 'auto_awesome',
    titleKey: 'landing.features.templates.title',
    titleDefault: 'Workshop-ready templates',
    bodyKey: 'landing.features.templates.body',
    bodyDefault: 'Brainstorms, retros, mind-maps, and journey maps — pre-wired for facilitation.',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
      )
    },
  },
  {
    icon: 'history',
    titleKey: 'landing.features.history.title',
    titleDefault: 'Time-travel version history',
    bodyKey: 'landing.features.history.body',
    bodyDefault:
      'Snapshots every minute. Roll back any board to a moment when the breakthrough was still fresh.',
    get tileClass() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-light'),
        getClassMap().textColor('primary'),
      )
    },
  },
]

const SOCIAL_PROOF = [
  {
    name: 'Atlas Studio',
    initials: 'AS',
    color: '#5b5bf7',
    get logoClass() {
      return getClassMap().fontWeight('black')
    },
  },
  {
    name: 'Brightline',
    initials: 'BL',
    color: '#00c4a8',
    get logoClass() {
      return getClassMap().cn(getClassMap().fontWeight('bold'), getClassMap().italic)
    },
  },
  {
    name: 'Maven Lab',
    initials: 'ML',
    color: '#a855f7',
    get logoClass() {
      return getClassMap().cn(getClassMap().fontFamily('serif'), getClassMap().fontWeight('bold'))
    },
  },
  {
    name: 'Cohere Co.',
    initials: 'CC',
    color: '#f97316',
    get logoClass() {
      return getClassMap().cn(
        getClassMap().fontWeight('black'),
        getClassMap().letterSpacing('tighter'),
      )
    },
  },
  {
    name: 'Figment',
    initials: 'FG',
    color: '#ec4899',
    get logoClass() {
      return getClassMap().cn(
        getClassMap().fontWeight('bold'),
        getClassMap().textTransform('uppercase'),
      )
    },
  },
]

/** Board-tool tiles (Tools row) — pastel sticky palette from theme.css. */
const TOOLS = [
  {
    icon: 'sticky_note_2',
    get tile() {
      return getClassMap().bgColor('sticky-yellow')
    },
    labelDefault: 'Sticky',
  },
  {
    icon: 'category',
    get tile() {
      return getClassMap().bgColor('sticky-blue')
    },
    labelDefault: 'Shape',
  },
  {
    icon: 'trending_flat',
    get tile() {
      return getClassMap().bgColor('sticky-green')
    },
    labelDefault: 'Arrow',
  },
  {
    icon: 'draw',
    get tile() {
      return getClassMap().bgColor('sticky-pink')
    },
    labelDefault: 'Draw',
  },
  {
    icon: 'title',
    get tile() {
      return getClassMap().bgColor('sticky-purple')
    },
    labelDefault: 'Text',
  },
  {
    icon: 'crop_free',
    get tile() {
      return getClassMap().bgColor('sticky-orange')
    },
    labelDefault: 'Frame',
  },
  {
    icon: 'stars',
    get tile() {
      return getClassMap().bgColor('sticky-gray')
    },
    labelDefault: 'Stamp',
  },
  {
    icon: 'add_comment',
    get tile() {
      return getClassMap().bgColor('canvas')
    },
    labelDefault: 'Comment',
  },
]

/** Hand-drawn underline stroke beneath the handwriting word in the H1. */
function SquiggleUnderline() {
  const cm = getClassMap()
  return (
    <svg
      className={cm.cn(
        cm.position('absolute'),
        cm.offset('bottom', -2),
        cm.offset('left', 0),
        cm.h(3),
        cm.w('full'),
        cm.textColor('canvas-accent'),
      )}
      viewBox="0 0 100 20"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0,10 Q50,20 100,5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="4"
      />
    </svg>
  )
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const primaryPill = cm.cn(
    cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
    cm.fontWeight('bold'),
    cm.roundedFull,
    cm.bgColor('primary'),
    cm.when({ on: 'hover' }).bgColor('primary-hover'),
    cm.textColor('white'),
    cm.shadow('lg'),
    cm.shadowColor('primary', 25),
    cm.transition('transform'),
    cm.when({ on: 'hover' }).translateY(-1),
    cm.when({ on: 'active' }).scale(95),
  )
  const quietPill = cm.cn(
    cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
    cm.fontWeight('medium'),
    cm.roundedFull,
    cm.bgColor('surface'),
    cm.textColor('on-surface'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 40),
    cm.when({ on: 'hover' }).bgColor('surface-container'),
    cm.transition('colors'),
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
      {/* ── Top navigation ─────────────────────────────────────────────── */}
      <header
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('surface', 95),
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.h(16),
          )}
        >
          <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            {/* as="span": the slot already provides its own Link — a nested
                BrandWordmark link would render <a> inside <a>. */}
            <BrandWordmark as="span" size="md" />
            <span
              className={cm.cn(
                cm.fontFamily('handwriting'),
                cm.textColor('canvas-accent'),
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.lineHeight('none'),
              )}
              aria-hidden="true"
            >
              ★
            </span>
          </Link>
          <nav
            className={cm.cn(
              cm.hiddenBelow('md'),
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
            )}
          >
            <Link
              to="/templates"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.templates', {}, { defaultValue: 'Templates' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </nav>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <ThemeToggle />
            {isAuthenticated ? (
              <Link
                to="/boards"
                className={cm.cn(primaryPill, cm.sp('px', 5), cm.sp('py', 2.5), cm.textSize('sm'))}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.hiddenBelow('sm'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    primaryPill,
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* ── Hero: dot-grid canvas, copy left, live board right ────────── */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor('canvas'),
            'dot-grid',
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.roundedFull,
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('right', 0),
              cm.blur('3xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 5),
              cm.gradientTo('canvas-accent', 5),
              cm.translateX('1/3'),
              cm.translateY('-1/4'),
            )}
            style={{ width: '800px', height: '800px' }}
          ></div>
          <div
            className={cm.cn(
              cm.grid({ cols: 2, gap: 16 }),
              cm.alignItems('center'),
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.sp('pt', 20),
              cm.sp('pb', 24),
              cm.position('relative'),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', align: 'start' }), cm.stack(8))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.alignSelf('start'),
                  cm.bgColor('primary-light'),
                  cm.textColor('primary-dark'),
                  cm.borderWidth(),
                  cm.borderColor('primary', undefined, 10),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(2),
                    cm.h(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.animation('pulse'),
                  )}
                  aria-hidden="true"
                ></span>
                {t('landing.hero.eyebrow', {}, { defaultValue: 'Real-time collaboration' })}
              </span>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.lineHeight('tight'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.hero.titleTop', {}, { defaultValue: 'Where ideas' })}
                <br />
                <span
                  className={cm.cn(
                    cm.fontFamily('handwriting'),
                    cm.textColor('canvas-accent'),
                    cm.fontWeight('bold'),
                    cm.position('relative'),
                    cm.display('inline-block'),
                  )}
                >
                  {t('landing.hero.titleAccent', {}, { defaultValue: 'converge' })}
                  <SquiggleUnderline />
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
                  'landing.hero.body',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is a multiplayer whiteboard for creative teams. Brainstorm, plan, and build together on an infinite multiplayer canvas.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  cm.sp('pt', 4),
                )}
              >
                <Link
                  to="/signup"
                  className={cm.cn(primaryPill, cm.sp('px', 8), cm.sp('py', 4), cm.textSize('lg'))}
                >
                  {t('landing.hero.primaryCta', {}, { defaultValue: 'Start a board for free' })}
                  <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/templates"
                  className={cm.cn(quietPill, cm.sp('px', 8), cm.sp('py', 4), cm.textSize('lg'))}
                >
                  <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                    grid_view
                  </span>
                  {t('common.browseTemplates', {}, { defaultValue: 'Browse templates' })}
                </Link>
              </div>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                <CollaboratorStack
                  size="sm"
                  max={5}
                  collaborators={SOCIAL_PROOF.map((s) => ({
                    id: s.name,
                    name: s.name,
                    avatarColor: s.color,
                    online: true,
                  }))}
                />
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.hero.socialProof',
                    { count: '12,400+' },
                    { defaultValue: 'Trusted by {{count}} design teams worldwide' },
                  )}
                </span>
              </div>
            </div>
            <BoardHeroCard
              board={{
                id: 'demo-1',
                title: t(
                  'landing.demoBoard.title',
                  {},
                  { defaultValue: 'Q1 Workshop · Brand Voice' },
                )!,
                activeCollaborators: 6,
                updatedLabel: t(
                  'landing.demoBoard.updated',
                  {},
                  { defaultValue: 'Updated 12 min ago' },
                )!,
                projectCode: `${APP_NAME.toUpperCase()} · LIVE`,
              }}
            />
          </div>
        </section>

        {/* ── Social proof ──────────────────────────────────────────────── */}
        <section
          className={cm.cn(
            cm.bgColor('surface'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.sp('py', 12),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.textAlign('center'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.uppercase,
                cm.trackingWide,
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 8),
              )}
            >
              {t('landing.socialProof.title', {}, { defaultValue: 'Teams who brainstorm here' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', wrap: 'wrap', gap: 'xl' }),
                cm.when({ from: 'md' }).gap(20),
                cm.opacity(60),
                cm.grayscale(),
                cm.when({ on: 'hover' }).grayscale(0),
                cm.transition('all'),
                cm.duration(500),
              )}
            >
              {SOCIAL_PROOF.map((s) => (
                <div
                  key={s.name}
                  className={cm.cn(cm.textSize('xl'), cm.textColor('on-surface'), s.logoClass)}
                >
                  {s.name}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Feature bento ─────────────────────────────────────────────── */}
        <section className={cm.cn(cm.bgColor('canvas'), cm.sp('py', 24), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.textCenter,
                cm.stack(3),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 16),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.uppercase,
                  cm.trackingWide,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.featuresEyebrow',
                  { appName: APP_NAME },
                  { defaultValue: 'What makes {{appName}} tessellate' },
                )}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.featuresTitle',
                  {},
                  { defaultValue: 'Fast feedback. Beautiful canvases. Zero friction.' },
                )}
              </h2>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.gap(8),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
              )}
            >
              {FEATURES.map((f) => (
                <article
                  key={f.titleKey}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.stack(4),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(14),
                      cm.h(14),
                      cm.cornerRadius('xl'),
                      cm.textSize('3xl'),
                      f.tileClass,
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}>{f.icon}</span>
                  </span>
                  <h3
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(f.titleKey, {}, { defaultValue: f.titleDefault })}
                  </h3>
                  <p
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}
                  >
                    {t(f.bodyKey, {}, { defaultValue: f.bodyDefault })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── Tools row ─────────────────────────────────────────────────── */}
        <section
          className={cm.cn(
            cm.bgColor('surface'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.overflow('hidden'),
            cm.sp('py', 16),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.textAlign('center'),
              cm.sp('mb', 10),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.tools.title', {}, { defaultValue: 'Tools for every thought' })}
            </h3>
          </div>
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', wrap: 'wrap', gap: 'md' }),
              cm.sp('px', 6),
              cm.sp('pb', 4),
            )}
          >
            {TOOLS.map((tool) => (
              <div
                key={tool.icon}
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'sm' }),
                  cm.flexFactor('none'),
                  cm.w(20),
                  cm.h(20),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).translateY(-2),
                  cm.transition('transform'),
                  tool.tile,
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface'))}>
                  {tool.icon}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`landing.tools.${tool.icon}`, {}, { defaultValue: tool.labelDefault })}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Why teams switch ──────────────────────────────────────────── */}
        <section className={cm.cn(cm.bgColor('canvas'), cm.sp('py', 24), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW('5xl'), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.sp('p', 10),
                cm.stack(8),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <div className={cm.cn(cm.stack(2))}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.uppercase,
                    cm.trackingWide,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('landing.cta.eyebrow', {}, { defaultValue: 'Why teams switch' })}
                </span>
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'landing.cta.title',
                    {},
                    { defaultValue: 'Built for messy, generative, in-person thinking.' },
                  )}
                </h2>
              </div>
              <ul
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.gap(6),
                  cm.when({ from: 'md' }).gridColumns(3),
                )}
              >
                {[
                  ['bolt', 'Sub-80ms cursor sync, anywhere in the world.'],
                  ['lock', 'Granular share + lock controls per element.'],
                  ['restore', 'Time-travel back to any past version of a board.'],
                ].map(([icon, copy]) => (
                  <li
                    key={icon}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 'sm' }),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(8),
                        cm.h(8),
                        cm.roundedFull,
                        cm.bgColor('primary-light'),
                        cm.textColor('primary'),
                        cm.flexShrink(0),
                      )}
                    >
                      <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>
                        {icon}
                      </span>
                    </span>
                    <span
                      className={cm.cn(
                        cm.flex1,
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {t(`landing.cta.bullet.${icon}`, {}, { defaultValue: copy })}
                    </span>
                  </li>
                ))}
              </ul>
              <div>
                <Link
                  to="/signup"
                  className={cm.cn(
                    primaryPill,
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.display('inline-flex'),
                  )}
                >
                  {t('landing.cta.signupButton', {}, { defaultValue: 'Create your free board' })}
                  <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>
                    arrow_outward
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── Final CTA ─────────────────────────────────────────────────── */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor('inverse-surface'),
            cm.sp('py', 24),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(cm.inset0, cm.position('absolute'), 'dot-grid', cm.opacity(10))}
          ></div>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.roundedFull,
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('top', '1/2'),
              cm.offset('left', '1/2'),
              cm.translateX('-1/2'),
              cm.translateY('-1/2'),
              cm.blur('3xl'),
              cm.opacity(40),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('canvas-accent'),
            )}
            style={{ width: '800px', height: '300px' }}
          ></div>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.maxW('4xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.textAlign('center'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('surface'),
                cm.sp('mb', 8),
              )}
            >
              {t('landing.finalCta.title', {}, { defaultValue: 'Give your team a real canvas' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.maxW('2xl'),
                cm.textColor('surface', 70),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 10),
              )}
            >
              {t(
                'landing.finalCta.body',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Join thousands of creative teams who use {{appName}} to map out their best ideas.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'md' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.finalCta.button', {}, { defaultValue: 'Get started for free' })}
              </Link>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('surface', 60))}>
                {t(
                  'landing.finalCta.note',
                  {},
                  { defaultValue: 'No credit card required. Free forever plan.' },
                )}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 'md' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.gap(6),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              <BrandWordmark as="span" size="md" footer />
              <span
                className={cm.cn(
                  cm.fontFamily('handwriting'),
                  cm.textColor('canvas-accent'),
                  cm.textSize('xl'),
                )}
                aria-hidden="true"
              >
                ★
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
                cm.when({ from: 'md' }).textAlign('left'),
              )}
            >
              {t(
                'landing.footer.copy',
                { appName: APP_NAME },
                { defaultValue: '© 2026 {{appName}}. Where ideas converge.' },
              )}
              <br />
              <span
                className={cm.cn(
                  cm.fontFamily('handwriting'),
                  cm.textColor('canvas-accent'),
                  cm.textSize('lg'),
                )}
              >
                {t('landing.footer.flourish', {}, { defaultValue: 'made for creative teams ♡' })}
              </span>
            </p>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', wrap: 'wrap', gap: 'lg' }),
              cm.textSize('sm'),
            )}
          >
            <Link
              to="/templates"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.templates', {}, { defaultValue: 'Templates' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/boards"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <Link
                to="/login"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
