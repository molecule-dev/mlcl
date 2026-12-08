import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'
import { UserMenu } from './UserMenu.js'
function LandingTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.h(14),
        cm.bgColor('surface', 90),
        cm.backdropBlur('sm'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('surface-container-highest'),
        cm.transition('colors'),
        cm.duration(150),
        cm.ease('out'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 6),
          cm.h('full'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.maxW('7xl'),
          cm.when({ from: 'md' }).sp('px', 12),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <SafeLink className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), 'group')} to="/">
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.w(7),
                cm.h(7),
                cm.cornerRadius('sm'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
                cm.shadow('sm'),
                cm.transition('transform'),
                cm.when({ group: 'hover' }).scale(95),
                cm.duration(150),
              )}
            >
              <span className={cm.fv5b245ffa} aria-hidden>
                mark_email_read
              </span>
            </span>
            <span
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('xl'),
                cm.fontWeight('medium'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landingTopNavBar.brandName',
                { appName: APP_NAME },
                { defaultValue: '{{appName}}' },
              )}
            </span>
          </SafeLink>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.textSize('sm'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.fontFamily('label'),
            )}
          >
            <SafeLink
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.display('inline-block'),
                cm.sp('px', 1),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(150),
              )}
              to="/#archive"
            >
              {t('landingTopNavBar.archive', {}, { defaultValue: 'Archive' })}
            </SafeLink>
            <SafeLink
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.display('inline-block'),
                cm.sp('px', 1),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(150),
              )}
              to="/pricing"
            >
              {t('landingTopNavBar.membership', {}, { defaultValue: 'Pricing' })}
            </SafeLink>
            <SafeLink
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.display('inline-block'),
                cm.sp('px', 1),
                cm.sp('py', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(150),
              )}
              to="/signup"
            >
              {t('landingTopNavBar.startWriting', {}, { defaultValue: 'Start writing' })}
            </SafeLink>
          </nav>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <ThemeToggle />
          {isAuthenticated ? (
            <>
              <SafeLink
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1.5),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.duration(150),
                )}
                to="/dashboard"
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </SafeLink>
              <UserMenu />
            </>
          ) : (
            <>
              <SafeLink
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.display('inline-block'),
                  cm.sp('px', 1),
                  cm.sp('py', 2),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.duration(150),
                )}
                to="/login"
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </SafeLink>
              <SafeLink
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1.5),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                  cm.when({ on: 'hover' }).bgColor('primary'),
                  cm.shadow('sm'),
                  cm.transition('colors'),
                  cm.duration(150),
                )}
                to="/signup"
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
              </SafeLink>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export default LandingTopNavBar
export { LandingTopNavBar }
