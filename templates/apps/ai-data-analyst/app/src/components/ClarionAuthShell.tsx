/**
 * Brand-consistent auth-page shell — gradient brand glyph + heading +
 * subhead, frosted card on a soft mesh background with two decorative
 * orbs, and a footer slot for sibling-page navigation links.
 *
 * Translated from personal-finance/LoginBrandingHeader + LoginCard
 * envelope. Using the catalog §13.1 centered-card variant with the
 * Clarion gradient orbs (the data-analyst brand reads minimal/utility, so
 * §13.3 brand-panel would be over-extended here).
 *
 * Used by Login / Signup / ForgotPassword / ResetPassword so all four
 * pages stay byte-identical in chrome and only diverge in the form +
 * footer slots.
 *
 * Privacy/Terms render here as IN-PLACE modals (`LegalModalLinks`) — the
 * bonded legal HTML is pre-loaded via `loadContent`, so the standalone
 * `/privacy` and `/terms` routes still exist for direct/deep links but the
 * auth flow never navigates away.
 */
import type { ReactNode } from 'react'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

export interface ClarionAuthShellProps {
  /** Card heading (e.g. "Sign in", "Create account"). */
  heading: string
  /** Optional sub-text under the heading. */
  subheading?: string
  /** Form / OAuth slot. */
  children: ReactNode
  /** Footer slot — typically a sibling-page link ("New to Clarion? Sign up"). */
  footer?: ReactNode
}

export function ClarionAuthShell({ heading, subheading, children, footer }: ClarionAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('px', 4),
        cm.sp('py', 12),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -32),
          cm.w({ rem: 28 }),
          cm.h({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 15),
          cm.blur('3xl'),
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('right', -32),
          cm.w({ rem: 32 }),
          cm.h({ rem: 32 }),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 20),
          cm.blur('3xl'),
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.opacity(4),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(var(--color-on-surface) 1px, transparent 1px), linear-gradient(90deg, var(--color-on-surface) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      <main
        className={cm.cn(
          cm.w('full'),
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW({ px: 440 }),
        )}
      >
        <header
          className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 3 }), cm.sp('mb', 8))}
        >
          <BrandWordmark as="span" size="xl" layout="stacked" />
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {APP_TAGLINE}
          </p>
        </header>

        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('3xl'),
            cm.shadow({ x: 0, y: 24, blur: 60, color: 'on-background', alpha: 8 }),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.when({ from: 'sm' }).sp('p', 10),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -16),
              cm.offset('right', -16),
              cm.w(40),
              cm.h(40),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 10),
              cm.blur('2xl'),
            )}
          />

          <div
            className={cm.cn(cm.textCenter, cm.sp('mb', 6), cm.position('relative'), cm.zIndex(10))}
          >
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {heading}
            </h2>
            {subheading ? (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 2),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {subheading}
              </p>
            ) : null}
          </div>

          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>{children}</div>
        </div>

        {footer ? (
          <p
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {footer}
          </p>
        ) : null}

        <nav
          className={cm.cn(
            cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'md' }),
            cm.sp('mt', footer ? 5 : 8),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <LegalModalLinks
            linkClassName={cm.cn(
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            appName={APP_NAME}
            loadContent={loadContent}
            privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
          />
        </nav>
      </main>
    </div>
  )
}

export default ClarionAuthShell
