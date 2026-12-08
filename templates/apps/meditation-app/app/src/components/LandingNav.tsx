import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public top navigation for Stillpoint's marketing surfaces (Landing, About,
 * Privacy, Terms). Auth-aware: signed-out visitors see Sign in / Start free,
 * signed-in visitors see a single "Go to Dashboard" link to the practice home.
 * Keeps the theme toggle so the public chrome respects light/dark.
 */
export function LandingNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <nav
      data-mol-id="landing-nav"
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 4),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.inset(0, 'x'),
        cm.zIndex(50),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('primary-container'),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.h(16),
        )}
      >
        <Link
          to="/"
          data-mol-id="landing-nav-home"
          className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}
        >
          <BrandWordmark as="span" />
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.textSize('sm'),
          )}
        >
          <Link
            to="/library"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.library', {}, { defaultValue: 'Library' })}
          </Link>
          <Link
            to="/courses"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.courses', {}, { defaultValue: 'Courses' })}
          </Link>
          <Link
            to="/about"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About' })}
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/home"
              data-mol-id="landing-nav-dashboard"
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 2),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
                cm.shadow('sm'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                data-mol-id="landing-nav-login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('inline'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-nav-signup"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('colors'),
                  cm.shadow('sm'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default LandingNav
