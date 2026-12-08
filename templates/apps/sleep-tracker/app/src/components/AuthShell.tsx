import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellCardColumn } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Somnia auth shell — wordmark + crescent-moon mark in the header,
 * decorative violet/indigo orbs (the night-sky palette from DESIGN.md),
 * a centered card slot with a primary top-stripe, and a "your nights are
 * private" trust footer.
 *
 * Catalog §13.1 (Centered Card) variant adapted to the night palette.
 * Translated from mental-health-journal/AuthShell.tsx — same orb
 * decoration, but the gradient hues lean into deep-indigo bedtime tones
 * instead of dawn violet.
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
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col' }),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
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
        style={{ background: 'rgba(108, 92, 231, 0.28)' }}
      />
      <div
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
        style={{ background: 'rgba(167, 139, 250, 0.28)' }}
      />
      <div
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
        style={{ background: 'rgba(67, 56, 202, 0.22)' }}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 12),
          cm.offset('left', 24),
          cm.w(1),
          cm.h(1),
          cm.cornerRadius('full'),
          cm.bgColor('on-surface', 30),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 32),
          cm.offset('right', 32),
          cm.w(1),
          cm.h(1),
          cm.cornerRadius('full'),
          cm.bgColor('on-surface', 40),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 24),
          cm.offset('left', '1/3'),
          cm.w(1.5),
          cm.h(1.5),
          cm.cornerRadius('full'),
          cm.bgColor('on-surface', 30),
        )}
      />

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
          <BrandWordmark as="span" size="md" />
        </Link>
        <ThemeToggle />
      </header>

      <AuthShellCardColumn
        as="main"
        className={cm.cn(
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
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('3xl'),
              cm.shadow('xl'),
              cm.borderWidth(4, 'top'),
            )}
            style={{ borderTopColor: 'var(--color-border-focus)' }}
          >
            {children}
          </div>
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
              shield_moon
            </span>
            {t(
              'authShell.privacyBadge',
              {},
              { defaultValue: 'Your nights stay private — encrypted at rest.' },
            )}
          </div>
        </div>
      </AuthShellCardColumn>

      <footer
        className={cm.cn(
          cm.textCenter,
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
      </footer>
    </div>
  )
}
