/**
 * Public top navigation shared by the Landing, About, Privacy, and Terms
 * pages so the brand chrome stays identical across every unauthenticated
 * surface. Auth-aware: once the visitor is signed in the sign-in / sign-up
 * pair collapses into a single "Go to Dashboard" CTA pointing at the
 * primary authed route (`/library`).
 */
import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

export function PublicNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <nav
      data-mol-id="public-nav"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 6),
        cm.h(16),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor({ var: '--photo-border' }),
        cm.backdropBlur('md'),
        cm.bgColor({ var: '--photo-toolbar-bg' }, 80),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(30),
      )}
    >
      <BrandWordmark size="md" to="/" />
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        {isAuthenticated ? (
          <Link
            to="/library"
            data-mol-id="public-nav-dashboard"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.gradientDirection('r'),
              cm.gradientFrom({ var: '--photo-accent' }),
              cm.gradientTo({ var: '--photo-danger' }),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.shadow({ x: 0, y: 0, blur: 15, color: { var: '--photo-glow' } }),
            )}
          >
            {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
          </Link>
        ) : (
          <>
            <Link
              to="/login"
              data-mol-id="public-nav-login"
              className={cm.cn(
                cm.display('inline-block'),
                cm.sp('px', 1),
                cm.sp('py', 2),
                cm.fontFamily('mono'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-text-muted' }),
                cm.when({ on: 'hover' }).textColor({ var: '--photo-panel-text-highlight' }),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
            <Link
              to="/signup"
              data-mol-id="public-nav-signup"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--photo-accent' }),
                cm.gradientTo({ var: '--photo-danger' }),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.shadow({ x: 0, y: 0, blur: 15, color: { var: '--photo-glow' } }),
              )}
            >
              {t('landing.cta', { appName: APP_NAME }, { defaultValue: 'Open {{appName}}' })}
            </Link>
          </>
        )}
      </div>
    </nav>
  )
}

export default PublicNav
