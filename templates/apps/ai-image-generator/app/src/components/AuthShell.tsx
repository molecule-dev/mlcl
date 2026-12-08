import type { ReactNode } from 'react'

import {
  AuthShellBackLink,
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
  AuthShellFooter,
  AuthShellHeading,
} from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandLogo } from './BrandLogo.js'

export interface AuthShellProps {
  heading: string
  subheading: string
  children: ReactNode
  footer?: ReactNode
}

/**
 * Centered glassmorphic auth surface — dreamy purple/pink mesh-gradient
 * background, decorative orbs, brand mark + tagline panel and a glass card
 * for the form. Used by Login, Signup, Forgot/Reset Password.
 */
export function AuthShell({ heading, subheading, children, footer }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <AuthShellContainer>
      <AuthShellDecoration>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/4'),
            cm.offset('left', '1/4'),
            cm.translateX('-1/2'),
            cm.translateY('-1/2'),
            cm.w({ px: 640 }),
            cm.h({ px: 640 }),
            cm.cornerRadius('full'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary', 40),
            cm.gradientTo('secondary', 40),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 0),
            cm.offset('right', 0),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.bgColor('secondary', 30),
            cm.blur({ px: 100 }),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 10),
            cm.offset('right', '1/3'),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('primary-container', 40),
            cm.blur({ px: 80 }),
          )}
        />
      </AuthShellDecoration>

      <div>
        <AuthShellCard>
          <div className={cm.flex({ direction: 'col', align: 'center', gap: 'sm' })}>
            <BrandLogo showTagline={false} size="lg" />
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('brand.tagline', {}, { defaultValue: APP_TAGLINE })}
            </p>
          </div>

          <AuthShellHeading heading={heading} subheading={subheading} />

          {children}

          {footer ? <AuthShellFooter>{footer}</AuthShellFooter> : null}
        </AuthShellCard>

        <AuthShellBackLink to="/" />
      </div>
    </AuthShellContainer>
  )
}

export default AuthShell
