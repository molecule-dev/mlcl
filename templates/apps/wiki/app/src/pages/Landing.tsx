import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { KnowledgeHeroCard } from '../components/KnowledgeHeroCard.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const FEATURES = [
  {
    icon: 'edit_note',
    titleKey: 'editor',
    defaultTitle: 'Markdown editor',
    defaultBody:
      'Live-split preview, slash commands, AI summary on demand. Your favourite editor, calmer.',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed'),
        getClassMap().textColor('on-primary-fixed'),
      )
    },
  },
  {
    icon: 'history',
    titleKey: 'history',
    defaultTitle: 'Inline diff history',
    defaultBody:
      'Every save is a version. Restore any draft from a side-by-side timeline that never loses a paragraph.',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-fixed'),
        getClassMap().textColor('on-tertiary-fixed'),
      )
    },
  },
  {
    icon: 'account_tree',
    titleKey: 'tree',
    defaultTitle: 'Page atlas',
    defaultBody:
      'A persistent left-rail tree per space — drag to reorder, search to leap, breadcrumbs to ground.',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-fixed'),
        getClassMap().textColor('on-secondary-fixed'),
      )
    },
  },
] as const

/* The design's grayscale logo strip (material icons standing in for partner
   marks). */
const TRUST_ICONS = [
  'cruelty_free',
  'eco',
  'architecture',
  'dashboard',
  'extension',
  'hive',
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('surface-container-lowest'),
      )}
    >
      {/* Top navigation */}
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.h(20),
          cm.bgColor('surface', 80),
          cm.backdropBlur('lg'),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(20),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
        >
          {/* as="span": the Link above is already the anchor — a default <a>
              wordmark nested inside it is invalid HTML and fails the a11y
              suite's console-error gate. */}
          <BrandWordmark as="span" size="lg" />
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(4),
          )}
        >
          {isAuthenticated ? (
            <Link
              to="/home"
              data-mol-id="landing-nav-dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.h(10),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.cornerRadius('lg'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.shadow('sm'),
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
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('inline'),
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
                  cm.sp('px', 5),
                  cm.h(10),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start your wiki' })}
              </Link>
            </>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className={cm.flex({ direction: 'col' })}>
        {/* Hero */}
        <section
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('pt', 24),
            cm.sp('pb', 20),
            cm.when({ from: 'md' }).sp('pt', 32),
            cm.when({ from: 'md' }).sp('pb', 24),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.textAlign('center'),
          )}
        >
          {/* Cairn indicator — three stacked stones */}
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(1),
              cm.sp('mb', 8),
            )}
            aria-hidden="true"
          >
            <span
              className={cm.cn(
                cm.w(1.5),
                cm.h(1.5),
                cm.bgColor('tertiary'),
                cm.cornerRadius('full'),
                cm.sp('mx', 'auto'),
                cm.opacity(40),
              )}
            />
            <span
              className={cm.cn(
                cm.w(2),
                cm.h(1.5),
                cm.bgColor('tertiary'),
                cm.cornerRadius('full'),
                cm.sp('mx', 'auto'),
                cm.opacity(70),
              )}
            />
            <span
              className={cm.cn(
                cm.w(3),
                cm.h(1.5),
                cm.bgColor('tertiary'),
                cm.cornerRadius('full'),
                cm.sp('mx', 'auto'),
              )}
            />
          </div>
          <h1
            className={cm.cn(
              cm.sp('mb', 6),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.maxW('4xl'),
              cm.lineHeight('tight'),
            )}
          >
            {t('landing.headlineA', {}, { defaultValue: 'Stack ' })}
            <span
              className={cm.cn(
                cm.fontFamily('serif'),
                cm.italic,
                cm.textColor('primary-container'),
              )}
            >
              {t('landing.headlineAccent', {}, { defaultValue: 'knowledge' })}
            </span>
            {t('landing.headlineB', {}, { defaultValue: ', mark the path.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.maxW('2xl'),
              cm.mxAuto,
              cm.sp('mb', 10),
              cm.when({ from: 'md' }).textSize('xl'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'landing.subtitle',
              { tagline: APP_TAGLINE },
              {
                defaultValue:
                  'A calm, editorial wiki for teams that read deeply. Versioned pages, AI-summarised long reads, and a page tree that finally feels like furniture, not paperwork.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', gap: 'md' }),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'sm' }).flexDirection('row'),
              cm.gap(4),
              cm.sp('mb', 20),
            )}
          >
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 8),
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.h(14),
                cm.cornerRadius('lg'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('landing.ctaPrimary', {}, { defaultValue: 'Start your wiki' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
            <Link
              to="/login"
              className={cm.cn(
                cm.sp('px', 8),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(14),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-high'),
                cm.textColor('on-surface'),
                cm.textSize('base'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).bgColor('surface-dim'),
                cm.transition('colors'),
              )}
            >
              {t('landing.ctaSecondary', {}, { defaultValue: 'Tour a sample wiki' })}
            </Link>
          </div>

          {/* Trust strip — on-surface-variant (#464555, 9.4:1 on white) not
              text-outline (#777587, 4.48:1 — axe color-contrast fail at 4.5:1) */}
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 6),
              cm.letterSpacing('wide'),
              cm.textTransform('uppercase'),
            )}
          >
            {t(
              'landing.socialProof.eyebrow',
              {},
              { defaultValue: 'Trusted by forward-thinking teams' },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ justify: 'center', align: 'center', gap: 'lg' }),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.gap(8),
              cm.when({ from: 'md' }).gap(16),
              cm.opacity(50),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            {TRUST_ICONS.map((icon) => (
              <span key={icon} className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))}>
                {icon}
              </span>
            ))}
          </div>

          {/* Sample card mirrors the auth'd hero */}
          <div
            className={cm.cn(cm.sp('mt', 16), cm.sp('mx', 'auto'), cm.maxW('4xl'), cm.w('full'))}
          >
            <KnowledgeHeroCard
              workspaceName="Lighthouse Engineering"
              pageCount={1284}
              contributorCount={42}
              weeklyEdits={[12, 18, 14, 22, 19, 26, 24]}
              lastEditedLabel={t(
                'landing.heroLastEdited',
                {},
                { defaultValue: 'Updated 2 minutes ago by Alex Lin' },
              )}
            />
          </div>
        </section>

        {/* Feature triad */}
        <section
          className={cm.cn(cm.sp('px', 8), cm.sp('py', 24), cm.bgColor('surface-container-low'))}
        >
          <div className={cm.cn(cm.sp('mx', 'auto'), cm.maxW('6xl'))}>
            <div className={cm.cn(cm.sp('mb', 12), cm.textAlign('center'))}>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.featuresHeadline',
                  {},
                  { defaultValue: 'Three pillars, calmly stacked.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'landing.featuresSubtitle',
                  {},
                  { defaultValue: 'Editor, archive, atlas — all in one quiet shell.' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(8),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(6),
              )}
            >
              {FEATURES.map((f) => (
                <article
                  key={f.titleKey}
                  className={cm.cn(
                    cm.sp('p', 8),
                    'group',
                    cm.position('relative'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'hover' }).bgColor('surface-bright'),
                    cm.transition('colors'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.pointerEvents('none'),
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.opacity(15),
                      cm.when({ group: 'hover' }).opacity(30),
                      cm.transition('opacity'),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 6),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('full'),
                      f.tile,
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn('material-symbols-outlined')}>{f.icon}</span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {t(
                      `landing.features.${f.titleKey}.title`,
                      {},
                      { defaultValue: f.defaultTitle },
                    )}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.textSize('base'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.features.${f.titleKey}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 8), cm.sp('py', 16))}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(12),
              cm.sp('mb', 16),
            )}
          >
            <div>
              <h4
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 4),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('landing.footer.product', {}, { defaultValue: 'Product' })}
              </h4>
              <ul className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.textSize('sm'))}>
                <li>
                  <Link
                    to="/pricing"
                    data-mol-id="landing-footer-pricing"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.footer.pricing', {}, { defaultValue: 'Pricing' })}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/signup"
                    data-mol-id="landing-footer-signup"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('common.startFree', {}, { defaultValue: 'Start free' })}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 4),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('landing.footer.company', {}, { defaultValue: 'Company' })}
              </h4>
              <ul className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.textSize('sm'))}>
                <li>
                  <Link
                    to="/about"
                    data-mol-id="landing-footer-about"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.footer.about', {}, { defaultValue: 'About' })}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 4),
                  cm.letterSpacing('wide'),
                )}
              >
                {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
              </h4>
              <ul className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.textSize('sm'))}>
                <li>
                  <Link
                    to="/privacy"
                    data-mol-id="landing-footer-privacy"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.footer.privacy', {}, { defaultValue: 'Privacy Policy' })}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    data-mol-id="landing-footer-terms"
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.footer.terms', {}, { defaultValue: 'Terms of Service' })}
                  </Link>
                </li>
              </ul>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.justifyContent('end'),
              )}
            >
              {isAuthenticated ? (
                <Link
                  to="/home"
                  data-mol-id="landing-footer-dashboard"
                  className={cm.cn(
                    cm.textSize('sm'),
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
                    cm.textSize('sm'),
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
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.justifyContent('between'),
              cm.alignItems('center'),
              cm.sp('pt', 8),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.gap(4),
            )}
          >
            <Link
              to="/"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
            >
              {/* footer lockup: shared BrandWordmark (footer variant keeps the
                  per-page brand-wordmark e2e contract header-scoped) */}
              <BrandWordmark as="span" size="md" footer />
            </Link>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.footer.copyright',
                { year: new Date().getFullYear(), name: APP_NAME },
                { defaultValue: '© {{year}} {{name}}' },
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
        </div>
      </footer>
    </div>
  )
}
