import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public top navigation shared across the marketing/legal surfaces
 * (Landing, About, Privacy, Terms). Auth-aware: when the visitor is signed
 * in, the Sign in / Start studying free links collapse to a single
 * "Go to Dashboard" CTA pointing at the primary authed route.
 */
export function LandingTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <nav
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 30),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
      )}
      data-mol-id="landing-nav"
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.flex({ align: 'center', justify: 'between' }),
        )}
      >
        <Link
          to="/"
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
          data-mol-id="nav-logo"
        >
          <BrandWordmark as="span" />
        </Link>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flexShrink(0))}>
          {/* Pricing + Sign in collapse away on phones — the wordmark plus the
              primary CTA already fill a 390px bar; both links stay reachable
              from the landing hero/footer. */}
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
            data-mol-id="nav-pricing"
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.textSize('sm'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.transition('transform'),
              )}
              data-mol-id="nav-dashboard"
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
                  cm.when({ from: 'sm' }).display('inline'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
                data-mol-id="nav-signin"
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.when({ from: 'sm' }).sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.textSize('sm'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                  cm.transition('transform'),
                  cm.whiteSpace('nowrap'),
                )}
                data-mol-id="nav-signup"
              >
                {t('landing.getStarted', {}, { defaultValue: 'Start studying free' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default LandingTopNavBar
