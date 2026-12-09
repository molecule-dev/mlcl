import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const FEATURES = [
  {
    icon: 'account_tree',
    titleKey: 'landing.features.editor.title',
    titleDefault: 'Hierarchical pages',
    bodyKey: 'landing.features.editor.body',
    bodyDefault:
      "Organize your thoughts with infinite nesting and flexible folders. Headings, lists, code, callouts — slash-commands when you want them; out of the way when you don't.",
  },
  {
    icon: 'link',
    titleKey: 'landing.features.graph.title',
    titleDefault: 'Bi-directional links',
    bodyKey: 'landing.features.graph.body',
    bodyDefault:
      'Connect ideas naturally. Type [[ to link a note — backlinks are created automatically as you write, and the graph shows how thinking connects.',
  },
  {
    icon: 'search',
    titleKey: 'landing.features.search.title',
    titleDefault: 'Full-text search',
    bodyKey: 'landing.features.search.body',
    bodyDefault:
      'Press ⌘K, type two letters. Sub-50ms results across every notebook, with highlights.',
  },
  {
    icon: 'sell',
    titleKey: 'landing.features.tags.title',
    titleDefault: 'Tags + nested notebooks',
    bodyKey: 'landing.features.tags.body',
    bodyDefault:
      'Group by topic, by project, by season. Tags compose with notebooks — never either / or.',
  },
]

const WORKSPACE_TREE = [
  { icon: 'description', label: 'Quarterly review', active: true },
  { icon: 'folder', label: 'Projects', active: false },
  { icon: 'folder', label: 'Reading list', active: false },
  { icon: 'event_note', label: 'Daily notes', active: false },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const microLabel = cm.cn(
    cm.textTransform('uppercase'),
    cm.textSize({ rem: 0.7 }),
    cm.letterSpacing('widest'),
    cm.fontWeight('bold'),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
      )}
    >
      {/* Top nav — fixed + blurred on md+; static on phones so the wrapping
          second row never overlays the hero (a 390px fixed header would). */}
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.columnGap(4),
          cm.rowGap(2),
          cm.w('full'),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.when({ from: 'md' }).position('fixed'),
          cm.when({ from: 'md' }).offset('top', 0),
          cm.when({ from: 'md' }).zIndex(50),
          cm.when({ from: 'md' }).bgColor('surface', 70),
          cm.when({ from: 'md' }).backdropBlur('xl'),
          cm.when({ from: 'md' }).shadowColor({ var: '--shadow-nav' }),
        )}
      >
        <Link to="/" className={cm.flex({ align: 'center', gap: 'sm' })}>
          <BrandWordmark as="span" size="lg" />
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.flexWrap('wrap'),
            cm.rowGap(1),
            cm.when({ from: 'md' }).gap(8),
            microLabel,
            cm.textColor('on-surface-variant'),
          )}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.minH({ px: 40 }),
              cm.alignItems('center'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.minH({ px: 40 }),
              cm.alignItems('center'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <Link
            to="/about"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.minH({ px: 40 }),
              cm.alignItems('center'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/home"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.minH({ px: 40 }),
                cm.alignItems('center'),
                cm.sp('px', 6),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.shadow('md'),
                microLabel,
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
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
                  cm.display('inline-flex'),
                  cm.minH({ px: 40 }),
                  cm.alignItems('center'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.minH({ px: 40 }),
                  cm.alignItems('center'),
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  microLabel,
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className={cm.cn(cm.flex1, cm.display('flex'), cm.flexDirection('col'))}>
        {/* Hero — centered serif statement (design: landing hero) */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pt', 12),
            cm.sp('pb', 20),
            cm.when({ from: 'md' }).sp('pt', 40),
            cm.when({ from: 'md' }).sp('pb', 20),
            cm.textAlign('center'),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.maxW('4xl'),
          )}
        >
          <p className={cm.cn(microLabel, cm.textColor('primary'), cm.sp('mb', 6))}>
            {t('landing.hero.eyebrow', {}, { defaultValue: 'For knowledge workers and students' })}
          </p>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.letterSpacing('tighter'),
              cm.fontWeight('semibold'),
              cm.textColor('on-background'),
              cm.sp('mb', 8),
              cm.lineHeight('tight'),
            )}
          >
            {t('landing.hero.headlineLeading', {}, { defaultValue: 'Where thoughts' })}
            <br />
            <span
              className={cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.bgClip('text'),
                cm.textColor('transparent'),
              )}
            >
              {t('landing.hero.headlineAccent', {}, { defaultValue: 'take shape.' })}
            </span>
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 0),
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
                  'Capture ideas instantly, connect them seamlessly, and build a structured knowledge base that grows with you.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'sm' }).flexDirection('row'),
              cm.justifyContent('center'),
              cm.alignItems('center'),
              cm.gap(4),
              cm.when({ from: 'sm' }).gap(6),
            )}
          >
            <Link
              to="/signup"
              data-mol-id="landing-hero-primary-cta"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.cornerRadius('lg'),
                cm.textColor('white'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                microLabel,
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.flex({ align: 'center', gap: 'xs', justify: 'center' }),
              )}
            >
              {t('landing.hero.primaryCta', {}, { defaultValue: 'Start your knowledge base' })}
              <span className={cm.cn('material-symbols-outlined')}>arrow_forward</span>
            </Link>
            <Link
              to="/login"
              data-mol-id="landing-hero-secondary-cta"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.cornerRadius('lg'),
                cm.textColor('on-surface-variant'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                microLabel,
                cm.bgColor('surface-container-high'),
                cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                cm.transition('colors'),
                cm.flex({ align: 'center', justify: 'center' }),
              )}
            >
              {t('landing.hero.secondaryCta', {}, { defaultValue: 'I already have an account' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.sp('mt', 8),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(4),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-2, 'horizontal'))}>
              <img
                src="https://i.pravatar.cc/64?img=15"
                alt=""
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.ring(2),
                  cm.ringColor('background'),
                  cm.objectFit('cover'),
                )}
              />
              <img
                src="https://i.pravatar.cc/64?img=22"
                alt=""
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.ring(2),
                  cm.ringColor('background'),
                  cm.objectFit('cover'),
                )}
              />
              <img
                src="https://i.pravatar.cc/64?img=33"
                alt=""
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.ring(2),
                  cm.ringColor('background'),
                  cm.objectFit('cover'),
                )}
              />
              <img
                src="https://i.pravatar.cc/64?img=44"
                alt=""
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.ring(2),
                  cm.ringColor('background'),
                  cm.objectFit('cover'),
                )}
              />
            </div>
            <span className={cm.cn(cm.fontWeight('semibold'))}>
              {t(
                'landing.hero.socialProof',
                { appName: APP_NAME },
                { defaultValue: '12,800+ writers, students, and PhDs think with {{appName}}' },
              )}
            </span>
          </div>

          {/* App-frame mockup — sidebar + editor artifact (design: hero mock) */}
          <div
            data-mol-id="landing-hero-mockup"
            className={cm.cn(
              cm.sp('mt', 20),
              cm.cornerRadius('xl'),
              cm.overflow('hidden'),
              cm.shadowColor({ var: '--shadow-frame' }),
              cm.bgColor('surface-container-lowest'),
              cm.maxW('5xl'),
              cm.sp('mx', 'auto'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.display('flex'),
              cm.textAlign('left'),
            )}
          >
            {/* Mock sidebar */}
            <div
              className={cm.cn(
                cm.w(64),
                cm.bgColor('surface-container-low'),
                cm.sp('p', 6),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('block'),
                cm.flexShrink(0),
              )}
            >
              {/* Micro labels carry the FULL variant token: the old /60 alpha
                  blended to #8a8c92 = 3.05:1 on container-low #f4f4f1 at
                  11.2px (axe serious). #444652 direct is 8.49:1. Same fix on
                  every microLabel below (the footer link flagged as its own
                  node because it inherited the diluted color). */}
              <div
                className={cm.cn(microLabel, cm.textColor('on-surface-variant'), cm.sp('mb', 4))}
              >
                {t('landing.mock.workspace', {}, { defaultValue: 'Workspace' })}
              </div>
              <ul
                className={cm.cn(
                  cm.spaceBetween(3, 'vertical'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {WORKSPACE_TREE.map((item) => (
                  <li
                    key={item.label}
                    className={
                      cm.flex({ align: 'center', gap: 'xs' }) +
                      (item.active
                        ? ' ' + cm.cn(cm.textColor('primary'), cm.fontWeight('medium'))
                        : '')
                    }
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
            {/* Mock editor */}
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.sp('p', 8),
                cm.when({ from: 'md' }).sp('p', 12),
                cm.bgColor('surface-container-lowest'),
                cm.minW(0),
              )}
            >
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.fontWeight('medium'),
                  cm.sp('mb', 6),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.mock.title', {}, { defaultValue: 'Quarterly review — Q3' })}
              </h2>
              <div
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('on-surface-variant'),
                  cm.spaceBetween(4, 'vertical'),
                )}
              >
                <p>
                  {t(
                    'landing.mock.p1',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'Reviewing progress on key initiatives — every page links back to the annual strategy, so context is never more than one click away.',
                    },
                  )}
                </p>
                <h3
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.textSize('xl'),
                    cm.fontWeight('medium'),
                    cm.sp('mt', 8),
                    cm.sp('mb', 2),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('landing.mock.highlights', {}, { defaultValue: 'Key Highlights' })}
                </h3>
                <ul
                  className={cm.cn(
                    cm.listStyle('disc'),
                    cm.sp('pl', 5),
                    cm.spaceBetween(2, 'vertical'),
                  )}
                >
                  {SAMPLE_BULLETS.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid — flat bordered cards, plain primary icons */}
        <section
          id="features"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 20),
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.maxW('7xl'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(8),
            )}
          >
            {FEATURES.map((feature) => (
              <div
                key={feature.titleKey}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col' }),
                  cm.stack(3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('3xl'))}
                >
                  {feature.icon}
                </span>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(feature.titleKey, {}, { defaultValue: feature.titleDefault })}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(feature.bodyKey, { appName: APP_NAME }, { defaultValue: feature.bodyDefault })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA — quiet band, serif statement (design: final CTA) */}
        <section
          className={
            cm.sp('px', 6) +
            ' ' +
            cm.cn(cm.sp('py', 24), cm.bgColor('surface-container-low'), cm.textAlign('center'))
          }
        >
          <h2
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('semibold'),
              cm.sp('mb', 8),
              cm.textColor('on-background'),
            )}
          >
            {t('landing.cta.heading', {}, { defaultValue: "Open today's page." })}
          </h2>
          <Link
            to="/signup"
            data-mol-id="landing-footer-cta"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.textColor('white'),
              microLabel,
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.shadow('md'),
            )}
          >
            {t('landing.cta.button', {}, { defaultValue: 'Create my workspace' })}
            <span className={cm.cn('material-symbols-outlined')}>arrow_forward</span>
          </Link>
        </section>
      </main>

      {/* Footer — four-column directory (design: footer) */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.bgColor('surface-container-low'),
          cm.sp('py', 16),
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 8),
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
            <div className={cm.sp('mb', 3)}>
              <BrandWordmark as="span" size="sm" footer />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 8),
              )}
            >
              {APP_TAGLINE}
            </p>
            <div className={cm.cn(microLabel, cm.textColor('on-surface-variant'))}>
              {t(
                'landing.footer.copyright',
                { year: new Date().getFullYear(), appName: APP_NAME },
                { defaultValue: '© {{year}} {{appName}}' },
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
            </div>
          </div>
          <div>
            <h4 className={cm.cn(microLabel, cm.textColor('on-surface-variant'), cm.sp('mb', 4))}>
              {t('landing.footer.product', {}, { defaultValue: 'Product' })}
            </h4>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
              <li>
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
              </li>
              <li>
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
              </li>
            </ul>
          </div>
          <div>
            <h4 className={cm.cn(microLabel, cm.textColor('on-surface-variant'), cm.sp('mb', 4))}>
              {t('landing.footer.resources', {}, { defaultValue: 'Resources' })}
            </h4>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
              <li>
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
              </li>
              <li>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className={cm.cn(microLabel, cm.textColor('on-surface-variant'), cm.sp('mb', 4))}>
              {t('landingFooter.account', {}, { defaultValue: 'Account' })}
            </h4>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
              <li>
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
              </li>
              <li>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.footer.createAccount', {}, { defaultValue: 'Create account' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}

const SAMPLE_BULLETS = [
  'Launched the new writing templates.',
  'Linked 40+ notes into the projects hub.',
  'Onboarded five new notebooks without friction.',
]

export default Landing
