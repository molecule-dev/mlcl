import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { KeyframeTimelineMini } from '../components/KeyframeTimelineMini.js'
import { ProjectCard } from '../components/ProjectCard.js'
import { VivaceWordmark } from '../components/VivaceWordmark.js'
import { loadContent } from '../config.js'

interface FeatureBlock {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
}

const FEATURES: FeatureBlock[] = [
  {
    icon: 'animation',
    titleKey: 'landing.feature1Title',
    defaultTitle: 'Keyframe with intent',
    defaultBody:
      'Diamond keyframes, drag-friendly hit targets, and a frame-accurate playhead. Author every micro-interaction without leaving the timeline.',
    bodyKey: 'landing.feature1Body',
  },
  {
    icon: 'tune',
    titleKey: 'landing.feature2Title',
    defaultTitle: 'Curate the easing',
    defaultBody:
      'Hand-tuned bezier presets, a live curve editor, and spring physics tied to scroll. Pick the right feel for the right beat.',
    bodyKey: 'landing.feature2Body',
  },
  {
    icon: 'hub',
    titleKey: 'landing.feature3Title',
    defaultTitle: 'Wire the states',
    defaultBody:
      'Compose Idle / Hover / Pressed / Custom states into a node graph. Triggers and transitions render exactly as your users will see them.',
    bodyKey: 'landing.feature3Body',
  },
]

const SAMPLE_PROJECTS = [
  {
    id: 'sample-neon',
    name: 'Neon Fluid Intro',
    duration: '00:15:24',
    lastEdited: 'feature loop',
    status: 'ready' as const,
    swatch: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
    icon: 'auto_awesome',
  },
  {
    id: 'sample-synth',
    name: 'Synthwave Loop',
    duration: '01:04:12',
    lastEdited: 'audio-reactive',
    status: 'rendering' as const,
    swatch: 'linear-gradient(135deg, #ec4899 0%, #f59e0b 100%)',
    icon: 'graphic_eq',
  },
  {
    id: 'sample-onboard',
    name: 'Onboarding Loop',
    duration: '00:08:00',
    lastEdited: 'state machine',
    status: 'shared' as const,
    swatch: 'linear-gradient(135deg, #06b6d4 0%, #8b5cf6 100%)',
    icon: 'rocket_launch',
  },
]

/* Stitch logo band — grayscale placeholder customers under the hero. */
const SOCIAL_PROOF_BRANDS = ['Acme Corp', 'Globex', 'Soylent', 'Initech', 'Umbrella'] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--anim-background' }),
        cm.textColor({ var: '--anim-text' }),
        cm.fontFamily('body'),
      )}
    >
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.h(16),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor({ var: '--anim-border' }),
          cm.backdropBlur('md'),
          cm.bgColor({ var: '--anim-surface' }, 80),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
        )}
      >
        <VivaceWordmark size="md" to="/" />
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="landing-nav-dashboard"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--anim-primary' }),
                cm.gradientTo({ var: '--anim-secondary' }),
                cm.textColor('white'),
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
                data-mol-id="landing-nav-login"
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--anim-text-secondary' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--anim-primary' }),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-nav-signup"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--anim-primary' }),
                  cm.gradientTo({ var: '--anim-secondary' }),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('landing.cta', {}, { defaultValue: 'Start animating' })}
              </Link>
            </>
          )}
        </div>
      </nav>

      <main>
        <section
          className={cm.cn(
            cm.sp('py', 20),
            cm.sp('px', 6),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            aria-hidden
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', -40),
                cm.offset('right', '1/4'),
                cm.w({ px: 600 }),
                cm.h({ px: 600 }),
                cm.cornerRadius('full'),
                cm.blur({ px: 140 }),
              )}
              style={{ background: 'color-mix(in srgb, var(--anim-primary) 20%, transparent)' }}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 40),
                cm.offset('left', -40),
                cm.w({ px: 500 }),
                cm.h({ px: 500 }),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--anim-secondary' }, 15),
                cm.blur({ px: 140 }),
              )}
            />
          </div>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center' }),
              cm.maxW({ px: 1100 }),
              cm.sp('mx', 'auto'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 5),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--anim-eyebrow' }),
              )}
            >
              {t('landing.eyebrow', {}, { defaultValue: '// motion design workbench' })}
            </p>
            <h1
              className={cm.cn(
                cm.textCenter,
                cm.fontFamily('headline'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.lineHeight({ ratio: 0.95 }),
                cm.maxW({ px: 820 }),
              )}
            >
              <span className={cm.cn(cm.textColor({ var: '--anim-text' }))}>
                {t('landing.headline.start', {}, { defaultValue: 'Motion' })}
              </span>{' '}
              <span
                className={cm.cn(
                  cm.bgClip('text'),
                  cm.textColor('transparent'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--anim-primary' }),
                  cm.gradientVia({ var: '--anim-primary' }),
                  cm.gradientTo({ var: '--anim-secondary' }),
                )}
              >
                {t(
                  'landing.headline.brand',
                  { brand: APP_NAME },
                  { defaultValue: 'brought to life' },
                )}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 6),
                cm.textCenter,
                cm.textColor({ var: '--anim-text-secondary' }),
                cm.maxW({ px: 640 }),
              )}
            >
              {t(
                'landing.subhead',
                {},
                {
                  defaultValue:
                    'Compose keyframes, wire state machines, and ship motion to the web — without leaving the browser.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.sp('mt', 8))}>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--anim-primary' }),
                  cm.gradientTo({ var: '--anim-secondary' }),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                <span>{t('landing.ctaPrimary', {}, { defaultValue: 'Start a project' })}</span>
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--anim-border' }),
                  cm.when({ on: 'hover' }).borderColor({ var: '--anim-primary' }, undefined, 40),
                  cm.textColor({ var: '--anim-text' }),
                  cm.transition('colors'),
                )}
              >
                {t(
                  'landing.ctaSecondary',
                  { appName: APP_NAME },
                  { defaultValue: 'Open {{appName}}' },
                )}
              </Link>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 6),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--anim-eyebrow' }),
              )}
            >
              {APP_TAGLINE}
            </p>
            {/* Logo band — Stitch's grayscale social-proof strip */}
            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', justify: 'center', gap: 8 }),
                cm.sp('mt', 16),
                cm.opacity(50),
                cm.grayscale(),
              )}
              aria-hidden="true"
            >
              {SOCIAL_PROOF_BRANDS.map((brand) => (
                <span
                  key={brand}
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.fontFamily('headline'),
                  )}
                >
                  {brand}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pb', 20),
            cm.maxW({ px: 1100 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <KeyframeTimelineMini
            caption={t(
              'landing.timelineCaption',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Three tracks · 10 keyframes · 1 playhead — the heart of every {{appName}} project.',
              },
            )}
          />
        </section>

        <section
          className={cm.cn(
            cm.sp('py', 16),
            cm.sp('px', 6),
            cm.bgColor({ var: '--anim-surface' }),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor({ var: '--anim-border' }),
          )}
        >
          <div className={cm.cn(cm.maxW({ px: 1100 }), cm.sp('mx', 'auto'))}>
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 3),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--anim-primary' }),
                )}
              >
                {t('landing.featuresEyebrow', {}, { defaultValue: '// what makes it sing' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('landing.featuresTitle', {}, { defaultValue: 'Live in your browser' })}
              </h2>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(4),
              )}
            >
              {FEATURES.map((f, i) => (
                <article
                  key={f.titleKey}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.flex({ direction: 'col' }),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--anim-border' }),
                    cm.bgColor({ var: '--anim-surface' }),
                    cm.when({ on: 'hover' }).borderColor({ var: '--anim-primary' }, undefined, 50),
                    cm.transition('colors'),
                    'group',
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 4),
                      cm.cornerRadius('lg'),
                      cm.bgColor({ var: '--anim-primary' }, 20),
                      cm.textColor({ var: '--anim-primary' }),
                    )}
                  >
                    <span className="material-symbols-outlined">{f.icon}</span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xl'),
                      cm.sp('mb', 2),
                      cm.fontFamily('headline'),
                      cm.textColor({ var: '--anim-text' }),
                      cm.when({ group: 'hover' }).textColor({ var: '--anim-primary' }),
                      cm.transition('colors'),
                    )}
                  >
                    {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor({ var: '--anim-text-secondary' }),
                      cm.lineHeight('relaxed'),
                      cm.sp('mb', 4),
                    )}
                  >
                    {t(f.bodyKey, {}, { defaultValue: f.defaultBody })}
                  </p>
                  {/* Demo strip — Stitch gives each card a small preview box */}
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(24),
                      cm.sp('mt', 'auto'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--anim-surface' }),
                      cm.bgColor({ var: '--anim-sidebar-bg' }),
                      cm.overflow('hidden'),
                      cm.position('relative'),
                    )}
                    aria-hidden="true"
                  >
                    {i === 0 && (
                      <div
                        className={cm.cn(
                          cm.w(16),
                          cm.h(8),
                          cm.cornerRadius('lg'),
                          cm.borderWidth(),
                          cm.borderColor({ var: '--anim-primary' }),
                          cm.bgColor({ var: '--anim-primary' }, 20),
                          cm.when({ group: 'hover' }).scale(110),
                          cm.when({ group: 'hover' }).bgColor({ var: '--anim-primary' }, 40),
                          cm.transition('all'),
                          cm.duration(300),
                        )}
                      />
                    )}
                    {i === 1 && (
                      <>
                        <div
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('bottom', 0),
                            cm.offset('left', 0),
                            cm.w('full'),
                            cm.h(2),
                            cm.bgColor({ var: '--anim-surface' }),
                          )}
                        />
                        <div
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('bottom', 0),
                            cm.offset('left', 0),
                            cm.w('1/3'),
                            cm.h(2),
                            cm.bgColor({ var: '--anim-secondary' }),
                            cm.when({ group: 'hover' }).w('full'),
                            cm.transition('all'),
                            cm.duration(1000),
                            cm.ease('in-out'),
                          )}
                        />
                        <span
                          className={cm.cn(
                            cm.w(8),
                            cm.h(8),
                            cm.cornerRadius('full'),
                            cm.borderWidth(),
                            cm.borderColor({ var: '--anim-secondary' }),
                            cm.bgColor({ var: '--anim-secondary' }, 20),
                            cm.when({ group: 'hover' }).translateX(12),
                            cm.transition('transform'),
                            cm.duration(1000),
                          )}
                        />
                      </>
                    )}
                    {i === 2 && (
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w(10),
                          cm.h(10),
                          cm.cornerRadius('full'),
                          cm.borderWidth(),
                          cm.borderColor({ var: '--anim-text-secondary' }),
                          cm.when({ group: 'hover' }).borderColor({ var: '--anim-primary' }),
                          cm.when({ group: 'hover' }).textColor({ var: '--anim-primary' }),
                          cm.transition('colors'),
                        )}
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                          favorite
                        </span>
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.sp('py', 16), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW({ px: 1100 }), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'end', justify: 'between', gap: 4 }),
                cm.sp('mb', 8),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mb', 2),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--anim-primary' }),
                  )}
                >
                  {t('landing.gallerySection', {}, { defaultValue: '// from the showcase' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.fontFamily('headline'),
                    cm.letterSpacing('tight'),
                    cm.textColor({ var: '--anim-text' }),
                  )}
                >
                  {t('landing.galleryTitle', {}, { defaultValue: 'A few loops we love' })}
                </h2>
              </div>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--anim-primary' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--anim-secondary' }),
                  cm.transition('colors'),
                )}
              >
                {t('landing.viewAll', {}, { defaultValue: 'See more →' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(4),
              )}
            >
              {SAMPLE_PROJECTS.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 10),
          cm.sp('px', 6),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor({ var: '--anim-surface' }),
          cm.bgColor({ var: '--anim-timeline-bg' }),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 4 }),
            cm.maxW({ px: 1100 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <VivaceWordmark size="sm" />
          <div
            className={cm.cn(
              cm.flex({ gap: 6 }),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--anim-text-secondary' }),
            )}
          >
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--anim-primary' }),
                cm.transition('colors'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
            <Link
              to="/pricing"
              data-mol-id="landing-footer-pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--anim-primary' }),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textColor({ var: '--anim-text-muted' }),
            )}
          >
            {t(
              'landing.footer.copyright',
              { appName: APP_NAME },
              { defaultValue: '© {{appName}} Motion. Precise. Playful.' },
            )}
          </p>
        </div>
      </footer>
    </div>
  )
}

export default Landing
