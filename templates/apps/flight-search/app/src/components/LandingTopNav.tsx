import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public top navigation shared across the Landing page and the standalone
 * public pages (About / Privacy / Terms) so the brand chrome stays
 * consistent. Auth-aware: signed-in visitors see a single "Go to Dashboard"
 * CTA instead of the Sign in / Join links.
 */
export function LandingTopNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <nav
      data-mol-id="landing-top-nav"
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.bgColor('surface', 95),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.mxAuto,
        )}
      >
        <BrandWordmark />
        <div className={cm.flex({ align: 'center', gap: 'lg' })}>
          <Link
            to="/search"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('landing.nav.search', {}, { defaultValue: 'Search flights' })}
          </Link>
          <Link
            to="/alerts"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('landing.nav.alerts', {}, { defaultValue: 'Price alerts' })}
          </Link>
          {isAuthenticated ? (
            <Link
              to="/search"
              data-mol-id="nav-go-to-dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('accent'),
                cm.textColor('on-accent'),
                cm.when({ on: 'hover' }).bgColor('accent', 90),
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
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('inline'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('accent'),
                  cm.textColor('on-accent'),
                  cm.when({ on: 'hover' }).bgColor('accent', 90),
                  cm.transition('colors'),
                  cm.shadow('sm'),
                )}
              >
                {t('landing.nav.join', { app: APP_NAME }, { defaultValue: 'Join {{app}}' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default LandingTopNav
