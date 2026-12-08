/**
 * Two-column auth shell — left brand panel with Sigil mark, tagline, and a
 * decorative sample portfolio card preview; right form panel hosting the
 * actual auth form. Falls back to a single column on narrow viewports.
 *
 * Translated from §13.3 (Decorated Card with Brand Panel) of the polish
 * catalog, with the gold/charcoal Bloomberg-terminal aesthetic from
 * `crypto-tracker/DESIGN.md`.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

export interface SigilAuthShellProps {
  eyebrow: string
  heading: string
  subheading?: string
  children: ReactNode
  footer?: ReactNode
}

export function SigilAuthShell({
  eyebrow,
  heading,
  subheading,
  children,
  footer,
}: SigilAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.minH('screen'), cm.bgColor('surface'), cm.textColor('on-surface'))}>
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.grid({ cols: 1, gap: 'sm' }),
          cm.when({ from: 'lg' }).gridTemplate([{ fr: 1.05 }, { fr: 1 }]),
        )}
      >
        {/* Brand panel */}
        <aside
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 10),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('br'),
            cm.gradientFrom('stone-950'),
            cm.gradientVia('stone-900'),
            cm.gradientTo('stone-950'),
            cm.textColor('stone-50'),
          )}
          aria-hidden="false"
        >
          <div
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('left', -24),
              cm.offset('top', -24),
              cm.bgColor('primary', 30),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', -24),
              cm.offset('bottom', -32),
              cm.bgColor('secondary', 30),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />

          <header className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <BrandWordmark as="span" invert />
          </header>

          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.maxW('md'),
              cm.spaceBetween(6, 'vertical'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'sigilAuthShell.tagline',
                { tagline: APP_TAGLINE },
                { defaultValue: '— {{tagline}} —' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {t(
                'sigilAuthShell.brandHeadline',
                {},
                { defaultValue: 'Decode every signal across the entire ledger.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('foreground-tertiary'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'sigilAuthShell.brandBody',
                {},
                {
                  defaultValue:
                    'Realtime prices, portfolio P/L, and standing wards on the conditions that matter — all on one terminal.',
                },
              )}
            </p>

            <SamplePortfolioPreview />
          </div>

          <footer
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t(
              'sigilAuthShell.brandFooter',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} — built on Molecule' },
            )}
          </footer>
        </aside>

        {/* Form panel */}
        <main
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.sp('p', 8),
            cm.position('relative'),
            cm.bgColor('surface'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 6),
              cm.offset('right', 6),
              cm.zIndex(10),
            )}
          >
            <ThemeToggle />
          </div>
          <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.spaceBetween(6, 'vertical'))}>
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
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
                  cm.sp('mt', 2),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {heading}
              </h1>
              {subheading ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {subheading}
                </p>
              ) : null}
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 8),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
                cm.spaceBetween(5, 'vertical'),
              )}
            >
              {children}
            </div>

            {footer ? <div className={cm.textCenter}>{footer}</div> : null}

            {/* Privacy/Terms open IN-PLACE modals (the bonded legal HTML is
                pre-loaded via loadContent) — both Login and Signup render through
                this shell, so both auth pages get them. The standalone /privacy
                and /terms routes still exist for direct/deep links. */}
            <div
              className={cm.cn(
                cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'md' }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <LegalModalLinks
                linkClassName={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textColor('primary-dark'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
                appName={APP_NAME}
                loadContent={loadContent}
                privacyLabel={t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
                termsLabel={t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
              />
            </div>

            <p
              className={cm.cn(
                cm.textCenter,
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary-dark'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t(
                  'sigilAuthShell.backHomeCta',
                  { appName: APP_NAME },
                  { defaultValue: '← Back to {{appName}}' },
                )}
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}

function SamplePortfolioPreview() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.position('relative'),
        cm.cornerRadius('2xl'),
        cm.bgColor('foreground', 80),
        cm.borderWidth(),
        cm.borderColor('stone-700', undefined, 60),
        cm.backdropBlur('md'),
        cm.shadow('xl'),
      )}
      aria-hidden="true"
    >
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('foreground-tertiary'),
        )}
      >
        {t('sigilAuthShell.samplePortfolio', {}, { defaultValue: 'Sample portfolio' })}
      </p>
      <div
        className={cm.cn(cm.sp('mt', 2), cm.display('flex'), cm.alignItems('baseline'), cm.gap(3))}
      >
        <span
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.tabularNumbers,
            cm.textColor('stone-50'),
          )}
        >
          $74.2K
        </span>
        <span
          className={cm.cn(
            cm.sp('px', 2),
            cm.sp('py', 0.5),
            cm.cornerRadius('full'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.bgColor('success', 15),
            cm.textColor('success'),
            cm.tabularNumbers,
          )}
        >
          +3.18%
        </span>
      </div>
      <ul
        className={cm.cn(
          cm.sp('mt', 4),
          cm.spaceBetween(2, 'vertical'),
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.textColor('foreground-tertiary'),
        )}
      >
        <li className={cm.cn(cm.display('flex'), cm.justifyContent('between'))}>
          <span>BTC · Bitcoin</span>
          <span className={cm.cn(cm.tabularNumbers, cm.textColor('success'))}>+2.18%</span>
        </li>
        <li className={cm.cn(cm.display('flex'), cm.justifyContent('between'))}>
          <span>ETH · Ethereum</span>
          <span className={cm.cn(cm.tabularNumbers, cm.textColor('success'))}>+1.94%</span>
        </li>
        <li className={cm.cn(cm.display('flex'), cm.justifyContent('between'))}>
          <span>SOL · Solana</span>
          <span className={cm.cn(cm.tabularNumbers, cm.textColor('success'))}>+4.18%</span>
        </li>
        <li className={cm.cn(cm.display('flex'), cm.justifyContent('between'))}>
          <span>DOGE · Dogecoin</span>
          <span className={cm.cn(cm.tabularNumbers, cm.textColor('error'))}>-1.42%</span>
        </li>
      </ul>
    </div>
  )
}
