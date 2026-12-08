import type { ReactNode } from 'react'
import { Link } from 'react-router'

import {
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
} from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_GRADIENT } from '../branding.js'
import { AuthBrandHeader } from './AuthBrandHeader.js'
import { Footer } from './Footer.js'

interface AuthShellProps {
  /** Centered card body — typically a form. */
  children: ReactNode
  /** Sub-heading copy below the AuthBrandHeader. */
  title: string
  /** Sub-paragraph below the title. */
  subtitle?: string
  /** Footer prompt below the card (e.g. "Don't have an account? Sign up"). */
  footerPrompt?: ReactNode
}

/**
 * Shared decorative shell for every auth page (Login / Signup / Forgot / Reset).
 * Two soft brand-gradient orbs + centered tonal card, outer Footer.
 */
export function AuthShell({ children, title, subtitle, footerPrompt }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <AuthShellContainer
      layout="column"
      className={cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface'))}
    >
      <AuthShellDecoration>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -32),
            cm.offset('left', -32),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.opacity(25),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          style={{ background: BRAND_GRADIENT }}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('right', -40),
            cm.w({ px: 520 }),
            cm.h({ px: 520 }),
            cm.cornerRadius('full'),
            cm.opacity(20),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          style={{
            background: 'radial-gradient(circle, var(--color-type-form) 0%, transparent 70%)',
          }}
        />
      </AuthShellDecoration>

      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.flex1,
          cm.sp('p', 6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <AuthShellCard
            outerClassName={cm.cn(cm.w('full'))}
            surfaceClassName={cm.cn(
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('2xl'),
              cm.shadowColor('primary', 10),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
            className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('p', 10))}
          >
            <AuthBrandHeader />

            <div className={cm.textCenter}>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.sp('mb', 1),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {title}
              </h2>
              {subtitle ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {subtitle}
                </p>
              ) : null}
            </div>

            {children}
          </AuthShellCard>

          {footerPrompt ? (
            <footer className={cm.cn(cm.sp('mt', 6), cm.textCenter)}>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {footerPrompt}
              </p>
            </footer>
          ) : (
            <p
              className={cm.cn(
                cm.sp('mt', 6),
                cm.textCenter,
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <Link
                to="/"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('authShell.backToLanding', {}, { defaultValue: '← Back to landing' })}
              </Link>
            </p>
          )}
        </div>
      </main>
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <Footer />
      </div>
    </AuthShellContainer>
  )
}
