import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

/**
 * Public marketing home — Stitch landing design: dot-grid canvas, badge pill
 * with pulsing dot, two-tone headline with an underline swoosh, primary pill
 * CTAs, avatar-stack social proof, a mind-map blueprint visual (connected
 * nodes) and a four-up feature strip with tinted icon tiles.
 *
 * Catalog §14.1 (Landing TopNavBar) + §14.2 (Feature Triad) +
 * §1.2 (Marketing Editorial Hero), translated to Lattice's voice.
 */
export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const features = [
    {
      icon: 'pan_tool',
      title: t('landing.feature.canvas.title', {}, { defaultValue: 'Infinite canvas' }),
      body: t(
        'landing.feature.canvas.body',
        {},
        {
          defaultValue:
            'Pan, zoom and let the map grow without bumping into edges. Your thinking deserves room to breathe.',
        },
      ),
      tile: cm.cn(cm.bgColor('primary-light'), cm.textColor('primary')),
    },
    {
      icon: 'account_tree',
      title: t('landing.feature.branch.title', {}, { defaultValue: 'Organic branching' }),
      body: t(
        'landing.feature.branch.body',
        {},
        {
          defaultValue:
            'Drag a node from any other node — connections flow as smooth curves, no rigid grid required.',
        },
      ),
      tile: cm.cn(cm.appStyle('bg-node-purple-tint'), cm.textColor({ var: '--color-node-purple' })),
    },
    {
      icon: 'group',
      title: t('landing.feature.collab.title', {}, { defaultValue: 'Collaborative cursors' }),
      body: t(
        'landing.feature.collab.body',
        {},
        {
          defaultValue:
            'See teammates branch alongside you in real time. Brainstorm together, not in series.',
        },
      ),
      tile: cm.cn(cm.bgColor('success-light'), cm.textColor('success')),
    },
    {
      icon: 'keyboard',
      title: t('landing.feature.shortcuts.title', {}, { defaultValue: 'Keyboard-first' }),
      body: t(
        'landing.feature.shortcuts.body',
        {},
        {
          defaultValue:
            'Tab to add a child, Enter for a sibling, ⌘K to jump anywhere. Power users stay in flow.',
        },
      ),
      tile: cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
    },
  ]

  const heroTitle = t('landing.hero.title', {}, { defaultValue: 'Where ideas branch out.' })
  const titleMatch = heroTitle.match(/^(.*?)(\S+ \S+\.?)$/)
  const titleHead = titleMatch ? titleMatch[1] : ''
  const titleTail = titleMatch ? titleMatch[2] : heroTitle

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        'bg-dot-grid',
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 4),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('background', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <Link to="/" className={cm.cn(cm.flexShrink(0))} aria-label={APP_NAME}>
          <BrandWordmark as="span" size="lg" />
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('primary'),
              cm.sp('pb', 1),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <Link
            to="/templates"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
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
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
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
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="nav-go-to-dashboard"
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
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
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('inline-block'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-nav-start"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t('landing.nav.start', {}, { defaultValue: 'Start branching' })}
              </Link>
            </>
          )}
        </div>
      </header>

      <section
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('pt', 16),
          cm.sp('pb', 24),
          cm.maxW('7xl'),
          cm.w('full'),
          cm.sp('mx', 'auto'),
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(16),
            cm.alignItems('center'),
          )}
        >
          {/* Left — badge, two-tone headline with swoosh, CTAs, proof. */}
          <div className={cm.cn(cm.stack(5), cm.position('relative'), cm.zIndex(10))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.alignSelf('start'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.bgColor('surface', 60),
                cm.backdropBlur('sm'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 50),
                cm.cornerRadius('full'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('success'),
                  cm.animation('pulse'),
                )}
              />
              {t(
                'landing.hero.eyebrow',
                {},
                { defaultValue: 'Mind mapping for designers and thinkers' },
              )}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.textColor('on-surface'),
              )}
            >
              {titleHead}
              <span
                className={cm.cn(
                  cm.textColor('primary'),
                  cm.position('relative'),
                  cm.display('inline-block'),
                )}
              >
                {titleTail}
                <svg
                  aria-hidden="true"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('bottom', -2),
                    cm.offset('left', 0),
                    cm.w('full'),
                  )}
                  fill="none"
                  viewBox="0 0 200 12"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M2 10C50 2 150 2 198 10"
                    stroke="var(--color-success)"
                    strokeLinecap="round"
                    strokeWidth="4"
                  />
                </svg>
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.textColor('on-surface-variant'),
                cm.maxW('lg'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.body',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} is a spacious infinite canvas for brainstorming, concept diagrams, and SWOTs. Drag, connect, and let the map grow with you — no rigid grids, no boxed-in templates.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.when({ from: 'sm' }).alignItems('center'),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-cta"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t('landing.hero.ctaPrimary', {}, { defaultValue: 'Start branching free' })}
                <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/templates"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t('landing.hero.ctaTemplates', {}, { defaultValue: 'See templates' })}
              </Link>
            </div>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
              <div
                className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(-3, 'horizontal'))}
              >
                {[
                  {
                    initials: 'AK',
                    cls: cm.cn(cm.bgColor('primary-light'), cm.textColor('primary')),
                  },
                  {
                    initials: 'JT',
                    cls: cm.cn(cm.bgColor('success-light'), cm.textColor('success')),
                  },
                  {
                    initials: 'MS',
                    cls: cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
                  },
                ].map((a) => (
                  <div
                    key={a.initials}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('full'),
                      cm.ring(2),
                      cm.ringColor('background'),
                      a.cls,
                    )}
                  >
                    {a.initials}
                  </div>
                ))}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    // Full ink, not on-surface-variant: variant (#5e6c84) was
                    // 3.97:1 on the container-high chip (#dcdfe4) at 12px
                    // (axe serious); on-surface (#172b4d) is 10.55:1.
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.ring(2),
                    cm.ringColor('background'),
                    cm.bgColor('surface-container-high'),
                    cm.textColor('on-surface'),
                  )}
                >
                  +40k
                </div>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('landing.proof.thinkers', {}, { defaultValue: 'Trusted by 40k+ thinkers' })}
              </p>
            </div>
          </div>

          {/* Right — mind-map blueprint (Stitch). Static decorative graphic. */}
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('relative'),
              cm.h({ px: 500 }),
              cm.w('full'),
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('block'),
            )}
          >
            {/* Connectors */}
            <svg
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.w('full'),
                cm.h('full'),
                cm.zIndex(10),
              )}
              style={{ pointerEvents: 'none' }}
            >
              <path
                d="M250,250 C150,250 150,100 100,100"
                fill="none"
                stroke="var(--color-border)"
                strokeDasharray="4 4"
                strokeWidth="2"
              />
              <path
                d="M250,250 C350,250 350,80 400,80"
                fill="none"
                stroke="var(--color-border)"
                strokeWidth="2"
              />
              <path
                d="M250,250 C350,250 350,400 420,400"
                fill="none"
                stroke="var(--color-border)"
                strokeWidth="2"
              />
            </svg>
            {/* Central node */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', '1/2'),
                cm.offset('left', '1/2'),
                cm.translateX('-1/2'),
                cm.translateY('-1/2'),
                cm.zIndex(20),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.bgColor('surface'),
                  cm.shadow('xl'),
                  cm.cornerRadius('lg'),
                  cm.w(48),
                  cm.textAlign('center'),
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{ ['--mol-accent' as string]: 'var(--color-node-purple)' }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.sp('mb', 2), cm.display('inline-block'))}
                  style={{ color: 'var(--color-node-purple)', fontVariationSettings: "'FILL' 1" }}
                >
                  rocket_launch
                </span>
                <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'))}>
                  {t('landing.blueprint.center', {}, { defaultValue: 'New Product Launch' })}
                </h3>
              </div>
            </div>
            {/* Research node */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', { px: 80 }),
                cm.offset('left', { px: 50 }),
                cm.zIndex(20),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.bgColor('surface'),
                  cm.shadow('md'),
                  cm.cornerRadius('lg'),
                  cm.w(32),
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{ ['--mol-accent' as string]: 'var(--color-node-orange)' }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                  style={{ color: 'var(--color-node-orange)' }}
                >
                  search
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                  {t('landing.blueprint.research', {}, { defaultValue: 'Research' })}
                </span>
              </div>
            </div>
            {/* Design node */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', { px: 60 }),
                cm.offset('right', { px: 50 }),
                cm.zIndex(20),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.bgColor('surface'),
                  cm.shadow('md'),
                  cm.cornerRadius('lg'),
                  cm.w(32),
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{ ['--mol-accent' as string]: 'var(--color-node-cyan)' }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                  style={{ color: 'var(--color-node-cyan)' }}
                >
                  palette
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                  {t('landing.blueprint.design', {}, { defaultValue: 'Design' })}
                </span>
              </div>
            </div>
            {/* Marketing node */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', { px: 80 }),
                cm.offset('right', { px: 40 }),
                cm.zIndex(20),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.bgColor('surface'),
                  cm.shadow('md'),
                  cm.cornerRadius('lg'),
                  cm.w(32),
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{ ['--mol-accent' as string]: 'var(--color-node-green)' }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                  style={{ color: 'var(--color-node-green)' }}
                >
                  campaign
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                  {t('landing.blueprint.marketing', {}, { defaultValue: 'Marketing' })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="features"
        className={cm.cn(
          cm.bgColor('surface'),
          cm.borderWidth(undefined, 'y'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.sp('py', 16),
          cm.sp('px', 8),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.w('full'), cm.sp('mx', 'auto'), cm.stack(8))}>
          <div className={cm.stack(3)}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.featuresEyebrow', {}, { defaultValue: 'Built for thinkers' })}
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
                { defaultValue: 'Every interaction earns its place on the canvas' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
              )}
            >
              {t(
                'landing.featuresBody',
                {},
                {
                  defaultValue:
                    'Toolbars, panels, and shortcuts feel ambient — present when you need them, invisible when you don’t.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(8),
            )}
          >
            {features.map((f) => (
              <article
                key={f.icon}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(3),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    f.tile,
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {f.title}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {f.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 16),
          cm.maxW('6xl'),
          cm.w('full'),
          cm.sp('mx', 'auto'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center' }),
            cm.stack(4),
            cm.sp('p', 12),
            cm.textCenter,
            cm.cornerRadius({ rem: 2 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.shadow('xl'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -16),
              cm.offset('bottom', -16),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
            )}
            aria-hidden
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('left', -16),
              cm.offset('top', -16),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden
          />
          <h2
            className={cm.cn(
              cm.position('relative'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {t('landing.cta.title', {}, { defaultValue: 'Plant your first idea today.' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.position('relative'),
              cm.textColor('on-primary', 85),
              cm.maxW('xl'),
            )}
          >
            {t(
              'landing.cta.body',
              {},
              {
                defaultValue:
                  'Free forever for solo thinkers. Upgrade only when your team starts branching alongside you.',
              },
            )}
          </p>
          <Link
            to="/signup"
            data-mol-id="landing-cta-signup"
            className={cm.cn(
              cm.position('relative'),
              cm.alignSelf('center'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('on-primary'),
              cm.textColor('primary'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              cm.transition('transform'),
            )}
          >
            {t('landing.cta.button', {}, { defaultValue: 'Create your first map' })}
          </Link>
        </div>
      </section>

      <footer
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 8),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.maxW('6xl'),
            cm.sp('mx', 'auto'),
            cm.flexWrap('wrap'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'landing.footer.copyright',
              { appName: APP_NAME, year: new Date().getFullYear() },
              { defaultValue: '© {{year}} {{appName}}.' },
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
          </span>
          <div className={cm.cn(cm.flex({ gap: 'md' }), cm.flexWrap('wrap'))}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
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
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
