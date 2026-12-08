import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing-chrome navigation shared by the Landing page and the
 * standalone public pages (About, Privacy, Terms) so the brand stays
 * consistent. Auth-aware: signed-in visitors see a single "Go to
 * Dashboard" CTA instead of the Sign in / Get started pair.
 *
 * Restyled to reference/flagship-apps-designs/design-price-comparison-landing.html:
 * fixed blurred warm-paper bar with soft elevation, bold DM Sans wordmark,
 * an active link with the primary underline, and a deep-to-brand gradient
 * "Get started" button.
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
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.shadow({ x: 0, y: 8, blur: 32, color: { var: '--shadow-tint' } }),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('xl'),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.mxAuto,
          cm.maxW('screen-2xl'),
          cm.flexWrap('wrap'),
          cm.columnGap(6),
          cm.rowGap(2),
        )}
      >
        <BrandWordmark />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.textSize('sm'),
            cm.letterSpacing('tight'),
          )}
        >
          <Link
            to="/about"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('primary'),
              cm.sp('pb', 1),
            )}
          >
            {t('landing.howItWorks', {}, { defaultValue: 'How it works' })}
          </Link>
          <Link
            to="/deals"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('all'),
              cm.duration(300),
            )}
          >
            {t('landing.browseDeals', {}, { defaultValue: 'Browse Deals' })}
          </Link>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('all'),
              cm.duration(300),
            )}
          >
            {t('landing.seePricing', {}, { defaultValue: 'See pricing' })}
          </Link>
          <Link
            to="/alerts"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('all'),
              cm.duration(300),
            )}
          >
            {t('landing.nav.alerts', {}, { defaultValue: 'Alerts' })}
          </Link>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="nav-go-to-dashboard"
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 2.5),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary-deep'),
                cm.gradientTo('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 20),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
                cm.whiteSpace('nowrap'),
                cm.flexShrink(0),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('inline'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2.5),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary-deep'),
                  cm.gradientTo('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 20),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                )}
              >
                {t('landing.getStarted', {}, { defaultValue: 'Get started' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default LandingNav
export { LandingNav as LandingTopNavBar }
