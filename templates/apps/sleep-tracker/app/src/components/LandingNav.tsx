import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing top navigation shared by the Landing, About, Privacy, and
 * Terms pages so the brand chrome stays consistent. Auth-aware: signed-in
 * visitors see a single "Go to Dashboard" CTA instead of the sign-in/sign-up
 * pair.
 */
export function LandingNav() {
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
        cm.bgColor('surface', 85),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant'),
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
          data-mol-id="nav-brand"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.minW(0),
            cm.whiteSpace('nowrap'),
            cm.flexShrink(0),
          )}
        >
          <BrandWordmark as="span" size="md" />
        </Link>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0))}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="nav-dashboard-cta"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.whiteSpace('nowrap'),
                cm.flexShrink(0),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.transition('shadow'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                data-mol-id="nav-signin"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.whiteSpace('nowrap'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="nav-signup-cta"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('full'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                )}
              >
                {t('landing.getStarted', {}, { defaultValue: 'Start tracking tonight' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default LandingNav
