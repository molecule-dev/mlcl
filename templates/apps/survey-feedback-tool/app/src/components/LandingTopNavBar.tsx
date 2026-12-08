import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

interface LandingTopNavBarProps {
  /**
   * `fixed` pins the bar over the hero (Landing) the way the Stitch design
   * shows it; `static` (default) keeps it in flow for the scrolling public
   * pages (About / Privacy / Terms) that share this chrome.
   */
  variant?: 'fixed' | 'static'
}

/**
 * Public marketing top nav, shared across the Landing page and the
 * standalone public pages (About / Privacy / Terms) so the brand chrome
 * stays consistent. Auth-aware: when the visitor is signed in, the
 * Sign in / Start free trial links collapse into a single Go to Dashboard
 * CTA pointing at the app's primary authed route (`/surveys`).
 */
export function LandingTopNavBar({ variant = 'static' }: LandingTopNavBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <header
      data-mol-id="landing-nav"
      className={cm.cn(
        cm.w('full'),
        variant === 'fixed'
          ? cm.cn(cm.position('fixed'), cm.inset(0, 'x'), cm.offset('top', 0), cm.zIndex(50))
          : cm.cn(cm.position('relative'), cm.zIndex(40)),
        variant === 'fixed' &&
          cm.cn('ambient-shadow', cm.bgColor('surface', 80), cm.backdropBlur('xl')),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.maxW('7xl'),
          cm.gap(4),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.when({ from: 'lg' }).sp('px', 8),
        )}
      >
        <Link to="/" className={cm.cn(cm.cornerRadius('default'))}>
          <BrandWordmark as="span" />
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 8 }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
          aria-label={t('landing.navAria', {}, { defaultValue: 'Marketing' })}
        >
          <a
            href="#product"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('nav.product', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#templates"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('nav.templates', {}, { defaultValue: 'Templates' })}
          </a>
          <a
            href="#pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </a>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          {isAuthenticated ? (
            <Link
              to="/surveys"
              data-mol-id="landing-nav-dashboard"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 6),
                cm.sp('py', 2.5),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('on-primary'),
                cm.transition('opacity'),
                cm.when({ on: 'hover' }).opacity(90),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              <span
                className="material-symbols-outlined"
                style={{ fontSize: 18 }}
                aria-hidden="true"
              >
                arrow_forward
              </span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.flex({ align: 'center' }),
                  cm.sp('px', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.display('hidden'),
                  cm.minH({ px: 36 }),
                  cm.alignItems('center'),
                  cm.textColor('on-surface-variant'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.when({ from: 'md' }).display('flex'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-nav-cta"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 6),
                  cm.sp('py', 2.5),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('on-primary'),
                  cm.transition('opacity'),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
              >
                {t('common.startFreeTrial', {}, { defaultValue: 'Get Started' })}
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: 18 }}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export default LandingTopNavBar
