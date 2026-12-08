import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Shared public-page navigation chrome (About / Privacy / Terms).
 * Mirrors the Landing header brand mark and is auth-aware: signed-in
 * visitors get a single "Go to Dashboard" CTA instead of sign-in/sign-up.
 */
export function PublicNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const ctaClass = cm.cn(
    cm.display('inline-flex'),
    cm.alignItems('center'),
    cm.gap(2),
    cm.sp('px', 5),
    cm.sp('py', 2.5),
    cm.textSize('sm'),
    cm.fontWeight('bold'),
    cm.textColor('on-primary'),
    cm.cornerRadius('full'),
    cm.gradientDirection('br'),
    cm.gradientFrom('primary'),
    cm.gradientTo('primary-dark'),
    cm.shadow('lg'),
    cm.shadowColor('primary', 20),
    cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
    cm.transition('transform'),
  )

  return (
    <header
      data-mol-id="public-nav"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 8),
        cm.sp('py', 5),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      <Link
        to="/"
        data-mol-id="public-nav-brand"
        className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
      >
        <BrandWordmark as="span" size="md" />
      </Link>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        <ThemeToggle />
        {isAuthenticated ? (
          <Link to="/workbooks" data-mol-id="public-nav-dashboard" className={ctaClass}>
            {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        ) : (
          <>
            <Link
              to="/login"
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline-flex'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link to="/signup" data-mol-id="public-nav-signup" className={ctaClass}>
              {t('common.startFree', {}, { defaultValue: 'Start free' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </>
        )}
      </div>
    </header>
  )
}

export default PublicNav
