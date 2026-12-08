import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const FEATURES = [
  {
    icon: 'radio_button_checked',
    titleKey: 'landing.features.editor.title',
    titleDefault: 'Distraction-free editor',
    bodyKey: 'landing.features.editor.body',
    bodyDefault:
      "Noto Serif body, 18px / 1.8 line-height, no toolbars in the way. Markdown when you want it; out of the way when you don't.",
  },
  {
    icon: 'track_changes',
    titleKey: 'landing.features.goals.title',
    titleDefault: 'Smart word goals',
    bodyKey: 'landing.features.goals.body',
    bodyDefault:
      "Set a daily goal. {{appName}} counts in the margin so you don't have to stop reading the line you're on. Watch the progress bar fill.",
  },
  {
    icon: 'center_focus_strong',
    titleKey: 'landing.features.focus.title',
    titleDefault: 'Focus mode',
    bodyKey: 'landing.features.focus.body',
    bodyDefault:
      'Press ⌘⇧F. Everything else disappears. A subtle vignette dims the edges of your screen, keeping your eyes anchored to the text.',
  },
  {
    icon: 'ios_share',
    titleKey: 'landing.features.library.title',
    titleDefault: 'Export anywhere',
    bodyKey: 'landing.features.library.body',
    bodyDefault:
      'Group manuscripts into collections, tag drafts by chapter, and export as Markdown / HTML / plain text. The library reads like a bookshelf, not a list.',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
      )}
    >
      {/* Top navigation */}
      <header
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.inset(0, 'x'),
          cm.zIndex(50),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.h(16),
            cm.sp('px', 4),
            cm.when({ from: 'sm' }).sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(8),
            )}
          >
            <BrandWordmark />
            <nav
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
                cm.alignItems('center'),
                cm.gap(6),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <a
                href="#features"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <Link
                to="/about"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
            </nav>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(4),
            )}
          >
            <ThemeToggle />
            {isAuthenticated ? (
              <Link
                to="/library"
                className={cm.cn(
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('default'),
                  cm.fontWeight('medium'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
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
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Log in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('default'),
                    cm.fontWeight('medium'),
                    cm.when({ on: 'hover' }).bgColor('primary-dark'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.nav.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main
        className={cm.cn(cm.flex1, cm.display('flex'), cm.flexDirection('col'), cm.sp('pt', 16))}
      >
        {/* Hero — centered headline over the editor page */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pt', 24),
            cm.sp('pb', 20),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.textAlign('center'),
          )}
        >
          <h1
            className={cm.cn(
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 6),
              cm.textColor('on-surface'),
            )}
          >
            {t('landing.hero.headlineLeading', {}, { defaultValue: 'Write' })}{' '}
            <span
              className={cm.cn(
                cm.fontFamily('serif'),
                cm.italic,
                cm.fontWeight('normal'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('landing.hero.headlineAccentWord', {}, { defaultValue: 'without' })}
            </span>{' '}
            {t('landing.hero.headlineTail', {}, { defaultValue: 'walls.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('xl'),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
              cm.sp('mb', 12),
            )}
          >
            {t(
              'landing.hero.subline',
              { appName: APP_NAME },
              {
                defaultValue:
                  'A quiet, literary space for focused thought. Leave the noise behind and find your flow.',
              },
            )}
          </p>

          {/* Editor page mockup — the design's signature */}
          <div
            className={cm.cn(
              cm.maxW({ px: 680 }),
              cm.sp('mx', 'auto'),
              cm.bgColor('surface'),
              cm.cornerRadius('xl'),
              cm.shadow({ x: 0, y: 8, blur: 30, color: { rgb: [0, 0, 0], alpha: 0.04 } }),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 12),
              cm.textAlign('left'),
              'vignette',
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.h({ px: 400 }),
            )}
            data-mol-id="landing-hero-editor"
          >
            <div className={cm.cn('editor-text', cm.textColor('on-surface'))}>
              <p className={cm.sp('mb', 6)}>
                {t(
                  'landing.mock.p1',
                  {},
                  {
                    defaultValue:
                      'The cursor blinked steadily, a quiet heartbeat on the blank canvas. Outside, the city hummed with its usual frantic energy, but in here, there was only the gentle cadence of thought translating into form.',
                  },
                )}
              </p>
              <p>
                {t(
                  'landing.mock.p2',
                  {},
                  {
                    defaultValue:
                      'She placed her hands on the keys, took a breath, and began to type. The words flowed not as a trickle, but as a sudden, clear stream, untethered by the distractions that usually plagued her mind.',
                  },
                )}
                <span
                  className={cm.cn(
                    cm.display('inline-block'),
                    cm.w({ px: 2 }),
                    cm.h({ px: 20 }),
                    cm.bgColor('primary'),
                    cm.verticalAlign('middle'),
                    cm.animation('pulse'),
                    cm.sp('ml', 1),
                  )}
                  aria-hidden="true"
                />
              </p>
            </div>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.offset('right', 0),
                cm.h(32),
                cm.gradientDirection('t'),
                cm.gradientFrom('surface'),
                cm.gradientTo('transparent'),
              )}
              aria-hidden="true"
            />
          </div>

          <div
            className={cm.cn(
              cm.flex({ justify: 'center', gap: 'md' }),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(4),
              cm.sp('mt', 10),
            )}
          >
            <Link
              to="/signup"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.cornerRadius('default'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
              )}
            >
              {t('landing.hero.primaryCta', {}, { defaultValue: 'Start a manuscript' })}
              <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.cornerRadius('default'),
                cm.textColor('on-surface'),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('landing.hero.secondaryCta', {}, { defaultValue: 'I already write here' })}
            </Link>
          </div>
        </section>

        {/* The page is the app */}
        <section className={cm.cn(cm.sp('py', 24), cm.bgColor('background-secondary'))}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.when({ from: 'md' }).sp('px', 12),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.gap(16),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.when({ from: 'md' }).w('1/3')}>
              <h2 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
                {t('landing.canvas.heading', {}, { defaultValue: 'The page is the app.' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 6),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.canvas.body',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'No chrome, no ribbons, no pop-ups. Just you and the words. {{appName}} fades into the background so your ideas can take center stage.',
                  },
                )}
              </p>
            </div>
            <div className={cm.cn(cm.when({ from: 'md' }).w('2/3'), cm.w('full'))}>
              <div
                className={cm.cn(
                  cm.bgColor('surface'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.overflow('hidden'),
                  cm.shadow('sm'),
                )}
              >
                <div className={cm.cn(cm.h(64), cm.sp('p', 8), cm.overflow('hidden'), 'vignette')}>
                  <div className={cm.cn('editor-text', cm.textColor('on-surface'))}>
                    <p className={cm.sp('mb', 4)}>
                      {t(
                        'landing.mock.p3',
                        {},
                        {
                          defaultValue:
                            'It was a curious sensation, this sudden clarity. For weeks she had struggled to assemble the fragments of the narrative, moving pieces around like a puzzle that refused to resolve.',
                        },
                      )}
                    </p>
                    <p>
                      {t(
                        'landing.mock.p4',
                        {},
                        {
                          defaultValue:
                            'Now, however, the structure seemed evident. It was as if she had stepped back far enough to finally see the whole picture, the distinct shapes emerging from the chaotic scribbles of her earlier drafts.',
                        },
                      )}
                    </p>
                  </div>
                </div>
                {/* Word-count bottom bar */}
                <div
                  className={cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.sp('p', 3),
                    cm.display('flex'),
                    cm.justifyContent('between'),
                    cm.alignItems('center'),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <div className={cm.cn(cm.flex({ gap: 'md' }), cm.display('flex'), cm.gap(4))}>
                    <span>{t('landing.canvas.words', {}, { defaultValue: '1,240 words' })}</span>
                    <span>{t('landing.canvas.readTime', {}, { defaultValue: '5 min read' })}</span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.w(32),
                      cm.h(1),
                      cm.bgColor('surface-container-highest'),
                      cm.cornerRadius('full'),
                      cm.overflow('hidden'),
                    )}
                    role="progressbar"
                    aria-valuenow={67}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={t(
                      'landing.canvas.goalProgress',
                      {},
                      { defaultValue: 'Daily goal progress' },
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.bgColor('primary'),
                        cm.w({ percent: 67 }),
                        cm.cornerRadius('full'),
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section
          id="features"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 24),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {FEATURES.map((feature) => (
              <div
                key={feature.titleKey}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.bgColor('primary', 10),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('mb', 6),
                    cm.textColor('primary'),
                  )}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {feature.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 2))}>
                  {t(feature.titleKey, {}, { defaultValue: feature.titleDefault })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(feature.bodyKey, { appName: APP_NAME }, { defaultValue: feature.bodyDefault })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 20),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.maxW('5xl'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.textAlign('center'),
              cm.bgColor('background-secondary'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                  cm.sp('mb', 4),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.cta.heading', {}, { defaultValue: 'Open the page.' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.textSize('lg'),
                  cm.maxW('xl'),
                  cm.sp('mx', 'auto'),
                  cm.sp('mb', 8),
                )}
              >
                {t(
                  'landing.cta.body',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Free for personal use. Pro for serious drafts. Bring your existing markdown or start fresh — {{appName}} meets you wherever the manuscript lives.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 7),
                  cm.sp('py', 3),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.textSize('base'),
                  cm.fontWeight('medium'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.cta.button', {}, { defaultValue: 'Start a manuscript' })}
                <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.sp('py', 12),
          cm.when({ from: 'md' }).sp('py', 20),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(8),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.textSize('sm'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
              cm.columnSpan(2),
              cm.when({ from: 'md' }).columnSpan(1),
            )}
          >
            <BrandWordmark as="span" footer size="sm" />
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mt', 4))}>
              {t(
                'landing.footer.tagline',
                { year: new Date().getFullYear(), appName: APP_NAME },
                { defaultValue: '© {{year}} {{appName}}. A space for focused thought.' },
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
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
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
            <a
              href="#features"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
          </div>
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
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
          </div>
          <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(3))}>
            <span>{APP_TAGLINE}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
