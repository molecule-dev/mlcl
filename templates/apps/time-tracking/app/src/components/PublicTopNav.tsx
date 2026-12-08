import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

/**
 * Shared public-page top navigation, mirroring the Landing hero nav so brand
 * stays consistent across Landing, About, Privacy, and Terms.
 *
 * Chrono design: text-only wordmark, gradient "Get Started" pill with the
 * soft ambient shadow, and the ghost hairline along the bottom edge.
 *
 * Auth-aware: when the visitor is signed in, the Sign in / Start tracking
 * links collapse to a single "Go to Dashboard" CTA.
 */
export function PublicTopNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <nav
      data-mol-id="public-top-nav"
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface', 70),
        cm.backdropBlur('xl'),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.columnGap(4),
          cm.rowGap(2),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 12 }))}>
          <Link to="/" className={cm.cn(cm.minW(0), cm.flexShrink(0))}>
            <BrandWordmark as="span" />
          </Link>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 4 }),
            cm.minW(0),
            cm.whiteSpace('nowrap'),
          )}
        >
          {isAuthenticated ? (
            <Link
              data-mol-id="nav-go-to-dashboard"
              to="/dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.flexShrink(0),
                'transition-glide',
                'btn-gradient',
                cm.cornerRadius('xl'),
                cm.textColor('white'),
                'shadow-ambient',
                cm.when({ on: 'hover' }).opacity(90),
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
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  'transition-glide',
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="nav-cta"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.flexShrink(0),
                  'transition-glide',
                  'btn-gradient',
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  'shadow-ambient',
                  cm.when({ on: 'hover' }).opacity(90),
                )}
              >
                {t('landing.getStarted', {}, { defaultValue: 'Start tracking — free' })}
              </Link>
            </>
          )}
        </div>
      </div>
      {/* Ghost border */}
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.h('px'),
          cm.w('full'),
          cm.bgColor('outline-variant', 15),
        )}
      />
    </nav>
  )
}

export default PublicTopNav
export { PublicTopNav as PublicTopNavBar }
