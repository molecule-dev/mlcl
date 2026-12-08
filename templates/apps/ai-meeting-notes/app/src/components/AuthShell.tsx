import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface AuthShellProps {
  heading: string
  subheading: string
  children: React.ReactNode
  altPrompt?: string
  altLinkText?: string
  altLinkTo?: string
}

/**
 * Shared shell for all Murmur auth pages — renders the brand-mark, the
 * centered glass card, decorative gradient orbs, and a consistent footer
 * link below the card. Each page only supplies its heading / subheading /
 * form fields / footer-link copy.
 */
export function AuthShell({
  heading,
  subheading,
  children,
  altPrompt,
  altLinkText,
  altLinkTo,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -40),
          cm.offset('left', -40),
          cm.h({ rem: 28 }),
          cm.w({ rem: 28 }),
          cm.bgColor('primary', 30),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
          cm.roundedFull,
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('right', -32),
          cm.h({ rem: 26 }),
          cm.w({ rem: 26 }),
          cm.bgColor('secondary', 25),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
          cm.roundedFull,
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', '1/3'),
          cm.offset('right', '1/4'),
          cm.h(72),
          cm.w(72),
          cm.bgColor('tertiary', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
          cm.roundedFull,
        )}
      />

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('mb', 8),
        )}
      >
        <BrandWordmark as="span" size="lg" />
      </header>

      <main
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.w('full'),
          cm.maxW({ px: 440 }),
          cm.bgColor('surface-container-lowest'),
          'ambient-shadow',
          cm.sp('px', 8),
          cm.sp('py', 10),
          cm.flex({ direction: 'col' }),
          cm.stack(6),
          cm.cornerRadius('2xl'),
        )}
      >
        <div className={cm.cn(cm.textCenter, cm.stack(2))}>
          <h1
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {heading}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {subheading}
          </p>
        </div>

        {children}

        {altPrompt && altLinkText && altLinkTo ? (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textCenter, cm.textColor('on-surface-variant'))}
          >
            {altPrompt}{' '}
            <Link
              to={altLinkTo}
              className={cm.cn(
                cm.textPrimary,
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {altLinkText}
            </Link>
          </p>
        ) : null}
      </main>

      <footer
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mt', 8),
          cm.textSize('xs'),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
        )}
      >
        {t(
          'auth.footer',
          { year: new Date().getFullYear(), app: APP_NAME },
          { defaultValue: '© {{year}} {{app}}. Every word, distilled.' },
        )}
      </footer>
    </div>
  )
}
