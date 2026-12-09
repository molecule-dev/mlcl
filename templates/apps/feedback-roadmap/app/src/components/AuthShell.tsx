/**
 * AuthShell — shared centered-card frame for Login / Signup / Forgot /
 * Reset.
 *
 * Brand band (SignalLoop wordmark + tagline) over a glassy gradient strip,
 * centered card with subtle decorative orbs, footer band with theme toggle.
 *
 * Translated from blog/LoginMainContent.tsx centered-card pattern fused
 * with personal-finance/AuthShell brand-eyebrow header.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellCardColumn } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

interface AuthShellProps {
  /** Page eyebrow (small uppercase line above the card). */
  eyebrow: string
  /** Page heading inside the card. */
  heading: string
  /** Body copy under the heading. */
  description?: string
  /** The form children. */
  children: ReactNode
  /** Optional below-card link slot. */
  footer?: ReactNode
}

export function AuthShell({ eyebrow, heading, description, children, footer }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(60),
          cm.h(60),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('right', -32),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(60),
          cm.h(60),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -32),
          cm.bgColor('secondary', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <BrandWordmark withTagline />
        <ThemeToggle />
      </header>

      <AuthShellCardColumn
        as="main"
        className={cm.cn(
          cm.flex1,
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div
          className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.w('full'), cm.maxW('md'))}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textCenter,
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: 'var(--color-primary, var(--color-pinned))' }}
          >
            {eyebrow}
          </span>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.shadow('sm'),
            )}
          >
            {/* Card heading — a <div>, not <header>: the shell topbar above is the
                page's one header; a second <header> reads as a duplicate app bar. */}
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.textCenter)}>
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('2xl'),
                  cm.when({ from: 'md' }).textSize('3xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {heading}
              </h1>
              {description && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {description}
                </p>
              )}
            </div>
            {children}
          </div>
          {footer && (
            <div
              className={cm.cn(
                cm.textCenter,
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {footer}
            </div>
          )}
        </div>
      </AuthShellCardColumn>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
          cm.sp('px', 6),
          cm.sp('py', 5),
          cm.textSize('xs'),
          cm.position('relative'),
          cm.zIndex(10),
          cm.textColor('on-surface-variant'),
          cm.flexWrap('wrap'),
        )}
      >
        <Link
          to="/about"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
        </Link>
        <Link
          to="/boards"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('authShell.communities', {}, { defaultValue: 'Communities' })}
        </Link>
        <Link
          to="/feed"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('authShell.trending', {}, { defaultValue: 'Trending' })}
        </Link>
        <LegalModalLinks
          linkClassName={cm.cn(
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
        />
        <span>
          {t(
            'authShell.copyright',
            { appName: APP_NAME },
            { defaultValue: '{{appName}} — every voice counts.' },
          )}
        </span>
      </footer>
    </div>
  )
}

export default AuthShell
