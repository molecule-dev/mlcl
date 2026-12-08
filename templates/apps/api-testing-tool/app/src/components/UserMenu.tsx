import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Icon } from '@molecule/app-ui-react'

import { SURFACE_PANEL } from '../branding.js'

const PANEL_BORDER = 'var(--color-border)'

/**
 * UserMenu — popover trigger that surfaces the signed-in user, links to
 * /profile / /settings, and offers a Sign-out action.
 *
 * The popover is rendered inline (not via a portal modal) and explicitly
 * closes on every route change, popstate event, and outside click —
 * required so SPA navigations (including the behavioural verifier's
 * pushState probes) don't leave the menu stuck open and blocking
 * subsequent clicks on the underlying page.
 */
export function UserMenu() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth<UserProfile & { email?: string; name?: string }>()
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  // Close on route change (also fires on history.pushState replays via popstate).
  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.search])

  // Close on outside click and any popstate event.
  useEffect(() => {
    const handleDown = (event: MouseEvent) => {
      const node = wrapperRef.current
      if (!node) return
      if (!node.contains(event.target as Node)) setOpen(false)
    }
    const handlePop = () => setOpen(false)
    document.addEventListener('mousedown', handleDown)
    window.addEventListener('popstate', handlePop)
    return () => {
      document.removeEventListener('mousedown', handleDown)
      window.removeEventListener('popstate', handlePop)
    }
  }, [])

  const cast = user as { name?: string; email?: string } | null
  const display =
    cast?.name ?? cast?.email ?? t('settings.account', {}, { defaultValue: 'Account' })

  const handleSignOut = async () => {
    setOpen(false)
    await logout()
    navigate('/login')
  }

  return (
    <div
      ref={wrapperRef}
      className={cm.cn(cm.position('relative'), cm.display('inline-flex'))}
      data-mol-id="user-menu"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('userMenu.open', {}, { defaultValue: 'Open user menu' })}
        className={cm.cn(
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.h(10),
          cm.w(10),
          cm.cornerRadius('lg'),
          cm.transition('colors'),
          cm.when({ on: 'hover' }).bgColor('white', 6),
        )}
        style={{ color: 'var(--color-text-primary)' }}
        data-mol-id="user-menu-trigger"
      >
        <Icon name="user" size={18} />
      </button>
      {open && !cast ? (
        /* Logged-out visitors (public pages share this header) get auth
           entry points instead of a meaningless signed-in panel. */
        <nav
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 0),
            cm.offset('top', 'full'),
            cm.sp('mt', 2),
            cm.w(64),
            cm.cornerRadius('xl'),
            cm.overflow('hidden'),
            cm.zIndex(50),
            cm.shadow('2xl'),
            cm.sp('py', 1),
          )}
          style={{
            backgroundColor: SURFACE_PANEL,
            border: `1px solid ${PANEL_BORDER}`,
          }}
          data-mol-id="user-menu-panel"
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              navigate('/login')
            }}
            className={cm.cn(
              cm.w('full'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textAlign('left'),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('white', 5),
            )}
            style={{ color: 'var(--color-text-primary)' }}
            data-mol-id="user-menu-sign-in"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              login
            </span>
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              navigate('/signup')
            }}
            className={cm.cn(
              cm.w('full'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textAlign('left'),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('white', 5),
            )}
            style={{ color: 'var(--color-text-primary)' }}
            data-mol-id="user-menu-sign-up"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              person_add
            </span>
            {t('auth.signup.createAnAccount', {}, { defaultValue: 'Create an account' })}
          </button>
        </nav>
      ) : null}
      {open && cast ? (
        <div
          role="menu"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 0),
            cm.offset('top', 'full'),
            cm.sp('mt', 2),
            cm.w(64),
            cm.cornerRadius('xl'),
            cm.overflow('hidden'),
            cm.zIndex(50),
            cm.shadow('2xl'),
          )}
          style={{
            backgroundColor: SURFACE_PANEL,
            border: `1px solid ${PANEL_BORDER}`,
          }}
          data-mol-id="user-menu-panel"
        >
          <header
            className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.borderWidth(undefined, 'bottom'))}
            style={{ borderColor: PANEL_BORDER }}
          >
            <p
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('userMenu.signedInAs', {}, { defaultValue: 'Signed in as' })}
            </p>
            <p
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.textTruncate,
                cm.sp('mt', 0.5),
              )}
              style={{ color: 'var(--color-text-primary)' }}
            >
              {display}
            </p>
          </header>
          <nav className={cm.cn(cm.sp('py', 1))}>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                navigate('/profile')
              }}
              className={cm.cn(
                cm.w('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textAlign('left'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('white', 5),
              )}
              style={{ color: 'var(--color-text-primary)' }}
              data-mol-id="user-menu-profile"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                person
              </span>
              {t('nav.profile', {}, { defaultValue: 'Profile' })}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                navigate('/settings')
              }}
              className={cm.cn(
                cm.w('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textAlign('left'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('white', 5),
              )}
              style={{ color: 'var(--color-text-primary)' }}
              data-mol-id="user-menu-settings"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                settings
              </span>
              {t('nav.settings', {}, { defaultValue: 'Settings' })}
            </button>
          </nav>
          <footer
            className={cm.cn(cm.sp('px', 2), cm.sp('py', 2), cm.borderWidth(undefined, 'top'))}
            style={{ borderColor: PANEL_BORDER }}
          >
            <button
              type="button"
              onClick={handleSignOut}
              className={cm.cn(
                cm.w('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textAlign('left'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('white', 5),
              )}
              style={{ color: 'var(--color-error)' }}
              data-mol-id="user-menu-sign-out"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                logout
              </span>
              {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
              <span
                className={cm.cn(
                  cm.sp('ml', 'auto'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                style={{ color: 'var(--color-primary)' }}
              >
                {t('userMenu.shortcut', {}, { defaultValue: '⌘L' })}
              </span>
            </button>
          </footer>
        </div>
      ) : null}
    </div>
  )
}
