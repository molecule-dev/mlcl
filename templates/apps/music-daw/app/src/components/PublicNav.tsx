import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing-chrome top navigation for Fugue, shared by the Landing,
 * About, Privacy, and Terms pages so the brand stays consistent across every
 * unauthenticated surface. Auth-aware: signed-in visitors see a single
 * "Go to Dashboard" CTA instead of the sign-in / get-started pair.
 *
 * Styled after the Stitch design (design-music-daw-landing): translucent
 * violet-tinted chrome, brand mark with a pulsing magenta dot (rendered by
 * the shared BrandWordmark), and a glowing violet CTA pill — all through
 * theme tokens, no inline styles.
 */
export function PublicNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const ctaClass = cm.cn(
    cm.sp('px', 5),
    cm.sp('py', 2),
    cm.fontWeight('semibold'),
    cm.cornerRadius('full'),
    cm.transition('colors'),
    cm.bgColor({ var: '--daw-primary' }),
    cm.textColor({ var: '--color-on-primary' }),
    cm.shadow({ x: 0, y: 0, blur: 15, color: { var: '--daw-primary' }, alpha: 40 }),
    cm.when({ on: 'hover' }).bgColor({ var: '--daw-primary-hover' }),
  )

  return (
    <nav
      data-mol-id="public-nav"
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor({ var: '--fugue-bg' }, 80),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor({ var: '--daw-primary' }, undefined, 20),
        cm.shadow({ x: 0, y: 0, blur: 15, color: { var: '--daw-primary' }, alpha: 10 }),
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
        <Link to="/" data-mol-id="public-nav-brand" className={cm.cn(cm.flexShrink(0))}>
          <BrandWordmark as="span" />
        </Link>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          {isAuthenticated ? (
            <Link to="/dashboard" data-mol-id="public-nav-dashboard" className={ctaClass}>
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                data-mol-id="public-nav-login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link to="/signup" data-mol-id="public-nav-signup" className={ctaClass}>
                {t('landing.getStarted', {}, { defaultValue: 'Open the studio' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default PublicNav
