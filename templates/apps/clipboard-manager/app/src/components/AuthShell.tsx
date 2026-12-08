import type { ReactNode } from 'react'

import { AuthShellCard, AuthShellContainer } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuthBrandHeader } from './AuthBrandHeader.js'
import { Footer } from './Footer.js'
import { KbdBadge } from './KbdBadge.js'

interface AuthShellProps {
  brandSubtitle?: string
  heading?: string
  body?: string
  children: ReactNode
  footerSlot?: ReactNode
  showProTip?: boolean
}

/**
 * Branded auth shell — periwinkle gradient page background with a
 * centered card carrying the Yank wordmark, heading, slot for inputs,
 * and a floating ⌘K pro-tip on the bottom-right.
 */
export function AuthShell({
  brandSubtitle,
  heading,
  body,
  children,
  footerSlot,
  showProTip = true,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <AuthShellContainer
      layout="column"
      className={cm.cn(cm.fontFamily('body'))}
      style={{
        background:
          'linear-gradient(135deg, var(--color-background) 0%, var(--color-surface-active) 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -40),
          cm.offset('right', -32),
          cm.w({ rem: 40 }),
          cm.h({ rem: 40 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'var(--color-primary)', filter: 'blur(140px)', opacity: 0.18 }}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('left', -32),
          cm.w({ rem: 36 }),
          cm.h({ rem: 36 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'var(--color-primary-light)', filter: 'blur(140px)', opacity: 0.16 }}
      />

      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.flex1,
          cm.sp('p', 4),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 420 }))}>
          <AuthShellCard
            outerClassName={cm.cn(cm.w('full'))}
            surfaceClassName={cm.cn(
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
            className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('p', 8))}
            style={{ boxShadow: '0 24px 48px -12px rgba(91,106,191,0.18)' }}
          >
            <AuthBrandHeader subtitle={brandSubtitle} />

            {(heading || body) && (
              <div className={cm.textCenter}>
                {heading && (
                  <h1
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {heading}
                  </h1>
                )}
                {body && (
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {body}
                  </p>
                )}
              </div>
            )}

            {children}

            {footerSlot && <div className={cm.cn(cm.sp('pt', 2), cm.textCenter)}>{footerSlot}</div>}
          </AuthShellCard>

          <p
            className={cm.cn(
              cm.sp('mt', 4),
              cm.textCenter,
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('mono'),
            )}
          >
            {t('authShell.version', {}, { defaultValue: 'v2.1.0' })}
          </p>
        </div>
      </main>

      {showProTip && (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.position('fixed'),
            cm.offset('bottom', 6),
            cm.offset('right', 6),
            cm.zIndex(20),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.bgColor('surface'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
          style={{ boxShadow: '0 12px 32px -8px rgba(91,106,191,0.18)' }}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
            aria-hidden="true"
            style={{ color: 'var(--color-icon-success)' }}
          >
            lightbulb
          </span>
          <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('authShell.proTipPrefix', {}, { defaultValue: 'Pro tip:' })} <KbdBadge>⌘K</KbdBadge>{' '}
            {t('authShell.proTipSuffix', {}, { defaultValue: 'opens the command palette' })}
          </span>
        </div>
      )}

      <Footer />
    </AuthShellContainer>
  )
}

export default AuthShell
