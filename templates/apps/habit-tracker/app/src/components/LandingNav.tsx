import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Public marketing-site navigation bar (brand + auth-aware CTA).
 *
 * Shared across the public pages (Landing, About, Privacy, Terms) so the
 * brand chrome stays consistent. When the visitor is signed in, the
 * Sign-in / Start-free pair collapses into a single "Go to Dashboard" CTA.
 *
 * Design: frosted-glass bar (backdrop-blur + soft shadow, no hard border)
 * with centered section links that anchor into the landing page.
 */
const NAV_LINKS = [
  { to: '/#features', key: 'landing.nav.features', defaultValue: 'Features' },
  { to: '/#how-it-works', key: 'landing.nav.howItWorks', defaultValue: 'How it works' },
  { to: '/#stats', key: 'landing.nav.stats', defaultValue: 'Stats' },
] as const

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
        cm.backdropBlur('xl'),
        cm.shadow('sm'),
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
        <Link
          to="/"
          data-mol-id="landing-nav-brand"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          <BrandWordmark as="span" size="lg" />
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          {NAV_LINKS.map((l) => (
            <a
              key={l.to}
              href={l.to}
              data-mol-id={`landing-nav-link-${l.key.split('.').pop()}`}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(300),
              )}
            >
              {t(l.key, {}, { defaultValue: l.defaultValue })}
            </a>
          ))}
        </div>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              data-mol-id="landing-nav-dashboard"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                'bg-momentum text-on-gradient',
                cm.cornerRadius('full'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).shadow('lg'),
                cm.transition('all'),
                cm.duration(300),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                data-mol-id="landing-nav-login"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 2),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.duration(300),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="landing-nav-signup"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  'bg-momentum text-on-gradient',
                  cm.cornerRadius('full'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('all'),
                  cm.duration(300),
                  cm.when({ on: 'active' }).scale(95),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}

export default LandingNav
