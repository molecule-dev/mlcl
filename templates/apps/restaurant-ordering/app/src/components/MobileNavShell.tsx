import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

export interface MobileNavItem {
  to: string
  label: string
  icon: string
}

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

interface MobileNavShellProps {
  /** Logo/wordmark target — defaults to `/dashboard`. */
  logoTo?: string
  navItems: MobileNavItem[]
  /** Accessible name for the drawer <nav>. */
  navAriaLabel?: string
}

/**
 * Hearth mobile chrome (rendered ONLY below the `md` breakpoint — 768px).
 *
 * The shared `SidebarLayout` renders a fixed rail at every width, which
 * crushes a 390px phone's content column to ~150px — the manager can't read
 * tonight's tickets or tap a table. Below `md` the rail is not rendered at
 * all and this component takes over: a sticky top bar (hamburger + wordmark +
 * theme toggle + user menu) and a slide-in nav drawer.
 * Fleet QA mobile-shell pattern (ai-translation-hub / ai-agent-playground
 * MobileNavShell): conditionally RENDERED via matchMedia, not CSS-hidden, so
 * nav `data-mol-id`s are never duplicated in the DOM.
 */
export function MobileNavShell({
  logoTo = '/dashboard',
  navItems,
  navAriaLabel,
}: MobileNavShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const closeDrawer = useCallback((): void => setDrawerOpen(false), [])
  const drawerLabel =
    navAriaLabel ??
    t('restaurantOrderingLayout.primaryNavLabel', {}, { defaultValue: 'Primary navigation' })

  // Any navigation closes the drawer.
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  // While open: Escape closes, background scroll locks.
  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [drawerOpen])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.h('screen'))}>
      {/* Sticky top bar — in normal flow, so pages need no offset padding. */}
      <header
        data-mol-id="mobile-topbar"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.h(14),
          cm.sp('px', 2),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
          <button
            type="button"
            data-mol-id="nav-toggle"
            aria-label={t('mobileNav.openMenu', {}, { defaultValue: 'Open navigation menu' })}
            aria-expanded={drawerOpen}
            aria-controls="hearth-nav-drawer"
            onClick={() => setDrawerOpen(true)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.h(11),
              cm.w(11),
              cm.flexShrink(0),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              FOCUS_RING(),
            )}
          >
            <span
              className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              menu
            </span>
          </button>
          <Link to={logoTo} className={cm.cn(cm.cornerRadius('default'), FOCUS_RING())}>
            <BrandWordmark as="span" size="sm" />
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}>
          <ThemeToggle />
        </div>
      </header>

      {drawerOpen ? (
        <div className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50))}>
          {/* Backdrop: click to dismiss (not tab-reachable — Escape and the
              × button are the keyboard paths). */}
          <button
            type="button"
            tabIndex={-1}
            aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
            onClick={closeDrawer}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.cursor('default'),
              cm.bgColor('black', 40),
            )}
          />
          <div
            id="hearth-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={drawerLabel}
            data-mol-id="mobile-nav-drawer"
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.position('absolute'),
              cm.inset(0, 'y'),
              cm.offset('left', 0),
              cm.w(72),
              cm.maxW({ vw: 85 }),
              cm.overflow('auto', 'y'),
              cm.bgColor('surface-container-low'),
              cm.shadow('xl'),
              cm.sp('p', 4),
            )}
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 6))}
            >
              <BrandWordmark as="span" size="lg" />
              <button
                type="button"
                aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
                onClick={closeDrawer}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.roundedFull,
                  cm.h(11),
                  cm.w(11),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  FOCUS_RING(),
                )}
              >
                <span
                  className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}
                  aria-hidden="true"
                >
                  close
                </span>
              </button>
            </div>
            <nav aria-label={drawerLabel} className={cm.cn(cm.flex1, cm.stack(1))}>
              {navItems.map((item) => {
                const isActive = pathname === item.to || pathname.startsWith(`${item.to}/`)
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={closeDrawer}
                    data-mol-id={`mobile-nav-${item.to.replace(/\//g, '')}`}
                    aria-current={isActive ? 'page' : undefined}
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.sp('px', 3),
                      cm.minH({ px: 44 }),
                      cm.gap(3),
                      cm.sp('py', 2.5),
                      cm.cornerRadius('lg'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      isActive
                        ? cm.cn(cm.bgColor('primary-container', 40), cm.textColor('primary'))
                        : cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                          ),
                      FOCUS_RING(),
                    )}
                  >
                    <span
                      className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                )
              })}
            </nav>
            <div
              className={cm.cn(
                cm.sp('pt', 4),
                cm.sp('mt', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 10),
              )}
            >
              {/* The sidebar UserMenu card fits the 288px drawer; it never
                  fits a 390px top bar (long emails force page overflow). */}
              <div
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                <UserMenu />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* The routed page (layout route children). */}
      <div className={cm.cn(cm.flex1, cm.minH(0), cm.overflow('auto', 'y'))}>
        <Outlet />
      </div>
    </div>
  )
}

export default MobileNavShell
