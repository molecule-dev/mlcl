/**
 * LandingTopNavBar — shared public top navigation for Rapport's marketing &
 * content pages (Landing, About, Privacy, Terms).
 *
 * Auth-aware: when the visitor is signed in, the Sign in / Start free links
 * collapse into a single "Go to Dashboard" CTA. Section anchors are prefixed
 * with `/` so they scroll in-page on Landing and navigate back to Landing from
 * the standalone content pages.
 */
import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

export function LandingTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  return (
    <header
      data-mol-id="landing-top-nav"
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 6),
        cm.sp('py', 4),
        cm.when({ from: 'md' }).sp('px', 12),
      )}
    >
      <Link
        data-mol-id="landing-logo"
        to="/"
        className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('2xl'))}>
          graphic_eq
        </span>
        <span
          className={cm.cn(cm.fontWeight('bold'), cm.textSize('xl'), cm.letterSpacing('tight'))}
        >
          {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </span>
      </Link>
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 6 }),
          cm.textSize('sm'),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
        )}
      >
        <a
          href="/#features"
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          {t('nav.features', {}, { defaultValue: 'Features' })}
        </a>
        <a
          href="/#testimonials"
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          {t('landing.nav.customers', {}, { defaultValue: 'Customers' })}
        </a>
        <Link
          to="/pricing"
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
        </Link>
      </nav>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
        <ThemeToggle />
        {isAuthenticated ? (
          <Link
            data-mol-id="landing-dashboard"
            to="/dashboard"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.transition('transform'),
            )}
          >
            {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
          </Link>
        ) : (
          <>
            <Link
              data-mol-id="landing-signin"
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              data-mol-id="landing-signup"
              to="/signup"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                'btn-gradient',
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.03 }),
                cm.transition('transform'),
                cm.duration(300),
                cm.ease('out'),
                'shadow-ambient',
              )}
            >
              {t('common.startFree', {}, { defaultValue: 'Start free' })}
            </Link>
          </>
        )}
      </div>
    </header>
  )
}

export default LandingTopNavBar
