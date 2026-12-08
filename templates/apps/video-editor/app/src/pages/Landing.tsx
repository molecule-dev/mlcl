import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { type ProjectSummary, ProjectThumbCard } from '../components/ProjectThumbCard.js'
import { PublicNav } from '../components/PublicNav.js'
import { TimelinePreview } from '../components/TimelinePreview.js'

interface FeatureBlock {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
}

const FEATURES: FeatureBlock[] = [
  {
    icon: 'auto_awesome_motion',
    titleKey: 'landing.feature1Title',
    defaultTitle: 'Frame-accurate timeline',
    defaultBody:
      'Drag-and-drop clips, magnetic ripple edits, and a 60fps playhead that scrubs in lockstep with the preview canvas.',
    bodyKey: 'landing.feature1Body',
  },
  {
    icon: 'tune',
    titleKey: 'landing.feature2Title',
    defaultTitle: 'Cinematic transitions',
    defaultBody:
      'Hand-tuned dissolves, swipes, and morphs. Apply a transition by dropping it between any two clips — preview the result before you commit.',
    bodyKey: 'landing.feature2Body',
  },
  {
    icon: 'cloud_download',
    titleKey: 'landing.feature3Title',
    defaultTitle: 'Render in the cloud',
    defaultBody:
      'Queue renders at any resolution while you keep editing. Stream the final cut, share a private link, or download the file.',
    bodyKey: 'landing.feature3Body',
  },
]

const SAMPLE_PROJECTS: ProjectSummary[] = [
  {
    id: 'sample-launch',
    name: 'Skyline · Launch Reel',
    client: 'Heliom Studio',
    duration: '00:02:18',
    lastEdited: '4h ago',
    status: 'ready',
    swatch: 'linear-gradient(135deg, var(--video-cta-from) 0%, var(--video-cta-to) 100%)',
    icon: 'rocket_launch',
    aspect: '16:9',
  },
  {
    id: 'sample-vertical',
    name: 'Vertical · Product Drop',
    client: 'Heliom Studio',
    duration: '00:00:45',
    lastEdited: '1d ago',
    status: 'rendering',
    swatch: 'linear-gradient(135deg, var(--video-cta-to) 0%, var(--mol-color-warning) 100%)',
    icon: 'smartphone',
    aspect: '9:16',
  },
  {
    id: 'sample-loop',
    name: 'Square · Logo Loop',
    client: 'Personal',
    duration: '00:00:12',
    lastEdited: '3d ago',
    status: 'shared',
    swatch: 'linear-gradient(135deg, var(--mol-color-info) 0%, var(--video-cta-from) 100%)',
    icon: 'crop_square',
    aspect: '1:1',
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      /* The Stitch design is dark-only — pin the marketing surface to the dark
         NLE palette regardless of the app-wide mode toggle. */
      data-mol-mode="dark"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--video-input-bg' }),
        cm.textColor({ var: '--video-text-primary' }),
        cm.fontFamily('body'),
      )}
    >
      <PublicNav />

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
                cm.bgColor({ var: '--video-cta-from' }, 20),
                cm.blur({ px: 140 }),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 40),
                cm.offset('left', -40),
                cm.w({ px: 500 }),
                cm.h({ px: 500 }),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--video-link-hover' }, 15),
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
                cm.textColor({ var: '--video-link' }),
              )}
            >
              {t('landing.eyebrow', {}, { defaultValue: '// browser-native cinema' })}
            </p>
            <h1
              className={cm.cn(
                cm.textCenter,
                cm.fontWeight('black'),
                cm.letterSpacing('tighter'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.when({ from: 'lg' }).textSize('8xl'),
                cm.lineHeight({ ratio: 0.95 }),
                cm.maxW({ px: 900 }),
                cm.sp('pb', 2),
                cm.bgClip('text'),
                cm.textColor('transparent'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--video-cta-from' }),
                cm.gradientVia({ var: '--video-link' }),
                cm.gradientTo({ var: '--video-cta-to' }),
              )}
            >
              <span>{t('landing.headline.start', {}, { defaultValue: 'Cut. Create.' })}</span>{' '}
              <span>
                {t('landing.headline.brand', { brand: APP_NAME }, { defaultValue: 'Captivate.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 6),
                cm.textCenter,
                cm.textColor({ var: '--video-text-muted-alt' }),
                cm.maxW({ px: 640 }),
              )}
            >
              {t(
                'landing.subhead',
                {},
                {
                  defaultValue:
                    'A pro-grade, multi-track video editor that runs entirely in your browser. No installs, no transcodes, no waiting.',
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
                  cm.gradientFrom({ var: '--video-cta-from' }),
                  cm.gradientTo({ var: '--video-cta-to' }),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                <span>{t('landing.ctaPrimary', {}, { defaultValue: 'Open the studio' })}</span>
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
                  cm.borderColor({ var: '--video-border-subtle' }),
                  cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 40),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 6),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-text-dim' }),
              )}
            >
              {APP_TAGLINE}
            </p>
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
          <TimelinePreview
            caption={t(
              'landing.timelineCaption',
              {},
              {
                defaultValue:
                  'Four tracks · color-coded clips · frame-accurate playhead — your timeline at a glance.',
              },
            )}
          />
        </section>

        <section
          className={cm.cn(
            cm.sp('py', 16),
            cm.sp('px', 6),
            cm.bgColor({ var: '--video-panel-bg' }),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor({ var: '--video-border-subtle' }),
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
                  cm.textColor({ var: '--video-link' }),
                )}
              >
                {t('landing.featuresEyebrow', {}, { defaultValue: '// the toolkit' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--video-text-primary' }),
                )}
              >
                {t(
                  'landing.featuresTitle',
                  {},
                  { defaultValue: 'Everything you need on one timeline' },
                )}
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
              {FEATURES.map((f) => (
                <article
                  key={f.titleKey}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--video-border-subtle' }),
                    cm.bgColor({ var: '--video-input-bg' }),
                    cm
                      .when({ on: 'hover' })
                      .borderColor({ var: '--video-cta-from' }, undefined, 40),
                    cm.transition('colors'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 4),
                      cm.cornerRadius('lg'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom({ var: '--video-cta-from' }, 25),
                      cm.gradientTo({ var: '--video-cta-to' }, 25),
                      cm.textColor({ var: '--video-link' }),
                    )}
                  >
                    <span className="material-symbols-outlined">{f.icon}</span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.sp('mb', 2),
                      cm.textColor({ var: '--video-text-primary' }),
                    )}
                  >
                    {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor({ var: '--video-text-muted-alt' }),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(f.bodyKey, {}, { defaultValue: f.defaultBody })}
                  </p>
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
                    cm.textColor({ var: '--video-link' }),
                  )}
                >
                  {t('landing.gallerySection', {}, { defaultValue: '// from the showcase' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor({ var: '--video-text-primary' }),
                  )}
                >
                  {t('landing.galleryTitle', {}, { defaultValue: 'Cuts our editors love' })}
                </h2>
              </div>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-link' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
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
                <ProjectThumbCard key={p.id} project={p} to="/signup" />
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
          cm.borderColor({ var: '--video-border-subtle' }),
          cm.bgColor({ var: '--video-input-bg' }),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 4 }),
            cm.maxW({ px: 1100 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <BrandWordmark size="sm" as="span" footer />
          <div
            className={cm.cn(
              cm.flex({ gap: 6 }),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--video-text-muted-alt' }),
            )}
          >
            <Link
              to="/login"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
                cm.transition('colors'),
              )}
            >
              {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
            </Link>
          </div>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textColor({ var: '--video-text-dim' }),
            )}
          >
            {t(
              'landing.footer.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} Studio. Cinematic cuts in the browser.' },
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

export default Landing
