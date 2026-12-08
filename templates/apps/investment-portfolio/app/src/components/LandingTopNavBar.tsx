import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing top navigation, shared across the Landing, About,
 * Privacy and Terms pages so the brand chrome stays identical everywhere.
 *
 * Auth-aware (C1): once the visitor is signed in, the Sign in / Open an
 * account links collapse into a single "Go to Dashboard" CTA.
 */
export function LandingTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <nav
      data-mol-id="landing-nav"
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface', 80),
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
          cm.flexWrap('wrap'),
          cm.columnGap(4),
          cm.rowGap(2),
          cm.mxAuto,
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.minW(0),
            cm.whiteSpace('nowrap'),
            cm.flexShrink(0),
          )}
        >
          <BrandWordmark as="span" />
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.minW(0),
            cm.flexWrap('wrap'),
            cm.rowGap(2),
          )}
        >
          <Link
            to="/pricing"
            className={cm.cn(
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline'),
              cm.whiteSpace('nowrap'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="nav-go-to-dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.whiteSpace('nowrap'),
                cm.flexShrink(0),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.shadow('sm'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                aria-label={t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('lg'),
                  cm.shadow('sm'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                {t('landing.getStarted', {}, { defaultValue: 'Open an account' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default LandingTopNavBar
