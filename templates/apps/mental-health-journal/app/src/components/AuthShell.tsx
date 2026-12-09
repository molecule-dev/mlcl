import type { ReactNode } from 'react'
import { Link } from 'react-router'

import {
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
} from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Brand-consistent auth shell — Lucid wordmark + crescent-mark in the
 * header, decorative violet/indigo orbs, centered card slot, gentle
 * encryption-badge footer.
 */
interface AuthShellProps {
  eyebrow: string
  heading: string
  subheading?: string
  footer?: ReactNode
  children: ReactNode
}

export function AuthShell({ eyebrow, heading, subheading, footer, children }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <AuthShellContainer
      layout="column"
      className={cm.cn(cm.bgColor('background'), cm.textColor('on-surface'))}
    >
      <AuthShellDecoration>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('right', -40),
            cm.w({ rem: 28 }),
            cm.h({ rem: 28 }),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          style={{ background: 'rgba(99, 102, 241, 0.22)' }}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('left', -40),
            cm.w({ rem: 28 }),
            cm.h({ rem: 28 }),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          style={{ background: 'rgba(167, 139, 250, 0.22)' }}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/3'),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.w(32),
            cm.h(32),
            cm.cornerRadius('full'),
            cm.blur('2xl'),
            cm.pointerEvents('none'),
          )}
          style={{ background: 'rgba(124, 58, 237, 0.18)' }}
        />
      </AuthShellDecoration>

      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.fontWeight('extrabold'),
            cm.textSize('xl'),
          )}
        >
          <BrandWordmark as="span" />
        </Link>
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.flex1,
          cm.sp('px', 4),
          cm.sp('py', 8),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.maxW('md'), cm.w('full'))}>
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 6))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {eyebrow}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mt', 2),
              )}
            >
              {heading}
            </h1>
            {subheading ? (
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.sp('mt', 3),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {subheading}
              </p>
            ) : null}
          </div>
          <AuthShellCard
            outerClassName={cm.cn(cm.w('full'))}
            surfaceClassName={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('3xl'),
              cm.shadow('xl'),
              cm.borderWidth(4, 'top'),
            )}
            className={cm.cn(cm.sp('p', 8))}
            style={{ borderTopColor: 'var(--mol-color-primary)' }}
          >
            {children}
          </AuthShellCard>
          {footer ? <div className={cm.cn(cm.sp('mt', 6), cm.textCenter)}>{footer}</div> : null}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('mt', 6),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              lock
            </span>
            {t(
              'authShell.encryptionBadge',
              {},
              { defaultValue: 'Your entries are end-to-end encrypted.' },
            )}
          </div>
        </div>
      </main>

      <footer
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'xs' }),
          cm.sp('py', 6),
          cm.textSize('xs'),
          cm.position('relative'),
          cm.zIndex(10),
          cm.textColor('on-surface-variant'),
        )}
      >
        <p>
          {t(
            'authShell.tagline',
            { app: APP_NAME, tagline: APP_TAGLINE },
            { defaultValue: '{{app}} — {{tagline}}' },
          )}
        </p>
        <nav
          className={cm.cn(
            cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'md' }),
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
      </footer>
    </AuthShellContainer>
  )
}
