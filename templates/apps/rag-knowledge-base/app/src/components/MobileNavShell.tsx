import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

// Fleet QA mobile-shell pattern (ai-agent-playground MobileNavShell /
// clipboard-manager MobileNavShell): the shared SidebarLayout renders a fixed
// 240px rail at every width, which crushes a 390px phone's content column to
// ~150px. Below `md` (768px) EngramLayout renders THIS shell instead — a
// sticky top bar (hamburger + wordmark + user menu) and a slide-in nav
// drawer. Conditionally RENDERED via matchMedia, never CSS-hidden, so nav
// `data-mol-id`s are never duplicated in the DOM.

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

export interface MobileNavItem {
  to: string
  key: string
  icon?: string
  label: string
}

interface MobileNavShellProps {
  navItems: ReadonlyArray<MobileNavItem>
  navAriaLabel: string
}

export function MobileNavShell({ navItems, navAriaLabel }: MobileNavShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const closeDrawer = useCallback((): void => setDrawerOpen(false), [])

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

  // Longest-prefix active match — same resolution SidebarLayout uses on desktop.
  const activeKey = navItems.reduce<string | null>((bestKey, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return bestKey
    if (bestKey === null) return item.key
    const best = navItems.find((i) => i.key === bestKey)
    return best && item.to.length > best.to.length ? item.key : bestKey
  }, null)

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'))}>
      <header
        data-mol-id="mobile-top-bar"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.h({ px: 56 }),
          cm.flexShrink(0),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.sp('px', 2),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest', 95),
          cm.backdropBlur('xl'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
          <button
            type="button"
            data-mol-id="mobile-nav-toggle"
            aria-label={t('mobileNav.openMenu', {}, { defaultValue: 'Open navigation menu' })}
            aria-expanded={drawerOpen}
            aria-controls="engram-nav-drawer"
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
              className={cm.cn('material-symbols-outlined')}
              style={{ fontSize: 24 }}
              aria-hidden
            >
              menu
            </span>
          </button>
          <Link
            to="/ask"
            data-mol-id="mobile-brand"
            className={cm.cn(cm.textTruncate, FOCUS_RING())}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.flexShrink(0))}>
          <UserMenu />
        </div>
      </header>

      <main style={{ minWidth: 0 }}>
        <Outlet />
      </main>

      {drawerOpen ? (
        <div
          className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50))}
          data-mol-id="mobile-nav-drawer-root"
        >
          <button
            type="button"
            aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.cursor('default'),
              cm.bgColor('black', 50),
              cm.backdropBlur('sm'),
            )}
            onClick={closeDrawer}
          />
          <nav
            id="engram-nav-drawer"
            aria-label={navAriaLabel}
            data-mol-id="mobile-nav-drawer"
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.position('absolute'),
              cm.offset('left', 0),
              cm.offset('top', 0),
              cm.h('full'),
              cm.w({ px: 280 }),
              cm.maxW({ vw: 85 }),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('xl'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 5),
                cm.sp('pt', 5),
                cm.sp('pb', 2),
              )}
            >
              <BrandWordmark as="span" size="sm" />
              <button
                type="button"
                aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
                data-mol-id="mobile-nav-close"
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
                  className={cm.cn('material-symbols-outlined')}
                  style={{ fontSize: 24 }}
                  aria-hidden
                >
                  close
                </span>
              </button>
            </div>
            <ul
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 3),
                cm.spaceBetween(1, 'vertical'),
                cm.overflow('auto', 'y'),
              )}
            >
              {navItems.map((item) => {
                const isActive = item.key === activeKey
                return (
                  <li key={item.key}>
                    <Link
                      to={item.to}
                      data-mol-id={`nav-${item.key}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={closeDrawer}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.cornerRadius('xl'),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        isActive
                          ? cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
                          : cm.cn(
                              cm.textColor('on-surface-variant'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                              cm.when({ on: 'hover' }).textColor('on-surface'),
                            ),
                      )}
                    >
                      {item.icon ? (
                        <span className="material-symbols-outlined" aria-hidden="true">
                          {item.icon}
                        </span>
                      ) : null}
                      <span>{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
      ) : null}
    </div>
  )
}

export default MobileNavShell
