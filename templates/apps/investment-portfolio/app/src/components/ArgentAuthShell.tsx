/**
 * Decorated split-screen auth shell — navy brand panel on the left
 * (gradient + decorative orbs + sample portfolio teaser), white form
 * panel on the right with brand-mark Argent logo header.
 *
 * Translated from polished-pattern §13.3 (Decorated-Card with Brand
 * Panel) — same layout as crm/helpdesk-ticketing/property-listing,
 * adapted for Argent's "private-bank navy" mood with a teal accent.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

interface ArgentAuthShellProps {
  eyebrow: string
  heading: string
  subheading: string
  children: React.ReactNode
  footerLink?: {
    to: string
    promptKey: string
    promptDefault: string
    ctaKey: string
    ctaDefault: string
  }
}

export function ArgentAuthShell({
  eyebrow,
  heading,
  subheading,
  children,
  footerLink,
}: ArgentAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div className={cm.cn(cm.minH('screen'), cm.bgColor('background'), cm.textColor('on-surface'))}>
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.minH('screen'),
        )}
      >
        {/* Brand panel — navy gradient with sample portfolio teaser */}
        <aside
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('between'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('p', 12),
            cm.textColor('white'),
            cm.gradientDirection('br'),
            cm.gradientFrom('slate-900'),
            cm.gradientVia('slate-800'),
            cm.gradientTo('teal-900'),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <BrandWordmark as="span" size="lg" invert />
          </Link>

          <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('md'))}>
            <p
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('teal-300'),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'argentAuthShell.brandEyebrow',
                { appName: APP_NAME },
                { defaultValue: '{{appName}} · Wealth tooling' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'argentAuthShell.brandHeading',
                { tagline: APP_TAGLINE },
                { defaultValue: '{{tagline}}' },
              )}
            </h2>
            <p className={cm.cn(cm.textColor('white', 70), cm.lineHeight('relaxed'))}>
              {t(
                'argentAuthShell.brandSubheading',
                {},
                {
                  defaultValue:
                    'A portfolio dashboard for individual investors and advisors who want disciplined rebalancing, sharp performance attribution, and tax-doc hygiene — without the noise.',
                },
              )}
            </p>

            {/* Sample portfolio teaser card */}
            <div
              className={cm.cn(
                cm.sp('mt', 10),
                cm.bgColor('surface', 10),
                cm.backdropBlur('md'),
                cm.cornerRadius('2xl'),
                cm.sp('p', 6),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 10),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 60),
                  cm.sp('mb', 2),
                )}
              >
                {t('argentAuthShell.sampleLabel', {}, { defaultValue: 'Portfolio Value' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.letterSpacing('tight'),
                )}
              >
                {t('argentAuthShell.sampleValue', {}, { defaultValue: '$1,032,251' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('teal-300'),
                  cm.fontWeight('semibold'),
                  cm.tabularNumbers,
                  cm.sp('mt', 1),
                )}
              >
                {t('argentAuthShell.sampleChange', {}, { defaultValue: '+$2,841 (+0.28%) today' })}
              </p>
              <div className={cm.cn(cm.sp('mt', 4), cm.h(12), cm.w('full'), cm.opacity(60))}>
                <svg
                  viewBox="0 0 200 50"
                  preserveAspectRatio="none"
                  className={cm.cn(cm.w('full'), cm.h('full'))}
                  aria-hidden="true"
                >
                  <path
                    d="M0,40 Q40,20 80,28 T160,18 T200,8"
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                  />
                </svg>
              </div>
            </div>
          </div>

          <p
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.textSize('xs'),
              cm.textColor('white', 40),
            )}
          >
            {t(
              'argentAuthShell.brandFootnote',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}. Not investment advice.' },
            )}
          </p>

          {/* Decorative orbs */}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -32),
              cm.offset('right', -32),
              cm.w(96),
              cm.h(96),
              cm.cornerRadius('full'),
              cm.bgColor('teal-500', 20),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', 0),
              cm.offset('left', -20),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor('blue-500', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
        </aside>

        {/* Form panel */}
        <main className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'))}>
          <header
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 6),
              cm.sp('py', 4),
            )}
          >
            <Link
              to="/"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.when({ from: 'lg' }).visibility('hidden'),
              )}
            >
              <BrandWordmark as="span" size="sm" />
            </Link>
            <ThemeToggle />
          </header>

          <section
            className={cm.cn(
              cm.flexFactor(1),
              cm.flex({ direction: 'col', justify: 'center' }),
              cm.sp('px', 6),
              cm.sp('py', 8),
            )}
          >
            <div className={cm.cn(cm.w('full'), cm.maxW('sm'), cm.sp('mx', 'auto'))}>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.sp('mb', 2),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-dark'),
                )}
              >
                {eyebrow}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.letterSpacing('tight'),
                )}
              >
                {heading}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mb', 8),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {subheading}
              </p>

              {children}

              {footerLink ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 8),
                    cm.textAlign('center'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    footerLink.promptKey,
                    { appName: APP_NAME },
                    { defaultValue: footerLink.promptDefault },
                  )}{' '}
                  <Link
                    to={footerLink.to}
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textColor('primary-dark'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {t(
                      footerLink.ctaKey,
                      { appName: APP_NAME },
                      { defaultValue: footerLink.ctaDefault },
                    )}
                  </Link>
                </p>
              ) : null}
            </div>
          </section>

          <footer
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 6),
              cm.textCenter,
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <p>
              {t(
                'argentAuthShell.formFooter',
                { year: new Date().getFullYear(), app: APP_NAME },
                {
                  defaultValue:
                    '© {{year}} {{app}} · Past performance does not guarantee future results.',
                },
              )}
            </p>
          </footer>
        </main>
      </div>
    </div>
  )
}
