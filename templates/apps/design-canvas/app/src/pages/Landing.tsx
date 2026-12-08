import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { CollaboratorStack } from '../components/CollaboratorStack.js'
import { ProjectHeroCard } from '../components/ProjectHeroCard.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const FEATURES = [
  {
    icon: 'pinch',
    titleKey: 'landing.features.canvas.title',
    titleDefault: 'Infinite vector canvas',
    bodyKey: 'landing.features.canvas.body',
    bodyDefault:
      'Pan, zoom, and pour pixels across an unbounded surface. Frames, components, and prototypes never need a margin.',
  },
  {
    icon: 'group',
    titleKey: 'landing.features.cursors.title',
    titleDefault: 'Live multiplayer cursors',
    bodyKey: 'landing.features.cursors.body',
    bodyDefault:
      'Watch your team think in real time. Five cursor colors keep every collaborator visible at a glance.',
  },
  {
    icon: 'palette',
    titleKey: 'landing.features.library.title',
    titleDefault: 'Shared design system',
    bodyKey: 'landing.features.library.body',
    bodyDefault:
      'Color tokens, components, and text styles sync across every file in your workspace — change once, ripple everywhere.',
  },
  {
    icon: 'history',
    titleKey: 'landing.features.history.title',
    titleDefault: 'Version history & branching',
    bodyKey: 'landing.features.history.body',
    bodyDefault:
      'Snapshots every minute. Branch a draft for a stakeholder review and merge when it’s approved.',
  },
]

const SOCIAL_PROOF = [
  { name: 'Northwind Studio', initials: 'NS', color: 'var(--color-collaborator-1)' },
  { name: 'Brightline', initials: 'BL', color: 'var(--color-collaborator-2)' },
  { name: 'Atlas Lab', initials: 'AL', color: 'var(--color-collaborator-3)' },
  { name: 'Maven Co.', initials: 'MC', color: 'var(--color-collaborator-4)' },
  { name: 'Cohere', initials: 'CO', color: 'var(--color-collaborator-5)' },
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
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.flexWrap('wrap'),
          cm.columnGap(4),
          cm.rowGap(2),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.minW(0),
            cm.whiteSpace('nowrap'),
            cm.flexShrink(0),
          )}
        >
          <BrandWordmark as="span" size="lg" />
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.flexWrap('wrap'),
            cm.minW(0),
            cm.rowGap(2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
          )}
        >
          <Link
            to="/templates"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline'),
            )}
          >
            {t('nav.templates', {}, { defaultValue: 'Templates' })}
          </Link>
          <Link
            to="/library"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline'),
            )}
          >
            {t('nav.library', {}, { defaultValue: 'Library' })}
          </Link>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.whiteSpace('nowrap'),
                cm.flexShrink(0),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.cornerRadius('xl'),
                cm.shadow('md'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.transition('transform'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('white'),
                  cm.cornerRadius('xl'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                )}
              >
                {t('landing.nav.startDesigning', {}, { defaultValue: 'Start Designing' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <section
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 16),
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
            cm.offset('top', -40),
            cm.offset('right', -32),
            cm.bgColor('primary', 20),
            cm.blur('3xl'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.w(80),
            cm.h(80),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('left', -20),
            cm.bgColor('secondary', 20),
            cm.blur('3xl'),
          )}
        ></div>

        <div
          className={cm.cn(
            cm.maxW('full'),
            cm.sp('px', 8),
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(12),
            cm.when({ from: 'lg' }).gap(16),
            cm.alignItems('center'),
            cm.sp('mx', 'auto'),
          )}
        >
          {/* Left — copy (design: badge, gradient headline, CTAs) */}
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'start' }),
              cm.stack(6),
              cm.when({ from: 'lg' }).columnSpan(5),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.roundedFull,
                cm.bgColor('surface-container-high'),
                cm.w('fit'),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary'),
                )}
                aria-hidden="true"
              />
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('landing.hero.badge', {}, { defaultValue: 'v2.0 Beta Live' })}
              </span>
            </span>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.hero.titleA', {}, { defaultValue: 'Shape every pixel with ' })}
              <span
                className={cm.cn(
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.bgClip('text'),
                  cm.textColor('transparent'),
                )}
              >
                {t('landing.hero.titleB', {}, { defaultValue: 'intent.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.maxW('xl'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.hero.body',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} is the multiplayer design canvas for product teams who need to ship — vector editing, real-time presence, a shared design system, and developer-ready handoff in one workspace.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'stretch', gap: 4 }),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.when({ from: 'sm' }).alignItems('center'),
                cm.when({ from: 'sm' }).spaceBetween(0, 'vertical'),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                  cm.gradientDirection('b'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-dark'),
                  cm.textColor('white'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 25),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.transition('transform'),
                )}
              >
                {t('landing.hero.primaryCta', {}, { defaultValue: 'Open the canvas' })}
              </Link>
              <Link
                to="/templates"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.textCenter,
                  cm.bgColor('transparent'),
                  cm.textColor('primary'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).bgColor('primary', 5),
                  cm.transition('colors'),
                )}
              >
                {t('landing.hero.secondaryCta', {}, { defaultValue: 'View showcase' })}
              </Link>
            </div>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 2))}>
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
                  { count: '9,200+' },
                  { defaultValue: 'Trusted by {{count}} design teams worldwide' },
                )}
              </span>
            </div>
          </div>

          {/* Right — live canvas visual (design: abstract canvas w/ grid + cursors) */}
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
            <ProjectHeroCard
              project={{
                id: 'demo-1',
                title: t(
                  'landing.demoProject.title',
                  {},
                  { defaultValue: 'Northwind · Brand Refresh' },
                )!,
                activeCollaborators: 5,
                updatedLabel: t(
                  'landing.demoProject.updated',
                  {},
                  { defaultValue: 'Updated 4 min ago' },
                )!,
                projectCode: 'ATELIER · LIVE',
                activeTool: t('landing.demoProject.activeTool', {}, { defaultValue: 'Pen tool' })!,
              }}
            />
          </div>
        </div>
      </section>

      {/* Why teams switch — three-up bullet band (content preserved from the
          former hero side card, reflowed to match the design's section flow) */}
      <section
        className={cm.cn(cm.sp('px', 8), cm.sp('pb', 16), cm.position('relative'), cm.zIndex(10))}
      >
        <div
          className={cm.cn(
            cm.maxW('screen-xl'),
            cm.sp('mx', 'auto'),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius({ rem: 2 }),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.sp('p', 8),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }), cm.sp('mb', 6))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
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
                { defaultValue: 'Built for designers who care about every pixel.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 6 }),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.alignItems('start'),
              cm.sp('mb', 8),
            )}
          >
            {[
              ['bolt', 'Sub-60ms cursor sync, anywhere in the world.'],
              ['draw', 'Vector editing with bezier-precise pen and snap guides.'],
              ['code', 'Developer handoff with auto-generated CSS, React, and tokens.'],
            ].map(([icon, copy]) => (
              <div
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
                    cm.bgColor('primary-fixed', 40),
                    cm.textColor('on-primary-container'),
                    cm.flexShrink(0),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>{icon}</span>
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
              </div>
            ))}
          </div>
          <Link
            to="/signup"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.bgColor('on-surface'),
              cm.textColor('surface'),
              cm.cornerRadius('xl'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            {t('landing.cta.signupButton', {}, { defaultValue: 'Create your free workspace' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>arrow_outward</span>
          </Link>
        </div>
      </section>

      <section
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.bgColor('surface-container-low'))}
      >
        <div className={cm.cn(cm.maxW('screen-xl'), cm.stack(12), cm.sp('mx', 'auto'))}>
          <div className={cm.cn(cm.textCenter, cm.stack(3), cm.maxW('lg'), cm.sp('mx', 'auto'))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.featuresEyebrow',
                { appName: APP_NAME },
                { defaultValue: 'Inside {{appName}}' },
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
                { defaultValue: 'Fast tools. Beautiful canvases. Zero friction.' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.gap(6),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.when({ from: 'lg' }).gap(8),
            )}
          >
            {FEATURES.map((f, idx) => (
              <article
                key={f.titleKey}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(11),
                    cm.h(11),
                    cm.roundedFull,
                    cm.bgColor('primary-fixed', 50),
                    cm.textColor('primary'),
                  )}
                  style={{
                    borderTop:
                      idx % 2 === 0
                        ? '4px solid var(--color-primary)'
                        : '4px solid var(--color-secondary)',
                  }}
                >
                  <span
                    className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {f.icon}
                  </span>
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(f.titleKey, {}, { defaultValue: f.titleDefault })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(f.bodyKey, {}, { defaultValue: f.bodyDefault })}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('px', 12),
          cm.sp('py', 16),
          cm.flexWrap('wrap'),
          cm.cornerRadius({ px: 32 }, 'top'),
          cm.bgColor('surface-container-low'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <BrandWordmark as="span" size="sm" footer />
        </Link>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'landing.footer.copyright',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}}. Built for the Precision Playground.' },
          )}
        </span>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.flexWrap('wrap'),
            cm.columnGap(4),
            cm.rowGap(2),
          )}
        >
          <Link
            to="/templates"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textDecoration('underline'),
              cm.underlineOffset(4),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.templates', {}, { defaultValue: 'Templates' })}
          </Link>
          <Link
            to="/library"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textDecoration('underline'),
              cm.underlineOffset(4),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.library', {}, { defaultValue: 'Library' })}
          </Link>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textDecoration('underline'),
              cm.underlineOffset(4),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <Link
            to="/about"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textDecoration('underline'),
              cm.underlineOffset(4),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
          <Link
            to="/login"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textDecoration('underline'),
              cm.underlineOffset(4),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </div>
      </footer>
    </div>
  )
}

export default Landing
