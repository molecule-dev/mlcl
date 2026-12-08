import { useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'
function LoginTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const isSignInActive = location.pathname === '/login'
  const isSignupActive = location.pathname === '/signup'
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('background', 80),
        cm.backdropBlur('md'),
      )}
    >
      <nav
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.maxW('7xl'),
          cm.mxAuto,
        )}
      >
        <SafeLink to="/" className={cm.fvf99bd6e7}>
          {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </SafeLink>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <SafeLink
            aria-current={isSignInActive ? 'page' : undefined}
            className={cm.cn(
              cm.fontFamily('serif'),
              cm.italic,
              cm.letterSpacing('tight'),
              cm.fontWeight('medium'),
              cm.duration(200),
              cm.ease('in-out'),
              isSignInActive
                ? cm.cn(
                    cm.textColor('foreground'),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('stone-900'),
                    cm.scale(95),
                  )
                : cm.cn(
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  ),
            )}
            to="/login"
          >
            {t('common.signIn', {}, { defaultValue: 'Sign In' })}
          </SafeLink>
          <SafeLink
            aria-current={isSignupActive ? 'page' : undefined}
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.fontFamily('label'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('semibold'),
              cm.transition('all'),
              isSignupActive
                ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-container'),
                    cm.textColor('on-primary'),
                  ),
            )}
            to="/signup"
          >
            {t('common.getStarted', {}, { defaultValue: 'Get started' })}
          </SafeLink>
        </div>
      </nav>
    </header>
  )
}

export default LoginTopNavBar
export { LoginTopNavBar }
