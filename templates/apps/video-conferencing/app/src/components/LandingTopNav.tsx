import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing chrome — the top navigation shared by the Landing page and
 * the standalone public pages (About / Privacy / Terms) so the brand stays
 * consistent. Auth-aware: when the visitor is signed in the auth links collapse
 * to a single "Go to Dashboard" CTA.
 *
 * @param showSectionLinks - Render the on-page section anchors (Features /
 *   Customers). Only the Landing page has those sections, so sub-pages omit them.
 */
export function LandingTopNav({ showSectionLinks = false }: { showSectionLinks?: boolean }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <header
      data-mol-id="landing-top-nav"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 8),
        cm.sp('py', 5),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(30),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <Link to="/" data-mol-id="nav-brand" className={cm.flex({ align: 'center', gap: 3 })}>
        <BrandWordmark as="span" />
      </Link>

      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 6 }),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
        )}
      >
        {showSectionLinks ? (
          <>
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navFeatures', {}, { defaultValue: 'Features' })}
            </a>
            <a
              href="#trust"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.navCustomers', {}, { defaultValue: 'Customers' })}
            </a>
          </>
        ) : (
          <Link
            to="/about"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </Link>
        )}
      </nav>

      <div className={cm.flex({ align: 'center', gap: 3 })}>
        {isAuthenticated ? (
          <Link
            to="/dashboard"
            data-mol-id="nav-go-to-dashboard"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.roundedFull,
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.shadowColor('primary', 25),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.when({ on: 'hover' }).shadowColor('primary', 40),
              cm.transition('all'),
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
              data-mol-id="nav-sign-up"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.roundedFull,
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.shadowColor('primary', 25),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.when({ on: 'hover' }).shadowColor('primary', 40),
                cm.transition('all'),
              )}
            >
              {t('common.signUp', {}, { defaultValue: 'Create workspace' })}
            </Link>
          </>
        )}
      </div>
    </header>
  )
}

export default LandingTopNav
