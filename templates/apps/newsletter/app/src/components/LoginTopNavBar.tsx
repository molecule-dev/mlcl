import { useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'

const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

function LoginTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const onAuthPage = isAuthPath(location.pathname)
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
        {!onAuthPage && (
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <SafeLink
              className={cm.cn(
                cm.fontFamily('serif'),
                cm.italic,
                cm.letterSpacing('tight'),
                cm.fontWeight('medium'),
                cm.duration(200),
                cm.ease('in-out'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              to="/login"
            >
              {t('common.signIn', {}, { defaultValue: 'Sign In' })}
            </SafeLink>
            <SafeLink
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
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-container'),
                cm.textColor('on-primary'),
              )}
              to="/signup"
            >
              {t('common.getStarted', {}, { defaultValue: 'Get started' })}
            </SafeLink>
          </div>
        )}
      </nav>
    </header>
  )
}

export default LoginTopNavBar
export { LoginTopNavBar }
