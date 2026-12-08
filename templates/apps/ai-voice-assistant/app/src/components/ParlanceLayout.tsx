import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { SidebarLayout } from '@molecule/app-sidebar-layout-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

const NAV_KEYS = [
  { to: '/conversation', key: 'conversation', defaultLabel: 'Talk', icon: 'graphic_eq' },
  { to: '/history', key: 'history', defaultLabel: 'History', icon: 'history' },
  { to: '/agents', key: 'agents', defaultLabel: 'Agents', icon: 'psychology' },
  { to: '/search', key: 'search', defaultLabel: 'Search', icon: 'search' },
  { to: '/profile', key: 'profile', defaultLabel: 'Profile', icon: 'person' },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
  { to: '/settings/billing', key: 'billing', defaultLabel: 'Billing', icon: 'credit_card' },
] as const

interface NavItem {
  to: string
  key: string
  icon: string
  label: string
}

function useNavItems(): NavItem[] {
  const { t } = useTranslation()
  return NAV_KEYS.map((item) => ({
    to: item.to,
    key: item.key,
    icon: item.icon,
    label: t(`parlanceLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel }),
  }))
}

/** True at the `md` breakpoint and up — where the shared sidebar fits. */
function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true
    return window.matchMedia('(min-width: 768px)').matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}

function isActive(pathname: string, to: string): boolean {
  // Same longest-prefix rule the shared sidebar uses: /settings/billing is
  // active while on it, /settings is not active ON /settings/billing.
  if (to === pathname) return true
  return pathname.startsWith(to + '/')
}

/**
 * ParlanceLayout — shell for all authed routes.
 *
 * Two shapes, one nav set (Talk / History / Agents / Search / Profile /
 * Settings / Billing):
 *   - md+ (768px and up): the shared `SidebarLayout` with the Vox nav set.
 *     Brand link points back to `/conversation` so the active surface is
 *     always one tap away.
 *   - below md: a template-local mobile shell — a sticky top bar (brand +
 *     hamburger + user menu) and a slide-in drawer with the same nav. The
 *     shared sidebar has no mobile collapse; rendering it at 390px crushed
 *     every page to ~40% width, so the fleet pattern (top bar + drawer)
 *     lives here.
 */
export function ParlanceLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navItems = useNavItems()
  const isDesktop = useIsDesktop()

  if (isDesktop) {
    return (
      <SidebarLayout
        appName={APP_NAME}
        logoTo="/conversation"
        navItems={navItems}
        // Styled host for the shared control — bare, it reads as an unstyled
        // browser widget in the shared shell's bordered footer row. The
        // trigger sits at the sidebar's bottom-LEFT, so the drawer opens
        // from the left (`side="left"`), adjacent to it.
        userMenu={
          <div
            className={cm.cn(
              cm.w('full'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            <UserMenu side="left" />
          </div>
        }
        navAriaLabel={t(
          'parlanceLayout.primaryNavLabel',
          {},
          { defaultValue: 'Primary navigation' },
        )}
      />
    )
  }
  return <MobileShell navItems={navItems} />
}

function MobileShell({ navItems }: { navItems: NavItem[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Any navigation closes the drawer — same contract the shared UserMenu
  // drawer honors ("closes on any route change, back/forward included").
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  // Escape closes the drawer; focus returns to the hamburger so keyboard
  // users are not stranded behind the overlay.
  useEffect(() => {
    if (!drawerOpen) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDrawerOpen(false)
        document.getElementById('vox-mobile-nav-toggle')?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <header
        data-mol-id="mobile-top-bar"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.h(14),
          cm.flexShrink(0),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
          cm.bgColor('background', 90),
          cm.sp('px', 3),
          cm.backdropBlur('md'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
          <button
            id="vox-mobile-nav-toggle"
            type="button"
            aria-label={t('parlanceLayout.openMenu', {}, { defaultValue: 'Open navigation menu' })}
            aria-expanded={drawerOpen}
            aria-controls="vox-mobile-drawer"
            data-mol-id="mobile-nav-toggle"
            onClick={() => setDrawerOpen(true)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.h(11),
              cm.w(11),
              cm.flexShrink(0),
              cm.textColor('foreground'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.when({ on: 'focus-visible' }).outline('none'),
              cm.when({ on: 'focus-visible' }).ring(2),
              cm.when({ on: 'focus-visible' }).ringColor('primary', 50),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>menu</span>
          </button>
          <Link
            to="/conversation"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.minW(0),
              cm.textTruncate,
              cm.letterSpacing('tight'),
              cm.textColor('foreground'),
              cm.when({ on: 'focus-visible' }).outline('none'),
              cm.when({ on: 'focus-visible' }).ring(2),
              cm.when({ on: 'focus-visible' }).ringColor('primary', 50),
              cm.cornerRadius('default'),
              cm.sp('px', 1),
            )}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
        </div>
        <UserMenu />
      </header>

      <main className={cm.cn(cm.flex1, cm.minW(0))}>
        <Outlet />
      </main>

      {drawerOpen ? (
        <div
          className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50), cm.hiddenFrom('md'))}
        >
          {/* Full-screen dismiss layer: a real button so tap-outside and
              keyboard focus both close the drawer without mouse-only
              handlers. */}
          <button
            type="button"
            data-mol-id="mobile-drawer-backdrop"
            aria-label={t('parlanceLayout.closeMenu', {}, { defaultValue: 'Close menu' })}
            onClick={() => setDrawerOpen(false)}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.cursor('default'),
              cm.bgColor('black', 40),
              cm.backdropBlur('sm'),
            )}
          />
          <nav
            id="vox-mobile-drawer"
            aria-label={t(
              'parlanceLayout.primaryNavLabel',
              {},
              { defaultValue: 'Primary navigation' },
            )}
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.stack(1),
              cm.position('absolute'),
              cm.inset(0, 'y'),
              cm.offset('left', 0),
              cm.w({ px: 280 }),
              cm.maxW({ vw: 82 }),
              cm.overflow('auto', 'y'),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('border'),
              cm.bgColor('background'),
              cm.sp('p', 3),
              cm.shadow('2xl'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 2),
                cm.sp('py', 2),
              )}
            >
              <BrandWordmark as="span" size="sm" />
              <button
                type="button"
                aria-label={t('parlanceLayout.closeMenu', {}, { defaultValue: 'Close menu' })}
                data-mol-id="mobile-nav-close"
                onClick={() => setDrawerOpen(false)}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.roundedFull,
                  cm.h(11),
                  cm.w(11),
                  cm.textColor('foreground'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.when({ on: 'focus-visible' }).outline('none'),
                  cm.when({ on: 'focus-visible' }).ring(2),
                  cm.when({ on: 'focus-visible' }).ringColor('primary', 50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>close</span>
              </button>
            </div>
            {navItems.map((item) => {
              const active = isActive(pathname, item.to)
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  data-mol-id={`mobile-nav-${item.key}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.fontWeight('medium'),
                    cm.sp('px', 3),
                    cm.minH({ px: 44 }),
                    cm.cornerRadius('xl'),
                    cm.transition('colors'),
                    cm.when({ on: 'focus-visible' }).outline('none'),
                    cm.when({ on: 'focus-visible' }).ring(2),
                    cm.when({ on: 'focus-visible' }).ringColor('primary', 50),
                    active
                      ? cm.cn(cm.bgColor('primary', 15), cm.textColor('primary'))
                      : cm.cn(
                          cm.textColor('foreground'),
                          cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                        ),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </div>
      ) : null}
    </div>
  )
}
