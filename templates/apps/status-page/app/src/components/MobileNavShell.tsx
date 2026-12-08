import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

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
}

/**
 * Vigil's mobile chrome (rendered ONLY below the `md` breakpoint — 768px).
 *
 * The shared `SidebarLayout` renders a fixed 240px rail at every width,
 * which crushes a 390px phone's content column to ~150px. Below `md` the
 * rail is not rendered at all and this component takes over: a sticky top
 * bar (hamburger + wordmark + profile avatar) and a slide-in nav drawer.
 * Fleet QA mobile-shell pattern (iot-device-manager MobileNavShell):
 * conditionally RENDERED via matchMedia, not CSS-hidden, so nav
 * `data-mol-id`s are never duplicated in the DOM.
 */
export function MobileNavShell({ logoTo = '/dashboard', navItems }: MobileNavShellProps) {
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

  const navAriaLabel = t(
    'statusPageLayout.primaryNavLabel',
    {},
    { defaultValue: 'Primary navigation' },
  )

  // Longest-prefix active resolution, same rule the desktop sidebar uses.
  const activeTo = navItems.reduce<string | null>((best, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return best
    if (best === null) return item.to
    return item.to.length > best.length ? item.to : best
  }, null)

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
            aria-controls="vigil-nav-drawer"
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
          <Link
            to={logoTo}
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.when({ on: 'focus-visible' }).outline(),
              cm.when({ on: 'focus-visible' }).outline(2),
              cm.when({ on: 'focus-visible' }).outlineOffset(2),
              cm.when({ on: 'focus-visible' }).outlineColor('primary'),
            )}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.flexShrink(0))}>
          <Link
            to="/profile"
            aria-label={t('statusPageLayout.profile', {}, { defaultValue: 'Profile' })}
            data-mol-id="mobile-account"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.h(9),
              cm.w(9),
              cm.flexShrink(0),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              FOCUS_RING(),
            )}
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary, #ffffff)',
            }}
          >
            <span
              className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              person
            </span>
          </Link>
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
            id="vigil-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={navAriaLabel}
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
            <nav aria-label={navAriaLabel} className={cm.cn(cm.flex1, cm.stack(1))}>
              {navItems.map((item) => {
                const isActive = item.to === activeTo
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
