import { Link } from 'react-router'

import { AuthShellCard, AuthShellContainer } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { Footer } from './Footer.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Auth-page shell — soft brand-tinted page background with corner orbs,
 * compact top bar (logo + theme toggle), centered card with brand header,
 * footer band.
 */

export type AuthShellProps = {
  eyebrow?: string
  heading: string
  subheading?: string
  children: React.ReactNode
  footerLeft?: React.ReactNode
  footerRight?: React.ReactNode
}

export function AuthShell({
  eyebrow,
  heading,
  subheading,
  children,
  footerLeft,
  footerRight,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <AuthShellContainer layout="column" className={cm.cn(cm.page)}>
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('top', -32),
          cm.w({ rem: 28 }),
          cm.h({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.opacity(40),
        )}
        style={{ backgroundColor: 'var(--chalk-booked-light)' }}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', 40),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.opacity(50),
        )}
        style={{ backgroundColor: 'var(--chalk-top-rated-light)' }}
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
        <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          <BrandWordmark as="span" />
        </Link>
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
          cm.flex1,
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(6))}>
          <AuthShellCard
            outerClassName={cm.cn(cm.w('full'))}
            surfaceClassName={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('3xl'),
              cm.shadow('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
            className={cm.cn(cm.sp('p', 8), cm.stack(6))}
          >
            {/* A <div>, not <header>: the app bar above is the page's single
                banner — a second <header> here reads as a duplicated app bar. */}
            <div className={cm.cn(cm.textCenter, cm.stack(2))}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.cornerRadius('2xl'),
                  cm.shadow('md'),
                  cm.sp('mx', 'auto'),
                )}
                style={{
                  width: 56,
                  height: 56,
                  background:
                    'linear-gradient(135deg, var(--mol-color-primary) 0%, var(--mol-color-primary-dark) 100%)',
                }}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('on-primary'),
                    cm.textSize('3xl'),
                  )}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  edit_note
                </span>
              </span>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {eyebrow ??
                  t(
                    'auth.shell.tagline',
                    { tagline: APP_TAGLINE },
                    { defaultValue: '{{tagline}}' },
                  )}
              </p>
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.fontFamily('display'),
                  cm.letterSpacing('tight'),
                )}
              >
                {heading}
              </h1>
              {subheading && (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {subheading}
                </p>
              )}
            </div>
            {children}
          </AuthShellCard>
          {(footerLeft || footerRight) && (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span>{footerLeft}</span>
              <span>{footerRight}</span>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </AuthShellContainer>
  )
}
